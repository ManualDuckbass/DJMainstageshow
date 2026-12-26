// node --test win/beta7/test/buildup.test.js
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm');
const env=vm.createContext({console,Float32Array,Float64Array,Uint8Array});
vm.runInContext(fs.readFileSync(path.join(__dirname,'..','buildup.js'),'utf8')+
 ';globalThis.B={buildConfig,buLockBeats,buOnsets,buTone,buStates,buSchedule,buFlow,buRest,buRaster,buWidth,buLit,buPlan,buRollGap,buTrackPhases}',env);
const {B}=env,SR=22050,BPM=130,P=60/BPM;
const near=(a,b,tol,msg)=>assert.ok(Math.abs(a-b)<=tol,`${msg||''} ${a} statt ${b}`);
const random=seed=>()=>(seed=seed*16807%2147483647)/2147483647;
function fft(re,im){const n=re.length;for(let i=1,j=0;i<n;i++){let b=n>>1;for(;j&b;b>>=1)j^=b;j^=b;if(i<j){[re[i],re[j]]=[re[j],re[i]];[im[i],im[j]]=[im[j],im[i]]}}
 for(let l=2;l<=n;l<<=1){const a=-2*Math.PI/l,h=l>>1;for(let i=0;i<n;i+=l)for(let j=0;j<h;j++){const c=Math.cos(a*j),s=Math.sin(a*j),x=re[i+j+h]*c-im[i+j+h]*s,y=re[i+j+h]*s+im[i+j+h]*c;re[i+j+h]=re[i+j]-x;im[i+j+h]=im[i+j]-y;re[i+j]+=x;im[i+j]+=y}}}

// 8 bars groove, 4 bars break, 8 bars build-up (roll 1/4 to 1/32, riser), 8 bars drop
const RATE=[1,1,1,1,2,2,4,8];
function song(o={}){
 const {riser=.10,roll=true,bpm=BPM}=o,p=60/bpm,bars=28,n=Math.round(bars*4*p*SR),x=new Float32Array(n),rnd=random(7),hits=[],kicks=[];
 const kick=t=>{kicks.push(t);let ph=0;for(let i=0,s=Math.round(t*SR);i<.22*SR&&s+i<n;i++){ph+=2*Math.PI*(45+130*Math.exp(-i/SR*40))/SR;x[s+i]+=.8*Math.sin(ph)*Math.exp(-i/SR*13)}};
 const snare=(t,v,d)=>{hits.push(t);for(let i=0,s=Math.round(t*SR);i<d*SR&&s+i<n;i++)x[s+i]+=v*Math.exp(-i/SR*5/d)*(.6*(rnd()*2-1)+.4*Math.sin(2*Math.PI*210*i/SR))};
 for(let b=0;b<bars;b++){
  if(b<8||b>=20)for(let q=0;q<4;q++)kick((4*b+q)*p);
  if(roll&&b>=12&&b<20){const r=RATE[b-12];for(let k=0;k<4*r;k++)snare((4*b+k/r)*p,.42-.03*(b-12),Math.min(.09,.7*p/r))}
 }
 let last=0;for(let i=Math.round(48*p*SR);i<80*p*SR;i++){const u=(i/SR-48*p)/(32*p),w=rnd()*2-1;last+=(.08+.8*u)*(w-last);x[i]+=riser*(.1+u)*last}
 return {x,hits,kicks,p,bars,beats:Float64Array.from({length:bars*4+1},(_,i)=>i*p)}
}
const S=song(),on=B.buOnsets([S.x],SR);
const built=()=>B.buSchedule(S.beats,on.t,48,80,S.beats[79]);

test('fast onsets: every hit of a 1/4 to 1/32 roll under a riser is found once',()=>{
 let found=0;for(const t of S.hits)if(on.t.some(x=>Math.abs(x-t)<.015))found++;
 assert.ok(found/S.hits.length>.95,found+' von '+S.hits.length);
 const inside=on.t.filter(t=>t>48*P-.02&&t<80*P-.02);
 const extra=inside.filter(x=>!S.hits.some(t=>Math.abs(x-t)<.02)).length;
 assert.ok(extra<=S.hits.length*.06,extra+' falsche');
 const fast=inside.filter(t=>t>76*P),gaps=fast.slice(1).map((t,i)=>t-fast[i]);
 near(gaps.sort((a,b)=>a-b)[gaps.length>>1]*1000,57.7,4)
});
test('a riser loud enough to hide hits does not slow the light down',()=>{
 for(const riser of [.05,.16,.25]){
  const s=song({riser}),o=B.buOnsets([s.x],SR),r=B.buSchedule(s.beats,o.t,48,80,s.beats[79]),want=s.hits.filter(t=>t<s.beats[79]-.01);
  const got=want.filter(t=>r.pulses.some(x=>Math.abs(x.time-t)<.01)).length;
  assert.ok(got/want.length>(riser===.16?.85:.97),riser+': '+got+' / '+want.length); // .16 = roll partly below the noise
  for(let i=1;i<r.pulses.length;i++)assert.ok(r.pulses[i].sub>=r.pulses[i-1].sub);
assert.ok(r.pulses.length<=want.length*1.1,riser+': '+r.pulses.length)
 }
});
test('a riser without a roll does not invent a fast roll',()=>{
 const s=song({roll:false}),o=B.buOnsets([s.x],SR),r=B.buSchedule(s.beats,o.t,48,80,s.beats[79]);
 assert.equal(r.heard,false);assert.ok(r.pulses.every(x=>x.source==='grid'))
});
test('reference timing at 130 BPM: spacing 461/230/115/57 ms and flash ceilings',()=>{
 const r=built();assert.equal(r.heard,true);
 for(const [bar,gap,lo,hi] of [[1,461,130,170],[4.5,230,80,100],[6.25,115,40,50],[7.25,57,20,28]]){
  const t=S.beats[48]+bar*4*P,x=r.pulses.filter(q=>q.time>=t-1e-6)[0];
  near(x.gap*1000,gap,1,'Abstand');assert.ok(x.len*1000>=lo&&x.len*1000<=hi+1e-6,'Blitz '+x.len*1000);assert.ok(x.len<=.5*x.gap)
 }
 for(let i=1;i<r.pulses.length;i++)assert.ok(r.pulses[i].time>=r.pulses[i-1].time+r.pulses[i-1].len+.03)
});
test('each roll hit is one light pulse at 60 and 120 frames per second',()=>{
 const r=built();
 for(const fps of [60,120])for(const shift of [0,.3,.77]){
  let seen=0,was=false;
  for(let f=0;f<S.beats[80]*fps;f++){const t=(f+shift)/fps;let e=null;for(const x of r.pulses)if(x.time<=t+1e-6)e=x;const lit=!!e&&B.buLit(e,t,1/fps);if(lit&&!was)seen++;was=lit}
  assert.equal(seen,r.pulses.length,fps+' fps')
 }
});
test('frames that are too long play every second hit instead of a continuous light',()=>{
 const r=built(),fast=r.pulses.filter(x=>x.sub===8);let run=0,most=0,seen=0;
 for(let t=fast[0].time;t<fast.at(-1).time;t+=1/30){let e=null;for(const x of r.pulses)if(x.time<=t+1e-6)e=x;if(B.buLit(e,t,1/30)){if(!run)seen++;run++}else run=0;most=Math.max(most,run)}
 assert.ok(most<=2);assert.ok(Math.abs(seen-fast.length/2)<=1)
});
test('standard grid: bars 1-4 1/4, 5-6 1/8, 7 1/16, 8 1/32',()=>{
 const r=B.buSchedule(S.beats,new Float64Array(0),48,80,S.beats[79]);
 for(let b=0;b<8;b++)assert.equal(r.pulses.filter(x=>x.time>=S.beats[48+4*b]-1e-6&&x.time<S.beats[52+4*b]-1e-6).length,b<7?4*RATE[b]:24)
});
test('clock lock: 8 bars without a kick stay on the grid, whatever the tracker did',()=>{
 for(const bpm of [124,130,145]){
  const p=60/bpm,truth=Array.from({length:97},(_,i)=>i*p),kicks=truth.filter((_,i)=>i<32||i>=64),rnd=random(3);
  const drift=truth.map((t,i)=>i>=32&&i<64?t+.12*p*Math.sin((i-31)*.5):t+.002*(rnd()-.5));
  const lost=drift.filter((_,i)=>i!==40&&i!==47),twice=drift.flatMap((t,i)=>i>=36&&i<60?[t,(t+drift[i+1])/2]:[t]);
  for(const beats of [drift,lost,twice]){const r=B.buLockBeats(beats,kicks);assert.equal(r.length,97);r.forEach((t,i)=>near(t,truth[i],.004,'Beat '+i))}
  const k=B.buLockBeats(drift,kicks,true);assert.equal(k.length,97);k.forEach((t,i)=>near(t,truth[i],.004))
 }
});
test('clock lock: a real tempo change and tracks without a steady kick stay untouched',()=>{
 let t=0;const b=[];for(let i=0;i<120;i++){b.push(t);t+=60/(i<40?124:i<80?130:136)}
 const r=B.buLockBeats(b,b.filter((_,i)=>i<40||i>=80));for(let i=42;i<78;i++)near(r[i],b[i],1e-9);
 assert.equal(B.buLockBeats(b,b.filter((_,i)=>i%3===0)),b)
});
function analysed(o){
 const s=song(o),a={beats:s.beats,period:s.p,roll:B.buOnsets([s.x],SR),tone:B.buTone([s.x],SR,fft),hits:{sync:{t:Float64Array.from(s.kicks)}}};B.buTrackPhases(a);return a
}
test('phases: groove, breakdown, build-up, drop without flicker',()=>{
 for(const bpm of [124,130,145]){
  const a=analysed({bpm}),path=Array.from(a.phase).filter((x,i,l)=>x!==l[i-1]);
  assert.deepEqual(path,[0,1,2,3]);assert.equal(a.phase.indexOf(3),80,'Drop auf Beat 1');assert.ok(a.phase.indexOf(2)<74&&a.phase.indexOf(2)>=48)
 }
});
test('a louder but not denser break is no build-up',()=>{
 const a=analysed({roll:false});assert.ok(!Array.from(a.phase).includes(2))
});
test('drop cue: the pulses end one beat ahead when the music goes on, drop on the confirmed kick',()=>{
 const a=analysed();
 for(const [genre,beats] of [['house',1],['edm',1],['techno',1],['trap',1]])for(const late of [0,.018]){
  const at=S.beats[80]+late,p=B.buPlan(a,{bar:20},at,{lab:'build',b0:12},0,genre);
  assert.equal(p.bars,8);near(p.dark,S.beats[80-beats],1e-9);assert.equal(p.at,at);assert.equal(p.confirmed,true);assert.ok(p.pulses.every(x=>x.time<p.dark))
 }
 assert.equal(B.buPlan(a,{bar:20},S.beats[80],{lab:'break',b0:8},0,'edm').bars,8,'ohne Markierung erkannt')
});

// ---------- flowing build-up ----------
const slots=(from,to,sub,skip=()=>false)=>{const o=[];for(let b=from;b<to;b++)for(let s=0;s<sub;s++)if(!skip(b))o.push((b+s/sub)*P);return Float64Array.from(o)};
const smooth=r=>{for(let i=1;i<r.pulses.length;i++){const a=r.pulses[i-1],b=r.pulses[i];assert.ok(b.r>=a.r-1e-9,'Rate fällt');assert.ok(b.r-a.r<.3*Math.max(.25,b.pos-a.pos)+.02,'Sprung '+a.r+' > '+b.r+' bei '+b.pos)}};
test('flow: a steady 1/16 hat opens up without a jump and never gets faster than the music',()=>{
 const beats=Float64Array.from({length:140},(_,i)=>i*P),hats=slots(32,88,4),r=B.buFlow(beats,new Float64Array(0),hats,32,88,88*P);
 assert.equal(r.top,4);smooth(r);
 for(const x of r.pulses)assert.ok(hats.some(t=>Math.abs(t-x.time)<1e-6));
 assert.ok(r.pulses[0].r<.05&&r.pulses.at(-1).r>1.9);
 for(const level of [1,2]){const w=r.pulses.filter(x=>x.level===level).map(x=>x.w);assert.ok(w[0]<.15&&w.at(-1)>.95);for(let i=1;i<w.length;i++)assert.ok(w[i]>=w[i-1]-1e-9&&w[i]-w[i-1]<.2)}
 for(let i=1;i<r.pulses.length;i++)assert.ok(r.pulses[i].time>=r.pulses[i-1].time+r.pulses[i-1].len+.015)
});
test('flow: nothing audible ends at 1/16, a real roll keeps every hit',()=>{
 const none=B.buFlow(S.beats,new Float64Array(0),null,48,80,S.beats[79]);assert.equal(none.top,4);smooth(none);
 const r=B.buFlow(S.beats,on.t,null,48,80,S.beats[79]),old=built();
 assert.equal(r.heard,true);assert.equal(r.top,8);assert.equal(r.pulses.length,old.pulses.length);
 assert.ok(r.pulses.every(x=>x.w>=.3&&x.w<=1));
 for(let i=1;i<r.pulses.length;i++)assert.ok(r.pulses[i].r-r.pulses[i-1].r<.2)
});
test('stop before the drop is found, a loud riser is none',()=>{
 const beats=Float64Array.from({length:100},(_,i)=>i*P),fps=10,mk=f=>Float32Array.from({length:Math.ceil(100*P*fps)},(_,i)=>f(i/fps/P));
 const a=f=>({beats,roll:{t:new Float64Array(0)},hats:{t:slots(16,72,4)},tone:{fps,bright:mk(f)}});
 assert.equal(B.buRest(a(b=>b<72?1:.35),16,80),72);assert.equal(B.buRest(a(b=>b<72?1:1.2),16,80),-1);assert.equal(B.buRest(a(()=>1),16,72),-1)
});
