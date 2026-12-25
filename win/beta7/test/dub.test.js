// node --test win/beta7/test/dub.test.js
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm');
const env=vm.createContext({console}),read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
vm.runInContext(read('tempo.js')+read('dub.js')+';globalThis.D={dubGrid,dubDown,dubBeats,dubHalf,dubLabels,dubListen,dubConfig,dubDouble}',env);
const {D}=env,plain=x=>JSON.parse(JSON.stringify(x)),fps=22050/256;
const rnd=seed=>()=>{seed=seed*16807%2147483647;return seed/2147483647};
// plan: [label, bars, feel]. Growls and fast hats are as loud as the kick, as in real Dubstep.
function song(plan,{bpm=145,at=0,seed=5}={}){
 const P=60/bpm,r=rnd(seed),bars=plan.reduce((s,x)=>s+x[1],0),dur=at+bars*4*P,N=Math.ceil(dur*fps),z=()=>new Float32Array(N),low=z(),sn=z(),high=z();
 const hit=(e,t,v,len)=>{const i=Math.round(t*fps);for(let k=0;k<len*fps&&i+k<N;k++)if(i+k>=0)e[i+k]=Math.max(e[i+k],v*(1-k/(len*fps)))};
 const bed=(e,a,b,v)=>{for(let i=Math.round(a*fps);i<Math.min(N,b*fps);i++)e[i]=Math.max(e[i],v*(.8+.4*r()))};
 let bar=0;const lab=[];
 for(const [name,n,feel] of plan)for(let i=0;i<n;i++,bar++){
  const t=at+bar*4*P,b=q=>t+q*P;lab.push(name);
  if(name==='drop'){
   const fill=i%8===7;bed(low,t,b(4),fill?.1:.5);bed(sn,t,b(4),.35);bed(high,t,b(4),.35);
   if(feel==='straight')for(let q=0;q<4;q++){hit(low,b(q),1,.15);if(q%2)hit(sn,b(q),1,.12);hit(high,b(q+.5),.8,.05)}
   else{hit(low,b(0),1,.18);hit(sn,b(0),.75,.05);hit(sn,b(2),1.2,.18);hit(high,b(2),1.1,.18);for(let k=0;k<5;k++)hit(sn,b(Math.floor(r()*16)/4+.06),.7,.08);hit(low,b(1+Math.floor(r()*3)/2),.8,.12)}
  }else if(name==='groove'){bed(low,t,b(4),.25);hit(low,b(0),.6,.15);hit(sn,b(1),.4,.1);hit(sn,b(3),.4,.1);bed(high,t,b(4),.08)}
  else if(name==='build'){bed(sn,t,b(4),.3);bed(high,t,b(4),.35);for(let q=0;q<8;q++)hit(sn,b(q/2),.6,.08);hit(low,b(0),.3,.1)}
  else if(name==='break'){bed(sn,t,b(4),.1);bed(high,t,b(4),.08);bed(low,t,b(4),.1)}
  else bed(sn,t,b(4),.04)
 }
 const on=z();for(let i=1;i<N;i++)on[i]=Math.max(0,low[i]-low[i-1])+.5*Math.max(0,sn[i]-sn[i-1])+.35*Math.max(0,high[i]-high[i-1]);
 return {env:{fps,low:Array.from(low),sn:Array.from(sn),high:Array.from(high)},on,dur,bars,lab,P,at,bpm}
}
const usual=[['intro',8],['groove',16],['build',8],['drop',16],['break',12],['build',4],['drop',16],['outro',8]];
const grid=s=>{const wrong=Array.from({length:Math.floor(s.dur/s.P)},(_,i)=>s.at+i*s.P+.03*Math.sin(i/9));return D.dubGrid(s.env,s.on,s.bpm+.4,s.dur,wrong)};
test('exact tempo, first beat and phase, also with silence in front',()=>{
 for(const bpm of [138,140,141,145,150,174])for(const at of [0,.31,1.02])for(const seed of [3,8]){
  const s=song(usual,{bpm,at,seed}),g=grid(s);assert.ok(g,bpm+' '+at);assert.ok(Math.abs(g.bpm-bpm)<.05,bpm+' '+g.bpm);
  const beats=plain(g.beats).filter(t=>t<s.dur),o=D.dubDown(D.dubBeats(s.env,beats,s.dur));assert.notEqual(o,null);
  const err=((beats[o]-at)/(4*s.P));assert.ok(Math.abs(err-Math.round(err))*4*s.P<.035,`${bpm} ${at}: ${err}`)
 }
});
test('sections and half-time come out as they were composed',()=>{
 for(const seed of [1,2,3,4,5,6]){
  const s=song(usual,{seed}),beats=Array.from({length:s.bars*4},(_,i)=>i*s.P),r=D.dubListen(s.env,beats,s.bars,s.dur),starts=x=>x.map((l,i)=>l==='drop'&&x[i-1]!=='drop'?i:-1).filter(i=>i>=0);
  assert.deepEqual(starts(plain(r.lab)),[32,64],'seed '+seed);s.lab.forEach((l,i)=>{if(l==='drop'){assert.equal(r.lab[i],'drop');assert.ok(r.half[i],'Takt '+i)}});
  assert.equal(r.lab[0],'intro');assert.equal(r.lab[31],'build');assert.equal(r.lab[50],'break');assert.equal(r.lab[63],'build');assert.equal(r.lab.at(-1),'outro')
 }
});
test('a straight drop is not taken for half-time, blocks begin with the drop',()=>{
 const s=song([['intro',7],['build',4],['drop',16],['break',8],['build',4],['drop',16,'straight'],['outro',4]]),beats=Array.from({length:s.bars*4},(_,i)=>i*s.P),r=D.dubListen(s.env,beats,s.bars,s.dur);
 for(let i=11;i<27;i++)assert.ok(r.half[i],'Takt '+i);for(let i=39;i<55;i++)assert.ok(!r.half[i],'Takt '+i);assert.ok(!r.half[8])
});
test('no exact tempo or no drop: the usual analysis stays',()=>{
 const s=song(usual),r=rnd(4),on=new Float32Array(s.on.length),beats=[];for(let t=0;t<s.dur;t+=s.P*(1+.12*Math.sin(t/7))){beats.push(t);on[Math.round(t*fps)]=1}
 assert.equal(D.dubGrid(s.env,on,s.bpm,s.dur,beats),null);
 const quiet=song([['break',32]]);assert.equal(D.dubLabels(D.dubBeats(quiet.env,Array.from({length:128},(_,i)=>i*quiet.P),quiet.dur),32)?.includes('drop')??false,false)
});
test('a clip that begins with the drop has a drop, a whole song never one on its first bar',()=>{
 const listen=s=>plain(D.dubListen(s.env,Array.from({length:s.bars*4},(_,i)=>i*s.P),s.bars,s.dur)?.lab??[]);
 assert.ok(listen(song([['drop',16]])).every(l=>l==='drop'));assert.equal(listen(song([['drop',8],['break',12],['build',4],['drop',16],['outro',4]]))[0]==='drop',false)
});
test('a 70 BPM grid gets one beat in between and keeps every old one',()=>{
 const own=Array.from({length:100},(_,i)=>.3+i*60/70),two=plain(D.dubDouble(own,86));assert.ok(own.every((t,i)=>two[2*i]===t));
 for(let i=1;i<two.length;i++)assert.ok(Math.abs(two[i]-two[i-1]-30/70)<1e-9)
});
