const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm');
const dir=path.join(__dirname,'..');
const env=vm.createContext({console,lowerHit:(a,t)=>{let l=0,r=a.length;while(l<r){const m=l+r>>1;if(a[m]<t)l=m+1;else r=m}return l}});
vm.runInContext('let A=null;const project={},FX={strobe:true,laser:true};const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),lerp=(a,b,t)=>a+(b-a)*t,ease=x=>x*x*(3-2*x),TAU=Math.PI*2;'+
 ['engine.js','lattice.js','drops.js'].map(f=>fs.readFileSync(path.join(dir,f),'utf8')).join('\n')+
 ';globalThis.D={dpPlan,dpFigures,dpRiffs,dpLasers,dpPoses,dpStep,dpHits,dpInstruments,dropConfig,dpLaserRay,dpListen,dpPose,dpWay,dpHalf,dpHalfTime,dpHalfRuns,dpZone,dpRaces,dpMoves,dpBuild,dpHarpRay,dpCrowd,dpGates,dpAnswer,dpOpening,dpPair,dpShows,dpRowColour,play:(a,dir,h,t)=>{A=a;const x=dpFrame(dir,t);return x&&[x,h.map(q=>dpLevel(q,dir,x))]}}',env);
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
 for(const genre of ['house','edm','techno']){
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
 for(let seed=1;seed<=30;seed++)for(const x of D.dpPlan(a,p,seed,'trap'))assert.ok(x.riff in D.dpHalf&&!!x.hits.straight===(x.from>=8),x.from+' '+x.riff)
});
test('the six zones are equal parts of the rig',()=>{
 const n=[0,0,0,0,0,0];for(const h of rig)n[D.dpZone(h)]++;assert.ok(Math.max(...n)<=9&&Math.min(...n)>=4,n+'')
});
test('the heads leave the lasers alone, mark every second snare and answer at the end of four bars',()=>{
 let answers=0;for(let seed=1;seed<=12;seed++){
  const [a,p]=halfSong(16);D.dpPlan(a,p,seed,'trap');
  for(const {c} of p)for(let t=a.beats[4*c.i]+.01;t<a.beats[4*c.end];t+=1/60){
   const [x,l]=D.play(a,{c,flow:flowAt(a,t)},rig,t),mean=l.reduce((s,q)=>s+q,0)/l.length;assert.ok(x.scene,'the row plays in every bar');
   if(D.dpAnswer(x.sys,x.b)){assert.ok(!x.scene.on);if(mean>.5)answers++}else if(!D.dpOpening(x.sys,x.b))assert.ok(mean<.35,mean+'')
  }}
 assert.ok(answers>50,answers+'')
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
// The laser row: ten projectors, two beams each
const row=(a,c,t)=>{const x=D.play(a,{c,flow:flowAt(a,t)},rig.slice(0,1),t)[0],o=[];for(let n=0;n<10;n++)for(const j of [0,1])o.push(D.dpHarpRay(x,n,j));return [x,o]};
const full=x=>({...x,scene:{...x.scene,on:true,id:'W',white:1,full:false,beams:1}}); // all beams, to look at the formation alone
test('a drop has one system: movement, switching and cut stay, only the size grows',()=>{
 const used=new Set(),gates=new Set();
 for(const grid of [140,70])for(let seed=1;seed<=30;seed++){
  const [a,p]=halfSong(16,{grid});D.dpPlan(a,p,seed,'trap');const all=p.map(q=>q.c.direction.sys);
  for(const k of ['motion','show','gate','side'])assert.equal(new Set(all.map(x=>x[k])).size,1,k);used.add(all[0].motion);gates.add(all[0].gate);
  const wide=[0,0,0,0],P=a.period/(grid===70?2:1),t0=a.beats[4*p[0].c.i];
  for(const {c} of p)for(let t=a.beats[4*c.i]+.005;t<a.beats[4*c.end];t+=1/60){
   const [x,l]=row(a,c,t),on=l.filter(Boolean),f=l.map((_,i)=>D.dpHarpRay(full(x),i>>1,i%2)).filter((q,i)=>i%2===0);
   if(!x.scene.on)assert.equal(on.length,0);else assert.ok(on.length>=4&&on.length<=20,on.length+'');
   assert.ok(on.every(q=>Math.abs(q.lean)<1.1&&q.on>0&&q.on<=1));
   assert.ok(f.every((q,i)=>Math.abs(q.lean+f[9-i].lean)<1e-6)||f.every(q=>Math.abs(q.lean-f[0].lean)<1e-6),x.sys.motion);
   wide[x.scene.stage]=Math.max(wide[x.scene.stage],Math.abs(f[0].lean));
   // On kick and snare the row stands at the same place as two bars before, unless the next part of the drop has begun
   const at=((t-t0)/P)%2;if(at<.25||at>.45)continue;
   const back=t-8*P,c0=p.find(q=>back>=a.beats[4*q.c.i]&&back<a.beats[4*q.c.end])?.c;
   if(c0&&back>t0+1){const y=row(a,c0,back)[0];if(y.scene.stage===x.scene.stage)assert.ok(Math.abs(D.dpHarpRay(full(y),0,0).lean-f[0].lean)<.03,x.sys.motion+' '+t)}
  }
  assert.ok(wide[3]>wide[0],wide+'')
 }
 assert.equal(used.size,Object.keys(D.dpMoves).length);assert.equal(gates.size,Object.keys(D.dpGates).length)
});
test('beams go on and off with every sixteenth, the same way for the whole drop',()=>{
 for(const [id,g] of Object.entries(D.dpGates)){
  const seen=new Set(),at=n=>Array.from({length:10},(_,i)=>g.lit(i,n)?1:0).join('');
  for(let n=0;n<40;n++){assert.notEqual(at(n),at(n+1),id+' '+n);assert.ok(at(n).split('1').length>4,id+' '+n);[...at(n)].forEach((q,i)=>q==='1'&&seen.add(i))}
  assert.equal(seen.size,10,id)
 }
});
test('the row swings there and back on every beat, twice as often in a fast roll and at the end of a drop',()=>{
 for(const bpm of [130,142,175])for(const grid of [140,70]){
  const run=roll=>{const [a,p]=halfSong(16,{roll,bpm,grid});D.dpPlan(a,p,3,'trap');const n=[0,0,0,0],P=60/bpm;let top=0,last=null,dir=0;
   for(const {c} of p)for(let t=a.beats[4*c.i]+.005;t<a.beats[4*c.end];t+=1/120){
    const x=row(a,c,t)[0],l=D.dpHarpRay(full(x),0,0).lean;if(last!==null){const d=l-last;top=Math.max(top,Math.abs(d));if(Math.abs(d)>.002){if(dir&&Math.sign(d)!==dir)n[x.scene.stage]++;dir=Math.sign(d)}}last=l}
   return [n.map(q=>q/16),top]};
  const [slow,a]=run(0),[fast,b]=run(16),at=bpm+' '+grid+' '+slow+' / '+fast;
  assert.ok(slow[0]>1.7&&slow[0]<2.4,at);assert.ok(slow[3]>1.3*slow[0],at);assert.ok(fast[0]>1.7*slow[0],at);assert.ok(a<.6&&b<.6,at+' '+a+' '+b)
 }
});
test('the whole row goes on at most three times a second at every tempo',()=>{
 for(const [kind,list] of Object.entries(D.dpShows))for(const [id,q] of Object.entries(list))for(const cut of [q.cut,q.peak]){
  assert.match(cut,/^[LW.]{16}$/,id);for(const k of kind==='half'?[4,12]:[2,6,10,14])assert.equal(cut[k],'W',id+' '+k)
 }
 for(const bpm of [70,100,128,140,150,175,190,220])for(let seed=1;seed<=6;seed++){
  const [a,p]=bpm<128?halfSong(16,{grid:70,bpm:bpm*2}):halfSong(16,{bpm});D.dpPlan(a,p,seed,'trap');const on=[];let dark=true;
  for(const {c} of p)for(let t=a.beats[4*c.i];t<a.beats[4*c.end];t+=1/120){const now=row(a,c,t)[0].scene.on;if(dark&&now)on.push(t);dark=!now}
  assert.ok(on.length>8,on.length+'');for(const t of on)assert.ok(on.filter(q=>q>=t&&q<t+.98).length<=3,bpm+' '+seed+' '+t)
 }
});
test('every drop of the genre gets the row, the next drop another system, other genres never do',()=>{
 for(let seed=1;seed<=30;seed++){
  const [a,p]=song([16,16,16]);for(const pics of [D.dpPlan(a,p,seed,'trap'),D.dpPlan(...halfSong(16).slice(0,2),seed,'trap')])assert.ok(pics.every(x=>x.motion in D.dpMoves&&x.hits.half));
  const first=p.map(q=>q.c.direction.sys).filter(x=>x.from===0);for(const k of ['motion','gate'])assert.equal(new Set(first.map(x=>x[k])).size,3,k);
  for(const genre of ['house','edm','techno'])for(const x of plan([16],seed,genre)[0])assert.equal(x.show,undefined)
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
 for(const x of D.dpPlan(a,p,5,'trap',undefined,'half')){assert.ok(x.hits.half);assert.ok(x.show)}
 for(const x of D.dpPlan(a,p,5,'edm',undefined,'half'))assert.ok(x.riff in D.dpRiffs,'andere Genres bleiben gleich')
});
test('the row never takes a pale colour of the palette',()=>{
 const red={r:1,g:.02,b:.03},white={r:.8,g:.87,b:1};for(const side of [0,1])for(const stage of [0,2])assert.equal(D.dpRowColour({sys:{side},scene:{stage}},red,white),red)
});
test('the number of beams follows the speed of the music, the whole lattice stays a rare accent',()=>{
 const p=.5,beats=Array.from({length:4*24+1},(_,i)=>i*p),bars=(...n)=>n.flatMap((k,i)=>Array.from({length:k},(_,j)=>(4*i+4*j/k)*p));
 const crowd=n=>D.dpCrowd({beats},{b0:0,b1:n.length},[{b0:0,b1:n.length,hits:{step:bars(...n)}}]);
 const calm=crowd(Array(8).fill(6));assert.ok(calm.beams.every(x=>x===1));assert.equal(calm.full,-1);
 const mixed=crowd([6,6,6,6,10,10,10,10,12,12,14,12,8,8,8,16]);
 assert.deepEqual([...mixed.beams],[1,1,1,1,2,2,2,2,3,3,3,3,2,2,2,2]);assert.equal(mixed.full,15);
 assert.equal(crowd([16,16,16,16,8,8,8,8]).full,-1,'never in the first four bars')
});
