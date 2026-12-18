const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
let now=0, saved='', tick, visibility;
const context=vm.createContext({
  assert,screen:'marathon',document:{hidden:false,addEventListener:(event,fn)=>{if(event==='visibilitychange')visibility=fn}},
  window:{addEventListener(){},confirm:()=>true},performance:{now:()=>now},advance:ms=>{now+=ms;if(tick)tick()},
  localStorage:{getItem:()=>saved,setItem:(key,s)=>saved=s},read:()=>JSON.parse(saved),
  setInterval:fn=>{tick=fn;return 1},clearInterval:()=>{tick=null},hide:()=>visibility(),
  stopAudio(){},leaveExam(){},shuffle:a=>[...a],$:()=>null,norm:s=>s,head:()=>'',button:()=>'',esc:s=>s,meter:()=>'',voiceControls:()=>'',examMessage:''
});
vm.runInContext(fs.readFileSync('words.js','utf8')+'\n'+fs.readFileSync('marathon.js','utf8'),context);
vm.runInContext(`
const words=new Map(WORDS.map(w=>[w.id,w]));
function render(){marathonPage()}
marathonAction('mar-open');advance(12000);
document.hidden=true;hide();advance(40000);
assert.equal(read()['rl-choice'].elapsed,12000);
document.hidden=false;hide();advance(3000);
marathonAction('mar-menu');advance(7000);marathonAction('mar-open');
marathonAction('mar-skip');
for(let i=1;i<WORDS.length;i++)marathonAction('mar-next');
assert(!marData.times);
advance(6000);marathonAction('mar-review');advance(4000);marathonAction('mar-next');
assert.equal(read().times['rl-choice'].ms,19000);
assert(marathonPage().includes('00:00:19'));
marathonAction('mar-reset');assert.equal(marRun().elapsed,0);
marathonAction('mar-menu');assert(marathonPage().includes('00:00:19'));
marathonAction('mar-dir','lr');assert(!marathonPage().includes('00:00:19'));
assert.equal(marTime(3661000),'01:01:01');
`,context);
console.log('Timer tests passed');
