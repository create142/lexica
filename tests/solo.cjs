const assert=require('node:assert'),vm=require('node:vm'),fs=require('fs');
let el={dataset:{release:"new"},addEventListener(){},showModal(){},querySelectorAll:()=>[],querySelector:()=>null};
const c=vm.createContext({console,assert,document:{getElementById:()=>el,addEventListener(){}},window:{addEventListener(){}},location:{hash:'#/train'},history:{replaceState(){},pushState(){}},scrollTo(){},localStorage:{getItem(){},setItem(){}}});
for(let f of ['words','notes','whisper-mic','voice','exam','marathon','custom','app'])vm.runInContext(fs.readFileSync(f+'.js','utf8'),c,{filename:f});
vm.runInContext(`
for(let i=0;i<100;i++){
 const ids=shuffle(WORDS).map(w=>w.id.split('.')[0]);
 assert(!ids.some((id,j)=>ids[j-1]===id));
}
assert(training().includes('Самопроверка'));
go('solo');
for(const w of WORDS)assert(notes[w.id],w.id);
for(chapter=0;chapter<lessons.length;chapter++)lesson();
for(const lang of ['ru','la']){
 const seen=new Set();
 for(let i=0;i<3;i++){
  soloAction('solo-start',lang);
  assert.equal(new Set(solo.deck.map(w=>w.id)).size,93);
  for(const w of solo.deck){
   const hidden=soloPage();
   assert(hidden.includes('Показать ответ'));
   if(w.id==='78'){
    if(lang==='ru')assert(!hidden.includes('a priori'));
    else assert(!hidden.includes('предшествующего'));
    soloAction('solo-show');
    const page=soloPage();
    assert.equal(soloVariants[78].filter(v=>page.includes(v)).length,1);
    seen.add(solo.translation);
    assert.equal(soloPage(),page);
   }
   soloAction('solo-next');
  }
  assert(soloPage().includes('Все карточки пройдены'));
 }
 assert.equal(seen.size,3);
 soloAction('solo-mode','all');
 soloAction('solo-start',lang);
 const order=solo.deck;
 for(const w of order){
  const before=soloPage(),at=solo.i;
  assert.equal(before.includes(w.ru),lang==='ru');
  soloAction('solo-show');
  assert(soloPage().includes(w.ru));
  if(w.id==='78'){
   const prev=soloLast[78];
   soloAction('solo-mode','one');
   assert(!soloPage().includes(w.ru));
   const one=solo.translation;
   soloAction('solo-mode','all');
   assert(soloPage().includes(w.ru));
   soloAction('solo-mode','one');
   assert.equal(solo.translation,one);
   assert.equal(soloLast[78],(prev+1)%3);
   assert(solo.open&&solo.deck===order&&solo.i===at);
   soloAction('solo-mode','all');
  }
  soloAction('solo-next');
 }
 soloAction('solo-mode','one');
}
`,c);
console.log('Solo practice passed');
