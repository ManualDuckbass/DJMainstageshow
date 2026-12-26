/* ---------- build-up and drop ----------
   Clock lock, fast onsets, track phases, roll grid, pulse width, blackout and drop cue.
   Everything here is a pure function of the analysed track, so playback, scrubbing and
   video export give the same light. Times are seconds unless the name says otherwise. */
const buildConfig={
 // Clock master: a stable four-on-the-floor kick owns the tempo, gaps are only counted through.
 clock:{
  window:8,hits:7,        // a run is stable when 7 of 8 consecutive beats carry a kick
  near:.12,               // largest distance kick to beat, in beats
  minGap:4,               // shorter holes are fills, not breakdowns (beats)
  fit:32,                 // beats next to a hole that define tempo and phase
  drift:.015,             // a larger tempo difference across a hole is a real tempo change
  tail:128                // longest intro or outro that is counted without a second anchor (beats)
 },
 // Transients of snare and kick rolls. Works in the punch band because the sub is gone.
 onset:{
  hop:128,                // samples at 22.05 kHz = 5.8 ms (64 at 11.025 kHz for long sets)
  low:150,high:3000,      // band edges in Hz
  median:.15,             // sliding median, seconds. Follows the rising noise floor
  rise:.28,               // attack above that median (log energy)
  gap:.034                // two hits closer than this are one hit. 1/32 at 145 BPM = 52 ms
 },
 // Slow spectral features for the track phases
 tone:{size:2048,sub:[20,100],bright:[2000,10000]},
 // State machine with hysteresis. Levels are relative to the loud parts of the track.
 phase:{
  subOff:.30,subOn:.50,   // sub energy: leave / return
  hold:4,                 // beats without sub until a breakdown counts
  span:16,                // beats that show a rise (4 bars)
  density:1.25,           // onset density, second half of the span against the first
  enter:2,leave:8,        // beats a condition has to last
  dropBars:16             // a drop becomes a groove afterwards
 },
 // Roll grid
 roll:{
  subs:[8,4,2,1],         // 1/32, 1/16, 1/8, 1/4 (slots per beat)
  snap:.24,snapMax:.022,  // onset to slot: share of a slot, seconds
  cover:.7,               // share of slots with a real hit before a rate counts as heard
  slower:8,               // beats a slower rate has to last. A loud riser hides hits, rolls rarely slow down
  accel:.7,               // rise in rate (octaves) that marks a real roll
  raster:[[.5,1],[.75,2],[.875,4],[1,8]], // 8 bars: 1-4 = 1/4, 5-6 = 1/8, 7 = 1/16, 8 = 1/32
  maxBars:16,minBars:2
 },
 // Closed hats carry many build-ups. Same detector, only the band is higher
 hats:{low:6000,high:8800},
 // Flowing build-up (default). Every pulse sits on a real slot of the music. The hits in
 // between fade in one note value after the other, so the light never changes gear.
 flow:{
  grid:4,                 // fastest value without an audible roll (slots per beat)
  least:2,hold:.25,       // slowest top value, share of beats a rate needs to count as the top
  span:.86,overlap:1.25,  // share of the build-up used for the fade, overlap of two values
  first:.35,fade:8,       // an accelerating roll: weight of the first new hit, beats to full
  restMin:2,restMax:16,   // stop of the rhythm right before the drop (beats)
  restDrop:.6,restRate:.5 // brightness and note rate after the stop, share of before
 },
 // Short breath right before the drop (half a beat to four beats): kick and hits are gone, a riser or a voice may go on.
 // each/mean = rhythm of every half beat and of the whole breath against the eight beats before
 calm:{most:8,before:16,each:.72,mean:.56,bass:.1},
 // Pulse width: share of the interval with a ceiling per note value
 pulse:{duty:.42,ceiling:{1:.170,2:.100,4:.050,8:.028},frames:2.2},
 // Drop cue. `lead` is the user's light offset in ms, the kick itself confirms the cue.
 drop:{confirm:.6,lead:0,leadMax:150},
 // Genre presets. stop = beats before the drop where the pulses end when the music itself does not breathe. Strobe = share of the strobe lamps per note value.
 presets:{
  house:{name:'Tech House',stop:1,strobe:{1:0,2:0,4:.18,8:.5},hit:.85},
  edm:{name:'EDM',stop:1,strobe:{1:0,2:0,4:.4,8:.8},hit:.95},
  techno:{name:'Techno',stop:1,strobe:{1:0,2:.25,4:.65,8:1},hit:1},
  trap:{name:'Trap/Dubstep',stop:1,slow:.62,strobe:{1:0,2:0,4:.4,8:.7},hit:1}
 }
};
const buPreset=g=>buildConfig.presets[g]||buildConfig.presets.edm;
const buFirst=(a,t)=>{let l=0,r=a.length;while(l<r){const m=l+r>>1;if(a[m]<t)l=m+1;else r=m}return l};
const buMedian=x=>{const s=Array.from(x).sort((a,b)=>a-b);return s.length?(s[s.length>>1]+s[(s.length-1)>>1])/2:0};
function buLine(x,y){
 const n=x.length,mx=x.reduce((a,b)=>a+b,0)/n,my=y.reduce((a,b)=>a+b,0)/n;let a=0,b=0;
 for(let i=0;i<n;i++){a+=(x[i]-mx)*(y[i]-my);b+=(x[i]-mx)**2}
 const m=b?a/b:0;return {m,at:i=>my+m*(i-mx)}
}

/* Clock master. The beat tracker follows any onset, so it wanders when the kick stops.
   Between two stable kick passages the beats are laid out evenly instead.
   keep = the number of beats is fixed (bars are already labelled). */
function buLockBeats(beats,kicks,keep=false){
 const q=buildConfig.clock,n=beats.length;if(n<q.window*2||kicks.length<q.hits)return beats;
 const P=buMedian(Array.from({length:n-1},(_,i)=>beats[i+1]-beats[i])),hit=new Array(n).fill(null);
 for(let i=0;i<n;i++){
  const j=buFirst(kicks,beats[i]),c=[kicks[j-1],kicks[j]].filter(t=>t!==undefined&&Math.abs(t-beats[i])<q.near*P);
  if(c.length)hit[i]=c.sort((a,b)=>Math.abs(a-beats[i])-Math.abs(b-beats[i]))[0]
 }
 const stable=new Uint8Array(n);
 for(let i=0;i+q.window<=n;i++){
  let c=0;for(let j=0;j<q.window;j++)c+=hit[i+j]!==null;
  if(c>=q.hits&&hit[i]!==null)for(let j=0;j<q.window;j++)if(hit[i+j]!==null)stable[i+j]=1
 }
 const runs=[];
 for(let i=0;i<n;i++)if(stable[i]){const r=runs.at(-1);if(r&&i-r.b<=q.minGap)r.b=i;else runs.push({a:i,b:i})}
 if(!runs.length)return beats;
 // The detector reports every kick with the same small delay. Remove it before fitting.
 const lag=buMedian(hit.flatMap((t,i)=>t!==null&&stable[i]?[t-beats[i]]:[]));
 const fit=(a,b)=>{const x=[],y=[];for(let i=a;i<=b;i++)if(hit[i]!==null){x.push(i);y.push(hit[i]-lag)}return buLine(x,y)};
 const out=[],push=t=>{if(!out.length||t>out.at(-1)+.2*P)out.push(t)};
 runs.forEach((r,k)=>{
  r.head=fit(r.a,Math.min(r.b,r.a+q.fit));r.tail=fit(Math.max(r.a,r.b-q.fit),r.b)
 });
 const first=runs[0];
 if(first.a<=q.tail)for(let i=0;i<first.a;i++)push(first.head.at(i));else for(let i=0;i<first.a;i++)push(beats[i]);
 runs.forEach((r,k)=>{
  const edge=q.fit/2,free=runs.length>1||first.a>0||r.b<n-1;
  for(let i=r.a;i<=r.b;i++)push(!free?beats[i]:i-r.a<edge&&i-r.a<=r.b-i?r.head.at(i):r.b-i<edge?r.tail.at(i):beats[i]);
  const next=runs[k+1];
  if(next){
   const from=r.tail.at(r.b),to=next.head.at(next.a),old=next.a-r.b,count=keep?old:Math.max(1,Math.round((to-from)/r.tail.m)),step=(to-from)/count;
   const steady=Math.abs(step/r.tail.m-1)<q.drift&&Math.abs(next.head.m/r.tail.m-1)<q.drift*2;
   if(steady)for(let i=1;i<count;i++)push(from+i*step);else for(let i=r.b+1;i<next.a;i++)push(beats[i])
  }else{
   const own=n-1-r.b<=q.tail&&r.tail.m>0,end=beats[n-1]+.5*P;
   if(!own)for(let i=r.b+1;i<n;i++)push(beats[i]);
   else for(let i=r.b+1;keep?i<n:r.tail.at(i)<end;i++)push(r.tail.at(i))
  }
 });
 return keep&&out.length!==n?beats:out
}

/* Fast onsets: energy of 150 Hz to 3 kHz in 5.8 ms steps against a sliding median.
   No large FFT window, so 1/32 rolls (52 to 62 ms) stay separate. */
function buOnsets(chs,sr,band=buildConfig.onset){
 const q=buildConfig.onset,hop=Math.max(32,Math.round(q.hop*sr/22050)),dt=hop/sr,N=Math.floor(chs[0].length/hop),e=new Float32Array(N);
 const biquad=(type,f)=>{ // Butterworth, 12 dB per octave
  const w=2*Math.PI*f/sr,c=Math.cos(w),al=Math.sin(w)/Math.SQRT2,a0=1+al,s=type==='hp'?1:-1;
  const b0=(1+s*c)/2/a0,b1=-s*(1+s*c)/a0,a1=-2*c/a0,a2=(1-al)/a0;let x1=0,x2=0,y1=0,y2=0;
  return x=>{const y=b0*x+b1*x1+b0*x2-a1*y1-a2*y2;x2=x1;x1=x;y2=y1;y1=y;return y}
 };
 const hp=biquad('hp',Math.min(band.low,sr*.3)),lp=biquad('lp',Math.min(band.high,sr*.4)),L=chs[0],R=chs[1]||L;
 for(let f=0;f<N;f++){let s=0;for(let j=f*hop;j<(f+1)*hop;j++){const y=lp(hp((L[j]+R[j])*.5));s+=y*y}e[f]=Math.sqrt(s/hop)}
 const some=[];for(let i=0;i<N;i+=7)some.push(e[i]);some.sort((a,b)=>a-b);
 const floor=Math.max(1e-6,.03*(some[Math.floor(some.length*.95)]||0)),flux=new Float32Array(N);
 for(let i=0;i<N;i++){
  const before=((e[i-1]||0)+(e[i-2]||0)+(e[i-3]||0))/3;
  flux[i]=Math.max(0,Math.log((Math.max(e[i],e[i+1]||0)+floor)/(before+floor)))
 }
 const half=Math.max(2,Math.round(q.median/dt/2)),near=Math.max(1,Math.round(q.gap/dt/2)),t=[],v=[];
 for(let i=0;i<N;i++){
  if(flux[i]<q.rise)continue;
  let top=true;for(let j=Math.max(0,i-near);j<=Math.min(N-1,i+near);j++)if(flux[j]>flux[i]||flux[j]===flux[i]&&j<i){top=false;break}
  if(!top)continue;
  const bed=buMedian(flux.subarray(Math.max(0,i-half),Math.min(N,i+half+1)));
  if(flux[i]<bed+q.rise)continue;
  // The step that already contains the attack marks the hit.
  const time=(e[i]>1.25*((e[i-1]||0)+floor)?i:i+1)*dt;
  if(t.length&&time-t.at(-1)<q.gap){if(flux[i]<=v.at(-1))continue;t.pop();v.pop()}
  t.push(time);v.push(flux[i])
 }
 return {t:Float64Array.from(t),v:Float32Array.from(v,x=>Math.min(1,x/1.6))}
}

/* Sub energy, brightness (2 to 10 kHz) and spectral centroid. RMS is not used:
   a build-up gets brighter, not necessarily louder. */
function buTone(chs,sr,fft){
 const q=buildConfig.tone,n=q.size,N=Math.floor(chs[0].length/n),re=new Float64Array(n),im=new Float64Array(n),L=chs[0],R=chs[1]||L;
 const out={fps:sr/n,sub:new Float32Array(N),bright:new Float32Array(N),centroid:new Float32Array(N)},bin=f=>Math.round(f*n/sr);
 for(let f=0;f<N;f++){
  for(let j=0;j<n;j++){re[j]=(L[f*n+j]+R[f*n+j])*.5*(.5-.5*Math.cos(2*Math.PI*j/n));im[j]=0}
  fft(re,im);let sum=1e-9,mean=0,sub=0,hi=0;
  for(let k=1;k<n/2;k++){const m=Math.hypot(re[k],im[k]);sum+=m;mean+=m*k;if(k>=bin(q.sub[0])&&k<=bin(q.sub[1]))sub+=m*m;if(k>=bin(q.bright[0])&&k<=bin(q.bright[1]))hi+=m*m}
  out.sub[f]=Math.sqrt(sub)/n;out.bright[f]=Math.sqrt(hi)/n;out.centroid[f]=mean/sum*sr/n
 }
 return out
}

/* GROOVE, BREAKDOWN, BUILD_UP, DROP per beat. Reads only the past, so the same
   machine could run on a live input. f holds one value per beat. */
const buPhases=['GROOVE','BREAKDOWN','BUILD_UP','DROP'];
function buStates(f){
 const q=buildConfig.phase,n=f.sub.length,out=new Uint8Array(n),mean=(a,l,r)=>{let s=0;for(let i=l;i<r;i++)s+=a[i];return s/Math.max(1,r-l)};
 const sorted=Array.from(f.sub).sort((a,b)=>a-b),ref=sorted[Math.floor(n*.85)]||1e-9;
 let state=0,off=0,rise=0,flat=0,age=0;
 for(let b=0;b<n;b++){
  const level=f.sub[b]/ref;age++;
  off=level<q.subOff?off+1:level>q.subOn?0:off?off+1:0;
  const half=q.span/2;let rising=false;
  if(b>=q.span&&off>=half){
   const l=b-q.span+1,m=b-half+1;
   const centroid=mean(f.centroid,m,b+1)>1.03*mean(f.centroid,l,m),bright=mean(f.bright,m,b+1)>1.05*mean(f.bright,l,m);
   const density=mean(f.density,m,b+1)>q.density*mean(f.density,l,m)&&mean(f.density,m,b+1)>=.9;
   rising=density&&(centroid||bright)
  }
  rise=rising?rise+1:0;flat=rising?0:flat+1;
  const to=s=>{state=s;age=0};
  if(state===0||state===3){
   if(off>q.hold)to(1);else if(state===3&&age>=4*q.dropBars)to(0)
  }else if(!off&&f.kick[b]){
   // The sub is back. On the first beat of a bar after a build-up this is the drop.
   if(state===2)to(3);else to(0)
  }else if(state===1&&rise>=q.enter)to(2);
  else if(state===2&&flat>=q.leave&&f.density[b]<mean(f.density,Math.max(0,b-q.span),b))to(1);
  out[b]=state
 }
 return out
}
function buTrackPhases(a){
 if(!a.tone||!a.roll)return a.phase=null;
 const n=a.beats.length,f={sub:new Float32Array(n),bright:new Float32Array(n),centroid:new Float32Array(n),density:new Float32Array(n),kick:new Uint8Array(n)};
 for(let b=0;b<n;b++){
  const l=a.beats[b],r=a.beats[b+1]??l+a.period,i=Math.max(0,Math.floor(l*a.tone.fps)),j=Math.max(i+1,Math.ceil(r*a.tone.fps));
  for(const k of ['sub','bright','centroid']){let s=0,c=0;for(let x=i;x<j&&x<a.tone[k].length;x++){s+=a.tone[k][x];c++}f[k][b]=c?s/c:0}
  f.density[b]=buFirst(a.roll.t,r-.02)-buFirst(a.roll.t,l-.02);
  const k=a.hits.sync.t[buFirst(a.hits.sync.t,l-.06)];f.kick[b]=k<l+.09?1:0
 }
 return a.phase=buStates(f)
}

// Interval of the last three hits before t. The speed of a roll outside the grid.
function buRollGap(ts,t){
 const i=buFirst(ts,t+1e-6);if(i<3)return 0;
 const g=[ts[i-1]-ts[i-2],ts[i-2]-ts[i-3]];return Math.abs(g[0]-g[1])<.18*Math.max(...g)?(g[0]+g[1])/2:0
}
// Standard grid for a build-up of any length. u = 0..1 through the build-up.
function buRaster(u){for(const [end,sub] of buildConfig.roll.raster)if(u<end-1e-6)return sub;return 8}
// Note value heard in one beat, 0 = nothing regular.
function buHeard(ts,beats,b){
 const q=buildConfig.roll,t=beats[b],p=beats[b+1]-t;
 for(const sub of q.subs){
  // A single beat holds enough 1/16 and 1/32. Slower rates need their neighbours.
  const reach=sub>=4?1:sub===2?2:4,l=Math.max(0,b-reach+1);let got=0,all=0;
  for(let c=l;c<=b;c++){
   const a=beats[c],w=(beats[c+1]-a)/sub,tol=Math.min(q.snap*w,q.snapMax);
   for(let k=0;k<sub;k++){const x=a+k*w,i=buFirst(ts,x-tol);all++;if(i<ts.length&&ts[i]<=x+tol)got++}
  }
  if(got/all>=q.cover)return sub
 }
 return 0
}
/* One light pulse per roll hit. Heard hits are placed on the locked grid. Where the
   track does not speed up measurably, the standard grid carries the build-up.
   from, to = beat indexes, dark = time where the pulses end. */
function buSchedule(beats,ts,from,to,dark,cap=8){
 const q=buildConfig.roll,n=to-from,subs=[];
 for(let b=from;b<to;b++)subs.push(buHeard(ts,beats,b));
 const oct=(l,r)=>{const x=subs.slice(l,r).filter(Boolean);return x.length?x.reduce((s,v)=>s+Math.log2(v),0)/x.length:null};
 const quarter=Math.max(2,Math.round(n/4)),first=oct(0,quarter)??0,last=oct(n-quarter,n);
 const heard=last!==null&&last-first>=q.accel,pulses=[];let known=0,slow=0;
 for(let b=from;b<to;b++){
  const k=b-from,t=beats[b],p=beats[b+1]-t,own=heard?subs[k]:0;
  slow=own&&own<known?slow+1:0;
  if(own>known||slow>=q.slower){known=own;slow=0}
  const inside=heard?Array.from(ts.subarray(buFirst(ts,t-.02),buFirst(ts,t+p-.02))):[];
  const gap=heard&&!own?buRollGap(ts,t+p):0,free=gap&&inside.length>=3&&gap<.6*p;
  if(free)for(const x of inside)pulses.push({time:x,gap,sub:q.subs.reduce((a,s)=>Math.abs(Math.log2(s*gap/p))<Math.abs(Math.log2(a*gap/p))?s:a),slot:pulses.length,source:'delta'});
  else{
   const sub=Math.min(cap,own&&own>=known?own:known?slow?known:Math.max(known,buRaster(k/n)):buRaster(k/n));
   for(let s=0;s<sub;s++)pulses.push({time:t+s*p/sub,gap:p/sub,sub,slot:s,source:own===sub?'heard':'grid'})
  }
 }
 const out=pulses.filter(x=>x.time<dark-.004);
 for(const x of out)x.len=buWidth(x.gap,x.sub);
 return {pulses:out,heard,subs}
}
/* The rhythm stops before the drop (vocal line, riser tail). Returns the beat of the stop or -1.
   A loud riser also hides hits, but then it stays bright. */
function buRest(a,from,to){
 const q=buildConfig.flow;if(!a.tone)return -1;
 const start=Math.max(0,from-8),n=to-start,bright=[],busy=[];
 for(let b=start;b<to;b++){
  const l=Math.max(0,Math.floor(a.beats[b]*a.tone.fps)),r=Math.min(a.tone.bright.length,Math.max(l+1,Math.floor(a.beats[b+1]*a.tone.fps)));
  let s=0;for(let i=l;i<r;i++)s+=a.tone.bright[i];bright.push(s/Math.max(1,r-l));
  busy.push(Math.max(buHeard(a.roll.t,a.beats,b),a.hats?buHeard(a.hats.t,a.beats,b):0))
 }
 const mean=(x,l,r)=>{let s=0;for(let i=l;i<r;i++)s+=x[i];return s/Math.max(1,r-l)};
 for(let c=Math.max(8,n-q.restMax);c<=n-q.restMin;c++){
  const was=mean(bright,c-8,c),rate=mean(busy,c-8,c);
  if(rate>=1.5&&bright[c]<q.restDrop*was&&mean(bright,c,n)<q.restDrop*was&&mean(busy,c,n)<q.restRate*rate)return start+c
 }
 return -1
}
const buSmooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
const buTable=(o,r)=>{const i=Math.max(0,Math.min(2,Math.floor(r))),f=Math.min(1,r-i),v=[1,2,4,8].map(k=>o[k]);return v[i]+(v[i+1]-v[i])*f};
/* Flowing version. Each pulse has a weight w (0..1), the build-up has one continuous
   rate r: 0 = 1/4, 1 = 1/8, 2 = 1/16, 3 = 1/32. Patterns, width and strobe follow r. */
function buFlow(beats,ts,hats,from,to,dark){
 const q=buildConfig.flow,n=to-from,rates=[];
 for(let b=from;b<to;b++)rates.push(Math.max(buHeard(ts,beats,b),hats?buHeard(hats,beats,b):0));
 const own=[];for(let b=from;b<to;b++)own.push(buHeard(ts,beats,b));
 const base=buSchedule(beats,ts,from,to,dark,Math.max(q.least,...own)),depth=x=>{let l=Math.log2(x.sub),s=x.slot;if(!s)return 0;while(s%2===0){s/=2;l--}return l};
 let pulses=[],starts=[0],fades=[n],top=1;
 if(base.heard){ // the roll itself gets faster: play its hits, soften every change
  pulses=base.pulses.map(x=>({...x,level:x.source==='delta'?0:depth(x)}));
  for(const x of base.pulses)top=Math.max(top,x.sub);
  for(let l=1;l<=Math.log2(top);l++)starts[l]=buBeat(beats,(base.pulses.find(x=>x.sub>=2**l)).time,from)-from;
  for(let l=1;l<starts.length;l++)fades[l]=Math.max(1,Math.min(q.fade,(starts[l+1]??n)-starts[l]))
 }else{
  // Steady rhythm or none: the light opens it up step by step until every hit is played.
  for(const s of [8,4,2])if(rates.filter(x=>x>=s).length>=Math.max(4,q.hold*n)){top=s;break}
  const heard=top>1;top=heard||rates.filter(Boolean).length>=.5*n?Math.max(q.least,top):q.grid;
  const L=Math.log2(top),room=q.span*n/L;
  for(let l=1;l<=L;l++){
   const first=heard?rates.findIndex(x=>x>=2**l):0;
   starts[l]=Math.max((l-1)*room+.03*n,first<0?0:first);fades[l]=Math.max(1,Math.min(room*q.overlap,.97*n-starts[l]))
  }
  for(let b=from;b<to;b++)for(let s=0;s<top;s++){
   const p=beats[b+1]-beats[b],x={time:beats[b]+s*p/top,gap:p/top,sub:top,slot:s,source:rates[b-from]>=top?'heard':'grid'};
   pulses.push({...x,level:depth(x)})
  }
 }
 const rate=x=>{let r=0;for(let l=1;l<starts.length;l++)r+=base.heard?buSmooth((x-starts[l])/fades[l]+.5):buSmooth((x-starts[l])/fades[l]);return r};
 const out=[];
 for(const x of pulses){
  if(x.time>=dark-.004)continue;
  const b=buBeat(beats,x.time,from),p=beats[Math.floor(b)+1]-beats[Math.floor(b)],k=b-from,l=x.level,f=l?buSmooth((k-starts[l])/fades[l]):1;
  const w=l?base.heard?q.first+(1-q.first)*f:f:1,r=rate(k);if(w<.02)continue;
  const wide=Math.min(buildConfig.pulse.duty*p/2**r,2**buTable(Object.fromEntries([1,2,4,8].map(i=>[i,Math.log2(buildConfig.pulse.ceiling[i])])),r));
  out.push({...x,w,r,pos:b,len:Math.min(wide,.7*x.gap)})
 }
 // A faint hit that is left out makes room for the one before it.
 for(let i=0;i<out.length;i++)out[i].gap=(out[i+1]?.time??dark)-out[i].time;
 return {pulses:out,heard:base.heard,subs:rates,top,flow:true}
}
// Position in beats, fraction included
function buBeat(beats,t,from=0){let b=from;while(b+2<beats.length&&beats[b+1]<=t+1e-5)b++;const f=(t-beats[b])/(beats[b+1]-beats[b]);return b+(f<1e-4?0:f)}
function buWidth(gap,sub){const q=buildConfig.pulse;return Math.min(q.duty*gap,q.ceiling[sub]??q.ceiling[8])}
/* Is a pulse lit in the frame at t? A frame (screen, video or DMX) cannot be split:
   every hit gets at least one frame and at least one dark frame follows.
   Where a frame is too long for that, every second hit is played. */
function buLit(x,t,frame=0){
 if(x.gap<buildConfig.pulse.frames*frame&&x.slot%2)return false;
 const hold=frame?(Math.max(1,Math.floor(x.len/frame+1e-6))+.02)*frame:x.len;
 return t>=x.time-1e-6&&t<x.time+hold
}
/* A breath of the music right before the drop. Returns the time where it starts or null.
   Half beats: strength of the hits plus bass (highs where the build-up has no bass). */
function buCalm(a,to,hit){
 const q=buildConfig.calm,e=a.env;if(!e||!a.roll||to<12)return null;
 const n=q.most+q.before,row=[];
 for(let i=0;i<n;i++){
  const b=to-n/2+i/2,k=Math.floor(b);if(k<0)return null;
  const p=a.beats[k+1]-a.beats[k],l=a.beats[k]+(b-k)*p,r=Math.min(l+p/2,hit-.04);let hits=0,low=0,high=0,c=0;
  for(let j=buFirst(a.roll.t,l-.035);a.roll.t[j]<l+p/2-.035&&a.roll.t[j]<hit-.05;j++)hits+=a.roll.v[j];
  for(let j=Math.max(0,Math.ceil(l*e.fps));j<r*e.fps;j++){low+=e.low[j]||0;high+=e.high[j]||0;c++}
  row.push({t:l,hits,low:low/Math.max(1,c),high:high/Math.max(1,c)})
 }
 const usual=(k,l,r)=>row.slice(l,r).map(x=>x[k]).sort((x,y)=>x-y)[Math.floor(.7*(r-l))]; // upper third, so a build-up that only just got its kick counts
 for(let c=n-q.most;c<n;c++){
  const from=c-q.before,hits=usual('hits',from,c),bass=usual('low',from,c)>=q.bass?'low':'high',body=usual(bass,from,c);
  if(hits<.25||body<.02)continue; // nothing was playing, so nothing can stop
  const left=row.slice(c).map(x=>.5*x.hits/hits+.5*x[bass]/body);
  if(left.every(x=>x<q.each)&&left.reduce((s,x)=>s+x,0)/left.length<q.mean)return row[c].t
 }
 return null
}
/* Build-up in front of drop d: length, end of the pulses and pulses. at = confirmed kick of the drop. */
function buPlan(a,d,at,before,floor,g,style='flow'){
 if(!a.roll?.t.length)return null;
 const q=buildConfig.roll,to=4*d.bar;let bars=0;
 if(before.lab==='build')bars=d.bar-before.b0;
 else if(a.phase){ // not labelled, but the state machine saw the rise
  let b=to-1;while(b>=0&&to-b<=4&&a.phase[b]!==2)b--;
  if(a.phase[b]===2){while(b>0&&a.phase[b-1]===2)b--;bars=[4,8,16].find(x=>4*x>=to-b+8)||16}
 }
 bars=Math.min(q.maxBars,bars);
 while(bars&&a.beats[to-4*bars]<floor-.01)bars--;
 if(bars<q.minBars||to-4*bars<0)return null;
 const predicted=a.beats[to],p=predicted-a.beats[to-1],set=buPreset(g),confirmed=Math.abs(at-predicted)<=buildConfig.drop.confirm*p;
 const hit=confirmed?at:predicted,calm=buCalm(a,to,hit);
 // A silent gap on beats 3 and 4 ends the pulses early, at most two beats before the drop.
 const last=a.roll.t[buFirst(a.roll.t,hit-.09)-1]??0,quiet=hit-last;
 let dark=calm??a.beats[to-set.stop];
 if(quiet>1.2*p&&quiet<2.4*p)dark=Math.min(dark,Math.max(a.beats[to-2],last+.25*p));
 const from=to-4*bars,plan={bars,from:a.beats[from],dark,calm,at:hit,predicted,confirmed,set};
 if(style==='steps')return {...plan,...buSchedule(a.beats,a.roll.t,from,to,dark)};
 const stop=buRest(a,from,to),rest=stop>from+3?a.beats[stop]:null;
 return {...plan,rest,...buFlow(a.beats,a.roll.t,a.hats?.t,from,rest===null?to:stop,rest??dark)}
}

// Light offset of this screen or projector in seconds. Positive = light first.
let lightLead=buildConfig.drop.lead;
const leadTime=()=>renderMode||isIdle?0:lightLead/1000;
function bindLead(){
 const box=$('leadBox').querySelector('input'),limit=buildConfig.drop.leadMax,set=v=>{lightLead=clamp(Math.round(+v||0),-limit,limit);box.value=lightLead};
 set(readLocal('ms-light-lead',buildConfig.drop.lead));
 box.onchange=()=>{set(box.value);writeLocal('ms-light-lead',lightLead);toast(lightLead?'Licht '+Math.abs(lightLead)+' ms '+(lightLead>0?'früher':'später'):'Licht ohne Versatz')}
}
// Flowing or stepped build-up. A setting of the person, not of the track.
let buildStyle='flow';
function bindBuild(){
 const box=$('buildStyle');buildStyle=readLocal('ms-buildup','flow')==='steps'?'steps':'flow';box.value=buildStyle;
 box.onchange=()=>{buildStyle=box.value;writeLocal('ms-buildup',buildStyle);if(A&&!isIdle)mapBridges(A);toast(buildStyle==='flow'?'Aufbau wird fließend schneller':'Aufbau wechselt in festen Stufen')}
}
