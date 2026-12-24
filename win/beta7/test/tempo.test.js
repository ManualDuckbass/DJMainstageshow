// node --test win/beta7/test/tempo.test.js
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm');
const env=vm.createContext({console});
vm.runInContext(fs.readFileSync(path.join(__dirname,'..','tempo.js'),'utf8')+';globalThis.T={tpParts,tpBeats,tpDown,tpPickup}',env);
const {T}=env,FPS=22050/256;
// parts: [seconds, bpm, quiet]. Every beat one onset, weaker ones on the off-beat, a little noise.
function track(parts){
 const dur=parts.reduce((s,p)=>s+p[0],0),on=new Float32Array(Math.ceil(dur*FPS)),beats=[];let t0=0,seed=7;
 const noise=()=>(seed=seed*16807%2147483647)/2147483647,hit=(t,v)=>{const x=t*FPS,i=Math.floor(x);on[i]+=v*(1-x+i);if(i+1<on.length)on[i+1]+=v*(x-i)};
 for(let i=0;i<on.length;i++)on[i]=.15*noise();
 for(const [len,bpm,quiet] of parts){const p=60/bpm;for(let k=0;(k+.9)*p<len;k++){const t=t0+k*p;if(!quiet){beats.push([t,k%4]);hit(t,k%4===2?2.4:2);hit(t+p/2,.9)}}t0+=len}
 // Loud on the first three beats of a bar, a pause on the fourth, another colour every four bars
 const level=(l,r)=>{const m=(l+r)/2,i=beats.findLastIndex(b=>b[0]<=m);return i<0?0:(beats[i][1]===3?.3:.9)*(i%32<16?1:.8)};
 return {on,dur,beats,level}
}
test('steady tracks keep their grid',()=>{
 for(const bpm of [92,128,140,174]){const s=track([[150,bpm]]);assert.equal(T.tpBeats(s.on,FPS,s.dur,bpm,s.level),null)}
 const s=track([[60,128],[30,128,true],[60,128]]);assert.equal(T.tpBeats(s.on,FPS,s.dur,128,s.level),null)
});
test('a jump from 130 to 150 BPM gives both passages their own exact grid and keeps the bars',()=>{
 for(const pause of [0,12]){
  const s=track([[70,130],...(pause?[[pause,140,true]]:[]),[70,150]]),r=T.tpBeats(s.on,FPS,s.dur,130,s.level);
  assert.equal(r.parts.length,2);assert.ok(Math.abs(r.parts[1].bpm-150)<1.5);
  const near=(t)=>r.beats.reduce((m,x)=>Math.min(m,Math.abs(x-t)),9);
  for(const [t] of s.beats)if(t<50||t>90+pause&&t<s.dur-1)assert.ok(near(t)<.02,t+' '+near(t));
  for(let i=1;i<r.beats.length;i++){const d=r.beats[i]-r.beats[i-1];assert.ok(d>.3&&d<.7,'Abstand '+d)}
  for(const [t,k] of s.beats)if(!k&&(t<50||t>90+pause&&t<s.dur-1)){const i=r.beats.findIndex(x=>Math.abs(x-t)<.02);assert.equal((i-r.first+400)%4,0,'Takt bei '+t)}
 }
});
test('a weak pick-up bar belongs to the build-up',()=>{
 const lab=['build','drop','drop','drop','drop'];T.tpPickup(lab,k=>[.2,.4,.8,.8,.8][k]);assert.deepEqual(lab,['build','build','drop','drop','drop']);
 const full=['build','drop','drop','drop','drop'];T.tpPickup(full,k=>[.2,.8,.8,.8,.8][k]);assert.equal(full[1],'drop')
});
