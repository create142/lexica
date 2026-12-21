const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const handlers=[],input={value:'',focus(){},select(){}};
let saved;
const ctx=vm.createContext({assert,screen:'marathon',window:{addEventListener(){},confirm:()=>true},
 document:{addEventListener(event,fn){if(event==='submit')handlers.push(fn)}},
 submit(value){input.value=value;for(const fn of handlers)fn({target:{id:'mar-form'},preventDefault(){}})},
 localStorage:{getItem(){},setItem(k,v){saved=JSON.parse(v)}},read:()=>saved,
 performance:{now:()=>0},setInterval(){},clearInterval(){},stopAudio(){},leaveExam(){},
 shuffle:a=>[...a],$:id=>id==='mar-input'?input:null,norm:s=>s,esc:s=>s,head:()=>'',button:()=>'',meter:()=>''});
for(const f of ['words','voice','marathon','custom'])vm.runInContext(fs.readFileSync(f+'.js','utf8'),ctx);
vm.runInContext(`
const words=new Map(WORDS.map(w=>[w.id,w]));
assert.equal(words.size,93);
assert.equal(new Set(WORDS.map(w=>w.la)).size,93);
assert.deepEqual(words.get('73').refs,['73','105']);
assert(!words.has('89'));
function render(){marathonPage()}
const prev=createMar();prev.pending=[...new Set(prev.pending.map(id=>id.split('.')[0]))];prev.pending.unshift('89');prev.opts=['89','2','3','4'];prev.elapsed=16000;
marData['rl-choice']=prev;migrateMarathons();
assert.equal(prev.pending.length,93);assert.equal(prev.elapsed,16000);assert.equal(new Set(prev.pending).size,93);assert(prev.pending.every(id=>words.has(id)));
assert(prev.opts.includes('1')&&!prev.opts.includes('89'));
for(const dir of ['rl','lr']){
 marathonAction('mar-menu');marathonAction('mar-dir',dir);marathonAction('mar-method','type');marathonAction('mar-open');
 assert(marathonPage().includes('mar-input'));
 const r=marRun();
 submit('   ');assert.equal(r.attempts,0);
 submit('неверно');assert.equal(r.phase,'ask');assert(marathonPage().includes('неверно'));
 marathonAction('mar-skip');assert.equal(r.later.length,1);
 for(let i=1;i<WORDS.length;i++){
  const w=words.get(marCurrent(r));
  submit(dir==='lr'?w.ru:w.id==='49'?'Персона алини юрис':i%2?w.la:w.say);
  assert.equal(r.phase,'correct',w.la);marathonAction('mar-next');
 }
 marathonAction('mar-review');marathonAction('mar-hint');marathonAction('mar-next');
 assert.equal(r.passed,WORDS.length-1);assert.equal(r.helped,1);
 assert(read().times[dir+'-type']);
}
`,ctx);
console.log('Written marathon passed in both directions');