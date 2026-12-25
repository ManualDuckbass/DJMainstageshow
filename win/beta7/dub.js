/* ---------- listening for Trap and Dubstep ----------
   Only this genre uses it, all others keep their analysis untouched.
   The usual beat tracker follows the loudest hits. In Dubstep these are growls and fills, so its grid slowly
   leaves the bar and nothing after that fits. Produced tracks have one exact tempo: measure it once, find the
   snare on 3, and cut the song into sections by its bass. Pure functions of the envelopes. */
const dubConfig={
 keep:.8,          // an exact grid must collect this share of the onsets the tracker found
 clear:1.12,       // how much the snare beat must stand out to fix the first beat of the bar
 loud:.72,         // bass of a drop bar against the loudest bars
 least:4,          // bars of a drop
 bright:.45,       // highs of a drop against the brightest one
 hits:.4,          // kick or snare per beat, on average, that a clip without a build needs
 snare:1.25,first:1.1,kick:2.5, // half-time: snare against 2 and 4, against 1, kick on 1 against the other beats
 build:3,rise:1.2, // longest build in blocks of four bars, highs that belong to a build against the part before
 slow:.62          // longer beats mean that the track was counted at 70 BPM
};
const dubTop=(a,q)=>{const s=Array.from(a).sort((x,y)=>x-y);return s[Math.min(s.length-1,Math.floor(q*s.length))]||1e-9};
const dubMean=(a,i=0,j=a.length)=>{let s=0;for(let k=i;k<j;k++)s+=a[k];return j>i?s/(j-i):0};
// How far an envelope jumps at a moment.
function dubRise(e,fps,t){
 const i=Math.round(t*fps),q=fps/86;let base=0,n=0,top=0;
 for(let k=Math.max(0,Math.round(i-6*q));k<i-q;k++){base+=e[k]||0;n++}
 for(let k=Math.max(0,Math.round(i-q));k<i+6*q;k++)top=Math.max(top,e[k]||0);
 return Math.max(0,top-(n?base/n:0))
}
const dubScale=e=>{const m=dubTop(e,.99);return e.map(v=>v/m)};
// Rises of snare and kick on every beat, loudness of every beat
function dubBeats(env,beats,dur){
 const {fps}=env,sn=dubScale(env.sn),hi=dubScale(env.high),low=dubScale(env.low);
 const level=(e,k)=>{const i=Math.max(0,Math.round(beats[k]*fps)),j=Math.min(e.length,Math.round((beats[k+1]??dur)*fps));return j>i?dubMean(e,i,j):0};
 return beats.map((t,k)=>({snare:dubRise(sn,fps,t)+dubRise(hi,fps,t),kick:dubRise(low,fps,t),low:level(low,k),high:level(sn,k)+level(hi,k)}))
}
// First beat of the bar: two beats before the snare. Null when no beat stands out.
function dubDown(rows){
 const loud=.6*dubTop(rows.map(r=>r.low),.9),power=[0,0,0,0],kick=[0,0,0,0],n=[0,0,0,0];
 rows.forEach((r,k)=>{let l=0;for(let j=Math.max(0,k-3);j<=Math.min(rows.length-1,k+3);j++)l=Math.max(l,rows[j].low);if(l<loud)return;power[k%4]+=r.snare;kick[k%4]+=r.kick;n[k%4]++});
 const s=power.map((v,k)=>v/Math.max(1,n[k])),b=kick.map((v,k)=>v/Math.max(1,n[k])),fit=[0,1,2,3].map(o=>s[(o+2)%4]+.5*b[o]-.5*b[(o+2)%4]);
 const order=[0,1,2,3].sort((x,y)=>fit[y]-fit[x]);
 return s[(order[0]+2)%4]>dubConfig.clear*Math.max(s[(order[0]+1)%4],s[(order[0]+3)%4])&&fit[order[0]]>dubConfig.clear*fit[order[1]]?order[0]:null
}
// A grid at half tempo, with one more beat between each two.
const dubDouble=(beats,dur)=>{const out=[];for(let i=0;i<beats.length;i++){const t=beats[i],next=beats[i+1]??2*t-(beats[i-1]??t);out.push(t);if(next>t&&(t+next)/2<=Math.max(dur,beats.at(-1)))out.push((t+next)/2)}return out};
// One exact tempo for the whole track, or null when the track does not keep it (live drums, tempo changes).
function dubGrid(env,on,bpm,dur,tracked){
 const {fps}=env,f=tpFit(on,fps,{from:0,to:dur,bpm}),p=f.period,beats=[];
 for(let t=f.start-Math.floor(f.start/p+.05)*p;t<dur+p;t+=p)beats.push(t);
 const near=t=>{const i=Math.round(t*fps);let m=0;for(let k=i-2;k<=i+2;k++)m=Math.max(m,on[k]||0);return m};
 if(dubMean(beats.map(near))<dubConfig.keep*dubMean(tracked.map(near)))return null;
 return {beats,bpm:f.bpm}
}
// Bars in half-time. A single block of four bars that differs is a fill.
// phase = bars before the first full block
function dubHalf(rows,bars,phase=0){
 const C=dubConfig,out=[];
 for(let i=phase?phase-4:0;i<bars;i+=4){
  const s=[0,0,0,0],k=[0,0,0,0],a=Math.max(0,i),n=Math.min(i+4,bars)-a;for(let b=a;b<a+n;b++)for(let q=0;q<4;q++){s[q]+=(rows[4*b+q]?.snare||0)/n;k[q]+=(rows[4*b+q]?.kick||0)/n}
  out.push(s[2]>C.snare*Math.max(s[1],s[3])&&s[2]>C.first*s[0]||k[0]>.3&&k[0]>C.kick*Math.max(k[1],k[2],k[3]))
 }
 for(let i=1;i+1<out.length;i++)if(out[i]!==out[i-1]&&out[i-1]===out[i+1])out[i]=out[i-1];
 return Array.from({length:bars},(_,b)=>out[phase?(b+4-phase)>>2:b>>2])
}
// Sections by bass and highs. Everything is counted in blocks of four bars back from the drop. Null without a drop.
function dubLabels(rows,bars){
 const C=dubConfig,sum=key=>Array.from({length:bars},(_,b)=>dubMean([0,1,2,3].map(q=>rows[4*b+q]?.[key]||0)));
 const scale=a=>{const m=dubTop(a,.9);return a.map(v=>v/m)},low=scale(sum('low')),high=scale(sum('high'));
 const loud=low.map(v=>v>=C.loud);for(let b=1;b+1<bars;b++)if(!loud[b]&&loud[b-1]&&loud[b+1])loud[b]=true;
 let runs=[];for(let b=0;b<bars;b++)if(loud[b]){let e=b;while(e<bars&&loud[e])e++;runs.push([b,e]);b=e}
 runs=runs.filter(([a,b])=>b-a>=C.least-1);if(!runs.length)return null;
 // The last bar of a phrase is often a fill without bass.
 for(const r of runs){const miss=(4-(r[1]-r[0])%4)%4;if(miss===1&&r[1]<bars)r[1]++}
 runs=runs.filter((r,i)=>r[1]-r[0]>=C.least).reduce((a,r)=>{if(a.length&&r[0]<=a.at(-1)[1])a.at(-1)[1]=Math.max(a.at(-1)[1],r[1]);else a.push(r);return a},[]);
 // A drop on the very first bar only counts when nothing else is one: then the file is a clip cut to the drop. It has to have hits, a calm song has none.
 const best=Math.max(...runs.map(r=>dubMean(high,...r))),good=runs.filter(r=>dubMean(high,...r)>=C.bright*best);runs=good.filter(r=>r[0]>0);if(!runs.length)runs=good.filter(r=>dubMean(rows.slice(4*r[0],4*r[1]).map(x=>Math.max(x?.kick||0,x?.snare||0)))>C.hits);
 if(!runs.length)return null;
 const lab=new Array(bars).fill('outro');
 runs.forEach(([a,b],i)=>{
  const from=i?runs[i-1][1]:0,n=a-from;for(let k=a;k<b;k++)lab[k]='drop';
  if(!n)return;
  // Build: the last block, and earlier ones as long as they are brighter than what came before.
  let build=Math.min(4,n);if(n<=4&&n>2&&dubMean(low,from,from+2)<.3)build=2;
  for(let q=1;q<C.build&&a-build-8>=from;q++){const x=dubMean(high,a-build-4,a-build),before=dubMean(high,Math.max(from,a-build-12),a-build-4);if(x<C.rise*before||dubMean(high,a-build,a)<.8*x)break;build+=4}
  for(let k=a-build;k<a;k++)lab[k]='build';
  for(let e=a-build;e>from;){
   const s=Math.max(from,e-4>from+1?e-4:from),l=dubMean(low,s,e);
   const x=i?(n>16&&l>.5?'groove':'break'):l>.25?'groove':s<16?'intro':'break';
   for(let k=s;k<e;k++)lab[k]=x;e=s
  }
 });
 return lab
}
// Everything at once for analyze(). beats = grid that is already certain (rekordbox, tempo changes, show file).
function dubListen(env,beats,bars,dur){
 const rows=dubBeats(env,Array.from(beats),dur),lab=dubLabels(rows,bars),half=new Array(bars).fill(false);
 if(!lab)return {lab,half:dubHalf(rows,bars)};
 lab.forEach((x,a)=>{ // blocks of four bars counted from the start of every drop
  if(x!=='drop'||lab[a-1]==='drop')return;
  const own=dubHalf(rows,bars,a%4);for(let b=a;lab[b]==='drop';b++)half[b]=own[b]
 });
 return {lab,half}
}
// Sections of a half-time track that plays in another genre. Null unless most bars of its drops are in half-time.
function dubForeign(env,beats,bars,dur){
 const {lab,half}=dubListen(env,beats,bars,dur);if(!lab)return null;
 const drop=lab.flatMap((x,k)=>x==='drop'?[half[k]]:[]);
 return drop.filter(Boolean).length>=.75*drop.length?lab:null
}

/* ---------- which track is heard this way ---------- */
function dubWanted(id,j){
 if(j.want)return j.want==='trap';
 const drafts=dubDrafts(id),own=drafts.filter(d=>d.dub),old=drafts.filter(d=>!d.dub),last=a=>Math.max(-1,...a.map(d=>d.date));
 if(genre==='trap')return !!own.length||!(j.kept=old.some(d=>d.genre==='trap'&&d.edits));
 return !!own.length&&last(own)>=last(old)
}
// Drafts of a track. A rekordbox or AI grid adds its own ending to the id.
function dubDrafts(id){
 const out=[],start='ms-show-v2:'+id;
 for(let i=0;i<localStorage.length;i++){
  const key=localStorage.key(i),end=key.startsWith(start)?key.slice(start.length):null;
  if(end===null||end.includes(':')||end.includes('-show1-')||end&&end[0]!=='-')continue;
  const d=readLocal(key,null);if(d)out.push({dub:end.endsWith('-dub1'),box:end.includes('-rb1-'),genre:d.genre,edits:Object.keys(d.edits||{}).length>0,date:+new Date(d.date||0)||0})
 }
 return out
}
// The AI grid moves single beats. The exact grid of this genre does not need it, so the long AI run is skipped.
async function dubFirst(blob,j){return j.dub=dubWanted(await songIdentity(await blob.arrayBuffer(),false),j)}
// Another genre on the same track: load it again with the matching analysis and go on at the same place.
function dubReload(v){
 if(isIdle||!project||!curBlob||A.idle||A.box?.show||project.id==='demotrack-v1'||(v==='trap')===!!A.trap)return false;
 const at=audio.currentTime,run=!audio.paused,j=beginJob(false);
 stash();j.want=v;genre=v;
 loadBlob(curBlob,curName,false,j).then(()=>{
  if(isIdle)return;if(genre!==v)setGenre(v);
  audio.currentTime=Math.min(at,A.dur-.05);if(!run){audio.pause();setPlay(false)}
  if(studioVisible())fillStudio()
 });
 return true
}
