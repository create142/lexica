// Browser ASR pipeline as in xenova/whisper-web (Transformers.js).
import {pipeline, env} from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist/transformers.min.js';
env.allowLocalModels=true;
env.allowRemoteModels=false;
env.localModelPath=new URL('./',self.location.href).href;
env.backends.onnx.wasm.numThreads=1;
let recognizer;
const root=new URL('latin-model/',self.location.href);
const originalFetch=self.fetch.bind(self);
const manifests=originalFetch(new URL('manifest.json',root)).then(r=>r.json());
self.fetch=async (input,opts)=>{
  const url=new URL(input.url||input,self.location.href);
  if(url.href===root.href+'tokenizer.json'){
    const config=await originalFetch(input,opts).then(r=>r.json());
    config.model.merges=config.model.merges.map(pair=>Array.isArray(pair)?pair.join(' '):pair);
    return new Response(JSON.stringify(config));
  }
  const chunks=(await manifests)[url.pathname.split('/').pop()];
  if(!url.href.startsWith(root.href+'onnx/')||!chunks)return originalFetch(input,opts);
  const parts=[];
  for(const name of chunks){
    const res=await originalFetch(new URL('onnx/'+name,root));
    if(!res.ok)throw Error('Не удалось скачать модель.');
    parts.push(await res.blob());
    self.postMessage({type:'progress',message:'Загрузка модели: '+name.split('.')[0]+' · '+parts.length+'/'+chunks.length});
  }
  return new Response(new Blob(parts),{headers:{'Content-Type':'application/octet-stream'}});
};
self.onmessage=async({data})=>{
 try{
  recognizer ||= await pipeline('automatic-speech-recognition','latin-model',{dtype:'q8',device:'wasm'});
  if(data.type==='load'){self.postMessage({type:'ready'});return;}
  const result=await recognizer(data.audio,{language:'latin',task:'transcribe',max_new_tokens:64});
  self.postMessage({type:'result',text:result.text.trim()});
 }catch(e){self.postMessage({type:'error',message:String(e.stack||e)});}
};