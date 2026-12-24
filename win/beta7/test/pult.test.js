const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm');
const dir=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(dir,f),'utf8');
const env=vm.createContext({console});
vm.runInContext(read('pultscenes.js')+';globalThis.P={pultFactory,pultGroups,pultLook,pultStep,pultAt,pultRender,pultMix,pultCheck,pultLibrary,pultStore,pultPack,pultFollow,pultLength,pultCopy}',env);
const {P}=env,plain=v=>JSON.parse(JSON.stringify(v));
// The names the stage really knows, read from the page itself.
const page=fs.readFileSync(path.join(dir,'../../focus131.html'),'utf8');
const keys=(from)=>{const s=page.slice(page.indexOf(from)+from.length);return [...s.slice(0,s.indexOf('};')).matchAll(/(\w+):/g)].map(m=>m[1])};
const allow={move:keys('const moves={'),laser:keys('const lasers={'),led:keys('const LED = {')};
const scene=(steps,o={})=>({id:'x',name:'x',group:'own',key:'',press:'toggle',after:'loop',loops:1,steps,...o});

test('Fertige Szenen: jede Rubrik gefüllt, alle Namen kennt die Bühne',()=>{
 for(const g of ['intro','build','drop','outro'])assert.ok(P.pultFactory.filter(s=>s.group===g).length>=3,g);
 assert.equal(new Set(P.pultFactory.map(s=>s.id)).size,P.pultFactory.length);
 const taken=P.pultFactory.map(s=>s.key).filter(Boolean);assert.equal(new Set(taken).size,taken.length);
 for(const s of P.pultFactory){
  // Checking repairs unknown values. Nothing may need repair.
  assert.deepEqual(plain(P.pultCheck(s,allow)),plain(s),s.id);
  if(!['loop','hold','auto'].includes(s.after))assert.ok(P.pultFactory.some(x=>x.id===s.after),s.after);
  if(s.group!=='own')assert.equal(P.pultLength(s)%4,0,s.id+' endet auf dem Takt')
 }
});
test('Build-Ups werden schneller, enden dunkel und führen in einen Drop',()=>{
 for(const s of P.pultFactory.filter(s=>s.group==='build'&&s.after!=='loop')){
  const t=s.steps.slice(0,-1).map(x=>+x.look.tempo);assert.ok(t.every((x,i)=>!i||x>=t[i-1]),s.id);
  const end=s.steps.at(-1).look;assert.ok(Object.values(end.groups).every(g=>!g.level)&&!end.ledLevel&&!end.tubes);
  assert.equal(P.pultFactory.find(x=>x.id===s.after).group,'drop')
 }
});
test('Schritte wechseln auf den Schlag, Überblendung läuft gleichmäßig',()=>{
 const s=scene([P.pultStep(4,{lv:0}),P.pultStep(4,{lv:100,t:2},2)]);
 assert.equal(P.pultAt(s,3.99).i,0);assert.equal(P.pultAt(s,4).i,1);assert.equal(P.pultAt(s,8).i,0);
 const lv=p=>P.pultRender({},s,P.pultAt(s,p),.5).groups.floor.level;
 assert.equal(lv(0),0);assert.equal(lv(4),0);assert.ok(Math.abs(lv(5)-50)<1e-6);assert.equal(lv(6.5),100)
});
test('Bewegung läuft über Schritt- und Schleifengrenzen ohne Sprung',()=>{
 for(const s of P.pultFactory){
  let last=P.pultAt(s,0).move;
  for(let p=.05;p<P.pultLength(s)*2.5;p+=.05){const m=P.pultAt(s,p).move;assert.ok(m>=last-1e-6&&m-last<=.05*4+1e-6,s.id+' '+p);last=m}
 }
});
test('Fortschritt bleibt zwischen 0 und 1 und beginnt mit jeder Runde neu',()=>{
 const s=scene([P.pultStep(8,{})]);
 assert.ok(Math.abs(P.pultAt(s,4).progress-.5)<1e-9);assert.ok(Math.abs(P.pultAt(s,12).progress-.5)<1e-9);
 const b=scene([P.pultStep(8,{})],{after:'hold',loops:2});assert.ok(Math.abs(P.pultAt(b,12).progress-.75)<1e-9);
 for(const f of P.pultFactory)for(let p=0;p<200;p+=.7){const x=P.pultAt(f,p).progress;assert.ok(x>=0&&x<=1,f.id)}
});
test('Folgeszene startet exakt am Ende, Automatik übernimmt auf Wunsch',()=>{
 const find=id=>P.pultFactory.find(s=>s.id===id),b=P.pultPack(find('build-16'),find);
 const f=P.pultFollow(b,16.5);assert.equal(f.scene.id,'drop-einschlag');assert.equal(f.p.i,0);assert.equal(P.pultFollow(b,17).p.i,1);
 assert.equal(P.pultFollow(scene([P.pultStep(4,{})],{after:'auto'}),4),null);
 assert.equal(P.pultFollow(scene([P.pultStep(4,{})],{after:'hold'}),99).p.i,0)
});
test('Szenen, die aufeinander zeigen, enden beim Verpacken',()=>{
 const a=scene([P.pultStep(1,{})],{id:'a',after:'b'}),b=scene([P.pultStep(1,{})],{id:'b',after:'a'});
 const p=P.pultPack(a,id=>({a,b})[id]);assert.equal(p.then.id,'b');assert.equal(p.then.after,'hold');assert.equal(p.then.then,undefined)
});
test('Gespeichert wird nur, was geändert wurde',()=>{
 const list=P.pultLibrary(null,allow);assert.deepEqual(plain(P.pultStore(list)),{v:1,scenes:[],hidden:[]});
 list[0].name='Meins';list.push(scene([P.pultStep(4,{})],{id:'own-1'}));const gone=list.splice(3,1)[0].id;
 const st=plain(P.pultStore(list));assert.deepEqual(st.scenes.map(s=>s.id),[list[0].id,'own-1']);assert.deepEqual(st.hidden,[gone]);
 assert.deepEqual(plain(P.pultLibrary(st,allow)),plain(list))
});
test('Beschädigte Szenen werden repariert oder verworfen',()=>{
 assert.equal(P.pultCheck({id:'x',steps:[]},allow),null);assert.equal(P.pultLibrary({scenes:[null,3,{id:4}]},allow).length,P.pultFactory.length);
 const s=P.pultCheck({id:'x',group:'?',key:'##',steps:[{beats:-3,look:{ledLevel:999,laser:'zzz',a:'red',groups:{floor:{move:'constructor',level:'abc'}}}}]},allow);
 assert.equal(s.group,'own');assert.equal(s.steps[0].beats,.25);assert.equal(s.steps[0].look.ledLevel,100);assert.equal(s.steps[0].look.laser,'off');
 assert.equal(s.steps[0].look.groups.floor.move,'fan');assert.equal(s.steps[0].look.a,'#486bff')
});
