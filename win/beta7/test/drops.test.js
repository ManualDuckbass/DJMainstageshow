const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm');
const dir=path.join(__dirname,'..');
const env=vm.createContext({console,lowerHit:(a,t)=>{let l=0,r=a.length;while(l<r){const m=l+r>>1;if(a[m]<t)l=m+1;else r=m}return l}});
vm.runInContext('const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),lerp=(a,b,t)=>a+(b-a)*t,ease=x=>x*x*(3-2*x),TAU=Math.PI*2;'+
 ['engine.js','drops.js'].map(f=>fs.readFileSync(path.join(dir,f),'utf8')).join('\n')+
 ';globalThis.D={dpPlan,dpFigures,dpRiffs,dpLasers,dpPoses,dpStep,dpHits,dpInstruments,dropConfig,dpLaserRay,dpListen,dpPose,dpWay}',env);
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
 for(const genre of ['house','edm','techno'])for(let seed=1;seed<=60;seed++){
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
