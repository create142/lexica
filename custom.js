// Custom practice. Only selected entries become prompts.
const customKey='lexica-custom-1';
let customPrefs={};
try{customPrefs=JSON.parse(localStorage.getItem(customKey))||{};}catch{}
const customIds=new Set(WORDS.filter(w=>Array.isArray(customPrefs.ids)&&(customPrefs.ids.includes(w.id)||customPrefs.ids.includes(w.id.split(".")[0]))).map(w=>w.id));
let customMode=['mic','type'].includes(customPrefs.mode)?customPrefs.mode:'choice';
let customLatin=customPrefs.latin!==false, customRun=null, customQuery='', customNative=null;
function saveCustom(){
  try{localStorage.setItem(customKey,JSON.stringify({ids:[...customIds],latin:customLatin,mode:customMode}));}catch{}
}
const customAliases={
  1:'традиции предков|обычай предков',2:'римский сенат и народ',4:'суд знает закон|право известно суду',
  5:'право это искусство добра и справедливости',6:'природное право',7:'римское гражданское право',8:'международное право',
  9:'право преторов',13:'обязательные нормы права|императивные нормы',16:'судопроизводство',
  18:'убеждение в юридической обязательности нормы|убежденность в обязательности правовой нормы',
  19:'правовая фикция',20:'свод римского гражданского права',22:'нарушение права',24:'в праве|первая стадия судебного процесса',
  25:'в суде|вторая стадия судебного процесса',26:'по праву|юридически|законно',27:'по факту|на деле|фактически',
  30:'по должности|в силу должности|по служебной обязанности',31:'по добру и справедливости',33:'согласно закону',
  35:'закон суров но это закон|закон суров но он закон|суров закон но закон',
  '36.2':'закон обратной силы не имеет|закон не действует задним числом',
  37:'позднейший закон отменяет предыдущий|поздний закон отменяет ранний|более поздний закон отменяет более ранний',
  38:'специальный закон отменяет общий|специальная норма отменяет общую',
  39:'с точки зрения будущего закона|с точки зрения закона подлежащего изданию',40:'с точки зрения действующего закона|с точки зрения изданного закона',
  41:'обход закона',42:'нежелательная персона|лицо не пользующееся доверием',43:'ограничение правоспособности',
  47:'глава семьи',48:'власть отца',50:'самостоятельное лицо',57:'фактическое владение вещью',58:'намерение владеть вещью',
  59:'виндикация|виндикационный иск',60:'иск к вещи',61:'иск к лицу',62:'пока обстоятельства не изменились|при неизменных обстоятельствах',
  63:'сохранение существующего положения',68:'злонамеренность',70:'вина при выборе',71:'тяжелая вина|грубая вина',
  73:'обязанность доказывания|бремя доказательств',74:'восстановление первоначального положения|возврат в первоначальное состояние',
  75:'поворот к худшему|ухудшение положения',78:'до опыта|доопытно|заранее',80:'в ином месте',81:'родной вуз|родной университет',
  82:'другое я|мое второе я',83:'по доброй совести',84:'по злой совести',86:'верю|убеждения|жизненные принципы',
  87:'запрещаю|запрет|вето',88:'кому выгодно|кому на пользу|кому это выгодно|кому это на пользу',
  90:'запомни|обрати особое внимание|возьми на заметку','101.2':'сомнения в пользу обвиняемого|при сомнении в пользу обвиняемого',
  102:'пойман с поличным',104:'способ жизни',106:'договоры надо соблюдать|договоры нужно соблюдать|договоры следует соблюдать|договоры должны исполняться',
  109:'в отношении всех|против всех',113:'нельзя дважды за одно и то же|не дважды за одно',
  115:'дело решено',117:'дело рассматривается судом|на рассмотрении в суде',124:'повод для войны',
  128:'пусть будет выслушана другая сторона|да будет выслушана и другая сторона',129:'после события|после факта|постфактум',
  130:'послесловие|постскриптум',131:'для формы|для вида',132:'плюсы и минусы',138:'за рамками полномочий|за пределами компетенции',
  139:'форс мажор|обстоятельства непреодолимой силы'
};
function customClean(s){
  return s.toLowerCase().replace(/ё/g,'е').replace(/[\u0300-\u036f]/g,'').replace(/[^а-яйa-z0-9]+/g,' ').trim();
}
// Normalize both the user's spelling and the dictionary reading, only for Latin targets.
function customAnswerKey(s,latin){
  if(!latin)return customClean(s);
  return customClean(s.normalize('NFC').replace(/[À-ž]/g,c=>c.normalize('NFD')))
    .replace(/э/g,'е');
}
const customFormCache=[new WeakMap(),new WeakMap()];
function customForms(w,latin){
  const cache=customFormCache[latin?1:0];
  if(cache.has(w))return cache.get(w);
  const forms=latin?latinForms(w):
    [...russianForms(w),...(customAliases[w.id]||'').split('|')];
  const result=[...new Set(forms.flatMap(x=>[x,x.replace(/\([^)]*\)/g,' ')]).map(x=>customAnswerKey(x,latin)).filter(Boolean))];
  cache.set(w,result);
  return result;
}
function customMatches(w,text,latin){
  const input=customAnswerKey(text,latin);
  if(!input||input.length>400)return false;
  const forms=customForms(w,latin);
  if(forms.includes(input))return true;
  if(WORDS.some(other=>other!==w&&customForms(other,latin).includes(input)))return false;
  // Preserve word order and negation. Permit one small spelling error in a long word.
  const parts=input.split(' ');
  return forms.some(form=>{
    const tokens=form.split(' ');
    let mistakes=0;
    return tokens.length===parts.length&&tokens.every((t,i)=>{
      const p=parts[i];
      if(t===p)return true;
      return ++mistakes===1&&Math.min(t.length,p.length)>=5&&t[0]===p[0]&&
        t.startsWith('не')===p.startsWith('не')&&edits(t,p)===1;
    });
  });
}
function customFiltered(){
  const q=norm(customQuery.trim());
  return WORDS.filter(w=>!q||w.refs.includes(q)||w.id.split(".")[0]===q||searchIndex.get(w.id).includes(q));
}
function customList(){
  return customFiltered().map(w=>'<label class="ct-item"><input type="checkbox" value="'+w.id+'" '+(customIds.has(w.id)?'checked':'')+'><span><b>№ '+w.refs.join(', ')+' · '+esc(hideDictionaryLatin?w.ru:w.la)+'</b>'+(hideDictionaryLatin?'':'<small>'+esc(w.ru)+'</small>')+'</span></label>').join('')||'<p>Ничего не найдено</p>';
}
function customCount(){
  $('ct-start').disabled=!customIds.size;
  $('ct-start').textContent='Начать тест · '+customIds.size;
  $('ct-count').textContent='Выбрано '+customIds.size+' из '+WORDS.length;
  saveCustom();
}
function customSetup(){
  const pick=(title,key,options,value)=>'<fieldset class="ct-pick"><legend>'+title+'</legend>'+options.map(([id,label])=>'<label><input type="radio" name="'+key+'" value="'+id+'" '+(value===id?'checked':'')+'>'+label+'</label>').join('')+'</fieldset>';
  return head('Свой тест','Отметьте выражения для тренировки. Вопросы появятся в случайном порядке.')+
  '<article class="examcard ct">'+pick('Направление','ct-dir',[['rl','Русский → латынь'],['lr','Латынь → русский']],customLatin?'rl':'lr')+
  pick('Как отвечать','ct-mode',[['choice','Варианты'],['mic','Голосом'],['type','Письменно']],customMode)+
  '<input type="search" class="search" aria-label="Поиск выражений" id="ct-search" placeholder="Номер, выражение или перевод" value="'+esc(customQuery)+'">'+
  '<div class="actions">'+button('Выбрать найденные','ct-all','','chip')+button('Очистить всё','ct-clear','','chip')+'</div><div class="ct-list" id="ct-list">'+customList()+'</div>'+
  '<p id="ct-count" aria-live="polite">Выбрано '+customIds.size+' из '+WORDS.length+'</p><button id="ct-start" class="primary wide" data-act="ct-start" '+(customIds.size?'':'disabled')+'>Начать тест · '+customIds.size+'</button></article>';
}
document.addEventListener('input',e=>{
  if(e.target.id==='ct-search'){customQuery=e.target.value;$('ct-list').innerHTML=customList();}
});
document.addEventListener('change',e=>{
  const t=e.target;
  if(t.name==='ct-dir')customLatin=t.value==='rl';
  else if(t.name==='ct-mode')customMode=t.value;
  else if(t.closest('#ct-list'))t.checked?customIds.add(t.value):customIds.delete(t.value);
  else return;
  customCount();
});
function customCurrent(){return customRun?.deck[customRun.index];}
function customVoice(){
  if(customMode==='mic'&&customCurrent()&&!customRun.answer)return {word:customCurrent(),latin:customLatin};
  return null;
}
function customStart(ids){
  if(!ids.length)return;
  customRun={deck:shuffle(ids.map(id=>words.get(id))),index:0,wrong:[],answer:null};
  customPrepare();
}
function customPrepare(){
  leaveExam();customNative=null;stopAudio();
  const r=customRun,w=customCurrent();
  r.answer=null;
  if(w&&customMode==='choice'){
    const pool=shuffle(r.deck.filter(x=>x!==w));
    if(pool.length<3)pool.push(...shuffle(WORDS.filter(x=>!r.deck.includes(x))));
    r.options=shuffle([w,...pool.slice(0,3)]);
  }
  render();scrollTo(0,0);
}
function customGrade(ok,text){
  if(!customCurrent()||customRun.answer)return;
  leaveExam();customNative=null;
  customRun.answer={ok,text};
  if(!ok)customRun.wrong.push(customCurrent().id);
  render();scrollTo(0,0);
}
document.addEventListener('submit',e=>{
  if(e.target.id!=='ct-form')return;
  e.preventDefault();
  const value=$('ct-input').value.trim();
  if(value)customGrade(customMatches(customCurrent(),value,customLatin),value);
});
function customPage(){
  const r=customRun,w=customCurrent(),field=customLatin?'la':'ru';
  if(!r)return customSetup();
  const edit=button('Изменить тест','ct-edit','','chip');
  if(!w)return head('Тест завершён')+'<article class="examcard"><h2>Верно '+(r.deck.length-r.wrong.length)+' из '+r.deck.length+'</h2>'+
    (r.wrong.length?button('Повторить ошибки · '+r.wrong.length,'ct-retry','','primary wide'):'<p>Все ответы верны!</p>')+
    '<div class="actions">'+button('Пройти заново','ct-start')+edit+'</div>'+r.wrong.map(id=>'<p><strong>'+esc(words.get(id).la)+'</strong><br>'+esc(words.get(id).ru)+'</p>').join('')+'</article>';
  let body='';
  if(r.answer){
    const {ok,text}=r.answer;
    body='<section class="feedback '+(ok?'success':'')+'" role="status"><strong>'+(ok?'Верно!':'Правильный ответ')+'</strong><p>'+esc(w[field])+'</p><p>Как читать · '+esc(w.say)+'</p>'+(text?'<p>Ваш ответ · '+esc(text)+'</p>':'')+button('Послушать','listen',w.id,'linebutton','sound')+
      (!ok&&text&&customMode==='type'?button('Засчитать по смыслу','ct-credit','','chip'):'')+'</section>'+button(r.index+1===r.deck.length?'Результаты':'Дальше','ct-next','','primary wide');
  }else{
    if(customMode==='choice')body='<div class="optlist">'+r.options.map((x,i)=>'<button class="option" data-act="ct-option" data-val="'+x.id+'"><span class="tag">'+'АБВГ'[i]+'</span>'+esc(x[field])+'</button>').join('')+'</div>';
    if(customMode==='type')body='<form id="ct-form"><label>Ваш ответ<input id="ct-input" class="search" required maxlength="400" autocomplete="off" spellcheck="false" autocapitalize="off" autocorrect="off"></label><p class="audio-note">'+(customLatin?'Пишите на латыни или передайте звучание русскими буквами. Ударения можно пропустить. Учитываем е и э, а также небольшую опечатку.':'Учитываем небольшие опечатки и знакомые варианты перевода. Если смысл совпал, ответ можно засчитать вручную.')+'</p><button class="primary wide">Проверить</button></form>';
    if(customMode==='mic')body='<p class="examnote">Проверяется выражение целиком, без оценки ударения.</p>'+voiceControls();
    body+='<div class="actions">'+button('Не знаю · показать ответ','ct-skip')+'</div>';
  }
  return head('Свой тест')+'<article class="examcard ct"><div class="line"><strong>Вопрос '+(r.index+1)+' из '+r.deck.length+'</strong>'+edit+'</div>'+meter(r.index+Number(!!r.answer),r.deck.length)+'<p class="meta">№ '+w.id+' · '+(customLatin?'Переведите на латынь':'Переведите на русский')+'</p><h2>'+esc(customLatin?w.ru:w.la)+'</h2>'+body+'</article>';
}
function customAction(a,v){
  switch(a){
    case 'ct-all':customFiltered().forEach(x=>customIds.add(x.id));break;
    case 'ct-clear':customIds.clear();break;
    case 'ct-start':return customStart([...customIds]);
    case 'ct-retry':return customStart(customRun.wrong);
    case 'ct-edit':leaveExam();stopAudio();customNative=null;customRun=null;customQuery='';render();scrollTo(0,0);return;
    case 'ct-option':return customGrade(v===customCurrent().id,words.get(v)[customLatin?'la':'ru']);
    case 'ct-credit':if(!customRun.answer.ok){customRun.wrong.pop();customRun.answer.ok=true;render();}return;
    case 'ct-skip':return customGrade(false,'');
    case 'ct-next':customRun.index++;return customPrepare();
    case 'ct-native':customNative=customCurrent();location.href='lexica://speak';return;
    default:return;
  }
  $('ct-list').innerHTML=customList();customCount();
}
function customSpeechResult(text){
  if(screen!=='custom'||!customNative||customNative!==customVoice()?.word)return;
  customNative=null;
  if(text)voiceSubmit(text);
  else {examMessage='Нет ответа. Повторите или используйте диктовку с клавиатуры.';render();}
}
