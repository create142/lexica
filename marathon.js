const marKey='lexica-marathon-v1';
let marData;
try{marData=JSON.parse(localStorage.getItem(marKey))||{};}catch{marData={};}
let marDirection=marData.direction==='lr'?'lr':'rl',marMethod=['mic','type'].includes(marData.method)?marData.method:'choice',marInside=false;
const marSlot=()=>marDirection+'-'+marMethod;
const marRun=()=>marData[marSlot()];
const marCurrent=r=>r.review?r.later[0]:r.pending[0];
function saveMar(){try{localStorage.setItem(marKey,JSON.stringify(marData));}catch{notice('Браузер не разрешил сохранить марафон.');}}
let marClock=null;
function marTime(ms){
  const seconds=Math.floor(ms/1000);
  return [Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60]
    .map(x=>String(x).padStart(2,'0')).join(':');
}
function marTick(){
  if(!marClock)return;
  const now=performance.now(), r=marClock.run;
  r.elapsed+=now-marClock.since;
  marClock.since=now;
  const timer=$('mar-time');
  if(timer)timer.textContent=marTime(r.elapsed);
  if(now-marClock.saved>=5000){marClock.saved=now;saveMar();}
}
function marPause(){
  if(!marClock)return;
  clearInterval(marClock.interval);
  marTick();marClock=null;saveMar();
}
function marResume(){
  const r=marRun();
  if(screen!=='marathon'||document.hidden||!marInside||!r||!marCurrent(r)||marClock)return;
  if(r.elapsed==null){r.elapsed=0;r.partial=true;}
  const now=performance.now();
  marClock={run:r,since:now,saved:now,interval:setInterval(marTick,1000)};
}
document.addEventListener('visibilitychange',()=>document.hidden?marPause():marResume());
window.addEventListener('pageshow',marResume);
function leaveMarathon(){
  marPause();
  stopAudio();
  leaveExam();
}
function createMar(){
  return {elapsed:0,randomOrder:true,pending:shuffle(WORDS).map(w=>w.id),later:[],review:false,passed:0,helped:0,attempts:0,phase:'ask',hinted:[],opts:[],wrong:'',text:''};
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
  if(!r.pending.length&&!r.later.length&&r.elapsed!=null){
    marData.times=marData.times||{};
    marData.times[marSlot()]={ms:r.elapsed,partial:!!r.partial};
    saveMar();
  }
}
const ruClean=s=>s.toLowerCase().replace(/ё/g,'е').replace(/[^а-яa-z0-9]+/g,' ').trim();
const ruExtras={
  8:['право народов','перегринское право'],13:['императивные нормы права','принудительное право'],
  15:['правосудие','справедливость'],17:['юриспруденция','правоведение'],
  20:['свод гражданского права','кодекс юстиниана'],43:['уменьшение правоспособности'],
  47:['отец семейства','домовладыка'],73:['бремя доказательства'],
  100:['предъяви тело'],106:['договоры должны соблюдаться'],113:['не дважды за одно и то же'],133:['кворум']
};
function russianForms(w){
  return [w.ru,...w.ru.split(/[;:]/),...(ruExtras[w.id]||[])];
}
function matchesRussian(w,said){
  const variants=russianForms(w);
  const text=ruClean(said);
  return !!text&&variants.some(v=>ruClean(v)===text);
}
function migrateMarathons(){
  let changed=false;
  for(const [key,r] of Object.entries(marData)){
    if(!r?.pending||!r.later)continue;
    const current=marCurrent(r);
    const size=r.passed+r.helped+r.pending.length+r.later.length;
    if(size===89){
      if(!r.pending.includes('89')&&!r.later.includes('89')){
        if(r.hinted.includes('89'))r.helped--;else r.passed--;
      }
      for(const prop of ['pending','later','hinted'])r[prop]=r[prop].filter(id=>id!=='89');
      if(!r.later.length)r.review=false;
      if(current!==marCurrent(r)){
        r.phase='ask';r.wrong='';r.text='';r.opts=[];
      }
      changed=true;
    }
    if(size<WORDS.length){
      // A completed pair counted as one. Keep that credit and add its second card.
      const parents=[...new Set(WORDS.filter(w=>w.id.includes('.')).map(w=>w.id.split('.')[0]))];
      const extra=[];
      for(const id of parents){
        const queue=r.later.includes(id)?r.later:r.pending;
        const pos=queue.indexOf(id);
        if(pos!==-1)queue[pos]=id+'.1';
        if(r.hinted.includes(id))r.hinted[r.hinted.indexOf(id)]=id+'.1';
        extra.push(id+'.2');
      }
      for(const id of shuffle(extra)){
        const start=r.pending.length?1:0;
        r.pending.splice(start+Math.floor(Math.random()*(r.pending.length+1-start)),0,id);
      }
      if(current!==marCurrent(r)){r.phase='ask';r.wrong='';r.text='';r.opts=[];}
      changed=true;
    }
    if(key.endsWith('-choice')&&marCurrent(r)&&(!r.opts.length||r.opts.some(id=>!words.has(id)))){
      const saved=marDirection;
      marDirection=key.slice(0,2);
      r.opts=marOptions(r);marDirection=saved;changed=true;
    }
  }
  if(changed)saveMar();
}
document.addEventListener('submit',e=>{
  if(e.target.id!=='mar-form')return;
  e.preventDefault();
  const r=marRun(),input=$('mar-input'),value=input.value.trim();
  if(!value||screen!=='marathon'||!marInside||marMethod!=='type'||r?.phase!=='ask')return;
  const ok=customMatches(words.get(marCurrent(r)),value,marDirection==='rl');
  gradeMar(ok,value);
  if(!ok){$('mar-input').focus();$('mar-input').select();}
});
function marPick(label,action,value,selected){return button(label,action,value,'chip '+(selected?'sel':''));}
function marathonPage(){
  marResume();
  const last=marData.times?.[marSlot()];
  const r=marRun(),title=head('Марафон','Все '+WORDS.length+' выражений в случайном порядке. У каждого из шести форматов свой прогресс.')+'<p class="examnote"><strong>Ударение не проверяется.</strong> При голосовом ответе оценивается выражение целиком.</p>';
  const restart=button('Начать марафон заново','mar-reset','','secondary');
  const latin=marDirection==='rl',voice=marMethod==='mic',typed=marMethod==='type';
  if(!marInside||!r){
    const progress=r?r.passed+r.helped:0;
    return title+`<article class="examcard"><h2>Настройте марафон</h2><p>Направление перевода</p><div class="chips">${marPick('Русский → латынь','mar-dir','rl',latin)}${marPick('Латынь → русский','mar-dir','lr',!latin)}</div><p>Способ ответа</p><div class="chips">${marPick('Варианты ответа','mar-method','choice',marMethod==='choice')}${marPick('Микрофон','mar-method','mic',voice)}${marPick('Письменно','mar-method','type',typed)}</div><p>Пройдено: ${progress} из ${WORDS.length}${r?.later.length?' · Отложено: '+r.later.length:''}</p>${last?'<p>Последний результат'+(last.partial?' (с обновления)':'')+' · <strong>'+marTime(last.ms)+'</strong></p>':''}${button(r?'Открыть марафон':'Начать марафон','mar-open','','primary','layers')}${r?restart:''}</article>`;
  }
  const done=r.passed+r.helped;
  const top=`<article class="examcard"><div class="line"><strong>${latin?'Русский → латынь':'Латынь → русский'}</strong>${button('Форматы','mar-menu','','chip')}</div><p>Пройдено ${done} из ${WORDS.length} · Отложено: ${r.later.length}</p>${meter(done,WORDS.length)}${r.elapsed==null?'':'<p class="line"><span>'+(done===WORDS.length?'Итоговое время':'Время')+(r.partial?' с обновления':'')+'</span><strong role="timer" style="font-variant-numeric:tabular-nums" id="mar-time">'+marTime(r.elapsed)+'</strong></p>'}`;
  const id=marCurrent(r);
  if(!id)return title+top+(r.later.length?`<h2>Остались отложенные выражения</h2>${button('Вернуться к пропущенным · '+r.later.length,'mar-review','','primary')}${restart}`:`<h2>Марафон завершён</h2><p>Самостоятельно — ${r.passed}. С подсказкой — ${r.helped}.</p>${button('Пройти заново','mar-reset','','primary')}`)+'</article>';
  const w=words.get(id),target=latin?'la':'ru';
  let panel='';
  if(r.phase==='correct'||r.phase==='shown'){
    panel=`<section class="feedback ${r.phase==='correct'?'success':''}"><strong>${r.phase==='correct'?'Верно':'Правильный перевод'}</strong><p>${esc(w[target])}</p>${(voice||typed)&&r.phase==='correct'&&r.text?'<p>Ваш ответ: '+esc(r.text)+'</p>':''}${latin?button('Послушать','listen',id,'linebutton','sound'):''}</section>${button('Дальше','mar-next','','primary wide')}`;
  }else{
    if(typed)panel=`<form id="mar-form">
      <label for="mar-input"><strong>Ваш ответ</strong></label>
      <input class="search" id="mar-input" type="text" value="${esc(r.text||'')}" maxlength="400" required autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="done" style="width:100%;font-size:16px">
      <p class="audio-note">${latin?'Пишите на латыни или русскими буквами, как слышится. Ударения можно пропустить.':'Введите перевод по-русски. Подойдут и знакомые варианты перевода.'}</p>
      <button class="primary wide" type="submit">Проверить</button></form>`;
    else if(!voice)panel='<div class="optlist">'+r.opts.map((v,i)=>`<button class="option ${v===r.wrong?'bad':''}" data-act="mar-answer" data-val="${v}"><span class="tag">${'АБВГ'[i]}</span>${esc(words.get(v)[target])}</button>`).join('')+'</div>';
    else{
      panel=voiceControls();
    }
    panel+=`<p role="status">${esc((voice?'':examMessage)||((r.wrong||r.text)?'Попробуйте ещё раз.':''))}${voice&&r.text?' Распознано: '+esc(r.text):''}</p><div class="actions">${button('Не знаю · показать ответ','mar-hint')}${button('Пропустить','mar-skip')}</div>`;
  }
  if(r.phase==='ask'&&!r.review&&r.later.length)panel+=button('К пропущенным · '+r.later.length,'mar-review','','linebutton');
  if(r.phase==='ask'&&r.review&&r.pending.length)panel+=button('К основному списку','mar-main','','linebutton');
  const note=voice?(latin?'Можно произнести латынь по русской транскрипции. Проверяется распознанный текст.':'Произнесите перевод из словаря. Проверяется распознанный текст. Произвольные пересказы могут не совпасть с формулировкой карточки.'):'';
  return title+top+`<div class="meta topgap">${r.review?'Отложенное выражение':'Выражение'} · № ${esc(w.refs.join(', '))}</div><h2>${esc(w[latin?'ru':'la'])}</h2>${panel}<div class="topgap">${restart}</div></article><p class="examnote">${note}</p>`;
}
function marathonAction(a,v){
  let r=marRun();
  switch(a){
    case 'mar-menu':leaveMarathon();marInside=false;break;
    case 'mar-dir':marDirection=marData.direction=v;saveMar();break;
    case 'mar-method':marMethod=marData.method=v;saveMar();break;
    case 'mar-open':case 'mar-reset':
      if(a==='mar-reset' && !window.confirm('Начать этот формат марафона заново? Пройденные и отложенные выражения этого формата будут сброшены.'))return;
      marPause();marInside=true;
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
  }
  render();
}
window.addEventListener('pagehide',leaveMarathon);
