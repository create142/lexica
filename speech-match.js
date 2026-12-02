// Fixed-vocabulary acoustic matching: mel cepstra and time-aligned distance.
const SpeechMatch = (() => {
  const N=512, rate=12000, hop=240, frame=360, bands=24, dims=12;
  const cos=Array.from({length:N},(_,i)=>Math.cos(2*Math.PI*i/N));
  const sin=cos.map((_,i)=>Math.sin(2*Math.PI*i/N));
  const win=Array.from({length:frame},(_,i)=>0.54-0.46*Math.cos(2*Math.PI*i/(frame-1)));
  const edges=Array.from({length:bands+2},(_,i)=>700*(Math.expm1(Math.log1p(5700/700)*i/(bands+1)))*N/rate);
  const dct=Array.from({length:dims},(_,k)=>Array.from({length:bands},(_,j)=>Math.cos(Math.PI*(k+1)*(j+.5)/bands)));
  function cepstrum(samples,offset){
    const re=new Float64Array(N),im=new Float64Array(N);
    for(let i=0,j=0;i<N;i++){
      if(i<frame)re[j]=(samples[offset+i]-.96*(samples[offset+i-1]||0))*win[i];
      let bit=N>>1;while(bit&&(j&bit)){j^=bit;bit>>=1;}j^=bit;
    }
    for(let size=2;size<=N;size*=2){
      const half=size/2;
      for(let base=0;base<N;base+=size)for(let k=0;k<half;k++){
        const a=base+k,b=a+half,t=k*N/size;
        const x=cos[t]*re[b]+sin[t]*im[b],y=cos[t]*im[b]-sin[t]*re[b];
        re[b]=re[a]-x;im[b]=im[a]-y;re[a]+=x;im[a]+=y;
      }
    }
    const logs=Array.from({length:bands},(_,k)=>{
      const [l,c,r]=edges.slice(k,k+3);let sum=0;
      for(let j=Math.ceil(l);j<r;j++)sum+=(re[j]**2+im[j]**2)*Math.min((j-l)/(c-l),(r-j)/(r-c));
      return Math.log(sum+1e-8);
    });
    return dct.map(row=>row.reduce((s,v,i)=>s+v*logs[i],0));
  }
  function features(input,sr){
    const ratio=sr/rate,y=new Float32Array(Math.floor(input.length/ratio));
    for(let i=0;i<y.length;i++){
      const a=Math.floor(i*ratio),b=Math.max(a+1,Math.floor((i+1)*ratio));
      for(let j=a;j<b;j++)y[i]+=(input[j]||0)/(b-a);
    }
    const energy=[];let peak=0;
    for(let i=0;i+frame<=y.length;i+=hop){
      let sum=0;for(let j=0;j<frame;j++)sum+=y[i+j]**2;
      const e=Math.sqrt(sum/frame);energy.push(e);peak=Math.max(peak,e);
    }
    if(peak<.004)return [];
    const gate=Math.max(.001,peak*.055);
    let first=energy.findIndex(e=>e>gate),last=energy.length-1;
    while(last>first&&energy[last]<=gate)last--;
    if(first<0||last-first<7)return [];
    const rows=[];
    for(let i=first;i<=last;i++)rows.push(cepstrum(y,i*hop));
    const means=dct.map((_,j)=>rows.reduce((s,r)=>s+r[j],0)/rows.length);
    return rows.map(r=>r.map((v,j)=>Math.round(Math.max(-120,Math.min(120,(v-means[j]*.85)/Math.sqrt(1+12/(j+1)))))));
  }
  function distance(a,b){
    const n=a.length,m=b.length,ratio=n/m;
    if(ratio<.42||ratio>2.4)return Infinity;
    let prev=new Float64Array(m+1).fill(Infinity),curr=new Float64Array(m+1);
    prev[0]=0;
    for(let i=1;i<=n;i++){
      curr.fill(Infinity);const center=i*m/n,span=Math.max(5,m*.22);
      for(let j=Math.max(1,Math.floor(center-span));j<=Math.min(m,Math.ceil(center+span));j++){
        let cost=0;for(let k=0;k<dims;k++)cost+=(a[i-1][k]-b[j-1][k])**2;
        cost=Math.sqrt(cost/dims);
        curr[j]=Math.min(prev[j-1]+2*cost,prev[j]+cost,curr[j-1]+cost);
      }
      [prev,curr]=[curr,prev];
    }
    return prev[m]/(n+m)+.24*Math.abs(Math.log(ratio));
  }
  function identify(sample,bank){
    if(!sample.length)return null;
    const scores=Object.entries(bank).map(([id,f])=>({id,cost:distance(sample,f)})).sort((a,b)=>a.cost-b.cost);
    const [first,second]=scores;
    return first.cost<6.2&&first.cost<.93*second.cost?first.id:null;
  }
  return {features,identify};
})();
