// node --test win/beta7/test/tempo.test.js
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm');
const env=vm.createContext({console});
vm.runInContext('const buFirst=(a,t)=>{let i=0;while(i<a.length&&a[i]<t)i++;return i};'+fs.readFileSync(path.join(__dirname,'..','tempo.js'),'utf8')+';globalThis.T={tpParts,tpBeats,tpDown,tpPickup,tpLead,tpPunch,tpPlace,tpSmooth,tpWhole,tpSteady}',env);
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

test('punch: a kick moves the low end and the mids, an off-beat bass only the low end',()=>{
 const n=2000,low=new Float32Array(n),mid=new Float32Array(n),hit=(e,i,v)=>{for(let k=0;k<12;k++)e[i+k]+=v*Math.exp(-k/5)};
 for(let i=20;i<n-40;i+=40){hit(low,i,.6);hit(mid,i,1);hit(low,i+20,1)}
 const p=T.tpPunch(low,mid),mean=d=>{let s=0,c=0;for(let i=20;i<n-40;i+=40){s+=p[i+d];c++}return s/c};
 assert.ok(mean(0)>.4);assert.ok(mean(20)<.1*mean(0));
 // The loudest onsets lie on the off-beat bass, the grid still goes to the kick
 const on=new Float32Array(n);for(let i=20;i<n-40;i+=40){on[i]=.8;on[i+20]=2}
 const f=T.tpPlace(on,p,FPS,{from:0,to:n/FPS,bpm:60*FPS/40}),x=(f.start*FPS-20)/40;assert.ok(Math.abs(x-Math.round(x))<.06,'Lage '+x)
});
test('a ramp from 120 to 145 BPM is followed hit by hit',()=>{
 const beats=[],on=new Float32Array(Math.ceil(170*FPS)),put=t=>{const x=t*FPS,i=Math.floor(x);on[i]+=2*(1-x+i);on[i+1]+=2*(x-i)};
 let t=.3;while(t<165){beats.push(t);put(t);const u=Math.min(1,Math.max(0,(t-60)/20));t+=60/(120+25*u)}
 const r=T.tpBeats(on,FPS,170,120,()=>1);assert.ok(r);
 for(const b of beats.slice(4,-8))assert.ok(r.beats.some(x=>Math.abs(x-b)<.045),'Beat bei '+b.toFixed(2)+' fehlt');
 for(let i=1;i<r.beats.length;i++)assert.ok(r.beats[i]-r.beats[i-1]>.38,'doppelter Beat bei '+r.beats[i])
});
test('steps of 10 ms become a straight line, a real change of tempo stays',()=>{
 const p=60/128,rough=Array.from({length:300},(_,i)=>Math.round(i*p*100)/100);T.tpSmooth(rough).forEach((t,i)=>assert.ok(Math.abs(t-i*p)<.002,i+': '+(t-i*p)));
 const live=[];for(let t=0,q=.5;live.length<200;t+=q,q*=.998)live.push(t);T.tpSmooth(live).forEach((t,i)=>assert.ok(Math.abs(t-live[i])<=.0125))
});
test('a first bar without bass belongs to the build-up',()=>{
 const lab=['build','drop','drop','drop','drop'];T.tpPickup(lab,()=>.8,k=>[.1,.3,.9,.9,.9][k]);assert.deepEqual(lab,['build','build','drop','drop','drop'])
});
// 16 bars of drop, a verse of 8 bars, a rise without bass, 16 bars of drop.
const plan=(rise,found)=>{
 const n=40+rise,from=24,to=from+rise,lab=Array.from({length:n},(_,k)=>k<16||k>=to?'drop':k>=to-found?'build':'verse');
 const f=(a,b,c)=>Array.from({length:n},(_,k)=>k<16||k>=to?a:k<from?b:c);
 return {lab,to,f:{low:f(1,.8,.1),mid:f(1,.5,.8),high:f(1,.2,.9),roll:f(0,0,1)}}
};
test('the build-up begins where the sound changes, whatever length was found before',()=>{
 for(const rise of [4,8])for(const found of [0,2,rise,rise===8?16:8]){
  const s=plan(rise,found);T.tpLead(s.lab,s.f);
  assert.equal(s.lab.slice(0,s.to).filter(x=>x==='build').length,rise,`${rise} Takte, vorher ${found}`);
  assert.equal(s.lab[s.to],'drop');assert.equal(s.lab[s.to-1],'build');assert.ok(s.lab.slice(0,16).every(x=>x==='drop'))
 }
});
test('a drop without a lead-in still gets a short announcement',()=>{
 const n=32,lab=Array.from({length:n},(_,k)=>k<16?'verse':'drop'),one=Array(n).fill(1);
 T.tpLead(lab,{low:one,mid:one,high:one,roll:Array(n).fill(0)});
 assert.deepEqual(lab.slice(11,17),['verse','build','build','build','build','drop'])
});
// Kicks on every beat, a louder off-beat bass, both with punch. from = first beat in seconds
const heard=(from,loud,bpm=125,dur=120)=>{
 const n=Math.ceil(dur*FPS)+2,on=new Float32Array(n),punch=new Float32Array(n),p=60/bpm,put=(t,v)=>{const x=t*FPS,i=Math.floor(x);if(i+1<n){on[i]+=v*(1-x+i);on[i+1]+=v*(x-i);for(let d=-1;d<2;d++)if(i+d>=0)punch[Math.round(x)+d]=v}};
 for(let t=from;t<dur;t+=p){put(t,1);put(t+p/2,loud)}
 return {on,punch,dur,bpm,p}
};
test('a track that begins on the beat is not counted from its louder off-beat',()=>{
 const x=(g,p)=>Math.abs(g.start/p-Math.round(g.start/p));
 let s=heard(0,1.6),g=T.tpWhole(s.on,s.punch,FPS,s.dur,s.bpm);assert.ok(g.begin&&x(g,s.p)<.05,'Lage '+x(g,s.p));
 // Hardly anything at the beginning's place: the hits decide
 s=heard(0,4);g=T.tpWhole(s.on,s.punch,FPS,s.dur,s.bpm);assert.ok(!g.begin&&x(g,s.p)>.45);
 // A track that begins somewhere else follows its hits
 s=heard(.12,.3);g=T.tpWhole(s.on,s.punch,FPS,s.dur,s.bpm);assert.ok(!g.begin&&Math.abs(g.start/s.p%1-.25)<.03)
});
test('the beginning of the file is the first of a bar unless the music clearly says otherwise',()=>{
 const s=heard(0,.3),beats=Array.from({length:240},(_,i)=>i*s.p),level=first=>(l,r)=>{const k=Math.round(l/s.p)-first;return ((k%4)+4)%4===3?.2:.9-.4*(Math.floor(k/16)%2)};
 const g=f=>T.tpSteady(s.on,s.punch,FPS,s.dur,s.bpm,beats,f),flat=g(()=>.5);assert.equal(flat.first,0);
 assert.equal(g(level(0)).first,0);assert.equal(g(level(2)).first,2)
});
