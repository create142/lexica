const marKey='lexica-marathon-v1';
let marData;
try{marData=JSON.parse(localStorage.getItem(marKey))||{};}catch{marData={};}
let marDirection=marData.direction==='lr'?'lr':'rl',marMethod=marData.method==='mic'?'mic':'choice',marInside=false,ruListener=null,ruRemote=false;
const marSlot=()=>marDirection+'-'+marMethod;
const marRun=()=>marData[marSlot()];
const marCurrent=r=>r.review?r.later[0]:r.pending[0];
function saveMar(){try{localStorage.setItem(marKey,JSON.stringify(marData));}catch{notice('Браузер не разрешил сохранить марафон.');}}
function leaveMarathon(){
  stopAudio();
  if(ruListener){const s=ruListener;ruListener=null;try{s.abort();}catch{}}
  leaveExam();
}
function createMar(){
  return {randomOrder:true,pending:shuffle(WORDS).map(w=>w.id),later:[],review:false,passed:0,helped:0,attempts:0,phase:'ask',hinted:[],opts:[],wrong:'',text:''};
}
function marOptions(r){
  const w=words.get(marCurrent(r)),field=marDirection==='rl'?'la':'ru';
  const seen=new Set([norm(w[field])]),ids=[w.id];
  for(const other of shuffle(WORDS)){const key=norm(other[field]);if(!seen.has(key)){seen.add(key);ids.push(other.id);}if(ids.length===4)break;}
  return shuffle(ids);
}
function prepareMar(r){
  leaveMarathon();stopAudio();r.phase='ask';r.wrong='';r.text='';
  if(!r.later.length)r.review=false;
  r.opts=marCurrent(r)&&marMethod==='choice'?marOptions(r):[];
  saveMar();
}
function gradeMar(ok,transcript='',id=''){
  const r=marRun();if(!marInside||!r||r.phase!=='ask')return;
  r.attempts++;r.text=transcript;r.wrong=ok?'':id;r.phase=ok?'correct':'ask';
  examMessage=ok?'Верно.':'Пока неверно. Попробуйте ещё раз.';
  saveMar();render();
}
function moveMar(r,skip){
  const queue=r.review?r.later:r.pending;
  const id=queue.shift();if(!id)return;
  if(skip){r.later.push(id);if(r.review&&r.later.length===1)r.review=false;}
  else if(r.hinted.includes(id))r.helped++;
  else r.passed++;
  prepareMar(r);
}
const ruClean=s=>s.toLowerCase().replace(/ё/g,'е').replace(/[^а-яa-z0-9]+/g,' ').trim();
const ruExtras={
  3:['право','права'],8:['право народов','перегринское право'],13:['императивные нормы права','принудительное право'],
  14:['писаное и неписаное право'],15:['правосудие','справедливость'],17:['юриспруденция','правоведение'],
  20:['свод гражданского права','кодекс юстиниана'],34:['закон','законы'],43:['уменьшение правоспособности'],
  47:['отец семейства','домовладыка'],73:['бремя доказательства'],89:['биография','жизнеописание','резюме'],
  100:['предъяви тело'],106:['договоры должны соблюдаться'],113:['не дважды за одно и то же'],133:['кворум']
};
function matchesRussian(w,said){
  const variants=[w.ru,...w.ru.split(/[;:]/),...(ruExtras[w.id]||[])];
  const text=ruClean(said);
  return !!text&&variants.some(v=>ruClean(v)===text);
}
async function russianMic(){
  const R=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!R){examMessage='В этом браузере нет распознавания русской речи. Можно открыть марафон в другом браузере или выбрать варианты ответа.';render();return;}
  if(ruListener)return;
  const rec=new R();ruListener=rec;rec.lang='ru-RU';rec.maxAlternatives=3;rec.interimResults=false;
  if(!ruRemote){
    let available=false;
    try{available='processLocally' in rec&&await R.available?.({langs:['ru-RU'],processLocally:true})==='available';}catch{}
    if(ruListener!==rec)return;
    if(!available){ruListener=null;examMessage='Локальный русский голосовой модуль недоступен. Можно разрешить распознавание браузером: запись может обрабатываться его онлайн-сервисом.';render();return;}
    rec.processLocally=true;
  }
  rec.onresult=e=>{
    if(ruListener!==rec)return;
    const alts=Array.from(e.results[e.resultIndex]||[],x=>x.transcript);
    const word=words.get(marCurrent(marRun()));
    const found=alts.find(t=>matchesRussian(word,t));
    ruListener=null;rec.abort();gradeMar(!!found,found||alts[0]||'');
  };
  rec.onerror=e=>{if(ruListener!==rec)return;ruListener=null;examMessage=({'not-allowed':'Разрешите микрофон для этого сайта.','network':'Распознавание недоступно. Проверьте соединение и повторите.','no-speech':'Речь не услышана. Попробуйте ещё раз.'})[e.error]||'Браузер не смог распознать речь. Попробуйте ещё раз.';render();};
  rec.onend=()=>{if(ruListener===rec){ruListener=null;examMessage='Ответ не распознан. Можно повторить.';render();}};
  try{rec.start();examMessage='Скажите перевод по-русски.';}catch{ruListener=null;examMessage='Не удалось включить распознавание.';}render();
}
function marPick(label,action,value,selected){return button(label,action,value,'chip '+(selected?'sel':''));}
function marathonPage(){
  const r=marRun(),title=head('Марафон','Все 89 выражений в случайном порядке. У каждого из четырёх форматов свой прогресс.')+'<p class="examnote"><strong>Ударение не проверяется.</strong> При голосовом ответе оценивается выражение целиком.</p>';
  const latin=marDirection==='rl',voice=marMethod==='mic';
  if(!marInside||!r){
    const progress=r?r.passed+r.helped:0;
    return title+`<article class="examcard"><h2>Настройте марафон</h2><p>Направление перевода</p><div class="chips">${marPick('Русский → латынь','mar-dir','rl',latin)}${marPick('Латынь → русский','mar-dir','lr',!latin)}</div><p>Способ ответа</p><div class="chips">${marPick('Варианты ответа','mar-method','choice',!voice)}${marPick('Микрофон','mar-method','mic',voice)}</div><p>Пройдено: ${progress} из ${WORDS.length}${r?.later.length?' · Отложено: '+r.later.length:''}</p>${button(r?'Открыть марафон':'Начать марафон','mar-open','','primary','layers')}</article>`;
  }
  const done=r.passed+r.helped;
  const top=`<article class="examcard"><div class="line"><strong>${latin?'Русский → латынь':'Латынь → русский'}</strong>${button('Форматы','mar-menu','','chip')}</div><p>Пройдено ${done} из ${WORDS.length} · Отложено: ${r.later.length}</p>${meter(done,WORDS.length)}`;
  const id=marCurrent(r);
  if(!id)return title+top+(r.later.length?`<h2>Остались отложенные выражения</h2>${button('Вернуться к пропущенным · '+r.later.length,'mar-review','','primary')}`:`<h2>Марафон завершён</h2><p>Самостоятельно — ${r.passed}. С подсказкой — ${r.helped}.</p>${button('Пройти заново','mar-reset','','primary')}`)+'</article>';
  const w=words.get(id),target=latin?'la':'ru';
  let panel='';
  if(r.phase==='correct'||r.phase==='shown'){
    panel=`<section class="feedback ${r.phase==='correct'?'success':''}"><strong>${r.phase==='correct'?'Верно':'Правильный перевод'}</strong><p>${esc(w[target])}</p>${latin?button('Послушать','listen',id,'linebutton','sound'):''}</section>${button('Дальше','mar-next','','primary wide')}`;
  }else{
    if(!voice)panel='<div class="optlist">'+r.opts.map((v,i)=>`<button class="option ${v===r.wrong?'bad':''}" data-act="mar-answer" data-val="${v}"><span class="tag">${'АБВГ'[i]}</span>${esc(words.get(v)[target])}</button>`).join('')+'</div>';
    else{
      const busy=capture||ruListener;
      panel=`<div class="actions">${busy?button('Завершить запись','mar-stop','','primary','mic'):button('Записать ответ','mar-mic','','primary','mic')}${busy?button('Отменить','mar-cancel'):''}</div>`;
      if(!latin&&!ruRemote&&examMessage.includes('онлайн-сервисом'))panel+=button('Разрешить распознавание браузером','mar-remote');
    }
    panel+=`<p role="status">${esc(examMessage||((r.wrong||r.text)?'Попробуйте ещё раз.':''))}${r.text?' Распознано: '+esc(r.text):''}</p><div class="actions">${button('Не знаю · показать ответ','mar-hint')}${button('Пропустить','mar-skip')}</div>`;
  }
  if(r.phase==='ask'&&!r.review&&r.later.length)panel+=button('К пропущенным · '+r.later.length,'mar-review','','linebutton');
  if(r.phase==='ask'&&r.review&&r.pending.length)panel+=button('К основному списку','mar-main','','linebutton');
  const note=voice?(latin?'Латинский ответ сравнивается с записями на устройстве.':'Произнесите перевод из словаря. Проверяется распознанный текст. Произвольные пересказы могут не совпасть с формулировкой карточки.'):'';
  return title+top+`<div class="meta topgap">${r.review?'Отложенное выражение':'Выражение'} · № ${esc(w.refs.join(', '))}</div><h2>${esc(w[latin?'ru':'la'])}</h2>${panel}</article><p class="examnote">${note}</p>`;
}
function marathonAction(a,v){
  let r=marRun();
  switch(a){
    case 'mar-menu':leaveMarathon();marInside=false;break;
    case 'mar-dir':marDirection=marData.direction=v;saveMar();break;
    case 'mar-method':marMethod=marData.method=v;saveMar();break;
    case 'mar-open':case 'mar-reset':
      marInside=true;
      if(r&&!r.randomOrder){
        // Keep the current card and shuffle only the unseen part of a legacy run.
        const keep=r.review?0:1;
        r.pending=r.pending.slice(0,keep).concat(shuffle(r.pending.slice(keep)));
        r.randomOrder=true;saveMar();
      }
      if(!r||a==='mar-reset'){r=marData[marSlot()]=createMar();prepareMar(r);}
      break;
    case 'mar-answer':gradeMar(v===marCurrent(r),'',v);return;
    case 'mar-next':moveMar(r,false);break;
    case 'mar-skip':moveMar(r,true);break;
    case 'mar-review':case 'mar-main':r.review=a==='mar-review';prepareMar(r);break;
    case 'mar-hint':
      leaveMarathon();r.phase='shown';if(!r.hinted.includes(marCurrent(r)))r.hinted.push(marCurrent(r));saveMar();break;
    case 'mar-remote':ruRemote=true;russianMic();return;
    case 'mar-mic':
      if(marDirection==='lr')russianMic();else recordLatin(id=>gradeMar(id===marCurrent(r),words.get(id)?.la||''));return;
    case 'mar-stop':if(ruListener){try{ruListener.stop();}catch{}}else checkRecording();return;
    case 'mar-cancel':leaveMarathon();break;
  }
  render();
}
window.addEventListener('pagehide',leaveMarathon);
