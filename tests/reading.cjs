const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const context = vm.createContext({assert, document:{addEventListener(){}},window:{addEventListener(){}}});
for(const f of ['words.js','voice.js','marathon.js','custom.js']){
  vm.runInContext(fs.readFileSync(f,'utf8'),context,{filename:f});
}
vm.runInContext(`
for(const w of WORDS){
  for(const s of [w.la,w.say,w.say.replaceAll('́','').replaceAll('э','е').toUpperCase()]){
    assert(customMatches(w,s,true),w.id+' '+s);
  }
  assert(customMatches(w,w.ru,false));
  for(const other of WORDS){
    if(w===other)continue;
    for(const s of [other.la,other.say])assert(!customMatches(w,s,true),w.id+' '+s);
  }
}
const check=(id,text,expected)=>assert.equal(customMatches(WORDS.find(w=>w.id===String(id)),text,true),expected,text);
check(49,'Персона алини юрис',true);
check(49,'Persona aliēni iuris',true);
check(49,'персона суи юрис',false);
check(49,'персона юрис',false);
check(49,'юрис алини персона',false);
check(42,'персона грата',false);
check(42,'persona grata',false);
check(87,'вето',true);
check(9,'юс преториум',true);
check(83,'мала фиде',false);
check(113,'бис ин идем',false);
check(36,'лекс ретро нон агит',true);
check(36,'лекс ретро агит',false);
`,context);
console.log('Latin spelling and Cyrillic reading checks passed');
