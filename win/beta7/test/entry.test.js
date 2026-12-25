const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm');
const dir=path.join(__dirname,'..'),env=vm.createContext({console});
vm.runInContext('let genre="trap",A=null;const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),lerp=(a,b,t)=>a+(b-a)*t,ease=x=>x*x*(3-2*x),TAU=Math.PI*2;'+
 ['engine.js','entry.js'].map(f=>fs.readFileSync(path.join(dir,f),'utf8')).join('\n')+
 ';globalThis.E={entryConfig,entryRides,entryPick,entryRide,entrySwell,entryLevel,entryGlow,entrySeed,genre:g=>genre=g}',env);
const {E}=env,p=60/140;
// drops: beats on which they start
const song=drops=>{const beats=Array.from({length:900},(_,i)=>i*p);return {beats,period:p,drops:drops.map(b=>({bar:b/4,bridge:{at:b*p,p,start:(b-24)*p,up:{dark:(b-2)*p},events:[{time:(b-2.5)*p,len:.1}]}}))}};

test('every drop of a song gets another ride and the sides alternate',()=>{
 for(let seed=1;seed<=300;seed++){
  const k=Array.from({length:8},(_,n)=>E.entryPick(seed,n));
  assert.equal(new Set(k.map(x=>x.id)).size,8);
  for(let i=1;i<8;i++)assert.equal(k[i].side,-k[i-1].side)
 }
});
test('different songs start with different rides, a saved show keeps its own',()=>{
 const first=new Set();for(let i=0;i<60;i++)first.add(E.entryPick(E.entrySeed({seed:7,id:i+'-ab'+i+'-dub1'}),0).id);
 assert.ok(first.size>=6);
 assert.equal(E.entrySeed({seed:7,id:'12-ff-dub1'}),E.entrySeed({seed:7,id:'12-ff-show1-99'}))
});
test('the camera never jumps, also not on the kick, and stays in front of the stage',()=>{
 const a=song([64,128,192,256,320,384,448,512]);
 for(let seed=1;seed<=6;seed++){let last=null;
  for(let t=0;t<620*p;t+=1/60){
   const r=E.entryRide(a,seed,t);if(!r){last=null;continue}
   const [x,y,z]=r.frame;assert.ok(y>=.9&&y<16&&z>5&&Math.hypot(x,z)<33,r.id+[x,y,z]);
   if(last&&last.n===r.n){const d=Math.hypot(...[0,1,2].map(i=>r.frame[i]-last.frame[i]));assert.ok(d<.75,r.id+' '+d.toFixed(2));assert.ok(Math.abs(r.w-last.w)<.05)}
   else assert.ok(r.w<.02);
   last=r
  }
 }
});
test('the light grows from the last pulse to the kick and nothing goes out',()=>{
 const plan=song([64]).drops[0].bridge,h={x:1};
 assert.equal(E.entrySwell(plan,plan.at-3*p),null);assert.equal(E.entrySwell(plan,plan.at),null);
 for(const pace of [0,1]){let last=0;
  for(let s=.35;s<=1;s+=.05){const v=E.entryLevel(h,{swell:s,pace},0);assert.ok(v>=last-1e-9&&v>.1);last=v}
  assert.ok(last>.8);assert.equal(E.entryLevel(h,{swell:0,pace},.4),.4)
 }
});
test('only the first bars of a drop glow on, other genres have no entrance',()=>{
 const sys={drop:true,from:0};assert.equal(E.entryGlow(sys,0),1);assert.equal(E.entryGlow(sys,8),0);assert.equal(E.entryGlow({drop:true,from:8},0),0);
 for(const g of ['house','edm','techno']){E.genre(g);assert.equal(E.entryGlow(sys,0),0);assert.equal(E.entrySwell(song([64]).drops[0].bridge,63*p),null)}
 E.genre('trap')
});
