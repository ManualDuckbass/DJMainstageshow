// Precompute context only when the analysis or the musical grid changes.
function musicalContext(a){
 if(!a.env||!a.hits?.sync||!a.nbar||a.idle)return;
 const e=a.env,k=a.hits.sync.t,b=a.hits.bass?.t||[],bars=[],phrases=[],marks=[];
 const count=(arr,l,r)=>lowerHit(arr,r)-lowerHit(arr,l);
 const mark=(kind,t,until,why,confidence)=>marks.push({kind,t,until,why,confidence});
 const mean=(arr,l,r)=>{let sum=0;for(let i=l;i<r;i++)sum+=arr[i];return sum/Math.max(1,r-l)};
 const diff=(x,y)=>x.reduce((s,v,i)=>s+Math.abs(v-y[i]),0)/x.length;
 for(let i=0;i<a.nbar;i++){
  const t=Math.max(0,barTime(a,i)),end=i===a.nbar-1?a.dur:barTime(a,i+1);
  const l=Math.max(0,Math.floor(t*e.fps)),r=Math.min(e.low.length,Math.floor(end*e.fps));
  const [lo,mid,hi]=[e.low,e.mid,e.high].map(x=>mean(x,l,r));
  const kick=count(k,t-.04,end-.04),bass=count(b,t,end),sn=count(a.hits.snare.t,t,end);
  const chroma=Array.from(a.cb?.subarray(12*i,12*i+12)||new Float32Array(12));
  const peak=Math.max(...chroma,.0001);
  const pulse=Array.from({length:8},(_,j)=>{
   const u=t+(end-t)*j/8,v=u+(end-t)/8;
   return .55*Math.min(1,count(k,u-.03,v-.03))+.25*Math.min(1,count(b,u-.03,v-.03))+.2*clamp(mean(e.mid,Math.floor(u*e.fps),Math.min(r,Math.floor(v*e.fps))))
  });
  const feat=[...chroma.map(x=>x/peak),...pulse,lo,mid,hi,clamp(sn/12)];
  const prev=bars.at(-1),change=prev?diff(feat,prev.feat):0;
  let tension=clamp(.36*hi+.18*mid+.27*clamp(sn/12)+.19*clamp((bass+kick)/12));
  if(prev)tension=clamp(tension+.42*Math.max(0,hi-prev.hi)+.18*Math.max(0,prev.lo-lo));
  const lab=a.lab[i];
  bars.push({i,t,end,lab,feat,change,lo,mid,hi,tension,kick,bass});
  if(prev&&lo-prev.lo>.24&&(hi+mid-prev.hi-prev.mid>.09||lo-prev.lo>.42)&&kick){
    const hit=k[lowerHit(k,t-.05)];
    if(hit<end)mark('Impact',hit,hit+.18,'Deutlicher Tieftonsprung mit Kick','mittel')
  }
  if(lab==='vocal'){
   const hits=[];
   for(let f=l+3;f<r-4;f++){
    if(e.mid[f]>.28&&e.mid[f]-e.mid[f-3]>.14&&e.mid[f]>e.mid[f+4]+.08&&e.mid[f]>e.high[f]*1.3&&
     (!hits.length||f/e.fps-hits.at(-1)>.105)&&!count(k,f/e.fps-.07,f/e.fps+.07))hits.push(f/e.fps)
   }
   if(hits.length>=3&&Math.abs(hits[2]-2*hits[1]+hits[0])<.08)
     mark('Vocal-Chops',hits[0],hits.at(-1),'Kurze rhythmische Mittenimpulse ohne Kick','niedrig')
  }
 }
 for(const s of a.secs){
  if(s.lab==='build'){
   let begin=s.b0;
   for(let j=begin+1;j<=s.b1;j++){
    if(j<s.b1&&bars[j].hi>=bars[j-1].hi-.048)continue;
    const first=bars[begin],last=bars[j-1];
    if(j-begin>=3&&last.hi-first.hi>.09&&last.mid+last.hi-first.mid-first.hi>.1){
     mark('Riser',first.t,last.end,'Höhen und Mitten steigen über mehrere Takte','mittel');
     for(let k=begin;k<j;k++){
      const progress=(k-begin)/(j-begin-1);
      bars[k].tension=clamp(bars[k].tension*.46+.23+.37*progress)
     }
    }
    begin=j
   }
  }
  let start=s.b0;
  for(let i=s.b0+1;i<=s.b1;i++){
   const here=bars[i],last=bars[i-1];
   if(i<s.b1&&(i-start<2||s.b1-i<2||here.change<.115||here.change<last.change||here.change<(bars[i+1]?.change||0)))continue;
   const group=bars.slice(start,i),avg=group.reduce((v,x)=>v+x.tension,0)/group.length;
   phrases.push({start,end:i,t:group[0].t,until:last.end,role:s.lab,tension:avg,delta:last.tension-group[0].tension,motif:null});
   start=i
  }
  if(s.lab==='drop'&&s.sync1>s.sync0){
   const t=k[s.sync0],impact=marks.find(m=>m.kind==='Impact'&&Math.abs(m.t-t)<.045);
   if(impact){impact.kind='Drop + Impact';impact.confidence='hoch';impact.until=s.t1}
   else mark('Drop',t,s.t1,'Erste Kick im markierten Drop','hoch')
  }
 }
 // Compare four-bar phrases, with bounded search and no matches from kick alone.
 const prior=[];
 for(let i=0;i+3<bars.length;i+=4){
  const window=bars.slice(i,i+4);
  if(window.some(x=>x.lab!==window[0].lab)||window.every(x=>x.mid<.08))continue;
  const vec=window.flatMap(x=>x.feat);
  let best=null,dist=.066;
  for(const old of prior){
   if(i-old.i<8||Math.abs(old.i-i)>256)continue;
   const d=diff(old.vec,vec);if(d<dist){dist=d;best=old}
  }
  const rec={i,vec,motif:null};
  if(best){
   rec.motif=best.motif??('M'+(best.i+1));best.motif=rec.motif;
   mark('Motiv '+rec.motif,window[0].t,window[3].end,'Ähnliche vier Takte ab '+fmtCue(bars[best.i].t),'mittel');
   for(const p of phrases)if((p.start<=i&&i<p.end)||(p.start<=best.i&&best.i<p.end))p.motif??=rec.motif
  }
  prior.push(rec);if(prior.length>64)prior.shift()
 }
 for(const m of a.blends||[])mark('Mixübergang',m.t,Math.min(a.dur,m.t+8*a.period),'Überlagerung zweier musikalischer Abschnitte','mittel');
 for(const s of a.secs){
  if(s.lab!=='drop'||!s.lightLane)continue;
  const ev=s.lightLane.events;let lastDense=-Infinity;
  for(let i=0;i<ev.length;i++){
    const t=ev[i].time;
    if(!(ev[i].sub||ev[i].fast))continue;
    const before=count(s.lightLane.times,t-a.period*2,t),after=count(s.lightLane.times,t,t+a.period*2);
    if(after>=4&&after>=before+2){
     if(t-lastDense>6*a.period)mark('Schnelle Folge',t,t+2*a.period,after+' Lichtimpulse in zwei Beats','hoch');lastDense=t
    }
  }
 }
 a.context={bars,phrases,marks:marks.sort((x,y)=>x.t-y.t)}
}
function densityGate(a,s){
 const low=a.hits.bass,k=a.hits.sync.t;
 if(!low)return Infinity;
 const eligible=[];
 for(let i=s.sync0;i<s.sync1-1;i++){
  const left=k[i],right=k[i+1];
  if(right-left>.72||right-left<.225)continue;
  for(let j=lowerHit(low.t,left+.078);j<low.t.length&&low.t[j]<right-.069;j++)
   if(low.v[j]>=.57)eligible.push(low.t[j])
 }
 // A cluster needs three genuine intervening attacks. Ignore isolated tails.
 for(let i=0;i+2<eligible.length;i++)
  if(eligible[i+2]-eligible[i]<=Math.min(1.15,2.2*a.period))return eligible[i];
 return Infinity
}
function drawContext(c){
 const panel=$('musicContext'),ctx=A.context;
 panel.hidden=!ctx;if(!ctx)return;
 const start=c.t,end=barTime(A,c.end),g=ctx.bars.slice(c.i,c.end);
 const p=ctx.phrases.filter(x=>x.t<end&&x.until>start);
 $('densityChoice').checked=project.dynamicBass!==false;
 const chart=$('tensionCurve');chart.replaceChildren();
 for(const x of g){
   const el=document.createElement('i');el.style.cssText='flex:1;border-radius:2px;height:'+Math.max(5,Math.round(100*x.tension))+'%;background:'+(x.tension>.62?'#ffcd85':'#64dac4');
   el.title=fmtCue(x.t)+' · Spannung '+Math.round(x.tension*100)+' %';chart.append(el)
 }
 const motifs=[...new Set(p.map(x=>x.motif).filter(Boolean))];
 $('contextStats').textContent=p.length+(p.length===1?' Phrase · ':' Phrasen · ')+g.reduce((n,x)=>n+x.kick,0)+' Kicks'+(motifs.length?' · '+motifs.join(', '):'');
 const list=$('ctxList');list.replaceChildren();
 for(const m of ctx.marks.filter(x=>x.t<end-.025&&(x.t>=start-.025||x.kind==='Riser'&&x.until>start+.025))){
  const at=Math.max(m.t,start);
  const markerKey=m.kind+'-'+Math.round(m.t*100);
  const dismissed=project.contextMuted?.[markerKey];
  const el=document.createElement('button');el.type='button';el.textContent='▶ '+fmtCue(at)+' · '+m.kind+(m.confidence==='hoch'?'':' ?');
  el.title=m.why;el.disabled=!!dismissed;el.style.opacity=dismissed?'.45':'1';el.onclick=()=>{stopPreview();goToMark(Math.max(0,at-1),true);previewEnd=Math.min(A.dur,at+4)};
  const row=document.createElement('span');row.style.display='inline-flex';row.append(el);list.append(row);
  if(m.confidence!=='hoch'){
   const mute=document.createElement('button');mute.type='button';mute.textContent=dismissed?'↶':'×';mute.title=dismissed?'Hinweis wieder aktivieren':'Hörvorschlag verwerfen';
   mute.onclick=()=>{project.contextMuted??={};if(dismissed)delete project.contextMuted[markerKey];else project.contextMuted[markerKey]=true;stash();drawContext(c)};row.append(mute)
  }
 }
 if(!list.children.length)list.textContent='Keine besonderen Einsätze markiert.'
}
