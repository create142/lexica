const examKey='lexica-oral-exam-1';
let ticket;
try{ticket=JSON.parse(localStorage.getItem(examKey));}catch{ticket=null;}
let capture=null, examMessage='';
function storeTicket(){try{localStorage.setItem(examKey,JSON.stringify(ticket));}catch{}}
function newTicket(){
  closeMic();examMessage='';
  const deck=shuffle(WORDS).slice(0,15).map(w=>w.id);
  ticket={deck,total:5,answers:[],feedback:false,status:'active'};
  storeTicket();render();
}
function scoreExam(t,id){
  const n=t.answers.length;
  if(t.status!=='active'||t.feedback)return;
  const right=id===t.deck[n];t.answers.push({right,id});
  if(!right&&t.total<15)t.total++;
  if(t.answers.filter(a=>a.right).length===5)t.status='passed';
  else if(t.answers.length===15)t.status='failed';
  t.feedback=true;
}
function submitExam(id){
  scoreExam(ticket,id);examMessage='';storeTicket();render();
}
function closeMic(){
  const c=capture;capture=null;
  if(!c)return;
  clearTimeout(c.timer);
  if(c.node){c.node.onaudioprocess=null;c.node.disconnect();}
  c.stream?.getTracks().forEach(t=>t.stop());
  if(c.ctx&&c.ctx.state!=='closed')c.ctx.close().catch(()=>{});
}
function leaveExam(){closeMic();examMessage='';}
function recordExam(){
  if(ticket?.status!=='active'||ticket.feedback)return;
  return recordLatin(submitExam);
}
async function recordLatin(onAnswer){
  if(capture)return;
  stopAudio();examMessage='';
  if(!navigator.mediaDevices?.getUserMedia||!(window.AudioContext||window.webkitAudioContext)){
    examMessage='Микрофон недоступен. Откройте сайт по HTTPS в браузере с поддержкой записи звука.';render();return;
  }
  const c={phase:'request',chunks:[],onAnswer};capture=c;render();
  try{
    c.ctx=new (window.AudioContext||window.webkitAudioContext)();
    const resumed=c.ctx.resume();
    resumed.catch(()=>{});
    const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true},video:false});
    if(capture!==c){stream.getTracks().forEach(t=>t.stop());return;}
    c.stream=stream;await resumed;if(capture!==c)return;
    const source=c.ctx.createMediaStreamSource(stream),node=c.ctx.createScriptProcessor(2048,1,1);
    c.node=node;c.source=source;
    node.onaudioprocess=e=>{if(capture===c)c.chunks.push(new Float32Array(e.inputBuffer.getChannelData(0)));};
    source.connect(node);node.connect(c.ctx.destination);c.phase='record';
    c.timer=setTimeout(checkRecording,15000);render();
  }catch(e){
    if(capture!==c)return;
    closeMic();examMessage=e.name==='NotAllowedError'?'Разрешите доступ к микрофону в настройках сайта и попробуйте ещё раз.':'Не удалось включить микрофон. Проверьте устройство и попробуйте ещё раз.';render();
  }
}
function checkRecording(){
  const c=capture;if(c?.phase!=='record')return;
  const rate=c.ctx.sampleRate;
  const pcm=new Float32Array(c.chunks.reduce((s,x)=>s+x.length,0));
  let offset=0;for(const x of c.chunks){pcm.set(x,offset);offset+=x.length;}
  closeMic();
  const id=SpeechMatch.identify(SpeechMatch.features(pcm,rate),voiceRefs);
  if(id)c.onAnswer(id);
  else{examMessage='Не удалось уверенно разобрать ответ. Повторите ближе к микрофону. Попытка не засчитана.';render();}
}
const examRules='Проверяется выражение целиком по звучанию. Ударение и отдельные звуки не оцениваются. Сайт сравнивает ответ с записями словаря прямо на устройстве. При неуверенном распознавании можно повторить без штрафа.';
function examPage(){
  if(!ticket)return head('Устный зачёт','Переведите выражения с русского на латынь вслух.')+
    '<article class="examcard"><div class="meta">Правила зачёта</div><h2>Билет из пяти выражений</h2><p>На экране появится одно случайное выражение. Нажмите на микрофон, произнесите перевод и завершите запись. Для сдачи нужны пять верных ответов.</p><p>За каждую ошибку к билету добавляется новое выражение. Предел — 15 вопросов. Если за 15 вопросов не набрать пять верных ответов, результат — «Не сдал».</p>'+button('Вытянуть билет','exam-start','','primary','layers')+'</article><p class="examnote">'+examRules+'</p>';
  const total=ticket.total,n=ticket.answers.length,correct=ticket.answers.filter(a=>a.right).length;
  const index=ticket.feedback?n-1:n,w=words.get(ticket.deck[index]);
  if(ticket.status!=='active'&&!ticket.feedback){
    const passed=ticket.status==='passed';
    return head('Устный зачёт')+`<article class="examcard"><div class="meta">Результат зачёта</div><h2>${passed?'Сдал':'Не сдал'}</h2><p>Верных ответов — ${correct} из 5 необходимых. Всего ответов — ${n}, ошибок — ${n-correct}.</p>${button('Новый билет','exam-start','','primary','layers')}</article>`+
      (n>correct?'<h2 class="topgap">Что повторить</h2>'+ticket.answers.flatMap((a,i)=>a.right?[]:[smallWord(words.get(ticket.deck[i]))]).join(''):'');
  }
  let body='';
  if(ticket.feedback){
    const a=ticket.answers[index],other=words.get(a.id);
    body=`<section class="feedback ${a.right?'success':'error'}" role="status"><strong>${a.right?'Верно':'Неверно'}</strong>
      ${other&&!a.right?`<p>Распознано: ${esc(other.la)}</p>`:''}<p>Правильный ответ: <b lang="la">${esc(w.la)}</b></p><p>Как читать · ${esc(w.say)}</p>${button('Послушать ответ','listen',w.id,'linebutton','sound')}
      ${!a.right&&ticket.status==='active'?(index+1-correct<=10?'<p>В билет добавлено одно новое выражение.</p>':'<p>В билете уже 15 вопросов.</p>'):''}</section>${button(ticket.status==='active'?'Следующий вопрос':'Показать результат','exam-next','','primary wide')}`;
  }else{
    const recording=capture?.phase==='record';
    body=`<div class="actions"><button class="primary" data-act="${recording?'exam-stop':'exam-mic'}" ${capture&&!recording?'disabled':''}>${ico('mic')}${recording?'Завершить запись':capture?'Включаем микрофон…':'Записать ответ'}</button>
    ${!capture?button('Не знаю','exam-skip'):button('Отменить запись','exam-cancel')}</div><p role="status">${esc(examMessage||(recording?'Идёт запись. Произнесите выражение на латыни.':'Нажмите на микрофон, когда будете готовы.'))}</p>`;
  }
  return head('Устный зачёт')+`<article class="examcard"><div class="line"><strong>Вопрос ${index+1} из ${total}</strong><span>Верно: ${correct} / 5</span></div>${meter(correct,5)}<div class="meta topgap">Скажите на латыни</div><h2>${esc(w.ru)}</h2>${body}</article><p class="examnote">${examRules}</p>`;
}
window.addEventListener('pagehide',leaveExam);
