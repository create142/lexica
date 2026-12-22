'use strict';
const $=id=>document.getElementById(id);
const words=new Map(WORDS.map(w=>[w.id,w]));
const groups=['Основы права','Закон и процесс','Лица и имущество','Вина и доказательства','Крылатые выражения','Правовые максимы'];
const modes={lr:['Латынь → русский','Выберите перевод','swap'],rl:['Русский → латынь','Вспомните латинский оригинал','back'],audio:['На слух','Узнайте выражение по звучанию','sound'],cards:['Карточки','Откройте перевод и оцените себя','book']};
const lessons=[
['Первое чтение','Начните с латинской строки и прочитайте её вслух. Строка «Как читать» передаёт звучание русскими буквами. Знак над гласной отмечает ударение. Нажмите «Слушать» и повторите, сохраняя гласные даже в безударных слогах.',[1,26,27]],
['Буквы c, qu и h','Перед e, i, y, ae и oe буква c в учебном чтении звучит как «ц». В остальных позициях — как «к». Сочетание qu читается «кв». Для h здесь принят лёгкий придыхательный звук, приблизительно «х». В разных учебниках его также передают через «г».',[7,20,133,100]],
['Гласные и ударение','В ae две буквы передают один звук «э». В cui сочетание ui произносится слитно, как один слог. В обычном двусложном латинском слове ударение падает на первый слог. В более длинном слове оно обычно падает на предпоследний слог, если тот долгий, и на третий от конца, если краткий.',[5,88,35,17]],
['Как запоминать парами','У de iure и de facto одинаковое начало. Различайте вторую часть: первая формула отсылает к праву, вторая — к фактическому положению. Затем выучите пару bona fide и mala fide: замена одного слова меняет оценку добросовестности.',[26,27,83,84]],
['Как разбирать выражение','Ищите повторяющееся слово. В ius privatum и ius publicum слово ius задаёт общее значение «право», а второе слово уточняет его вид. Закройте перевод и объясните, что изменилось при замене второго слова.',['3.1','3.2',10,11,6]]
];
const paths={home:'M3 10l9-7 9 7v10h-6v-6H9v6H3z',book:'M3 4c3-1 6-1 9 1 3-2 6-2 9-1v15c-3-1-6-1-9 1-3-2-6-2-9-1z M12 5v15',quiz:'M4 6h16v13H4z M7 3h10 M8 12l3 3 5-6',spark:'M12 3l2.3 6.7L21 12l-6.7 2.3L12 21l-2.3-6.7L3 12l6.7-2.3z',column:'M2 5l10-3 10 3 M3 7h18 M5 10h14 M7 10v9m5-9v9m5-9v9 M4 21h16',right:'M9 5l7 7-7 7',back:'M20 12H4m7-7-7 7 7 7',swap:'M3 7h17l-4-4m5 14H4l4 4',sound:'M3 9h4l5-4v14l-5-4H3z M16 8q5 4 0 8 M19 5q8 7 0 14',mark:'M6 3h12v18l-6-4-6 4z',check:'M4 12l5 5L20 6',list:'M5 6h14M5 12h14M5 18h14',gear:'M12 3v3m0 12v3M3 12h3m12 0h3M5 5l3 3m8 8 3 3m0-14-3 3M8 16l-3 3 M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0'};
function ico(key){return `<svg class="ico" aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[key]}"/></svg>`;}
function esc(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function button(label,a,v='',cl='secondary',icon=''){return `<button class="${cl}" data-act="${a}" data-val="${esc(v)}">${icon?ico(icon):''}${esc(label)}</button>`;}
function row(title,sub,a,v,icon){return `<button class="row" data-act="${a}" data-val="${esc(v)}"><span class="badgeicon">${ico(icon)}</span><span class="copy"><strong>${esc(title)}</strong><small>${esc(sub)}</small></span><span class="chev">${ico('right')}</span></button>`;}
function load(k,def){try{return JSON.parse(localStorage.getItem(k))??def;}catch(e){return def;}}
function save(){try{localStorage.setItem('lexica-progress',JSON.stringify(progress));localStorage.setItem('lexica-session',JSON.stringify(quiz));}catch{notice('Браузер не разрешил сохранить прогресс на устройстве.');}}
const progress=load('lexica-progress',{star:[],seen:[],weak:[],attempts:0,correct:0});
let quiz=load('lexica-session',null), screen='home',activeId='1',chapter=0;
let source='',filter='all',mode='lr',count=5,pool='all',toastTimer,player;
let coach={id:'1',view:'meaning',revealed:false};
const $main=$('screen');
function setIn(list,id,yes){const i=list.indexOf(id);if(yes && i<0)list.push(id);if(!yes && i>=0)list.splice(i,1);}
let playingId = null, playbackButton = null;
function stopAudio(){
  if(player){player.onended=null;player.onerror=null;player.pause();player=null;}
  if(playbackButton){playbackButton.classList.remove('playing');playbackButton.setAttribute('aria-pressed','false');playbackButton=null;}
  playingId=null;
}
function play(id,slow=false,button=null){
  const key=id+(slow?'-slow':'');
  if(playingId===key){stopAudio();return;}
  stopAudio();
  const audio=new Audio('audio/'+id+'.wav?v=irina1');
  player=audio;playingId=key;playbackButton=button;
  audio.playbackRate=slow?0.76:1;
  if(button){button.classList.add('playing');button.setAttribute('aria-pressed','true');}
  const failed=()=>{if(player===audio){stopAudio();notice('Не удалось загрузить запись. Проверьте соединение и попробуйте ещё раз.');}};
  audio.onended=()=>{if(player===audio)stopAudio();};
  audio.onerror=failed;audio.play().catch(failed);
}
function notice(msg){const n=$('notice');n.textContent=msg;n.className='show';clearTimeout(toastTimer);toastTimer=setTimeout(()=>{n.className='';n.textContent='';},3000);}
function route(){
  const param=screen==='word'?activeId:screen==='lesson'?chapter:screen==='coach'?coach.id:screen==='setup'?mode:'';
  return '#/'+screen+(param!==''?'/'+param:'');
}
function navigate(page,tab=false,replace=false){
  stopAudio();
  if(screen==='custom' && page!==screen){leaveExam();customNative=null;}
  if(screen==='exam' && page!=='exam')leaveExam();
  if(screen==='marathon' && page!==screen)leaveMarathon();
  if(tab && page==='dict' && filter!=='star')source='';
  screen=page;
  const url=route();
  if(location.hash!==url)history[replace?'replaceState':'pushState']({lexica:true},'',url);
  render();scrollTo(0,0);
}
function go(page,tab=false){navigate(page,tab);}
function fallbackPage(){return ({solo:'train',custom:'train',word:'dict',lesson:'theory',setup:'train',quiz:'train',results:'train'})[screen]||'home';}
function openRoute(){
  leaveMarathon();
  leaveExam();
  const [page,id]=location.hash.slice(2).split('/');
  const valid=['home','theory','lesson','dict','word','train','setup','quiz','results','coach','exam','marathon','custom','solo'];
  screen=valid.includes(page)?page:'home';
  if(screen==='word'){if(words.has(id+'.1'))activeId=id+'.1';else if(words.has(id))activeId=id;else screen='dict';}
  if(screen==='coach' && words.has(id) && coach.id!==id)coach={id,view:'meaning',revealed:false};
  if(screen==='lesson'){if(id!==undefined && lessons[Number(id)])chapter=Number(id);else screen='theory';}
  if(screen==='setup' && Object.hasOwn(modes,id))mode=id;
  if(screen==='quiz'&&!quiz)screen='train';
  if(screen==='results'&&!finished)screen='train';
  stopAudio();history.replaceState(history.state,'',route());render();scrollTo(0,0);
}
window.addEventListener('popstate',openRoute);
window.goBack=function(){if(history.state?.lexica)history.back();else navigate(fallbackPage(),true,true);return true;};
function goWord(id){if(words.has(id)){activeId=id;go('word');}}
function goCoach(id){coach={id,view:'meaning',revealed:false};go('coach');}
function meter(n,total){return `<div class="meter"><div class="fill" style="width:${Math.min(100,100*n/Math.max(1,total))}%"></div></div>`;}
function head(title,desc=''){return `<h1>${title}</h1>${desc?`<p class="desc">${desc}</p>`:''}`;}
function daily(){const d=new Date();return WORDS[Math.floor(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000)%WORDS.length];}
const playbackWarning='<p class="audio-note">Озвучка синтезирована. Произношение или ударение в записи могут отличаться от подсказки «Как читать».</p>';
function homepage(){
  const w=daily(), percent=Math.round(progress.seen.length/WORDS.length*100);
  const resources=[
    ['theory','Теория','Правила чтения, ударение и разбор выражений.','book','sage'],
    ['dict','Словарь','Латинские выражения с переводом и озвучкой.','lexicon','ochre'],
    ['train','Практика','Тренировки, карточки и работа над ошибками.','layers','lilac']
  ];
  return `<section class="hero"><div class="heroart" aria-hidden="true"></div><div class="herocopy">
  <div class="kicker"><span class="goldline"></span>Интерактивный курс</div>
  <h1>Юридическая<br><em>латынь</em></h1>
  <div class="herometa"><span>${ico('book')}${WORDS.length} карточки</span><i></i><span>${ico('grid')}${groups.length} тем</span></div>
  ${button(quiz?'Продолжить занятие':'Начать занятие',quiz?'resume':'quick','','light','play')}</div></section>
  <div class="dashboard"><section class="resources"><h2>Разделы курса</h2><div class="courseitems">${resources.map(([v,title,sub,icon,color])=>`<button class="courseitem" data-act="nav" data-val="${v}"><span class="resicon ${color}">${ico(icon)}</span><span class="copy"><strong>${title}</strong><small>${sub}</small></span><span class="endchev">${ico('right')}</span></button>`).join('')}</div></section>
  <aside class="sidecards"><section class="daycard"><div class="dayheading">${ico('sun')} Выражение дня</div><div class="daycontent"><button class="dayword" data-act="word" data-val="${w.id}"><span lang="la">${esc(w.la)}</span></button><button class="dayaudio" data-act="listen" data-val="${w.id}" aria-label="Слушать выражение дня">${ico('sound')}</button></div><p>${esc(w.ru)}</p></section>
  <section class="progresscard"><div class="progresstitle"><span>${ico('chart')} Мой прогресс</span><b>${percent}%</b></div>${meter(progress.seen.length,WORDS.length)}<small>Выучено выражений: ${progress.seen.length} из ${WORDS.length}</small></section>
  <section class="credits" aria-label="Авторы проекта"><div class="meta">Авторы проекта</div><div class="credits-names"><strong>Александр</strong><span aria-hidden="true">·</span><strong>Mr. G</strong></div></section></aside>
  </div>`;
}
function theory(){return head('Теория','Правила чтения и примеры из вашего словаря.')+`<div class="rows">${lessons.map((l,i)=>row(l[0],l[2].length+' примера из словаря','lesson',i,'book')).join('')}</div><p class="minilabel section">Правила чтения: Н. В. Маршалок, А. А. Панов, И. Л. Ульянова. «Латинский язык для юристов», занятие 1. Диф­тонг в cui: W. S. Allen, Vox Latina.</p>`;}
function lesson(){const l=lessons[chapter];return `<article class="lesson">${head(l[0])}<p>${esc(l[1])}</p>${l[2].map(id=>smallWord(words.get(String(id)))).join('')}</article>`;}
function smallWord(w){return `<div class="panel chapter"><div class="latin" style="font-size:22px">${esc(w.la)}</div><div class="reading">Как читать · ${esc(w.say)}</div><p>${esc(w.ru)}</p>${button('Слушать','listen',w.id,'secondary','sound')}</div>`;}
function norm(s){return s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/ё/g,'е');}
function candidates(v){if(v==='star')return WORDS.filter(w=>progress.star.includes(w.id));if(v==='weak')return WORDS.filter(w=>progress.weak.includes(w.id));if(v==='all')return WORDS;return WORDS.filter(w=>w.group===Number(v));}
function scopes(value){return [['all','Все выражения'],['star','Избранное'],['weak','Мои ошибки'],...groups.map((g,i)=>[String(i),g])].map(([v,n])=>`<option value="${v}" ${v===value?'selected':''}>${esc(n)}</option>`).join('');}
const searchIndex=new Map(WORDS.map(w=>[w.id,norm([w.la,w.ru,w.say,...w.refs].join(' '))]));
function list(){
  const q=norm(source.trim()),items=candidates(filter);
  return q?items.filter(w=>searchIndex.get(w.id).includes(q)):items;
}
let hideDictionaryLatin=false;
try { hideDictionaryLatin=localStorage.getItem('lexica-hide-dictionary-latin')==='true'; } catch {}
function recallRow(w){
  return `<details class="word"><summary><small>№ ${w.refs.join(", ")}</small> · ${esc(w.ru)}</summary><div class="latin" lang="la">${esc(w.la)}</div><small>Как читать · ${esc(w.say)}</small>${button('Открыть карточку','word',w.id,'linebutton')}</details>`;
}
function wordRows(){const ws=list();return `<div class="sectionhead"><span class="minilabel">Найдено: ${ws.length}</span></div><div class="rows">${ws.map(w=>hideDictionaryLatin?recallRow(w):`<button class="word" data-act="word" data-val="${w.id}"><small>№ ${w.refs.join(", ")}</small><div class="latin">${esc(w.la)}</div><small>Как читать · ${esc(w.say)}</small><div>${esc(w.ru)}</div></button>`).join('')||'<p class="mutedbox">Здесь пока нет выражений. Измените запрос или выберите другую подборку.</p>'}</div>`;}
function dictionary(){return head('Словарь')+`<label for="search">Поиск по словарю</label><input class="search" id="search" placeholder="Латынь, чтение или перевод" value="${esc(source)}"><label for="filter">Подборка</label><select id="filter">${scopes(filter)}</select><section class="topgap" id="matches">${wordRows()}</section>`;}
function detail(){const w=words.get(activeId),star=progress.star.includes(w.id);const selected=list();const shown=selected.some(x=>x.id===w.id)?selected:[w];const at=shown.findIndex(x=>x.id===w.id);
return `<div class="meta">${esc(groups[w.group])}</div><article class="panel detail"><div class="line"><small>№ ${w.refs.join(', ')} в таблице</small>${button(star?'В избранном':'В избранное','star',w.id,'chip '+(star?'sel':''),'mark')}</div><h1 class="phrase">${esc(w.la)}</h1><div class="meta">Как читать</div><p class="reading">${esc(w.say)}</p>${button('Слушать','listen',w.id,'secondary','sound')}<div class="rule"></div><div class="meta">Перевод</div><p class="translation">${esc(w.ru)}</p></article>${row('Разобрать с помощником','Объяснение, ассоциация или упражнение','coach',w.id,'spark')}<div class="controls"><button class="secondary" data-act="step" data-val="${shown[at-1]?.id||''}" ${at<=0?'disabled':''}>Назад</button><small>${at+1} из ${shown.length}</small><button class="secondary" data-act="step" data-val="${shown[at+1]?.id||''}" ${at>=shown.length-1?'disabled':''}>Далее</button></div>`;}
// Alternate translations belong to one card. Rotate only when the learner sees them.
const soloVariants={
  4:['Суду известно право.','Суд знает право.'],
  7:['Цивильное право.','Право, создающееся в каждой стране.'],
  8:['Право народов.','Перегринское право.','В Новое время — международное право.'],
  13:['Императивные нормы права.','Принудительные нормы права.'],
  15:['Правосудие.','Справедливость.'],16:['Ведение судопроизводства.','Компетенция.'],
  17:['Юриспруденция.','Правоведение.'],20:['Свод гражданского права.','Кодификация Юстиниана.'],
  24:['В праве.','Первая стадия судебного процесса при участии претора.'],
  25:['В суде.','Вторая стадия судебного процесса.'],
  26:['Юридически.','Правомерным образом.','По праву.','Юридически действительный.'],
  30:['По обязанности.','В силу занимаемой должности.'],33:['По закону.','В соответствии с правом.'],
  42:['Лицо, не пользующееся доверием.','Нежелательное лицо.'],47:['Отец семейства.','Домовладыка.'],
  49:['Лицо чужого права.','Подвластный.'],50:['Лицо своего права.','Самостоятельное, дееспособное лицо.'],
  57:['Факт обладания вещью.','Фактическая сторона владения.'],
  62:['Пока обстоятельства не изменились.','Пока дела обстоят таким образом.','Оговорка об изменении обстоятельств.'],
  63:['Как вы владеете.','Принцип сохранения существующего положения.'],
  71:['Тяжёлая вина.','Грубая вина.'],78:['Из предшествующего.','На основании ранее известного.','В логике — доопытно.'],
  81:['Мать-кормилица.','Высшее учебное заведение, где человек учился.'],
  82:['Второе я.','Заместитель при сделке.'],86:['Я верю.','Основные принципы.','Убеждения.'],
  87:['Я запрещаю.','Запрет.','Вето.'],88:['Кому выгодно?','Кому на пользу?'],
  90:['Хорошо запомни.','Обрати внимание.'],
  100:['Предъяви тело.','Судебное предписание доставить задержанного в суд для проверки законности лишения свободы.'],
  102:['На месте преступления.','С поличным.'],104:['Образ жизни.','Порядок взаимоотношений.'],
  106:['Договоры должны соблюдаться.','Принцип добросовестного исполнения обязательств.'],
  113:['Не дважды за одно и то же.','Нельзя дважды привлекать к ответственности за одно правонарушение.'],
  115:['Решённое дело.','Вступившее в силу судебное решение по уже рассмотренному вопросу.'],
  130:['После написанного.','Приписка.'],131:['Для соблюдения формы.','Формально.'],
  133:['Кворум.','Число присутствующих, достаточное для правомочности собрания и принятия решений.'],
  138:['За пределами полномочий.','Вне компетенции.']
};
const soloKey='lexica-solo-variants',soloLast=load(soloKey,{});
let solo=null;
const soloModeKey='lexica-solo-full-translation';
let soloFull=load(soloModeKey,false)===true;
function soloModePicker(){
  const pick=(label,value,active)=>'<button type="button" class="chip '+(active?'sel':'')+'" aria-pressed="'+active+'" data-act="solo-mode" data-val="'+value+'">'+label+'</button>';
  return '<div class="topgap" role="group" aria-label="Как показывать перевод"><div class="chips">'+pick('Один перевод','one',!soloFull)+pick('Все переводы','all',soloFull)+'</div></div>';
}
function soloAction(a,v){
  if(a==='solo-mode'){
    soloFull=v==='all';
    try{localStorage.setItem(soloModeKey,JSON.stringify(soloFull));}catch{}
    render();return;
  }
  if(a==='solo-menu')solo=null;
  if(a==='solo-start')solo={lang:v,deck:shuffle(WORDS),i:0,open:false};
  if(a==='solo-show'&&solo)solo.open=true;
  if(a==='solo-next'&&solo){solo.i++;solo.open=false;solo.translation=null;}
  render();
  if(a!=='solo-show')scrollTo(0,0);
}
function soloPage(){
  const title=head('Самопроверка');
  if(!solo)return title+'<article class="examcard"><h2>Как показывать перевод?</h2>'+soloModePicker()+'<h2 class="topgap">На каком языке показывать вопрос?</h2><p>Все '+WORDS.length+' карточки в случайном порядке. Вспомните ответ и откройте его, если хотите свериться.</p><div class="actions">'+button('На русском','solo-start','ru','primary')+button('На латыни','solo-start','la','primary')+'</div></article>';
  const w=solo.deck[solo.i];
  if(!w)return title+'<article class="examcard"><h2>Все карточки пройдены</h2><div class="actions">'+button('Ещё круг','solo-start',solo.lang,'primary')+button('Сменить язык','solo-menu')+'</div></article>';
  const ru=solo.lang==='ru',star=progress.star.includes(w.id);
  if(!soloFull&&!solo.translation&&(ru||solo.open)){
    const variants=soloVariants[w.id];
    if(variants){
      const index=Number.isInteger(soloLast[w.id])?(soloLast[w.id]+1)%variants.length:Math.floor(Math.random()*variants.length);
      solo.translation=variants[index];soloLast[w.id]=index;
      try{localStorage.setItem(soloKey,JSON.stringify(soloLast));}catch{}
    }else solo.translation=w.ru;
  }
  const translation=soloFull?w.ru:solo.translation;
  return title+'<article class="examcard"><div class="line"><strong>'+(solo.i+1)+' из '+solo.deck.length+'</strong>'+button('Сменить язык','solo-menu','','chip')+'</div>'+meter(solo.i,solo.deck.length)+soloModePicker()+
    '<div class="line topgap"><span class="meta">№ '+w.refs.join(', ')+'</span>'+button(star?'В избранном':'В избранное','star',w.id,'chip '+(star?'sel':''),'mark')+'</div><h2 class="wrap">'+esc(ru?translation:w.la)+'</h2>'+
    (solo.open?'<section class="feedback" role="status"><strong>'+esc(ru?w.la:translation)+'</strong><p>Как читать · '+esc(w.say)+'</p></section>':button('Показать ответ','solo-show','','primary wide'))+
    '<div class="topgap">'+button('Далее','solo-next','',solo.open?'primary wide':'secondary wide')+'</div></article>';
}
function training(){return head('Практика','Выберите, что хотите потренировать.')+(quiz?`<div class="mutedbox">${row('Продолжить занятие',modes[quiz.mode][0]+' · '+(quiz.index+1)+' из '+quiz.ids.length,'resume','','quiz')}</div>`:'')+`<div class="rows">${row('Самопроверка','Вспомните ответ и откройте его по желанию','go','solo','layers')}${row('Свой тест','Выберите выражения и способ ответа','go','custom','quiz')}${row('Марафон','Весь словарь · два направления перевода','go','marathon','layers')}${row('Устный зачёт','Случайный билет · ответы в микрофон','go','exam','mic')}${Object.entries(modes).map(([k,m])=>row(m[0],m[1],'mode',k,m[2])).join('')}</div><div class="section">${row('Мои ошибки',progress.weak.length+' на повторение','errors','','mark')}</div>`;}
function setup(){const eligible=candidates(pool).length;return head(modes[mode][0],modes[mode][1]+'.')+`<label for="pool">Слова для занятия</label><select id="pool">${scopes(pool)}</select><label>Количество карточек</label><div class="chips">${[5,10,20].map(n=>button(String(n),'count',n,'chip '+(count===n?'sel':''))).join('')}</div><p class="minilabel">${eligible?'В занятии будет карточек: '+Math.min(eligible,count):'В этой подборке пока нет выражений.'}</p>${quiz?'<p class="mutedbox">Начав новое занятие, вы замените незавершённую серию. Результаты данных ответов уже сохранены.</p>':''}<button data-act="start" class="primary wide" ${eligible?'':'disabled'}>Начать тренировку</button>`;}
function shuffle(arr){
  const result=[...arr];
  for(let i=result.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1));
    [result[i],result[j]]=[result[j],result[i]];
  }
  // With at least one unrelated card, keep the two halves apart.
  const key=x=>String(x?.id??x).split('.')[0];
  if(result.length>2){
    for(let i=1;i<result.length;i++){
      if(key(result[i-1])!==key(result[i]))continue;
      const [card]=result.splice(i,1);
      if(i===1)result.push(card);
      else result.unshift(card);
    }
  }
  return result;
}
function makeQuestion(){const id=quiz.ids[quiz.index],w=words.get(id),key=quiz.mode==='rl'?'la':'ru';const others=shuffle(WORDS.filter(x=>x.id!==id && norm(x[key])!==norm(w[key]) && norm(x.la)!==norm(w.la)));const seen=new Set([norm(w[key])]);const picks=[id];for(const other of others){if(!seen.has(norm(other[key]))){seen.add(norm(other[key]));picks.push(other.id);}if(picks.length===4)break;}quiz.opts=shuffle(picks);quiz.answer=null;quiz.flipped=false;}
function start(m,ids){if(!ids.length)return;quiz={mode:m,ids:[...ids],index:0,results:[]};makeQuestion();save();go('quiz',true);}
function resultAnswer(right,selected){if(!quiz || quiz.answer!==null)return;const id=quiz.ids[quiz.index];quiz.answer=selected;quiz.results.push(right);progress.attempts++;if(right){progress.correct++;setIn(progress.seen,id,true);}setIn(progress.weak,id,!right);save();render();}
function round(){if(!quiz)return training();const w=words.get(quiz.ids[quiz.index]),m=quiz.mode,done=quiz.answer!==null,isCard=m==='cards';
let html=`<div class="line"><span class="meta">${modes[m][0]} · № ${w.id}</span><strong>${quiz.index+1} / ${quiz.ids.length}</strong></div>${meter(quiz.index,quiz.ids.length)}<section class="panel detail"><small>${isCard?'Вспомните перевод':m==='audio'?'Прослушайте выражение и выберите перевод':m==='rl'?'Выберите латинское выражение':'Выберите русский перевод'}</small>`;
if(m==='audio')html+=`<div class="topgap">${button('Слушать выражение','listen',w.id,'primary','sound')}</div>`;
else html+=`<h1 class="phrase">${esc(m==='rl'?w.ru:w.la)}</h1>`;
if(isCard)html+=`<p class="reading">Как читать · ${esc(w.say)}</p>${button('Слушать','listen',w.id,'secondary','sound')}`;
html+='</section>';
if(isCard){if(!quiz.flipped)html+=button('Показать перевод','flip','','primary wide');else html+=`<div class="panel"><div class="meta">Перевод</div><p class="translation">${esc(w.ru)}</p></div>${done?'':`<div class="actions">${button('Повторить','self','0')}${button('Помню','self','1','primary','check')}</div>`}`;}
else html+=`<div class="optlist">${quiz.opts.map((id,i)=>`<button data-act="answer" data-val="${id}" class="option ${done?(id===w.id?'good':id===quiz.answer?'bad':''):''}" ${done?'disabled':''}><span class="tag">${['А','Б','В','Г'][i]}</span><span>${esc(words.get(id)[m==='rl'?'la':'ru'])}</span></button>`).join('')}</div>`;
if(done){const right=quiz.results[quiz.index];html+=`<section class="feedback ${right?'success':'error'}"><strong>${right?'Верно':'На повторение'}</strong><p class="latin">${esc(w.la)}</p><p>Как читать · ${esc(w.say)}</p><p>${esc(w.ru)}</p>${button('Послушать','listen',w.id,'linebutton','sound')}</section>${button(quiz.index===quiz.ids.length-1?'Завершить занятие':'Следующее выражение','next','','primary wide')}`;}return html;}
let finished=null;
function finish(){finished=quiz;quiz=null;save();go('results',true);}
function results(){const correct=finished.results.filter(Boolean).length;return head('Занятие завершено')+`<div class="panel topgap"><div class="meta">${modes[finished.mode][0]}</div><div class="summaryscore">${correct} / ${finished.ids.length}</div><p>Верных ответов</p></div>${button('К тренировкам','nav','train','primary wide')}${finished.ids.some((_,i)=>!finished.results[i])?button('Повторить ошибки занятия','retry','','secondary wide'):''}`;}
function coachPage(){
  const w=words.get(coach.id),view=coach.view||'meaning';
  const panes=[['meaning','Разбор'],['reading','Чтение'],['exercise','Упражнение']];
  let content='';
  if(view==='meaning')content=`<h2>Как запомнить</h2><p>${esc(notes[w.id])}</p><div class="rule"></div><div class="meta">Перевод</div><p>${esc(w.ru)}</p>`;
  if(view==='reading')content=`<h2>Как читать</h2><p class="reading">${esc(w.say)}</p><p>Прослушайте запись, повторите вслух и сверьтесь с ударением в подсказке.</p><div class="actions">${button('Слушать медленнее','slow',w.id,'secondary','sound')}</div>`;
  if(view==='exercise')content=`<h2>Проверьте себя</h2><p>Произнесите «${esc(w.la)}» и назовите русский перевод по памяти.</p>${coach.revealed?`<div class="rule"></div><div class="meta">Ответ</div><p>${esc(w.ru)}</p><p class="reading">${esc(w.say)}</p>`:button('Проверить себя','reveal','','secondary')}`;
  return head('Помощник','Выберите выражение, чтобы разобрать смысл, отработать чтение или проверить себя.')+
    `<label for="coachWord">Выражение</label><select id="coachWord">${WORDS.map(x=>`<option value="${x.id}" ${x.id===w.id?'selected':''}>${esc(x.la)}</option>`).join('')}</select>
    <section class="panel detail"><div class="meta">${esc(groups[w.group])}</div><h2 class="phrase" lang="la">${esc(w.la)}</h2>${button('Слушать','listen',w.id,'secondary','sound')}</section>
    <div class="chips">${panes.map(([key,title])=>button(title,'coachview',key,'chip '+(key===view?'sel':''))).join('')}</div><section class="panel coachanswer" aria-live="polite">${content}</section>`;
}
const labels={solo:'Самопроверка',custom:'Свой тест',marathon:'Марафон',exam:'Устный зачёт',home:'Главная',dict:'Словарь',train:'Практика',coach:'Помощник',theory:'Теория',word:'Карточка',lesson:'Правила чтения',setup:'Настройка занятия',quiz:'Занятие',results:'Результаты'};
Object.assign(paths,{mic:'M9 6a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0z M5 11v1a7 7 0 0 0 14 0v-1 M12 19v3 M9 22h6',play:'M7 4.5 20 12 7 19.5z',grid:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',lexicon:'M3 4h6v16H3z M9 4h5v16H9z M15 5l4-1 4 15-4 1z M5 7h2 M5 17h2',layers:'m2 8 10-5 10 5-10 5z M3 12l9 5 9-5 M3 16l9 5 9-5',chart:'M4 20V12h3v8z M10 20V8h3v12z M16 20V3h3v17z',sun:'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5 M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0'});
function render(){
  const tab=({solo:'train',custom:'train',marathon:'train',exam:'train',theory:'home',lesson:'home',word:'dict',setup:'train',quiz:'train',results:'train'})[screen]||screen;
  const tabs=[['home','Главная','home'],['dict','Словарь','book'],['train','Практика','layers'],['coach','Помощник','spark']];
  if (!$('nav')) $('bar').innerHTML=`<div class="headerinner"><a class="brand" href="#/home"><img src="icon.svg" width="38" height="38" alt="">Lexica</a><nav id="nav" aria-label="Основная навигация">${tabs.map(([k,n,i])=>`<a href="#/${k}">${ico(i)}${n}</a>`).join('')}</nav><div class="header-actions"><button class="bookmarks" data-act="settings" title="Настройки" aria-label="Настройки">${ico('gear')}</button><button class="bookmarks" data-act="bookmarks" title="Избранное" aria-label="Открыть избранное">${ico('mark')}</button></div></div>`;
  for (const link of $('nav').querySelectorAll('a')) {
    const current = link.hash === '#/' + tab;
    link.classList.toggle('current', current);
    if (current) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  const bread=`<div class="breadcrumbs"><a href="#/home">Мой курс</a>${ico('right')}<span>${labels[screen]}</span>${['word','lesson','setup'].includes(screen)?button('Назад','back','','breadback','back'):''}</div>`;
  $main.className=screen==='home'?'home':'inner';
  $main.innerHTML=bread+({solo:soloPage,custom:customPage,marathon:marathonPage,exam:examPage,home:homepage,theory,lesson,dict:dictionary,word:detail,train:training,setup,quiz:round,results,coach:coachPage})[screen]();
  if($main.querySelector('[data-act="listen"], [data-act="slow"]'))$main.insertAdjacentHTML('beforeend',playbackWarning);
  document.title=labels[screen]+' · Lexica';
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(!b || b.disabled)return;const a=b.dataset.act,v=b.dataset.val;
if(a.startsWith('voice-')){voiceAction(a);return;}
if(a.startsWith('ct-')){customAction(a,v);return;}
if(a.startsWith('solo-')){soloAction(a,v);return;}
if(a.startsWith('mar-')){marathonAction(a,v);return;}
switch(a){
case 'exam-start':newTicket();break;
case 'exam-reset':
  if(window.confirm('Начать зачёт заново? Текущие ответы будут сброшены, и вы получите новый билет.'))newTicket();
  break;
case 'exam-skip':submitExam(null);break;
case 'exam-next':stopAudio();ticket.feedback=false;storeTicket();render();break;
case 'nav':go(v,true);break;case 'go':go(v);break;case 'back':window.goBack();break;
case 'quick':{const priority=shuffle(WORDS.filter(w=>!progress.seen.includes(w.id)));const done=shuffle(WORDS.filter(w=>progress.seen.includes(w.id)));start('lr',[...priority,...done].slice(0,5).map(w=>w.id));break;}
case 'lesson':chapter=Number(v);go('lesson');break;
case 'word':goWord(v);break;case 'step':goWord(v);break;
case 'star':setIn(progress.star,v,!progress.star.includes(v));save();render();break;
case 'listen':play(v,false,b);break;case 'slow':play(v,true,b);break;
case 'settings': {
  const dialog=$('settings');
  $('hide-latin').checked=hideDictionaryLatin;
  dialog.querySelector('input[value="'+window.lexicaTheme.value+'"]').checked=true;
  dialog.showModal();
  break;
}
case 'bookmarks':filter='star';source='';go('dict',true);break;
case 'mode':mode=v;pool='all';go('setup');break;
case 'count':count=Number(v);render();break;
case 'start':start(mode,shuffle(candidates(pool)).slice(0,count).map(w=>w.id));break;
case 'errors':mode='lr';pool='weak';go('setup');break;
case 'resume':if(quiz)go('quiz',true);break;
case 'answer':resultAnswer(v===quiz.ids[quiz.index],v);break;
case 'flip':quiz.flipped=true;save();render();break;
case 'self':resultAnswer(v==='1',v);break;
case 'next':if(!quiz || quiz.answer===null)return;stopAudio();if(quiz.index+1>=quiz.ids.length)finish();else {quiz.index++;makeQuestion();save();render();scrollTo(0,0);}break;
case 'retry':start(finished.mode,shuffle(finished.ids.filter((_,i)=>!finished.results[i])));break;
case 'coach':goCoach(v);break;
case 'coachview':stopAudio();coach.view=v;coach.revealed=false;render();break;
case 'reveal':coach.revealed=true;render();break;
}});
$('settings').addEventListener('change', e => {
  if(e.target.id==='hide-latin'){
    hideDictionaryLatin=e.target.checked;
    try { localStorage.setItem('lexica-hide-dictionary-latin',String(hideDictionaryLatin)); } catch {}
    if(screen==='dict')$('matches').innerHTML=wordRows();
  }
  if(e.target.name==='theme')window.lexicaTheme.set(e.target.value);
});
document.addEventListener('input',e=>{if(e.target.id==='search'){source=e.target.value;$('matches').innerHTML=wordRows();}});
document.addEventListener('change',e=>{if(e.target.id==='filter'){filter=e.target.value;$('matches').innerHTML=wordRows();}if(e.target.id==='pool'){pool=e.target.value;render();}if(e.target.id==='coachWord'){coach={id:e.target.value,view:'meaning',revealed:false};navigate('coach',false,true);}});
document.addEventListener('click',e=>{
  const link=e.target.closest('a[href^="#/"]');
  if(!link||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
  e.preventDefault();
  const page=link.hash.slice(2);
  if(page==='dict'){filter='all';source='';}
  go(page,true);
});
// Keep valid selections and the current position when a course entry is retired.
for(const key of ['star','weak','seen'])progress[key]=[...new Set(progress[key].flatMap(id=>words.has(id)?[id]:words.has(id+'.1')?[id+'.1',id+'.2']:[]))];
if(quiz){
  const subId=id=>words.has(id+'.1')?id+'.1':id;
  quiz.ids=quiz.ids.map(subId);
  if(quiz.opts)quiz.opts=quiz.opts.map(subId);
  quiz.answer=subId(quiz.answer);
  const ids=quiz.ids, current=ids[quiz.index];
  quiz.results=quiz.results.filter((_,i)=>words.has(ids[i]));
  quiz.index=ids.slice(0,quiz.index).filter(id=>words.has(id)).length;
  quiz.ids=ids.filter(id=>words.has(id));
  if(quiz.index>=quiz.ids.length)quiz=null;
  else if(!words.has(current))makeQuestion();
  else if(quiz.opts?.some(id=>!words.has(id))){
    quiz.opts=quiz.opts.map(id=>words.has(id)?id:WORDS.find(w=>!quiz.opts.includes(w.id)).id);
  }
}
migrateMarathons();
openRoute();

const updatesDialog = $('updates');
const release = updatesDialog.dataset.release;
const seenKey = 'lexica-last-seen-release';

function showUpdates() {
  updatesDialog.showModal();
  try { localStorage.setItem(seenKey, release); } catch {}
}
$('show-updates').addEventListener('click', showUpdates);
let lastSeen = null;
try { lastSeen = localStorage.getItem(seenKey); } catch {}
if (lastSeen !== release) showUpdates();
