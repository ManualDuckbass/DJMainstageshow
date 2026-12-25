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
 steady:{off:.12,share:.05,keep:.8,local:.6}, // exact grid: beats this far off it (share of a beat), share of such beats that shows a slip, share of the onsets it has to collect in all and in every passage
 cut:{window:12,hop:3,off:.1,near:.07,old:.15,stay:.65,least:5} // a cut inside the beat: smallest shift, spread of the new place (shares of a beat), share of later windows on the old and on the new place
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
// First beat of the bar in a passage. Two cues with the same weight: the energy changes most from bar to bar
// when the bars are cut right, and a short pause at the end of a bar leads into the next one.
function tpDown(beats,level){
 const e=beats.slice(1).map((t,k)=>level(beats[k],t)),turn=[0,0,0,0],rise=[0,0,0,0];
 for(let k=4;k<e.length;k++){
  if(k+3<e.length){let d=0;for(let j=0;j<4;j++)d+=e[k+j]-e[k-4+j];turn[k%4]+=d*d}
  rise[k%4]+=Math.max(0,e[k]-e[k-1])**2
 }
 const share=x=>{const s=x.reduce((p,q)=>p+q,0)||1;return x.map(v=>v/s)},p=share(turn),q=share(rise),all=p.map((v,o)=>v+q[o]);
 return all.indexOf(Math.max(...all))
}
// Cuts in a track of one tempo: an edit that leaves out half a beat moves every beat after it.
// Off-beat passages do the same for a while, but they come back. A cut stays until the end.
function tpCuts(on,fps,dur,bpm){
 const q=tempoConfig.cut,parts=[];let from=0;
 for(let guard=0;guard<6;guard++){
  const f=tpFit(on,fps,{from,to:Math.min(dur,from+Math.max(40,(dur-from)/2)),bpm}),p=f.period,L=p*fps,wins=[];
  const place=(a,z,d)=>{let s=0;for(let k=Math.ceil((a-f.start-d*p)/p);;k++){const t=f.start+(k+d)*p;if(t>=z)break;const i=Math.round(t*fps);if(i>0)s+=Math.max(on[i-1]||0,on[i]||0,on[i+1]||0)}return s};
  for(let a=from;a+q.window<=dur;a+=q.hop){let best=0,at=0;const n=Math.round(L);for(let k=0;k<n;k++){const s=place(a,a+q.window,k/n);if(s>best){best=s;at=k/n}}wins.push({a,at,sure:best>1.15*place(a,a+q.window,0)})}
  const gap=(x,y)=>{const d=Math.abs(x-y)%1;return Math.min(d,1-d)};let cut=null;
  for(let i=1;i+q.least<=wins.length&&!cut;i++){
   if(gap(wins[i].at,0)<q.off||!wins[i].sure||gap(wins[i-1].at,0)>=q.off&&gap(wins[i-1].at,wins[i].at)<q.near)continue;
   const rest=wins.slice(i),share=d=>rest.filter(w=>gap(w.at,d)<q.near).length/rest.length;
   if(share(wins[i].at)>=q.stay&&share(0)<=q.old)cut={d:wins[i].at,a:wins[i].a}
  }
  if(!cut)break;
  // The moment of the cut: before it the old place fits better, after it the new one.
  let best=-Infinity,when=cut.a,sum=0;
  for(let t=Math.max(from+2,cut.a-q.window);t<cut.a+q.window;t+=p){if(sum>best){best=sum;when=t}sum+=place(t,t+p,0)-place(t,t+p,cut.d)}
  if(when-from<8||dur-when<8)break;
  parts.push({from,to:when-.5*p,bpm:f.bpm});from=when+.5*p
 }
 return parts.length?[...parts,{from,to:dur,bpm:parts[0].bpm}]:null
}
// down = how the first beat of the bar is found, by default from the loudness of the beats
function tpBeats(on,fps,dur,bpm,level,down1=tpDown,cuts=false){
 const parts=tpParts(on,fps,bpm)||(cuts?tpCuts(on,fps,dur,bpm):null);if(!parts)return null;
 const out=[];let bar=0,first=0; // position in the bar of the next beat
 parts.forEach((part,i)=>{
  const f=tpFit(on,fps,part),from=i?part.from:0,to=i===parts.length-1?dur+f.period:part.to,own=[];
  for(let k=Math.ceil((from-f.start)/f.period-1e-6);f.start+k*f.period<to;k++)own.push(f.start+k*f.period);
  const down=down1(own.filter(t=>t<dur),level);
  if(out.length){
   // Beats between two passages: the count brings the bars together, the length changes evenly.
   const last=out.at(-1),prev=last-out.at(-2),gap=own[0]-last,want=((4-down)%4-bar+4)%4; // beats missing until own[0]
   let n=Math.max(1,Math.round(gap/((prev+f.period)/2)))-1,best=null;
   for(let c=Math.max(0,n-3);c<=n+3;c++)if(c%4===want&&(best===null||Math.abs(c-n)<Math.abs(best-n)))best=c;
   n=best??n;
   const m=n+1,mean=gap/m,slope=m>1?(f.period-prev)/m:0;
   for(let k=1;k<=n;k++)out.push(last+k*mean+slope*(k*k-k*m)/2)
  }
  if(!i)first=down;
  out.push(...own);bar=((own.length-down)%4+4)%4
 });
 return out.every((t,i)=>!i||t-out[i-1]>.15)?{beats:out,parts,first}:null
}
// One exact tempo for a track that keeps it. The tracker follows the loudest hits and slides off the beat in fills
// and growls. Null when its beats already fit or when the track itself does not keep the tempo.
function tpSteady(on,fps,dur,bpm,beats){
 const q=tempoConfig.steady,f=tpFit(on,fps,{from:0,to:dur,bpm}),p=f.period,out=[];
 const off=beats.filter(t=>{const x=(t-f.start)/p;return Math.abs(x-Math.round(x))>q.off});
 if(off.length<q.share*beats.length)return null;
 for(let t=f.start-Math.floor(f.start/p+.05)*p;t<dur+p;t+=p)out.push(t);
 const near=t=>{const i=Math.round(t*fps);let m=0;for(let k=i-2;k<=i+2;k++)m=Math.max(m,on[k]||0);return m},mean=x=>x.reduce((s,t)=>s+near(t),0)/x.length;
 if(mean(out)<q.keep*mean(Array.from(beats)))return null;
 // It must not lose a single passage: a cut inside the beat fits the first half only.
 for(let a=0;a+12<=dur;a+=6){const own=x=>mean(x.filter(t=>t>=a&&t<a+12));if(own(out)<q.local*own(Array.from(beats)))return null}
 return {beats:out,bpm:f.bpm}
}
// A drop whose first bar is much weaker than the next ones starts one bar later.
function tpPickup(lab,level){
 for(let k=1;k+3<lab.length;k++)if(lab[k]==='drop'&&lab[k-1]!=='drop'&&lab[k+2]==='drop'&&level(k)<.7*Math.min(level(k+1),level(k+2)))lab[k]='build'
}
