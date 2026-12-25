const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm');
const dir=path.join(__dirname,'..');
const env=vm.createContext({console,lowerHit:(a,t)=>{let l=0,r=a.length;while(l<r){const m=l+r>>1;if(a[m]<t)l=m+1;else r=m}return l}});
vm.runInContext('let A=null;const project={},FX={strobe:true,laser:true};const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),lerp=(a,b,t)=>a+(b-a)*t,ease=x=>x*x*(3-2*x),TAU=Math.PI*2;'+
 ['engine.js','drops.js'].map(f=>fs.readFileSync(path.join(dir,f),'utf8')).join('\n')+
 ';globalThis.D={dpPlan,dpFigures,dpRiffs,dpLasers,dpPoses,dpStep,dpHits,dpInstruments,dropConfig,dpLaserRay,dpListen,dpPose,dpWay,dpHalf,dpHalfTime,dpHalfRuns,dpZone,dpRaces,dpForms,dpHarpRay,dpGates,dpAnswer,dpOpening,play:(a,dir,h,t)=>{A=a;const x=dpFrame(dir,t);return x&&[x,h.map(q=>dpLevel(q,dir,x))]}}',env);
const {D}=env;
// drops: list of lengths in bars. claps / offs switch the instruments on.
function song(drops,{period=60/130,claps=true,offs=true,lab='drop',hi=()=>.3,extra=[]}={}){
 const beats=[],kick=[],snare=[],hats=[],plans=[];let bar=0,idx=0;
 for(const n of drops){
  bar+=8;const s={lab,b0:bar,b1:bar+n};
  for(let k=0;k<n;k+=4)plans.push({role:lab,part:0,hero:false,mood:{heat:.7},c:{i:bar+k,end:bar+k+4,s,idx:idx++,mark:String(bar+k),direction:{why:''}}});
  bar+=n
 }
 for(let b=0;b<4*bar+8;b++){beats.push(b*period);kick.push(b*period);if(claps&&b%2)snare.push(b*period+.01);if(offs)hats.push((b+.5)*period)}
 for(const b of extra)kick.push(b*period);kick.sort((x,y)=>x-y);
 const bars=[];for(let i=0;i<=bar;i++){const x=hi(i),y=i?hi(i-1):x;bars.push({hi:x,mid:.4,lo:.5,tension:.5,change:Math.abs(x-y)})}
 return [{beats,period,context:{bars},hits:{sync:{t:kick},snare:{t:snare}},hats:{t:hats}},plans]
}
const plan=(drops,seed=5,genre='techno',o)=>{const [a,p]=song(drops,o);return [D.dpPlan(a,p,seed,genre),a,p]};

test('drops of one song open with different figures and riffs',()=>{
 for(const genre of ['house','edm','techno','trap'])for(let seed=1;seed<=60;seed++){
  const [pics]=plan([16,16,16],seed,genre),first=pics.filter(p=>p.from===0);
  assert.equal(first.length,3);
  assert.equal(new Set(first.map(p=>p.fig+p.riff)).size,3);
  let same=0;for(const k of ['fig','riff'])same+=3-new Set(first.map(p=>p[k])).size;
  assert.ok(same<=1,genre+' '+seed+' '+first.map(p=>p.fig+'/'+p.riff))
 }
});
test('without news one thing changes at a time, solo pictures stay short',()=>{
 for(let seed=1;seed<=80;seed++){
  const [pics]=plan([32],seed);assert.ok(pics.length>=4);
  for(let i=1;i<pics.length;i++){
   const p=pics[i],q=pics[i-1],solo=D.dpRiffs[q.riff].solo;
   assert.ok(p.fig!==q.fig||p.riff!==q.riff);assert.equal(p.from-q.from,solo?4:8);if(solo)assert.notEqual(p.riff,q.riff)
  }
 }
});
test('new highs bring a new picture and release the lasers',()=>{
 for(let seed=1;seed<=40;seed++){
  const [pics]=plan([16],seed,'techno',{hi:i=>i<16?.1:.35}),ear=pics[0].ear;
  assert.equal(ear.stage[0],2);assert.deepEqual([...ear.stage.slice(4,8)],[1,1,1,1]);assert.equal(ear.stage[8],2);assert.equal(ear.news[8],'neue Höhen');
  assert.ok(pics.some(p=>p.from===8))
 }
});
test('fills come from the drummer, steady music has none',()=>{
 const [[a]]=plan([16]);assert.ok(a.ear.fills.every(x=>x<0));
 const b=4*(8+7)+3,[[p]]=plan([16],5,'techno',{extra:[b+.5]});
 assert.equal(p.ear.fills[7],3);assert.equal(p.ear.fills.filter(x=>x>=0).length,1)
});
test('grooves keep one picture for sixteen bars and never use everything',()=>{
 for(let seed=1;seed<=40;seed++){
  const [pics]=plan([16],seed,'edm',{lab:'groove'});assert.equal(pics.length,1);assert.ok(pics[0].ear.stage.every(x=>x<2));
  assert.ok(!['stab','laser','beams'].includes(pics[0].riff))
 }
});
test('gliding figures move without jumps',()=>{
 for(const fig in D.dpFigures)for(const h of heads){
  const sys={fig,move:'glide',pace:8,flip:1,offset:1,early:.5};let last=D.dpPose({...h,i:3},sys,0,0);
  const own={...h,i:3};last=D.dpPose(own,sys,0,0);
  for(let b=.02;b<40;b+=.02){const q=D.dpPose(own,sys,b,0);assert.ok(Math.abs(q[0]-last[0])<.09&&Math.abs(q[1]-last[1])<.06,fig+' '+h.type+' '+(q[0]-last[0])+' '+b);last=q}
 }
});
test('all figures and riffs are used and no riff dominates',()=>{
 for(const genre of ['house','edm','techno','trap']){
  const n={},f={};let all=0;
  for(let seed=1;seed<=300;seed++)for(const p of plan([16,16],seed,genre)[0]){n[p.riff]=(n[p.riff]||0)+1;f[p.fig]=(f[p.fig]||0)+1;all++}
  assert.equal(Object.keys(n).length,Object.keys(D.dpRiffs).length);assert.equal(Object.keys(f).length,Object.keys(D.dpFigures).length);
  assert.ok(Math.max(...Object.values(n))<.32*all,genre+JSON.stringify(n));assert.ok(Math.max(...Object.values(f))<.25*all,genre+JSON.stringify(f))
 }
});
test('no riff waits for an instrument the song does not have',()=>{
 for(let seed=1;seed<=80;seed++)for(const p of plan([32],seed,'house',{claps:false,offs:false})[0])assert.ok(!D.dpRiffs[p.riff].needs,p.riff)
});
test('same song and seed give the same drops, another seed gives others',()=>{
 const key=s=>plan([16,16],s)[0].map(p=>[p.fig,p.riff,p.pace,p.offset,p.flip]+'').join();
 assert.equal(key(9),key(9));assert.ok(new Set(Array.from({length:20},(_,i)=>key(i))).size>18)
});
const heads=[];
for(const [type,n,r,y,z,up] of [['floor',10,4.9,1,0,true],['ring',14,8.2,9.2,0,false]])for(let i=0;i<n;i++){const a=(i+.5)/n*Math.PI*2;heads.push({type,up,ang:a,rank:i%7,x:Math.sin(a),o:{x:r*Math.sin(a),y,z:r*Math.cos(a)}})}
for(let i=0;i<8;i++)heads.push({type:'back',up:false,ang:0,rank:i%4,x:(i-3.5)/3.5,o:{x:(i-3.5)*2.8,y:11,z:-13.4}});
test('head poses are finite, inside the yoke range and take the short way',()=>{
 for(const id in D.dpFigures)for(const h of heads){
  const q=D.dpPoses(h,id);
  q.forEach(([p,t],i)=>{assert.ok(Number.isFinite(p+t)&&Math.abs(p)<=4.6+1e-9&&Math.abs(t)<=2.36,id+' '+h.type+' '+p+' '+t)});
 }
});
test('mirrored figures are symmetric',()=>{
 const dirOf=(h,[p,t])=>{const vy=h.up?Math.cos(t):-Math.cos(t),x=Math.sin(t)*Math.sin(p),z=Math.sin(t)*Math.cos(p),c=Math.cos(h.ang),s=Math.sin(h.ang);return [x*c+z*s,vy,-x*s+z*c]};
 for(const id of ['fan','gate','columns','jaw','sun','tent','terrace'])for(const h of heads){
  const m={...h,x:-h.x,ang:-h.ang,o:{...h.o,x:-h.o.x}};
  D.dpPoses(h,id).forEach((q,i)=>{const a=dirOf(h,q),b=dirOf(m,D.dpPoses(m,id)[i]);assert.ok(Math.hypot(a[0]+b[0],a[1]-b[1],a[2]-b[2])<1e-6,id+' '+h.type)})
 }
});
test('figures stand still on the hit and move before it',()=>{
 const [[pic]]=plan([16]);
 for(let b=0;b<32;b++){const now=D.dpStep(pic,b,0);assert.equal(D.dpStep(pic,b+.05,0),now);assert.equal(D.dpStep(pic,b-.3,0),now)}
});
test('levels follow the instruments and stay in range',()=>{
 const [[pic],a]=plan([16]),t0=a.beats[4*pic.at];
 for(const riff in D.dpRiffs){
  const sys={...pic,riff};
  for(let t=t0;t<t0+16*a.period;t+=.01){
   const f=D.dpHits(a,sys,{gap:a.period,seq:0},t,4*pic.at);
   for(const g of ['back','ring','floor','outer'])for(let z=0;z<4;z++)for(const s of [-1,1]){const v=D.dpRiffs[riff].lamps(g,z,f,s)[0];assert.ok(v>=0&&v<=1.18,riff+' '+v)}
   for(const top of [true,false]){const v=D.dpRiffs[riff].laser(f,top,1);assert.ok(v>=0&&v<=1,riff+' laser '+v)}
  }
 }
 const at=(b,riff)=>D.dpHits(a,{...pic,riff},{gap:a.period,seq:0},t0+b*a.period+.03,4*pic.at);
 assert.ok(at(0,'stack').kick>.9&&at(1,'stack').clap>.9&&at(0,'stack').clap<.1&&at(.5,'stack').off>.9&&at(0,'stack').off<.1);
});
test('every figure has a laser partner that returns finite directions',()=>{
 for(const id in D.dpFigures)for(const v of D.dpFigures[id].steps)for(const top of [true,false])for(let j=0;j<9;j++){
  const q=D.dpLasers[D.dpFigures[id].laser]({x:.6,s:1,k:j/4-1,j,top},v);
  assert.ok((Array.isArray(q)?q:q.at).every(Number.isFinite),id)
 }
});

// ---------- half-time (Trap and Dubstep) ----------
// Kick on 1 and off the beat, snare on 3 over a carpet of weaker onsets, hats in eighths, bass notes. grid 70 = counted at half speed.
const KICKS=[[0,.75,2.5],[0,1.5,3.25,3.5]];
function halfSong(bars,{bpm=142,grid=140,kicks=KICKS,roll=0,snareAt=2}={}){
 const P=60/bpm,slow=grid===70,period=slow?2*P:P,n=8+bars,beats=Array.from({length:(slow?2:4)*n+9},(_,i)=>i*period),ev={kick:[],snare:[],hat:[],bass:[]};
 for(let b=8;b<n;b++){
  const t=q=>(4*b+q)*P;for(const q of kicks[b%kicks.length])ev.kick.push([t(q),.9]);ev.snare.push([t(snareAt)+.004,1]);
  for(let k=0;k<8;k++){ev.hat.push([t(k/2),1]);if(k/2!==snareAt)ev.snare.push([t(k/2),.5])}
  for(let k=0;k<roll;k++)ev.bass.push([t(4*k/roll),.8])
 }
 const list=k=>{const x=ev[k].sort((p,q)=>p[0]-q[0]);return {t:x.map(q=>q[0]),v:x.map(q=>q[1])}};
 const f=slow?2:1,s={lab:'drop',b0:8/f,b1:n/f},plans=[],bar=Array.from({length:n/f+1},()=>({hi:.3,mid:.4,lo:.5,tension:.5,change:0})),fps=86,mid=Float32Array.from({length:Math.ceil((4*n+4)*P*fps)},(_,i)=>.35+.3*Math.sin(TAU*3*i/fps));
 for(let i=s.b0;i<s.b1;i+=4)plans.push({role:'drop',part:0,hero:true,mood:{heat:.8},c:{i,end:i+4,s,idx:plans.length,mark:String(i),edited:{},direction:{why:''}}});
 return [{beats,period,context:{bars:bar},env:{fps,mid},hits:{sync:list('kick'),snare:list('snare'),bass:list('bass')},hats:list('hat')},plans,s,ev]
}
const TAU=Math.PI*2;
// The real rig: 8 back, 10 floor, 14 ring, 6 outer lamps
const rig=[...heads.map((h,i)=>({...h,i})),...[-15,-13,-11,11,13,15].map((x,i)=>({type:'outer',i,ang:0,up:true,x:Math.sign(x)*.9,rank:i%3,o:{x,y:1,z:0}}))];
const flowAt=(a,t)=>{const k=a.hits.sync.t,i=k.findLastIndex(x=>x<=t);return {gap:(k[i+1]??t)-(k[i]??t),seq:Math.max(0,i),run:false}};
test('half-time is heard at 140 and at 70 BPM, straight music is not',()=>{
 for(const grid of [140,70])for(const snareAt of grid===70?[2]:[2,1,3]){const [a,,s]=halfSong(8,{grid,snareAt}),m=D.dpHalfTime(a,s);assert.ok(m?.half,grid+' '+snareAt);assert.equal(m.slow,grid===70);assert.equal(m.bigSnare.filter(Boolean).length,8)}
 const [a,p]=song([16]);assert.equal(D.dpHalfTime(a,p[0].c.s),null);
 for(const x of D.dpPlan(...halfSong(16).slice(0,2),5,'edm'))assert.ok(x.riff in D.dpRiffs,'andere Genres bleiben gleich')
});
test('half-time drops use their own riffs, change every four bars and use all of them',()=>{
 const n={};for(let seed=1;seed<=200;seed++){
  const [a,p]=halfSong(16),pics=D.dpPlan(a,p,seed,'trap');assert.equal(pics.length,4);
  pics.forEach((x,i)=>{assert.ok(x.riff in D.dpHalf);n[x.riff]=(n[x.riff]||0)+1;if(i)assert.ok(x.fig!==pics[i-1].fig||x.riff!==pics[i-1].riff)})
 }
 assert.equal(Object.keys(n).length,Object.keys(D.dpHalf).length,JSON.stringify(n));assert.ok(Math.max(...Object.values(n))<.35*800,JSON.stringify(n))
});
test('a drop that turns from half-time into a straight beat changes its riffs there',()=>{
 const [a,p,s]=halfSong(16);const cut=a.beats[4*(s.b0+8)]-.05,late=t=>t>cut;
 const only=(h,list)=>{const x=h.t.map((t,i)=>[t,h.v[i]]).filter(q=>!late(q[0])).concat(list).sort((q,r)=>q[0]-r[0]);h.t=x.map(q=>q[0]);h.v=x.map(q=>q[1])},rest=a.beats.map((t,i)=>[t,i]).filter(q=>late(q[0]));
 only(a.hits.sync,rest.map(q=>[q[0],1]));only(a.hits.snare,rest.filter(q=>q[1]%2).map(q=>[q[0],1]));
 const runs=D.dpHalfRuns(a,s);assert.deepEqual([...runs.map(r=>r.half)],[true,false]);assert.equal(runs[1].b0,s.b0+8);
 for(let seed=1;seed<=30;seed++)for(const x of D.dpPlan(a,p,seed,'trap'))assert.ok(x.riff in (x.from<8?D.dpHalf:D.dpRiffs),x.from+' '+x.riff)
});
test('the six zones are equal parts of the rig',()=>{
 const n=[0,0,0,0,0,0];for(const h of rig)n[D.dpZone(h)]++;assert.ok(Math.max(...n)<=9&&Math.min(...n)>=4,n+'')
});
test('the heads leave the lasers alone and light the whole rig on the snare of the answer',()=>{
 for(let seed=1;seed<=12;seed++){
  const [a,p,,ev]=halfSong(16),pics=D.dpPlan(a,p,seed,'trap');
  for(const plan of p){const c=plan.c,x=c.direction.sys;
   for(const [t,v] of ev.snare.filter(q=>q[1]===1&&q[0]>=a.beats[4*c.i]&&q[0]<a.beats[4*c.end]-4*a.period)){
    const at=u=>{const l=D.play(a,{c,flow:flowAt(a,u)},rig,u)[1];return l.reduce((s,q)=>s+q,0)/l.length},hit=at(t+.03),before=at(t-.06);
    const b=D.play(a,{c,flow:flowAt(a,t+.03)},rig,t+.03)[0].b;
    if(!D.dpHalf[x.riff].solo){if(D.dpAnswer(x,b))assert.ok(hit>.55,seed+' '+x.riff+' '+hit);else assert.ok(hit<.35&&before<.02,seed+' '+x.riff+' '+hit+' '+before)}
    if(D.dpAnswer(x,b)&&['slam','empty','beamrun'].includes(x.riff))assert.ok(before<.3*hit,seed+' '+x.riff+' '+before)
   }}
 }
});
test('never more than three flashes of the rig in one second, however fast the music is',()=>{
 for(const o of [{},{roll:16},{bpm:150,kicks:[[0,.5,1,1.5,2.5,3,3.5]],roll:32},{bpm:175,kicks:[[0,.25,.5,.75,1,1.25,1.5,1.75,2.25,2.5,2.75,3,3.25,3.5,3.75]],roll:16}])for(let seed=1;seed<=10;seed++){
  const [a,p]=halfSong(16,o);if(seed>5){a.context.bars.forEach((b,i)=>{b.change=i%2?.2:0});a.hits.sync.t=a.hits.sync.t.map(t=>t+(seed-5)*.04)}D.dpPlan(a,p,seed,'trap');const flashes=[];let lo=9,hi=0,up=false;
  for(const plan of p){const c=plan.c;
   for(let t=a.beats[4*c.i];t<a.beats[4*c.end];t+=1/60){
    const l=D.play(a,{c,flow:flowAt(a,t)},rig,t)[1],v=l.reduce((s,q)=>s+q,0)/l.length;assert.ok(v>=0&&v<=1.18);
    if(!up){lo=Math.min(lo,v);if(v>lo+.25){up=true;hi=v;flashes.push([t,c.direction.sys.riff])}}else{hi=Math.max(hi,v);if(v<hi-.25){up=false;lo=v}}
   }}
  for(const [t,riff] of flashes){const n=flashes.filter(q=>q[0]>=t&&q[0]<t+.98).length;assert.ok(n<=3,JSON.stringify(o)+' '+seed+' '+riff+' '+n+' ab '+t.toFixed(2))}
 }
});
// The laser row (ten emitters, two beams each) and the inner pair of the truss
const row=(a,c,t)=>{const x=D.play(a,{c,flow:flowAt(a,t)},rig.slice(0,1),t)[0],o=[];for(let n=0;n<10;n++)for(const j of [0,1])o.push(D.dpHarpRay(x,n,j));for(const s of [-1,1])for(let j=0;j<9;j++)o.push(D.dpHarpRay(x,null,j,s));return o};
test('the laser row builds ordered pictures of few beams, moves on the hits and never flickers as a whole',()=>{
 for(const grid of [140,70])for(let seed=1;seed<=12;seed++){
  const [a,p,,ev]=halfSong(16,{grid,roll:16});D.dpPlan(a,p,seed,'trap');let lo=9,up=false,hi=0,moves=0,last=null,time=0;const flashes=[];
  for(const {c} of p){const sys=c.direction.sys;assert.equal(sys.harp.length,2);assert.notEqual(sys.harp[0],sys.harp[1]);
   for(let t=a.beats[4*c.i];t<a.beats[4*c.end];t+=1/60){
    const l=row(a,c,t),on=l.filter(Boolean),v=on.reduce((s,q)=>s+q.on,0)/12;time+=1/60;
    assert.ok(on.length<=20&&on.every(q=>Number.isFinite(q.lean)&&Math.abs(q.lean)<1.1&&q.on<=1));
    if(!on.some(q=>q.white>.05))assert.ok(on.length<=10,seed+' '+on.length);
    // mirrored, or all beams parallel
    const f=l.slice(0,20).filter((q,i)=>i%2===0);if(f.every(Boolean))assert.ok(f.every((q,i)=>Math.abs(q.lean+f[9-i].lean)<1e-6)||f.every(q=>Math.abs(q.lean-f[0].lean)<1e-6),sys.harp+'');
    const now=on.map(q=>q.lean.toFixed(3)).join();if(last!==null&&now!==last)moves++;last=now;
    if(!up){lo=Math.min(lo,v);if(v>lo+.25){up=true;hi=v;flashes.push(t)}}else{hi=Math.max(hi,v);if(v<hi-.25){up=false;lo=v}}
   }}
  assert.ok(moves/time>10,seed+' '+moves/time);
  for(const t of flashes)assert.ok(flashes.filter(q=>q>=t&&q<t+.98).length<=3,seed+' '+t)
 }
});
test('beams go on and off in sixteenths, every drop has its own patterns',()=>{
 for(const [id,g] of Object.entries(D.dpGates))for(const N of [10,9]){
  const seen=new Set(),n=[];for(let k=0;k<40;k++){let c=0;for(let i=0;i<N;i++)if(g.lit(i,N,k,k/4)){c++;seen.add(i)}n.push(c)}
  assert.equal(seen.size,N,id);if(!['chop','build'].includes(id))assert.ok(Math.min(...n)>=2&&Math.max(...n)-Math.min(...n)<=1,id+' '+n)
 }
 for(let seed=1;seed<=20;seed++){
  const [a,p]=halfSong(32),s2={...p[0].c.s,b0:24,b1:40};p[0].c.s.b1=24;for(const x of p)if(x.c.i>=24)x.c.s=s2;
  const pics=D.dpPlan(a,p,seed,'trap'),two=pics.filter(x=>x.from===0);assert.equal(two.length,2);
  assert.notDeepEqual([...two[0].gates],[...two[1].gates]);assert.ok(new Set(pics.flatMap(x=>[...x.gates])).size>=6)
 }
});
test('fast lasers belong to Trap and Dubstep and move without jumps when the speed changes',()=>{
 for(const genre of ['house','edm','techno'])for(const x of plan([16],5,genre)[0])assert.equal(x.race,undefined);
 for(const id in D.dpRaces)for(const top of [true,false])for(const x of [-.9,.2])for(let q=0;q<3;q++){
  const e={x,n:x<0?0:3,s:Math.sign(x),k:.5,j:6,top},[p,r]=[D.dpRaces[id].ray(e,q),D.dpRaces[id].ray(e,q+1)];assert.ok(Math.abs(p[0]-r[0])+Math.abs(p[1]-r[1])+Math.abs(p[2]-r[2])<1e-6,id)
 }
});
test('half-time by hand: a loud kick click on 1 hides the snare, the setting brings it back',()=>{
 const [a,p,s]=halfSong(16),sn=a.hits.snare,at=[];for(let i=s.b0;i<s.b1;i++)at.push(a.beats[4*i]);
 const all=[...sn.t].map((t,i)=>[t,sn.v?.[i]??1]).concat(at.map(t=>[t,1])).sort((x,y)=>x[0]-y[0]);sn.t=all.map(x=>x[0]);sn.v=all.map(x=>x[1]);
 assert.equal(D.dpHalfTime(a,s),null);
 const m=D.dpHalfTime(a,s,true);assert.ok(m.half);
 for(let i=s.b0;i<s.b1;i++){const k=m.big.findIndex(t=>Math.abs(t-a.beats[4*i+2])<.05);assert.ok(k>=0&&m.bigSnare[k],'Snare auf der 3')}
 for(let i=1;i<m.big.length;i++)assert.ok(m.big[i]-m.big[i-1]>=D.dropConfig.half.space-1e-9);
 for(const x of D.dpPlan(a,p,5,'trap',undefined,'half')){assert.ok(x.hits.half);assert.ok(x.harp)}
 for(const x of D.dpPlan(a,p,5,'edm',undefined,'half'))assert.ok(x.riff in D.dpRiffs,'andere Genres bleiben gleich')
});
