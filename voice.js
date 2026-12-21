// The recognizer returns free speech. No expected words are supplied as hints.
let capture = null;
let examMessage = '';
let browserVoiceAllowed = false;

function cleanVoice(text) {
  return text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/э/g, 'е').replace(/[^а-яa-z0-9]+/g, ' ').trim();
}
function latinForms(word) {
  const forms = [word.la, word.say];
  for (const form of [word.la, word.say]) {
    const parts = form.split(/;|\?|, мн\. ч\./).map(s => s.trim()).filter(Boolean);
    for (const part of parts) {
      forms.push(part, part.replace(/\([^)]*\)/g, ''));
      if (word.id === '9' || word.id.startsWith('3.')) {
        const alias = part.match(/\(([^)]+)\)/);
        if (alias) forms.push(alias[1]);
      }
    }
  }
  return forms.filter(form => form.trim());
}
function latinAnswer(word,text) {
  const spoken=cleanVoice(text);
  return !!spoken && latinForms(word).some(form=>cleanVoice(form)===spoken);
}
let pendingVoice=null;
function voiceQuestion(){
  if(screen==='custom')return customVoice();
  if(screen==='exam' && ticket?.status==='active' && !ticket.feedback)
    return {word:words.get(ticket.deck[ticket.answers.length]),latin:true};
  if(screen==='marathon' && marInside && marRun()?.phase==='ask')
    return {word:words.get(marCurrent(marRun())),latin:marDirection==='rl'};
  return null;
}
function edits(a,b){
  let row=Array.from({length:b.length+1},(_,i)=>i);
  for(let i=0;i<a.length;i++){
    const next=[i+1];
    for(let j=0;j<b.length;j++)
      next.push(Math.min(row[j+1]+1,next[j]+1,row[j]+Number(a[i]!==b[j])));
    row=next;
  }
  return row[b.length];
}
function nearScore(input,form,latin=false){
  if(input===form)return 0;
  const a=input.replaceAll(' ',''), b=form.replaceAll(' ','');
  const length=Math.max(a.length,b.length);
  // Dictation often inserts spaces inside a Latin word (в это → вето).
  // Keep this a confirmation and still rank it against the entire dictionary.
  if(a===b && length>=3 && length<=140)return .01;
  const shortLatin=latin && /^[a-z]{4}$/.test(input) && /^[a-z]{4}$/.test(form);
  if((length<5 && !shortLatin) || length>140)return Infinity;
  const budget=Math.max(1,Math.min(3,Math.floor(length*.19)));
  if(Math.abs(a.length-b.length)>budget)return Infinity;
  const neg=s=>s.split(' ').filter(x=>['не','ни','без','non','нон','sine','синэ','сине'].includes(x)).join(' ');
  if(neg(input)!==neg(form))return Infinity;
  const left=input.split(' '),right=form.split(' ');
  // Never infer a missing word or a changed short preposition.
  if(left.length!==right.length && a!==b)return Infinity;
  if(left.length===right.length && left.some((part,i)=>part!==right[i] && Math.min(part.length,right[i].length)<=2))return Infinity;
  const diff=edits(a,b);
  return diff<=budget?(diff+.1)/length:Infinity;
}
function nearestWord(text,latin){
  const input=latin?cleanVoice(text):ruClean(text);
  if(!input || input.length>170)return null;
  const ranked=WORDS.map(word=>{
    const forms=latin?latinForms(word):russianForms(word);
    let score=Infinity,label='';
    for(const form of forms){
      const cost=nearScore(input,latin?cleanVoice(form):ruClean(form),latin);
      if(cost<score){score=cost;label=form;}
    }
    return {word,score,label:latin?word.la:label};
  }).sort((a,b)=>a.score-b.score);
  const [best,second]=ranked;
  return Number.isFinite(best.score) && best.score>0 && second.score-best.score>.045 ? best : null;
}
function closeMic() {
  pendingVoice=null;
  const session = capture;
  capture = null;
  if (!session) return;
  clearTimeout(session.timer);
  clearTimeout(session.deadline);
  try { session.rec.abort(); } catch {}
}
const recognitionWarning='<p class="audio-note">Распознавание может исказить слово, пропустить часть фразы или принять посторонний звук за речь. Сверяйте распознанный текст с тем, что произнесли.</p>';
function voiceControls() {
  if(pendingVoice)return '<section class="feedback" role="status"><p>Браузер услышал: «'+esc(pendingVoice.text)+'».</p><strong>Вы имели в виду «'+esc(pendingVoice.label)+'»?</strong><div class="actions">'+button('Да, это мой ответ','voice-yes','','primary')+button('Нет, повторить','voice-no')+'</div></section>'+recognitionWarning;
  const R = window.SpeechRecognition || window.webkitSpeechRecognition;
  let control = '';
  if (capture) {
    control = capture.phase === 'listening' ? button('Завершить ответ','voice-stop','','primary','mic') : '';
    control += button('Отменить','voice-cancel');
  } else if (R) {
    control = button(browserVoiceAllowed ? 'Микрофон браузера' : 'Микрофон браузера (возможна онлайн-обработка)','voice-start','','primary','mic');
  }
  const latin=voiceQuestion()?.latin;
  if(latin&&!capture)control=button('Микрофон · Latin Whisper','voice-whisper','','primary','mic')+control;
  const nativeRu=screen==='custom'&&!latin&&location.hostname==='appassets.androidplatform.net';
  if(nativeRu&&!capture)control=button('Микрофон Android','ct-native','','primary','mic');
  const note = nativeRu?'Системная служба Android может обработать звук онлайн.':latin?'Whisper распознаёт латынь на устройстве. При первом запуске скачивается модель (около 293 МБ).':!R ? 'Здесь браузер не поддерживает голосовой ввод сайта. Используйте микрофон клавиатуры в поле ниже.' :
    (!browserVoiceAllowed ? 'При включении браузер может отправить звук в свою службу распознавания.' : '');
  return recognitionWarning+'<div class="actions">'+control+'</div><p role="status">'+esc(examMessage || note)+'</p>'+
    (!capture ? '<details><summary>Ответ через клавиатуру или диктовку</summary><label>Ваш ответ<input class="search" id="voice-text" autocomplete="off" spellcheck="false"></label>'+button('Проверить ответ','voice-text')+'</details>' : '');
}
function voiceSubmit(text){
  if(!text.trim()){examMessage='Пустой ответ. Попробуйте ещё раз.';render();return;}
  const q=voiceQuestion();
  if(!q)return;
  const matches=w=>q.latin?latinAnswer(w,text):matchesRussian(w,text);
  if(matches(q.word)||(screen==='custom'&&!q.latin&&customForms(q.word,false).includes(customClean(text))&&customClean(text))){gradeVoice(true,text);return;}
  if(!WORDS.some(matches)){
    const candidate=nearestWord(text,q.latin);
    if(candidate){
      pendingVoice={id:candidate.word.id,label:candidate.label,text};
      render();return;
    }
  }
  gradeVoice(false,text);
}
function gradeVoice(ok,text){
  const q=voiceQuestion();
  if(!q)return;
  if(screen==='custom')return customGrade(ok,text);
  if(screen==='exam')submitExam(ok?q.word.id:null,text);
  else gradeMar(ok,text);
}
function confirmVoice(yes){
  const answer=pendingVoice,q=voiceQuestion();
  pendingVoice=null;
  if(!answer || !q)return;
  if(yes)gradeVoice(q.word.id===answer.id,answer.text+' → '+answer.label);
  else {examMessage='Попробуйте произнести ответ ещё раз.';render();}
}
function voiceFailure(session,message) {
  if (capture !== session) return;
  closeMic(); examMessage = message + ' Попытка не засчитана.'; render();
}
function stopVoice() {
  const session = capture;
  if (!session || session.phase !== 'listening') return;
  session.phase='finishing'; examMessage='Проверяем ответ…'; render();
  try { session.rec.stop(); } catch { voiceFailure(session,'Не удалось завершить запись.'); return; }
  session.deadline=setTimeout(()=>voiceFailure(session,'Браузер не вернул результат.'),6000);
}
function startVoice() {
  if (capture) return;
  browserVoiceAllowed=true;
  const R = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!R) return;
  stopAudio();
  let rec;
  try { rec = new R(); } catch { examMessage='Распознавание недоступно. Используйте диктовку клавиатуры.'; render(); return; }
  const session={rec,phase:'starting'};
  capture=session; rec.lang='ru-RU'; rec.continuous=false; rec.interimResults=true; rec.maxAlternatives=1;
  examMessage='Подключаем микрофон…'; render();
  session.timer=setTimeout(()=>voiceFailure(session,'Микрофон не запустился. Проверьте разрешение в браузере.'),18000);
  rec.onstart=()=>{
    if (capture!==session) return;
    clearTimeout(session.timer); session.phase='listening';
    examMessage='Микрофон включён. Произнесите ответ и сделайте паузу.'; render();
    session.timer=setTimeout(stopVoice,20000);
  };
  rec.onresult=e=>{
    if (capture!==session) return;
    const results=Array.from(e.results);
    const text=results.map(result=>result[0]?.transcript || '').join(' ').trim();
    if (!text) return;
    if (results.every(result=>result.isFinal)) { closeMic(); voiceSubmit(text); }
    else { examMessage='Слышу: '+text; render(); }
  };
  rec.onerror=e=>voiceFailure(session,({
    'not-allowed':'Доступ к микрофону запрещён. Разрешите его в настройках сайта.',
    'audio-capture':'Браузер не получил звук с микрофона.',
    'network':'Служба распознавания недоступна. Можно использовать диктовку клавиатуры.',
    'service-not-allowed':'Браузер запрещает работу службы распознавания. Используйте диктовку клавиатуры.',
    'no-speech':'Микрофон включился, но браузер не обнаружил речь.'
  })[e.error] || 'Служба распознавания прервала запись.');
  rec.onend=()=>voiceFailure(session,'Браузер завершил запись без распознанного текста.');
  try { rec.start(); } catch { voiceFailure(session,'Не удалось запустить микрофон.'); }
}
function voiceAction(action) {
  if (action==='voice-yes' || action==='voice-no'){confirmVoice(action==='voice-yes');return;}
  if(action==='voice-whisper'){startLatinWhisper();return;}
  if(action==='voice-stop'&&capture?.finishWhisper){capture.finishWhisper();return;}
  if (action==='voice-start') startVoice();
  if (action==='voice-stop') stopVoice();
  if (action==='voice-cancel') { closeMic(); examMessage=''; render(); }
  if (action==='voice-text') voiceSubmit($('voice-text')?.value || '');
}
