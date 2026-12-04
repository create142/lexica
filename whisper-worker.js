// Browser ASR pipeline as in xenova/whisper-web (Transformers.js).
import {pipeline, env, Tensor} from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist/transformers.min.js';
env.allowLocalModels=true;
env.allowRemoteModels=false;
env.localModelPath=new URL('./',self.location.href).href;
env.backends.onnx.wasm.numThreads=1;
let recognizer;
let backend="wasm";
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
  let completed=0;
  for(let offset=0;offset<chunks.length;offset+=3){
    parts.push(...await Promise.all(chunks.slice(offset,offset+3).map(async name=>{
      const res=await originalFetch(new URL('onnx/'+name,root));
      if(!res.ok)throw Error('Не удалось скачать модель.');
      const part=await res.blob();
      self.postMessage({type:'progress',message:'Загрузка модели: '+name.split('.')[0]+' · '+(++completed)+'/'+chunks.length});
      return part;
    })));
  }
  return new Response(new Blob(parts),{headers:{'Content-Type':'application/octet-stream'}});
};
async function loadRecognizer(device){
  const recognizer=await pipeline('automatic-speech-recognition','latin-model',{dtype:'q8',device});
  const model=recognizer.model;
  if(!model.lexicaCachePositions && model.sessions.decoder_model_merged.inputNames.includes('cache_position')){
    const forward=model._forward;
    model._forward=(self,inputs)=>{
      const count=inputs.decoder_input_ids.dims.at(-1);
      const past=inputs.past_key_values?.['past_key_values.0.decoder.key']?.dims[2]||0;
      inputs.cache_position=new Tensor('int64',BigInt64Array.from({length:count},(_,i)=>BigInt(past+i)),[count]);
      return forward(self,inputs);
    };
    model.lexicaCachePositions=true;
  }
  return recognizer;
}
self.onmessage=async({data})=>{
 try{
  if(!recognizer){
    if(navigator.gpu){
      try{
        const adapter=await navigator.gpu.requestAdapter();
        if(adapter){recognizer=await loadRecognizer('webgpu');backend='webgpu';}
      }catch{ /* Fall back to the CPU when GPU initialization fails. */ }
    }
    recognizer ||= await loadRecognizer('wasm');
  }
  if(data.type==='load'){self.postMessage({type:'ready'});return;}
  const options={language:'latin',task:'transcribe',max_new_tokens:32};
  let result;
  try{result=await recognizer(data.audio,options);}
  catch(error){
    if(backend!=='webgpu')throw error;
    try{await recognizer.dispose();}catch{}
    recognizer=null;
    backend='wasm';
    recognizer=await loadRecognizer('wasm');
    result=await recognizer(data.audio,options);
  }
  self.postMessage({type:'result',text:result.text.trim()});
 }catch(e){self.postMessage({type:'error',message:String(e.stack||e)});}
};