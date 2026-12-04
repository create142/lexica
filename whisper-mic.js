let whisperWorker;
async function startLatinWhisper(){
 if(capture)return;
 stopAudio();
 const session={phase:'loading',rec:{abort:cleanup}};
 capture=session;
 let ctx,stream,node,source,chunks=[],ended=false;
 function releaseAudio(){
   node?.disconnect();source?.disconnect();if(node)node.onaudioprocess=null;
   stream?.getTracks().forEach(track=>track.stop());
 }
 function cleanup(){
   ended=true;releaseAudio();
   if(ctx&&ctx.state!=='closed')ctx.close().catch(()=>{});
   if(whisperWorker){whisperWorker.onmessage=null;whisperWorker.onerror=null;
     if(session.phase==='loading'||session.phase==='finishing'){whisperWorker.terminate();whisperWorker=null;}}
 }
 const status=msg=>{examMessage=msg;render();};
 const fail=msg=>{if(capture===session)voiceFailure(session,msg);};
 async function finish(){
   if(capture!==session||session.phase!=='listening')return;
   clearTimeout(session.timer);session.phase='finishing';releaseAudio();status('Whisper распознаёт латынь…');
   try{
    const size=chunks.reduce((sum,c)=>sum+c.length,0);
    if(!size)throw Error();
    const pcm=new Float32Array(size);let offset=0,energy=0;
    for(const chunk of chunks){pcm.set(chunk,offset);offset+=chunk.length;for(const value of chunk)energy+=value*value;}
    if(size<ctx.sampleRate*.18||Math.sqrt(energy/size)<.001){fail('Запись слишком тихая или короткая.');return;}
    const offline=new OfflineAudioContext(1,Math.ceil(size*16000/ctx.sampleRate),16000);
    const buffer=offline.createBuffer(1,size,ctx.sampleRate);buffer.copyToChannel(pcm,0);
    const src=offline.createBufferSource();src.buffer=buffer;src.connect(offline.destination);src.start();
    const audio=(await offline.startRendering()).getChannelData(0).slice();
    if(ended)return;
    session.deadline=setTimeout(()=>fail('Телефон не успел обработать запись.'),180000);
    whisperWorker.postMessage({type:'transcribe',audio},[audio.buffer]);
   }catch{fail('Не удалось обработать запись.');}
 }
 session.finishWhisper=finish;
 try{
   ctx=new (window.AudioContext||window.webkitAudioContext)();
   const resume=ctx.resume();resume.catch(()=>{});
   status('Готовим латинскую модель. Первая загрузка может занять несколько минут…');
   whisperWorker ||= new Worker('whisper-worker.js?v=audio2',{type:'module'});
   whisperWorker.onerror=()=>fail('Не удалось запустить Whisper. Доступно распознавание браузером.');
   whisperWorker.onmessage=async({data})=>{
     if(ended)return;
     if(data.type==='error'){fail('Не удалось обработать звук или загрузить латинскую модель.');return;}
     if(data.type==='progress'){status(data.message);return;}
     if(data.type==='result'){
       if(!data.text){fail('Whisper не разобрал слова.');return;}
       session.phase='done';closeMic();voiceSubmit(data.text);return;
     }
     if(data.type!=='ready')return;
     try{
       clearTimeout(session.timer);status('Разрешите доступ к микрофону…');
       const active=await navigator.mediaDevices.getUserMedia({audio:true});
       if(ended){active.getTracks().forEach(t=>t.stop());return;}
       stream=active;await resume;if(ended)return;
       source=ctx.createMediaStreamSource(stream);node=ctx.createScriptProcessor(4096,1,1);
       node.onaudioprocess=e=>chunks.push(e.inputBuffer.getChannelData(0).slice());
       source.connect(node);node.connect(ctx.destination);session.phase='listening';
       status('Скажите выражение на латыни и нажмите «Завершить ответ».');
       session.timer=setTimeout(finish,15000);
     }catch{fail('Не удалось открыть микрофон. Проверьте разрешение на запись.');}
   };
   session.timer=setTimeout(()=>fail('Истекло время загрузки модели.'),300000);
   whisperWorker.postMessage({type:'load'});
 }catch{fail('Этот браузер не смог запустить Whisper.');}
}