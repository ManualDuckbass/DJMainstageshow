/* ---------- tempo changes inside one track ----------
   Mashups and edits can jump or ramp from one tempo to another. The beat tracker assumes one tempo for
   tracks below seven minutes, so everything after the change would sit on a wrong grid.
   Passages with a steady tempo get an exact grid of their own. The beats between them are spread
   evenly from one tempo to the other, and the bars are counted through.
   Pure functions of the onset envelope. A track with one tempo is left untouched. */
const tempoConfig={
 window:16,hop:4,      // seconds
 range:[.8,1.25],      // tempo of a passage against the main tempo
 other:1.6,            // how much better a different tempo must fit
 apart:.025,same:.012, // smallest real change, tolerance inside a passage
 least:4,              // windows in a row that must agree
 steady:{off:.04,share:.05,miss:.12,window:12}, // exact grid: beats this far off it (share of a beat), share of such beats that shows a slip, share of the punch that may lie elsewhere, seconds that are judged at once
 ramp:{room:.08,step:2,stiff:.12,top:4,longest:60,keep:.9,hold:.6}, // room around both tempos, change per beat (frames) and its price, loudest hit that counts, seconds, share of the score that a fitting bar count may cost, share of the usual hits that still belong to a passage
 begin:{near:.035,half:.4,miss:.3,bar:.6}, // files mostly begin on the first beat of a bar: tolerance (seconds), punch that a grid from the beginning needs against one half a beat beside it, looser limit for the punch elsewhere, bonus in the search for the bar
 cut:{lags:24,off:.1,better:1.6,gain:.1,least:12} // a cut inside the beat: places tried per beat, smallest shift, how much more punch the new place needs, share of all punch that it wins, shortest passage (seconds)
};
// Steady passages: [{from,to,bpm}] in seconds, or null when the tempo does not change.
function tpParts(on,fps,bpm){
 const q=tempoConfig,W=Math.round(q.window*fps),H=Math.round(q.hop*fps),N=on.length,wins=[];
 const top=Math.ceil(fps*60/(bpm*q.range[0])*4)+3;
 for(let a=0;a+W<=N;a+=H){
  const r=new Float32Array(top+1),low=Math.floor(fps*60/(bpm*q.range[1]))-1;let e=0;
  for(let i=a;i<a+W;i++)e+=on[i]*on[i];
  for(let L=low;L<=top;L++){let s=0;for(let i=a+L;i<a+W;i++)s+=on[i]*on[i-L];r[L]=s/(W-L)}
  const at=x=>{const i=Math.floor(x);return i+1<=top?r[i]+(r[i+1]-r[i])*(x-i):0},score=b=>{const p=fps*60/b;return at(p)+.5*at(2*p)+.25*at(4*p)};
  let own=0,best=0,b0=bpm;
  for(let b=bpm*(1-q.same);b<=bpm*(1+q.same);b+=.1)own=Math.max(own,score(b));
  for(let b=bpm*q.range[0];b<=bpm*q.range[1];b+=.1){const s=score(b);if(s>best){best=s;b0=b}}
  const strong=best>.12*e/W;
  wins.push({a:a/fps,b:(a+W)/fps,bpm:!strong?0:Math.abs(b0/bpm-1)>q.apart&&best>q.other*own?b0:own>.75*best?bpm:0})
 }
 const runs=[];
 for(const w of wins){
  const r=runs.at(-1);
  if(w.bpm&&r&&r.open&&Math.abs(w.bpm/r.list[0]-1)<q.same){r.list.push(w.bpm);r.to=w.b}
  else{if(r)r.open=false;if(w.bpm)runs.push({from:w.a,to:w.b,list:[w.bpm],open:true})}
 }
 const parts=[];
 for(const r of runs.filter(r=>r.list.length>=q.least)){
  const s=[...r.list].sort((x,y)=>x-y),bpm=s[s.length>>1],p=parts.at(-1);
  if(p&&Math.abs(bpm/p.bpm-1)<q.apart)p.to=r.to;else parts.push({from:r.from,to:r.to,bpm})
 }
 if(parts.length<2)return null;
 // A window that already hears a little of the neighbour still counts, so passages may overlap.
 for(let i=1;i<parts.length;i++)if(parts[i].from<parts[i-1].to){const m=(parts[i].from+parts[i-1].to)/2;parts[i-1].to=m-1;parts[i].from=m+1}
 return parts
}
// Exact tempo and phase of one passage.
function tpFit(on,fps,part){
 const a=Math.max(0,Math.round(part.from*fps)),z=Math.min(on.length,Math.round(part.to*fps));
 const comb=(p,ph)=>{let s=0;for(let x=a+ph;x<z-1;x+=p){const i=Math.floor(x);s+=on[i]+(on[i+1]-on[i])*(x-i)}return s};
 let best=[-1];
 const look=bpm=>{const p=fps*60/bpm;for(let ph=0;ph<p;ph+=.5){const s=comb(p,ph)*p;if(s>best[0])best=[s,bpm,ph]}};
 for(let b=part.bpm-1;b<=part.bpm+1;b+=.02)look(b);
 const whole=Math.round(best[1]);
 if(Math.abs(best[1]-whole)<.12){const old=best;best=[-1];look(whole);if(best[0]<.97*old[0])best=old}
 return {bpm:best[1],period:60/best[1],start:(a+best[2])/fps}
}
// First beat of the bar in a passage. Three cues with the same weight: the energy changes most from bar to bar
// when the bars are cut right, a short pause at the end of a bar leads into the next one, and new sections start on a bar.
// begin = position of the beat at the beginning of the file, which is the first of a bar in most tracks.
function tpDown(beats,level,begin=null){
 const e=beats.slice(1).map((t,k)=>level(beats[k],t)),turn=[0,0,0,0],rise=[0,0,0,0];
 for(let k=4;k<e.length;k++){
  if(k+3<e.length){let d=0;for(let j=0;j<4;j++)d+=e[k+j]-e[k-4+j];turn[k%4]+=d*d}
  rise[k%4]+=Math.max(0,e[k]-e[k-1])**2
 }
 const share=x=>{const s=x.reduce((p,q)=>p+q,0)||1;return x.map(v=>v/s)},p=share(turn),q=share(rise),jump=[0,0,0,0],w=8;
 // Level of the two bars after a beat against the two bars before it, also across the start of the passage
 const P=beats.length>1?beats[1]-beats[0]:.5,step=beats.map((t,k)=>k+w<beats.length&&t-w*P>0?Math.abs(level(t,beats[k+w])-level(k<w?t-w*P:beats[k-w],t)):0);
 step.forEach((v,k)=>{for(let j=Math.max(0,k-6);j<=Math.min(step.length-1,k+6);j++)if(step[j]>v)return;jump[k%4]+=v*v});
 const r=share(jump),all=p.map((v,o)=>v+q[o]+r[o]+(o===begin?tempoConfig.begin.bar:0));
 return all.indexOf(Math.max(...all))
}
/* Punch of every frame: the low end and the mids jump at the same moment. Only a kick or a snare does that.
   An off-beat bass jumps in the low end alone, an off-beat hat only in the highs, however loud they are. */
function tpPunch(low,mid){
 const n=Math.min(low.length,mid.length),top=e=>Float32Array.from(e).sort()[Math.floor(.99*e.length)]||1e-9,out=new Float32Array(n);
 const rise=(e,i)=>{let base=0,peak=0;for(let k=Math.max(0,i-6);k<i-1;k++)base+=e[k]/5;for(let k=Math.max(0,i-1);k<Math.min(n,i+5);k++)peak=Math.max(peak,e[k]);return Math.max(0,peak-base)};
 const a=top(low),b=top(mid);for(let i=0;i<n;i++)out[i]=Math.min(rise(low,i)/a,2*rise(mid,i)/b);
 return out
}
// Punch that lies on a grid between two moments, per beat. shift = share of a beat
function tpHeld(punch,fps,f,from,to,shift=0){
 let s=0,n=0;for(let k=Math.ceil((from-f.start)/f.period-shift);;k++){const t=f.start+(k+shift)*f.period;if(t>=to)break;s+=punch[Math.round(t*fps)]||0;n++}
 return n?s/n:0
}
/* Share of the punch that a better place inside the beat would win, on average over all passages with hits.
   0 = the grid is right all the way. */
function tpMiss(punch,fps,f,from,to){
 const q=tempoConfig.steady,rows=[];
 for(let a=from;a===from||a+q.window<=to;a+=q.window/2){
  const z=Math.min(to,a+q.window),row=Array.from({length:8},(_,k)=>tpHeld(punch,fps,f,a,z,k/8));rows.push([row[0],Math.max(...row)])
 }
 const usual=rows.map(r=>r[1]).sort((x,y)=>x-y)[rows.length>>1],loud=rows.filter(r=>r[1]>0&&r[1]>.25*usual);
 return loud.length?loud.reduce((s,r)=>s+1-r[0]/r[1],0)/loud.length:1
}
// The fit follows the loudest onsets, and these can be an off-beat bass. The punch decides between the places in the beat.
function tpPlace(on,punch,fps,part){
 const f=tpFit(on,fps,part),held=[0,.25,.5,.75].map(d=>tpHeld(punch,fps,f,part.from,part.to,d)),k=held.indexOf(Math.max(...held));
 if(!k||held[k]<1.2*held[0])return f;
 // The exact place next to the new one
 const at=t=>{const i=Math.floor(t*fps),x=t*fps-i;return (on[i]||0)*(1-x)+(on[i+1]||0)*x};let best=-1,shift=k/4;
 for(let d=k/4-.12;d<=k/4+.12;d+=.01){let s=0;for(let t=f.start+d*f.period;t<part.to;t+=f.period)if(t>=part.from)s+=at(t);if(s>best){best=s;shift=d}}
 return {...f,start:f.start+shift*f.period}
}
/* Cuts in a track of one tempo: an edit that leaves out half a beat moves every beat after it.
   Looks for the one moment and the one shift that put the most punch on the beat. */
function tpCuts(on,punch,fps,dur,bpm){
 const q=tempoConfig.cut,parts=[];let from=0;
 for(let guard=0;guard<6;guard++){
  const f=tpPlace(on,punch,fps,{from,to:Math.min(dur,from+Math.max(40,(dur-from)/2)),bpm}),p=f.period,n=Math.floor((dur-f.start)/p),first=Math.ceil((from-f.start)/p);
  const at=(k,d)=>punch[Math.round((f.start+(k+d)*p)*fps)]||0;let all=0,cut=null;
  for(let k=first;k<n;k++)all+=at(k,0);
  for(let j=1;j<q.lags;j++){
   const d=j/q.lags;if(Math.min(d,1-d)<q.off)continue;
   let old=0,now=0;for(let k=n-1;k>=first;k--){old+=at(k,0);now+=at(k,d);if(now>q.better*old&&(!cut||now-old>cut.gain))cut={gain:now-old,k,d}}
  }
  if(!cut||cut.gain<q.gain*all)break;
  const when=f.start+cut.k*p;if(when-from<q.least||dur-when<q.least)break;
  parts.push({from,to:when-.5*p,bpm:f.bpm});from=when+.25*p
 }
 if(!parts.length)return null;
 parts.push({from,to:dur,bpm:parts[0].bpm});
 // A drifting tempo looks like many cuts. Only passages that keep their grid count.
 return parts.every(x=>tpMiss(punch,fps,tpPlace(on,punch,fps,x),x.from,x.to)<1.5*tempoConfig.steady.miss)?parts:null
}
/* Straightens a grid with small steps (10 ms in rekordbox, one frame here). Runs of beats that fit one line within
   the step become that line. A short wander between two runs of the same line is filled in, real ramps stay. */
function tpSmooth(beats,step=.012,least=8){
 const n=beats.length,out=Array.from(beats),runs=[];if(n<4)return out;
 const line=(a,b)=>{const m=b-a;let sx=0,sy=0,xx=0,xy=0;for(let i=a;i<b;i++){sx+=i-a;sy+=beats[i];xx+=(i-a)**2;xy+=(i-a)*beats[i]}const k=(m*xy-sx*sy)/(m*xx-sx*sx),c=(sy-k*sx)/m;return {k,at:i=>c+k*(i-a)}};
 const fits=(a,b)=>{const l=line(a,b);for(let i=a;i<b;i++)if(Math.abs(beats[i]-l.at(i))>step)return null;return l};
 for(let a=0;a<n-1;){
  let b=Math.min(n,a+4),l=fits(a,b);if(!l){a++;continue}
  // Grow quickly, then exactly
  for(let g=64;g>=1;g>>=1)for(let x;b+g<=n&&(x=fits(a,b+g));){b+=g;l=x}
  if(b-a>=least){runs.push({a,b,l});a=b}else a++
 }
 for(const r of runs)for(let i=r.a;i<r.b;i++)out[i]=r.l.at(i);
 const long=runs.filter(r=>r.b-r.a>=16);
 for(let i=1;i<long.length;i++){
  const r=long[i-1],s=long[i],x0=r.b-1,m=s.a-x0;if(m>40)continue;
  // The same line again after the wander
  const t=r.l.at(x0),k=(s.l.at(s.a)-t)/m;
  if(Math.abs(k/r.l.k-1)<.004&&Math.abs(s.l.k/r.l.k-1)<.004)for(let x=1;x<m;x++)out[x0+x]=t+x*k
 }
 for(let i=1;i<n;i++)if(!(out[i]>out[i-1]+.05))return Array.from(beats);
 return out
}
/* Beats between two passages of different tempo, for ramps. Follows the onsets from one grid to the other; the
   length of a beat may only change a little from one to the next. count = beats that have to be in between, modulo 4.
   Returns the times without both ends, or null. */
function tpRamp(on,fps,a,pa,b,pb,count=null){
 const q=tempoConfig.ramp,A=Math.round(a*fps),B=Math.round(b*fps),lo=Math.max(4,Math.floor(Math.min(pa,pb)*fps*(1-q.room))),hi=Math.ceil(Math.max(pa,pb)*fps*(1+q.room)),W=hi-lo+1,n=B-A+1;
 if(n<2*lo||n>q.longest*fps)return null;
 const size=n*W*4,best=new Float32Array(size).fill(-1e9),from=new Int8Array(size),id=(x,w,c)=>(x*W+w)*4+c;
 best[id(0,Math.max(0,Math.min(W-1,Math.round(pa*fps)-lo)),0)]=0;
 for(let x=lo;x<n;x++){
  const hit=Math.min(q.top,Math.max(on[A+x-1]||0,on[A+x]||0,on[A+x+1]||0));
  for(let w=0;w<W;w++){
   const back=x-w-lo;if(back<0)break;
   for(let c=0;c<4;c++){
    let top=-1e9,step=0;
    for(let d=-q.step;d<=q.step;d++){const v=w+d;if(v<0||v>=W)continue;const s=best[id(back,v,c)]-q.stiff*(d/(w+lo)*40)**2;if(s>top){top=s;step=d}}
    if(top>-1e8){const i=id(x,w,(c+1)%4);best[i]=top+hit;from[i]=step}
   }
  }
 }
 let end=-1,score=-1e9;const near=Math.round(pb*fps)-lo;
 for(let w=0;w<W;w++)for(let c=0;c<4;c++){if(count!==null&&c!==(count+1)%4)continue;const s=best[id(n-1,w,c)]-q.stiff*((w-near)/(near+lo)*40)**2;if(s>score){score=s;end=id(n-1,w,c)}}
 if(score<0)return null;
 const out=[];let x=n-1,w=Math.floor(end/4)%W,c=end%4;
 while(x>0){const d=from[id(x,w,c)];x-=w+lo;w+=d;c=(c+3)%4;if(x>0)out.unshift(x)}
 return {beats:out.map(x=>{const i=A+x,l=on[i-1]||0,m=on[i]||0,r=on[i+1]||0,s=l+m+r;return (i+(s?(r-l)/s:0))/fps}),score}
}
// down = how the first beat of the bar is found, by default from the loudness of the beats
function tpBeats(on,fps,dur,bpm,level,down1=tpDown,punch=null){
 const parts=tpParts(on,fps,bpm)||(punch?tpCuts(on,punch,fps,dur,bpm):null);if(!parts)return null;
 const out=[],q=tempoConfig;let bar=0,first=0,part0=null; // position in the bar of the next beat
 // Last (dir -1) or first (dir 1) beat of a passage whose hits still lie on its grid
 const whole=(t,part,dir)=>{
  const hit=t.map(x=>{const i=Math.round(x*fps);return Math.min(q.ramp.top,Math.max(on[i-1]||0,on[i]||0,on[i+1]||0))}),from=buFirst(t,part.from),inside=hit.slice(from,buFirst(t,part.to)),usual=[...inside].sort((x,y)=>x-y)[inside.length>>1]||0;
  const mean=k=>{let s=0,n=0;for(let j=0;j<6;j++){const v=hit[k-dir*j];if(v!==undefined){s+=v;n++}}return s/n};
  let k=dir<0?t.length-1:0,left=48;while(left--&&k>from+8&&dir<0&&mean(k)<q.ramp.hold*usual)k--;
  while(left-->0&&dir>0&&k<t.length-9&&mean(k+5)<q.ramp.hold*usual)k++;
  return k
 };
 parts.forEach((part,i)=>{
  const f=punch?tpPlace(on,punch,fps,part):tpFit(on,fps,part),from=i?part.from:0,to=i===parts.length-1?dur+f.period:part.to,own=[];
  for(let k=Math.ceil((from-f.start)/f.period-1e-6);f.start+k*f.period<to;k++)own.push(f.start+k*f.period);
  const down=down1(own.filter(t=>t<dur),level);
  if(out.length){
   // Beats between two passages: a ramp is followed hit by hit. The passages give way as far as their grid misses the hits.
   const back=whole(out,part0,-1),ahead=whole(own,part,1),head=out.slice(0,back+1),tail=own.slice(ahead),P=head.at(-1)-head.at(-2);
   const want=((4+ahead-down)%4-(bar-(out.length-1-back))+16)%4,free=tpRamp(on,fps,head.at(-1),P,tail[0],f.period),tied=free&&tpRamp(on,fps,head.at(-1),P,tail[0],f.period,want);
   const ramp=!free||Math.abs(f.period/P-1)<q.apart?null:tied&&tied.score>=q.ramp.keep*free.score?tied:free;
   if(ramp){
    const smooth=tpSmooth([...head.slice(-4),...ramp.beats,...tail.slice(0,4)]);
    out.length=0;out.push(...head.slice(0,-4),...smooth);own.splice(0,ahead+4);
    // A free count moves the bars of this passage: its first beats of the bar follow the ones before.
    bar=((out.length-first)%4+4)%4;out.push(...own);bar=(bar+own.length)%4;part0=part;return
   }
   // An edit without a ramp: the count brings the bars together, the length changes evenly.
   const last=out.at(-1),prev=last-out.at(-2),gap=own[0]-last,wish=((4-down)%4-bar+4)%4; // beats missing until own[0]
   let n=Math.max(1,Math.round(gap/((prev+f.period)/2)))-1,best=null;
   for(let c=Math.max(0,n-3);c<=n+3;c++)if(c%4===wish&&(best===null||Math.abs(c-n)<Math.abs(best-n)))best=c;
   n=best??n;
   const m=n+1,mean=gap/m,slope=m>1?(f.period-prev)/m:0;
   for(let k=1;k<=n;k++)out.push(last+k*mean+slope*(k*k-k*m)/2)
  }
  if(!i)first=down;
  out.push(...own);bar=((own.length-down)%4+4)%4;part0=part
 });
 return out.every((t,i)=>!i||t-out[i-1]>.15)?{beats:out,parts,first}:null
}
/* The grid of a track with one tempo. Tracks are exported from the first beat of a bar: in a DJ library of 1400 tracks
   two thirds have a beat at the very beginning, and there it is the "one" in 19 of 20. So a grid that lies half a beat
   beside the beginning follows an off-beat bass, unless nearly all punch lies there. */
function tpWhole(on,punch,fps,dur,bpm){
 const q=tempoConfig.begin,f=tpPlace(on,punch,fps,{from:0,to:dur,bpm}),p=f.period,off=x=>((x/p+.5)%1+1)%1-.5;
 let x=off(f.start);const miss=tpMiss(punch,fps,f,0,dur);
 if(Math.abs(Math.abs(x)-.5)*p<=q.near&&tpHeld(punch,fps,f,0,dur,.5)>=q.half*tpHeld(punch,fps,f,0,dur)){f.start+=p/2;x=off(f.start)}
 return {...f,begin:Math.abs(x)*p<=q.near,miss}
}
/* One exact tempo for a track that keeps it, as nearly every produced track does. The tracker follows the loudest
   hits: in breaks and fills it slides, and it can come back half a beat late, on the off-beat bass.
   Null when its beats already fit or when the kicks do not stay on one grid.
   first = first beat of a bar, only for tracks that start on a beat. */
function tpSteady(on,punch,fps,dur,bpm,beats,level=null,whole=tpWhole(on,punch,fps,dur,bpm)){
 const q=tempoConfig.steady,f=whole,p=f.period,out=[];
 const off=beats.filter(t=>{const x=(t-f.start)/p;return Math.abs(x-Math.round(x))>q.off});
 if(!f.begin&&off.length<q.share*beats.length||f.miss>(f.begin?tempoConfig.begin.miss:q.miss))return null;
 for(let t=f.start-Math.floor(f.start/p+.05)*p;t<dur+p;t+=p)out.push(t);
 const zero=((Math.round(-out[0]/p)%4)+4)%4;
 return {beats:out,bpm:f.bpm,first:f.begin&&level?tpDown(out.filter(t=>t<dur),level,zero):null}
}
// A drop whose first bar is much weaker than the next ones starts one bar later.
function tpPickup(lab,level,bass=null){
 for(let k=1;k+3<lab.length;k++)if(lab[k]==='drop'&&lab[k-1]!=='drop'&&lab[k+2]==='drop'&&(level(k)<.7*Math.min(level(k+1),level(k+2))||bass&&bass(k)<.62*Math.min(bass(k+1),bass(k+2))))lab[k]='build'
}
/* Where the way up to a drop begins. Producers take the bass away for it, so the lead-in is the run of bars with
   clearly less low end than the drop. Inside it the build-up starts where the picture of the sound changes most,
   and eight bars are the usual length. f = energy per bar {low,mid,high,roll}, lab = one label per bar. */
const leadConfig={bass:.66,most:16,lengths:{4:0,8:.35,16:-.35},whole:.2,short:4};
function tpLead(lab,f){
 const q=leadConfig,n=lab.length,top=a=>Array.from(a).sort((x,y)=>x-y)[Math.floor(.95*n)]||1e-9,rows=[f.low,f.mid,f.high,f.roll].map(a=>{const m=top(a);return Array.from(a,v=>v/m)});
 const mean=(a,l,r)=>{l=Math.max(0,l);r=Math.min(n,r);let s=0;for(let i=l;i<r;i++)s+=a[i];return r>l?s/(r-l):0};
 const turn=k=>k<2?0:rows.reduce((s,a)=>s+(mean(a,k,k+2)-mean(a,k-2,k))**2,0)**.5;
 for(let to=1;to<n;to++){
  if(lab[to]!=='drop'||lab[to-1]==='drop')continue;
  let free=0;while(free<to&&lab[to-1-free]!=='drop')free++;
  const bass=mean(rows[0],to,to+4),quiet=k=>k>=0&&rows[0][k]<q.bass*bass;
  let lead=0;while(lead<Math.min(free,q.most)&&(quiet(to-1-lead)||lead&&quiet(to-2-lead)))lead++;
  let had=0;while(had<free&&lab[to-1-had]==='build')had++;
  if(had>=q.short)lead=Math.max(lead,Math.min(had,q.most));
  // A jump without a lead-in still gets a short announcement
  let best=Math.min(free,q.short),score=-1;
  if(lead>=2){
   const c=Object.entries(q.lengths).map(([k,v])=>[+k,v]).filter(([k])=>k<=lead);if(lead<q.most&&!(lead in q.lengths))c.push([lead,q.whole]);
   const all=c.map(([k])=>turn(to-k)),m=Math.max(...all)||1;c.forEach(([k,v],i)=>{const x=all[i]/m+v;if(x>score){score=x;best=k}})
  }
  if(best<2)continue;
  const calm=had>best?lab[to-had-1]&&lab[to-had-1]!=='drop'&&lab[to-had-1]!=='intro'?lab[to-had-1]:'break':'';
  for(let k=to-had;k<to-best;k++)lab[k]=calm;
  for(let k=to-best;k<to;k++)lab[k]='build'
 }
}
