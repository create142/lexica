// The recognizer returns free speech. No expected words are supplied as hints.
let capture = null;
let examMessage = '';
let browserVoiceAllowed = false;

function cleanVoice(text) {
  return text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/э/g, 'е').replace(/[^а-яa-z0-9]+/g, ' ').trim();
}
function latinAnswer(word, transcript) {
  const spoken = cleanVoice(transcript);
  if (!spoken) return false;
  const forms = [word.la, word.say];
  for (const form of [word.la, word.say]) {
    const parts = form.split(/;|\?|, мн\. ч\./).map(s => s.trim()).filter(Boolean);
    for (const part of parts) {
      forms.push(part, part.replace(/\([^)]*\)/g, ''));
      if (word.id === '9' || word.id === '3') {
        const alias = part.match(/\(([^)]+)\)/);
        if (alias) forms.push(alias[1]);
      }
    }
  }
  return forms.some(form => cleanVoice(form) === spoken);
}
function closeMic() {
  const session = capture;
  capture = null;
  if (!session) return;
  clearTimeout(session.timer);
  clearTimeout(session.deadline);
  try { session.rec.abort(); } catch {}
}
function voiceControls() {
  const R = window.SpeechRecognition || window.webkitSpeechRecognition;
  let control = '';
  if (capture) {
    control = capture.phase === 'listening' ? button('Завершить ответ','voice-stop','','primary','mic') : '';
    control += button('Отменить','voice-cancel');
  } else if (R) {
    control = button(browserVoiceAllowed ? 'Записать ответ' : 'Включить распознавание','voice-start','','primary','mic');
  }
  const note = !R ? 'Здесь браузер не поддерживает голосовой ввод сайта. Используйте микрофон клавиатуры в поле ниже.' :
    (!browserVoiceAllowed ? 'При включении браузер может отправить звук в свою службу распознавания.' : '');
  return '<div class="actions">'+control+'</div><p role="status">'+esc(examMessage || note)+'</p>'+
    (!capture ? '<details><summary>Ответ через клавиатуру или диктовку</summary><label>Ваш ответ<input class="search" id="voice-text" autocomplete="off" spellcheck="false"></label>'+button('Проверить ответ','voice-text')+'</details>' : '');
}
function voiceSubmit(text) {
  if (!text.trim()) { examMessage='Пустой ответ. Попробуйте ещё раз.'; render(); return; }
  if (screen === 'exam' && ticket?.status === 'active' && !ticket.feedback) {
    const word = words.get(ticket.deck[ticket.answers.length]);
    submitExam(latinAnswer(word,text) ? word.id : null,text);
  } else if (screen === 'marathon' && marInside && marRun()?.phase === 'ask') {
    const word = words.get(marCurrent(marRun()));
    gradeMar(marDirection === 'rl' ? latinAnswer(word,text) : matchesRussian(word,text),text);
  }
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
  if (action==='voice-start') startVoice();
  if (action==='voice-stop') stopVoice();
  if (action==='voice-cancel') { closeMic(); examMessage=''; render(); }
  if (action==='voice-text') voiceSubmit($('voice-text')?.value || '');
}
