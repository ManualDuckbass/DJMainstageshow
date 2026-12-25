// node --test win/beta7/test/showfile.test.js
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm');
const store=new Map(),env=vm.createContext({console,Blob,TextEncoder,clone:x=>JSON.parse(JSON.stringify(x)),readLocal:(k,d)=>store.has(k)?JSON.parse(store.get(k)):d,writeLocal:(k,v)=>store.set(k,JSON.stringify(v))});
vm.runInContext(fs.readFileSync(path.join(__dirname,'..','showfile.js'),'utf8')+';globalThis.S={sfPack,sfRead,sfCheck,sfSeed,sfHead}',env);
const {S}=env,plain=x=>JSON.parse(JSON.stringify(x)),genres=['edm','trap'],labels=['intro','drop'];
const show=()=>({v:1,name:'Körper',type:'audio/wav',bpm:120,beats:Array.from({length:32},(_,i)=>i/2),shift:0,times:[{t0:0,lab:'intro'},{t0:8,lab:'drop'}],
 plan:{genre:'trap',seed:7,color:5,shape:3,edits:{},feel:'half'},cues:[{t:1},{t:'x'},null],verses:null});
const track=new Blob([Uint8Array.from({length:5000},(_,i)=>i%256)]);
test('a packed show comes back with the untouched track',async()=>{
 const r=await S.sfRead(S.sfPack(show(),track),genres,labels);
 assert.deepEqual(Buffer.from(await r.track.arrayBuffer()),Buffer.from(await track.arrayBuffer()));
 assert.equal(r.track.type,'audio/wav');assert.equal(r.show.name,'Körper');assert.match(r.show.id,/^[0-9a-f]{8}$/);
 assert.deepEqual(plain(r.show.beats),show().beats);assert.deepEqual(plain(r.show.plan),show().plan);assert.equal(r.show.cues.length,1)
});
test('foreign, cut and broken files are refused with a reason',async()=>{
 const read=b=>S.sfRead(b,genres,labels),whole=S.sfPack(show(),track);
 await assert.rejects(read(track),/keine Mainstage-Show/);await assert.rejects(read(new Blob([])),/keine Mainstage-Show/);
 await assert.rejects(read(whole.slice(0,200)),/unvollständig/);
 await assert.rejects(read(new Blob([S.sfHead,'0000000003\n','{a}','x'])),/beschädigt/);
 for(const change of [d=>d.v=2,d=>d.beats[3]=0,d=>d.beats[3]=null,d=>d.bpm=0,d=>d.times=[],d=>d.times[1].lab='<b>',d=>d.plan.genre='x',d=>d.plan.color=6,d=>delete d.plan.shape,d=>d.plan.edits=null,d=>delete d.plan]){
  const d=show();change(d);await assert.rejects(read(S.sfPack(d,track)),/beschädigt/)
 }
});
test('opening again keeps the changes made on this PC',()=>{
 const s=show();S.sfSeed({...s,cues:[]},'id-1',16);
 const own=JSON.parse(store.get('ms-show-v2:id-1'));assert.equal(own.id,'id-1');own.seed=99;store.set('ms-show-v2:id-1',JSON.stringify(own));
 S.sfSeed({...s,cues:[]},'id-1',16);assert.equal(JSON.parse(store.get('ms-show-v2:id-1')).seed,99);
 assert.equal(JSON.parse(store.get('ms-show-v2:id-1:save')).plan.seed,7);assert.equal(JSON.parse(store.get('ms-edit:audio:id-1')).secT.length,2)
});
