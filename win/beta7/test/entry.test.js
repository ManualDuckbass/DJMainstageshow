const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm');
const dir=path.join(__dirname,'..'),env=vm.createContext({console});
vm.runInContext('let genre="trap",A=null;const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),lerp=(a,b,t)=>a+(b-a)*t,ease=x=>x*x*(3-2*x),TAU=Math.PI*2;'+
 ['engine.js','buildup.js','tempo.js','entry.js'].map(f=>fs.readFileSync(path.join(dir,f),'utf8')).join('\n')+
 ';globalThis.E={entryConfig,entryRides,entryPick,entryRide,entrySwell,entryLevel,entryHold,entryGlow,entrySeed,entryColours,entryTint,entryPale,liHsl,liHueGap,buCalm,tpSteady,tpBeats,genre:g=>genre=g}',env);
const {E}=env,p=60/140;
// Loud hits with a little width, as the punch of kick and snare
const punch=on=>Float32Array.from(on,(v,i)=>Math.max(v,on[i-1]||0,on[i+1]||0)>.5?1:0);
// drops: beats on which they start
const song=drops=>{const beats=Array.from({length:900},(_,i)=>i*p);return {beats,period:p,drops:drops.map(b=>({bar:b/4,bridge:{at:b*p,p,start:(b-24)*p,up:{dark:(b-2)*p},events:[{time:(b-2.5)*p,len:.1}]}}))}};

test('the drops of a song see the stage from the front, from above and from the desk in turn',()=>{
 const count=Object.keys(E.entryRides).length;assert.equal(count,14);
 for(let seed=1;seed<=300;seed++){
  const calm=Array.from({length:12},(_,i)=>(seed>>i)%2===1),k=calm.map((_,n)=>E.entryPick(seed,n,calm));
  assert.equal(new Set(k.map(x=>x.id)).size,12);
  for(let i=1;i<12;i++)assert.equal(k[i].side,-k[i-1].side);
  for(let i=2;i<12;i++)assert.equal(new Set([i-2,i-1,i].map(j=>E.entryRides[k[j].id].group)).size,3)
 }
});
test('a breath before the drop picks a calm ride first',()=>{
 for(let seed=1;seed<=60;seed++)for(const calm of [true,false])assert.equal(!!E.entryRides[E.entryPick(seed,0,[calm]).id].calm,calm)
});
test('different songs start with different rides, a saved show keeps its own',()=>{
 const first=new Set();for(let i=0;i<90;i++)first.add(E.entryPick(E.entrySeed({seed:7,id:i+'-ab'+i+'-dub1'}),0,[i%2===0]).id);
 assert.ok(first.size>=11);
 assert.equal(E.entrySeed({seed:7,id:'12-ff-dub1'}),E.entrySeed({seed:7,id:'12-ff-show1-99'}))
});
test('the camera never jumps, except where a ride is cut on the kick',()=>{
 const a=song([64,128,192,256,320,384,448,512]);
 for(let seed=1;seed<=8;seed++){let last=null;
  for(let t=0;t<620*p;t+=1/60){
   const r=E.entryRide(a,seed,t);if(!r){last=null;continue}
   const [x,y,z]=r.frame,cut=!!E.entryRides[r.id].cut,at=a.drops[r.n].bridge.at;assert.ok(r.frame.every(Number.isFinite)&&y>=.9&&y<16&&Math.hypot(x,z)<33,r.id+[x,y,z]);
   if(!cut||t>=at)assert.ok(z>5,r.id);
   if(last&&last.n===r.n&&!(cut&&t-at>=0&&t-at<1/60)){const d=Math.hypot(...[0,1,2].map(i=>r.frame[i]-last.frame[i]));assert.ok(d<.75,r.id+' '+d.toFixed(2));assert.ok(Math.abs(r.w-last.w)<.05)}
   else if(!last&&!cut)assert.ok(r.w<.02);
   last=r
  }
 }
});
test('the breath before the drop is calm, steady and never black',()=>{
 const plan=song([64]).drops[0].bridge;
 assert.equal(E.entrySwell(plan,plan.at-3*p),null);assert.equal(E.entrySwell(plan,plan.at),null);
 for(const x of [-1,0,1])for(const before of [0,1]){let last=null;
  for(let swell=0;swell<=1;swell+=.01){const v=E.entryLevel({x},{swell,age:2*swell},before);
   if(last!==null)assert.ok(Math.abs(v-last)<.09,'step '+(v-last));if(2*swell>.5)assert.ok(v>.18&&v<.5,'level '+v);last=v}
 }
 for(const x of [-1,0,1])for(const voice of [null,0,1])assert.ok(E.entryHold({x},{draw:0,voice})>.15)
});
test('only the first bars of a drop glow on',()=>{
 const sys={drop:true,from:0};assert.equal(E.entryGlow(sys,0),1);assert.equal(E.entryGlow(sys,8),0);assert.equal(E.entryGlow({drop:true,from:8},0),0);E.genre('house');assert.equal(E.entryGlow(sys,0),0);E.genre('trap')
});

// build-up with an onset and a kick every half beat that stops `gap` beats before the drop on beat 64
const build=(gap,riser=0)=>{
 const fps=100,beats=Array.from({length:120},(_,i)=>i*p),n=Math.ceil(120*p*fps),low=new Float32Array(n),high=new Float32Array(n),t=[],v=[];
 for(let k=0;k<128;k++){const at=k*p/2;if(k/2>=64-gap)continue;t.push(at);v.push(.8);for(let i=0;i<8;i++)low[Math.round(at*fps)+i]=.5}
 for(let i=0;i<n;i++)high[i]=.1+riser*Math.min(1,i/(64*p*fps));
 return {beats,roll:{t,v},env:{fps,low,high}}
};
test('a breath of one or two beats before the drop is heard, a riser on top does not hide it',()=>{
 for(const riser of [0,.8])for(const gap of [1,1.5,2,3,4]){const a=build(gap,riser),c=E.buCalm(a,64,64*p);assert.ok(c!==null,gap+' missed');assert.ok(Math.abs(c-(64-gap)*p)<.26*p,gap+' '+(64-c/p))}
 assert.equal(E.buCalm(build(0),64,64*p),null)
});
test('one weak hit is no breath',()=>{const a=build(0);const i=a.roll.t.length-3;a.roll.v[i]=.1;assert.equal(E.buCalm(a,64,64*p),null)});
test('an exact grid replaces a tracker that slid off the beat, a fitting one stays',()=>{
 const fps=86,on=new Float32Array(fps*180);for(let t=.2;t<179;t+=60/128)on[Math.round(t*fps)]=1;
 const good=[];for(let t=.2;t<179;t+=60/128)good.push(t);
 assert.equal(E.tpSteady(on,punch(on),fps,180,128,good),null);
 const slid=good.map((t,i)=>i>150&&i<300?t+.0015*Math.min(i-150,300-i):t),g=E.tpSteady(on,punch(on),fps,180,128,slid);
 assert.ok(g&&Math.abs(g.bpm-128)<.05);for(const t of g.beats.slice(1,-2)){const x=(t-.2)/(60/128);assert.ok(Math.abs(x-Math.round(x))<.06)}
 // a tempo that really changes is left alone
 const live=[],l=new Float32Array(on.length);for(let t=.2,q=60/122;t<179;t+=q,q*=.9996){live.push(t);l[Math.round(t*fps)]=1}
 assert.equal(E.tpSteady(l,punch(l),fps,180,128,live),null)
});
test('build-up and drop share a direction of colour, own colours stay',()=>{
 const near=(x,drop)=>{const v=E.liHsl(x);return E.entryPale(v)||drop.some(y=>Math.abs(E.liHueGap(E.liHsl(y)[0],v[0]))<=.101)};
 for(const [own,drop] of [[['#268aff','#00e7ba'],['#ff2c1f','#ffffff']],[['#36aeff','#eb76ff'],['#ffb53d','#e0218a']],[['#ff2c1f','#ff9b44'],['#ff2c1f','#ff9b44']],[['#ffffff','#eeeeff'],['#eaf2ff','#d3060f']]]){
  const r=E.entryColours(own,drop);assert.ok(r.every(x=>near(x,drop)),r+'');assert.ok(!r.every(x=>E.entryPale(E.liHsl(x))))
 }
 const cue=(idx,lab,a,b,edited={})=>({idx,s:{lab},opening:lab==='drop',edited,suggestion:{a,b},program:{a,b,...edited}});
 const a={phrases:[cue(0,'break','#00ff00','#00ff88'),cue(1,'build','#0000ff','#00ff00'),cue(2,'build','#0000ff','#00ff00',{a:'#123456'}),cue(3,'drop','#ff0000','#ff8800')]};E.entryTint(a);
 assert.equal(a.phrases[0].program.a,'#00ff00');assert.equal(a.phrases[1].program.a,'#ff0000');assert.equal(a.phrases[2].program.a,'#123456');assert.equal(a.phrases[3].program.a,'#ff0000')
});
test('an edit that leaves out half a beat moves the grid, an off-beat passage does not',()=>{
 const fps=86,p=60/140,dur=170,line=(cut,off)=>{const on=new Float32Array(fps*dur+9),beats=[];for(let k=0,t=.3;t<dur-1;k++,t+=p){if(k===180)t+=cut*p;beats.push(t);if(off&&k>120&&k<180)on[Math.round((t+p/2)*fps)]=1;else on[Math.round(t*fps)]=1;on[Math.round((t+p/2)*fps)]+=.2}return {on,beats}};
 const a=line(.5),g=E.tpBeats(a.on,fps,dur,140,()=>1,()=>0,punch(a.on));assert.ok(g);
 const near=t=>Math.min(...g.beats.map(x=>Math.abs(x-t)));assert.ok(a.beats.filter(t=>near(t)<.03).length>.97*a.beats.length);
 assert.equal(E.tpBeats(line(0).on,fps,dur,140,()=>1,()=>0,punch(line(0).on)),null);
 assert.equal(E.tpBeats(line(0,true).on,fps,dur,140,()=>1,()=>0,punch(line(0,true).on)),null);
 assert.equal(E.tpBeats(a.on,fps,dur,140,()=>1,()=>0),null)
});
