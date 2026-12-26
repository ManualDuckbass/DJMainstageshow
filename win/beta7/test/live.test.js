// node --test win/beta7/test/live.test.js
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm');
const load=(more={})=>{
 const env=vm.createContext({console,Math,actx:null,audio:{paused:false},isIdle:false,A:{bridges:[{at:60,p:.5}]},clamp:(x,a,b)=>Math.min(b,Math.max(a,x)),lerp:(a,b,t)=>a+(b-a)*t,...more});
 vm.runInContext(fs.readFileSync(path.join(__dirname,'..','live.js'),'utf8')+';globalThis.L={soundLag,nearDrop,levelSlow,levelMoved,warmUp,cap:()=>levelCap}',env);return env};
test('the delay of the sound device is followed calmly, a change of the device at once',()=>{
 const env=load();assert.equal(env.L.soundLag(),0);
 env.actx={state:'running',baseLatency:.01,outputLatency:.04};assert.ok(Math.abs(env.L.soundLag()-.05)<1e-9);
 env.actx.outputLatency=.06;const small=env.L.soundLag();assert.ok(small>.05&&small<.052);
 env.actx.outputLatency=.24;assert.ok(Math.abs(env.L.soundLag()-.25)<1e-9);
 env.audio.paused=true;env.actx.outputLatency=0;assert.ok(Math.abs(env.L.soundLag()-.25)<1e-9,'Pause behält den Wert');
 env.audio.paused=false;env.actx.outputLatency=9;assert.equal(env.L.soundLag(),.6)
});
test('no change of quality from four beats before to four seconds after a drop',()=>{
 const {L}=load();assert.deepEqual([57.9,58.1,60,63.9,64.1].map(L.nearDrop),[false,true,true,true,false])
});
test('a quality that was too much is not tried again',()=>{
 const {L}=load();assert.equal(L.cap(),2);
 L.levelMoved(1,2,1000);L.levelMoved(-1,1,9000);assert.equal(L.cap(),1);
 const b=load().L;b.levelMoved(1,2,1000);b.levelMoved(-1,1,90000);assert.equal(b.cap(),2,'später gilt es als neue Lage')
});
test('getting the lights ready leaves everything as it was, also after an error',()=>{
 const objects=()=>[{visible:false,frustumCulled:true},{visible:true,frustumCulled:false,isInstancedMesh:true,count:0},{visible:true,frustumCulled:true,geometry:{drawRange:{count:0}}}];
 for(const fails of [false,true]){
  const list=objects(),master={value:1};let seen=0;
  const {L}=load({scene:{traverse:f=>list.forEach(f)},finalFx:{uniforms:{uMaster:master}},Uint8Array,
   composer:{render(){seen++;assert.ok(list.every(o=>o.visible&&!o.frustumCulled));assert.equal(list[1].count,1);assert.equal(list[2].geometry.drawRange.count,3);assert.equal(master.value,0);if(fails)throw Error('Grafik')}},
   renderer:{getContext:()=>({readPixels(){}})}});
  if(fails)assert.throws(()=>L.warmUp(),/Grafik/);else L.warmUp();
  assert.equal(seen,1);assert.deepEqual(list,objects());assert.equal(master.value,1)
 }
});
