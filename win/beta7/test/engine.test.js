// node --test win/beta7/test/*.test.js
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm');
const dir=path.join(__dirname,'..');
const env=vm.createContext({console,genre:'edm',project:{seed:77,color:3,shape:1},getStyle:()=>({colors:Array(6).fill(['#136dff','#ff862b'])}),
 lowerHit:(a,t)=>{let l=0,r=a.length;while(l<r){const m=l+r>>1;if(a[m]<t)l=m+1;else r=m}return l}});
vm.runInContext('const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),lerp=(a,b,t)=>a+(b-a)*t,ease=x=>x*x*(3-2*x),TAU=Math.PI*2;'+
 fs.readFileSync(path.join(dir,'engine.js'),'utf8')+fs.readFileSync(path.join(dir,'director.js'),'utf8')+
 ';globalThis.L={liPlan,liPose,liTiming,liAccentAt,liPalette,liShareHue,liFamilies,liSpeed,liTimings,liEffects,liKeyDistance,liDifference,liBalance,takeCode,readTake,applyTake,directMotor,liWave,liPeak,liRunBeat,liRunStrike}',env);
const {L}=env;

const PART=[['intro',16],['groove',16],['break',16],['build',8],['drop',32],['vocal',16],['build',8],['drop',32],['outro',16]];
function track(parts=PART,period=60/128,songs=1){
 const beats=[],bars=[],phrases=[],kicks=[];let i=0,seed=5;
 const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
 for(let song=0;song<songs;song++)for(const [lab,n] of parts){
  const s={lab,b0:i,b1:i+n},len=lab==='drop'||lab==='build'?4:8,heat={drop:.9,groove:.6,build:.5}[lab]??.25;
  for(let k=0;k<n;k+=len){
   const c={i:i+k,end:i+k+len,t:(i+k)*4*period,s,step:k/4,idx:phrases.length,energy:clip(heat+rnd()*.1),snap:.5,stage:{part:song}};
   c.mark=String(Math.round(c.t*1000));phrases.push(c)
  }
  for(let k=0;k<n;k++,i++){
   const kick=['drop','groove'].includes(lab)?4:0;
   for(let b=0;b<4;b++){beats.push((4*i+b)*period);if(kick)kicks.push((4*i+b)*period)}
   bars.push({i,t:4*i*period,tension:clip(heat*.8+rnd()*.15),hi:clip(heat*.7+rnd()*.2),mid:.4,lo:heat,kick,change:k%8?rnd()*.05:rnd()*.25})
  }
 }
 return {beats,period,nbar:i,phrases,context:{bars,marks:[]},hits:{sync:{t:kicks}}}
}
const clip=x=>Math.min(1,Math.max(0,x));
const opts=(o={})=>({seed:4711,genre:'edm',tidy:true,stay:true,images:['shock','rays'],...o});
const plain=x=>JSON.parse(JSON.stringify(x));
const looks=(a,o)=>plain(L.liPlan(a,opts(o)).map(p=>p.look));
const rig=[['floor',10],['ring',14],['back',8],['outer',6]].flatMap(([type,n])=>Array.from({length:n},(_,i)=>{
 const ang=type==='back'?0:type==='outer'?[-2.12,-1.6,-1.08,1.08,1.6,2.12][i]:(i+.5)/n*Math.PI*2,x=type==='back'?i/7*2-1:Math.sin(ang);
 return {type,i,ang,x,f:i/n,rank:Math.min(i,n-1-i),o:{x:x*8}}
}));
const seeds=Array.from({length:40},(_,i)=>i*7919+3),genres=['house','edm','techno','trap'];

test('same seed gives the same show, another seed gives another show',()=>{
 const a=track();
 assert.deepEqual(looks(a),looks(a));
 for(const s of seeds.slice(1,12)){
  const x=looks(a,{seed:s}),y=looks(a,{seed:s+1});
  const changed=x.filter((l,i)=>L.liDifference(l,y[i])>.4).length;
  assert.ok(changed>x.length*.6,`seed ${s}: only ${changed} of ${x.length} phrases differ`)
 }
});
test('no monotony: families rotate and complete pictures do not repeat side by side',()=>{
 for(const genre of genres)for(const seed of seeds){
  const plans=L.liPlan(track(),opts({seed,genre}));let run=0;
  plans.forEach((p,i)=>{
   const q=plans[i-1];run=q&&q.c.s===p.c.s&&q.look.fam===p.look.fam?run+1:1;
   if(p.role==='drop')assert.ok(run<=3,`${genre}/${seed}: ${p.look.fam} for ${run} phrases`);
   if(q&&p.role==='drop'&&p.action!=='hold')assert.ok(L.liDifference(p.look,q.look)>0,`${genre}/${seed}: phrase ${i} is unchanged`)
  });
  const drop=plans.filter(p=>p.role==='drop');
  assert.ok(new Set(drop.map(p=>p.look.fam)).size>=3);
  assert.ok(new Set(drop.map(p=>p.look.led)).size>=4)
 }
});
test('no chaos: most changes inside a drop keep something familiar',()=>{
 let kept=0,all=0;
 for(const seed of seeds){const plans=L.liPlan(track(),opts({seed}));plans.forEach((p,i)=>{const q=plans[i-1];if(q?.c.s!==p.c.s)return;all++;if(L.liDifference(p.look,q.look)<.6||p.source)kept++})}
 assert.ok(kept/all>.45&&kept/all<.95,`${kept}/${all}`)
});
test('music steers the odds',()=>{
 const n={calm:0,loud:0},c={calm:0,loud:0};
 for(const seed of seeds)for(const p of L.liPlan(track(),opts({seed}))){
  const k=p.role==='drop'?'loud':['break','intro','vocal','outro'].includes(p.role)?'calm':null;if(!k)continue;
  c[k]++;n[k]+=p.look.cycle;
  if(p.role==='vocal')assert.ok(!L.liTimings[p.look.timing].flash)
 }
 assert.ok(n.calm/c.calm>1.8*n.loud/c.loud,'calm parts move slower')
});
test('motifs keep movement and colour, their surroundings evolve',()=>{
 const a=track();let checked=0;
 for(const seed of seeds){
  const drops=a.phrases.filter(c=>c.s.lab==='drop'),motifs=new Map([[drops[2],'M1'],[drops[11],'M1']]);
  for(const p of L.liPlan(a,opts({seed,motifs})))if(p.source&&p.action!=='again'){
   checked++;assert.equal(p.look.fam,p.source.look.fam);assert.equal(p.look.hue,p.source.look.hue);
   assert.ok(L.liDifference(p.look,p.source.look)>0||p.look.cycle!==p.source.look.cycle||p.look.W!==p.source.look.W||p.look.ring!==p.source.look.ring||p.look.rule!==p.source.look.rule||p.look.twist!==p.source.look.twist)
  }
 }
 assert.ok(checked>20)
});
test('drawing one phrase again leaves every other phrase alone',()=>{
 const a=track(),base=looks(a),c=a.phrases[9],next=looks(a,{variations:{[c.mark]:1}}),third=looks(a,{variations:{[c.mark]:2}});
 base.forEach((l,i)=>i===9?assert.notDeepEqual(next[i],l):assert.deepEqual(next[i],l));
 assert.notDeepEqual(third[9],next[9])
});
test('yokes stay within realistic speeds and move without jumps',()=>{
 for(const genre of genres)for(const bpm of [92,128,174])for(const seed of seeds.slice(0,10)){
  const period=60/bpm;
  for(const p of L.liPlan(track(PART,period),opts({seed,genre}))){
   for(const h of rig){
    let q=null;const dt=1/60;
    for(let t=0;t<Math.min(8,p.look.cycle)*period;t+=dt){
     const v=L.liPose(p.look,h,p.c.i*4+t/period,0,p.role==='drop');
     assert.ok(v.every(Number.isFinite));
     if(q){const pan=Math.abs(v[0]-q[0])/dt,tilt=Math.abs(v[1]-q[1])/dt;assert.ok(Math.max(pan,tilt)<L.liSpeed[genre]*1.35,`${genre} ${bpm} ${p.look.fam} ${h.type}: ${pan.toFixed(2)}/${tilt.toFixed(2)}`)}
     q=v
    }
   }
  }
 }
});
test('ordered beams never cross the centre in a drop',()=>{
 for(const seed of seeds)for(const p of L.liPlan(track(),opts({seed})))if(p.role==='drop'){
  assert.ok(!L.liFamilies[p.look.fam].wild);
  for(const h of rig.filter(h=>h.type==='back'))for(let b=0;b<16;b+=.5)assert.ok(L.liPose(p.look,h,b,0,true)[0]*h.x>0)
 }
 assert.ok(seeds.some(seed=>L.liPlan(track(),opts({seed,tidy:false})).some(p=>p.role==='drop'&&L.liFamilies[p.look.fam].wild)))
});
test('song arc: one main drop, full rig and confetti belong to it',()=>{
 let all=0,hero=0,side=0;
 for(const seed of seeds){
  const plans=L.liPlan(track(),opts({seed})),open=plans.filter(p=>p.role==='drop'&&p.open);
  assert.equal(open.filter(p=>p.hero).length,1);
  assert.ok(open.find(p=>p.hero).budget>open.find(p=>!p.hero).budget);
  all++;hero+=open.find(p=>p.hero).look.lead==='all';side+=open.find(p=>!p.hero).look.lead==='all';
  L.liEffects(plans,seed,'edm',p=>p.c.t);
  assert.ok(open.find(p=>p.hero).fx);
  const at=plans.filter(p=>p.fx).map(p=>p.c.t);at.forEach((t,i)=>i&&assert.ok(t-at[i-1]>=12))
 }
 assert.ok(hero>side*1.5,`${hero} vs ${side} of ${all}`)
});
test('set arc: the opening song holds back',()=>{
 const plans=L.liPlan(track(PART,60/128,4),opts()),peak=n=>Math.max(...plans.filter(p=>p.part===n&&p.role==='drop').map(p=>p.budget));
 assert.ok(peak(0)<peak(2));
 for(let n=0;n<4;n++)assert.equal(plans.filter(p=>p.part===n&&p.hero&&p.open).length,1)
});
test('accents sit inside their phrase, keep their distance and never sit in vocals',()=>{
 let count=0;
 for(const seed of seeds){
  const a=track(),plans=L.liPlan(a,opts({seed})),list=plans.flatMap(p=>p.accents.map(x=>({x,p})));
  for(const {x,p} of list){count++;assert.notEqual(p.role,'vocal');assert.ok(x.at>=p.c.t&&x.at<p.c.end*4*a.period);assert.equal(L.liAccentAt(p,x.at+.01).kind,x.kind)}
  const cut=list.filter(o=>o.x.kind==='cut');for(const {p} of cut)assert.equal(plans[p.c.idx+1].action,'contrast')
 }
 assert.ok(count>seeds.length*3)
});
test('palettes share a hue with their base, a fixed theme stays fixed',()=>{
 for(const k of ['main','inverse','analog','deep','mono','ice','contrast']){
  const q=L.liPalette(k,'#136dff','#ff862b');assert.ok(q.every(x=>/^#[0-9a-f]{6}$/.test(x)));assert.ok(L.liShareHue(q,['#136dff','#ff862b'])<.01)
 }
 for(const seed of seeds)for(const l of looks(track(),{seed,fixed:true}))assert.ok(['main','inverse','mono'].includes(l.hue));
 for(const seed of seeds)for(const l of looks(track(),{seed}))assert.notEqual(l.hue,'contrast')
});
test('circle of fifths distance',()=>{
 const k=(pc,minor=false)=>({pc,minor});
 assert.equal(L.liKeyDistance(k(0),k(7)),1);assert.equal(L.liKeyDistance(k(0),k(9,true)),0);assert.equal(L.liKeyDistance(k(0),k(6)),6)
});
test('takes: codes round-trip and stepping back is exact',()=>{
 const p=env.project,first=L.takeCode(),seed=p.seed;
 L.applyTake(2);p.dirVariations['1000']=3;const code=L.takeCode(),copy=plain(p);
 L.applyTake(0);assert.equal(p.seed,seed);assert.equal(L.takeCode(),first);assert.deepEqual(plain(p.dirVariations),{});
 L.applyTake(2);assert.deepEqual(plain(p),{...copy,takeVariations:plain(p.takeVariations)});
 const q=plain(L.readTake(code));assert.deepEqual(q,{base:plain(p.takeBase),take:2});
 for(const bad of ['','abc','zzzzzzz-1-1','1-z-1','1-1-0'])assert.equal(L.readTake(bad),null)
});
test('a two hour set is planned quickly',()=>{
 const a=track(PART,60/128,24),t=performance.now();L.liPlan(a,opts());const ms=performance.now()-t;
 assert.ok(ms<1500,ms+' ms for '+a.phrases.length+' phrases')
});

test('movement curves stay in range, close their loop and keep the declared slope',()=>{
 for(const k of ['sine','hang','sway'])for(let i=0;i<2000;i++){
  const x=i/2000,v=L.liWave(k,x);
  assert.ok(Math.abs(v)<=1.0001);assert.ok(Math.abs(v-L.liWave(k,x+1))<1e-9);
  assert.ok(Math.abs(L.liWave(k,x+.0005)-v)/.0005<=Math.PI*2*L.liPeak[k]*1.01,k)
 }
});
test('yoke drive lands without overshoot, follows a curve and never jerks',()=>{
 for(const fps of [25,30,60,144])for(const snap of [false,true]){
  for(const amp of [.05,.2,.8,1.6,-2.4]){
   const h={P:0,T:0,snap};L.directMotor(h,1/fps,true);let over=0,v=0;
   for(let i=0;i<fps*3;i++){h.P=amp;L.directMotor(h,1/fps);over=Math.max(over,(h.cp-amp)*Math.sign(amp));assert.ok(Math.abs(h.vp)<=6.61);assert.ok(Math.abs(h.vp-v)*fps<=59);v=h.vp}
   assert.ok(over<Math.abs(amp)*.02+.002,`${fps} ${snap} ${amp}: ${over}`);assert.ok(Math.abs(h.cp-amp)<.002)
  }
  const h={P:0,T:0,snap};L.directMotor(h,1/fps,true);
  for(let i=0;i<fps*6;i++){h.P=.5*Math.sin(3*i/fps);L.directMotor(h,1/fps);if(i>fps*2)assert.ok(Math.abs(h.cp-h.P)<.05)}
  const p=h.cp;L.directMotor(h,0);assert.equal(h.cp,p)
 }
});

test('fast kick runs stand on the grid and fire every lamp on each fourth kick',()=>{
 for(const slot of [2,4])for(const cycle of [2,4,8,16]){
  for(let k=0;k<20;k++){
   const at=u=>L.liRunBeat((k+u)*slot,cycle,slot);
   assert.ok(Math.abs(at(.55)-at(.99))<1e-9);assert.ok(Math.abs(at(.99)-at(1))<1e-9);assert.ok(Math.abs(at(1.6)-at(.6)-cycle/4)<1e-9)
  }
 }
 for(const flip of [1,-1])for(const x of [0,.3,.6,-1])for(let n=0;n<8;n++)
  assert.equal([0,1,2,3].filter(i=>L.liRunStrike({flip},{x},n+i)>1).length,1)
});
test('picture changes land on the beat',()=>{
 for(const genre of ['edm','techno'])for(const p of L.liPlan(track(),opts({genre})))assert.equal(p.look.turn*4%1,0)
});
