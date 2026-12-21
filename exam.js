const examKey='lexica-oral-exam-1';
let ticket;
try{ticket=JSON.parse(localStorage.getItem(examKey));}catch{ticket=null;}

function storeTicket(){try{localStorage.setItem(examKey,JSON.stringify(ticket));}catch{}}
if(ticket?.deck.includes('89')){
  const i=ticket.deck.indexOf('89');
  ticket.deck.splice(i,1);
  ticket.deck.push(WORDS.find(w=>!ticket.deck.includes(w.id)).id);
  if(i<ticket.answers.length){
    const removed=ticket.answers.splice(i,1)[0];
    if(i===ticket.answers.length)ticket.feedback=false;
    if(!removed.right)ticket.total=Math.max(5,ticket.total-1);
    if(ticket.answers.filter(a=>a.right).length<5)ticket.status='active';
  }
  storeTicket();
}
if(ticket?.deck.some(id=>!WORDS.some(w=>w.id===id))){
  ticket.deck=ticket.deck.map(id=>WORDS.some(w=>w.id===id+'.1')?id+'.1':id);
  storeTicket();
}
function newTicket(){
  stopAudio();closeMic();examMessage='';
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
function submitExam(id,text=''){
  scoreExam(ticket,id);ticket.answers[ticket.answers.length-1].text=text;examMessage='';storeTicket();render();
}
function leaveExam(){closeMic();examMessage='';}
const examRules='Проверяется выражение целиком. Ударение не оценивается. Латынь можно произнести по русской транскрипции. Если браузер не вернул текст, вопрос остаётся открытым.';
function examPage(){
  if(!ticket)return head('Устный зачёт','Переведите выражения с русского на латынь вслух.')+
    '<article class="examcard"><div class="meta">Правила зачёта</div><h2>Билет из пяти выражений</h2><p>На экране появится одно случайное выражение. Нажмите на микрофон, произнесите перевод и сделайте паузу. Для сдачи нужны пять верных ответов.</p><p>За каждую ошибку к билету добавляется новое выражение. Предел — 15 вопросов. Если за 15 вопросов не набрать пять верных ответов, результат — «Не сдал».</p>'+button('Вытянуть билет','exam-start','','primary','layers')+'</article><p class="examnote">'+examRules+'</p>';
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
      ${a.text?`<p>Ваш ответ: ${esc(a.text)}</p>`:other&&!a.right?`<p>Распознано: ${esc(other.la)}</p>`:''}<p>Правильный ответ: <b lang="la">${esc(w.la)}</b></p><p>Как читать · ${esc(w.say)}</p>${button('Послушать ответ','listen',w.id,'linebutton','sound')}
      ${!a.right&&ticket.status==='active'?(index+1-correct<=10?'<p>В билет добавлено одно новое выражение.</p>':'<p>В билете уже 15 вопросов.</p>'):''}</section>${button(ticket.status==='active'?'Следующий вопрос':'Показать результат','exam-next','','primary wide')}`;
  }else{
    body=voiceControls()+(!capture&&!pendingVoice?button('Не знаю','exam-skip'):'');
  }
  return head('Устный зачёт')+`<article class="examcard"><div class="line"><strong>Вопрос ${index+1} из ${total}</strong><span>Верно: ${correct} / 5</span></div>${meter(correct,5)}<div class="meta topgap">№ ${w.id} · Скажите на латыни</div><h2>${esc(w.ru)}</h2>${body}<div class="topgap">${button('Начать зачёт заново','exam-reset','','secondary')}</div></article><p class="examnote">${examRules}</p>`;
}
window.addEventListener('pagehide',leaveExam);
