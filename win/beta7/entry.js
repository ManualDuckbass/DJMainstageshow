/* ---------- entrance of a drop ----------
   Two things: the light no longer goes out before the drop but grows into it, and the camera
   takes another ride from the build-up into every drop of a song.
   Pure functions of (analysis, seed, time), so seek and export agree. */
const entryConfig={
 genres:['trap'],  // genres with this entrance, all others keep the blackout and their camera
 swell:2,longest:4, // beats before the drop in which the light grows. It starts with the end of the last pulse, at most `longest` beats before
 from:[.34,.62],to:.88, // level of the heads at the start (after slow and after fast pulses) and at the end. The hit itself is brighter
 warm:[.1,.3],     // blinders during the swell: start after fast pulses, end
 reach:.45,        // the light opens from the centre outwards: share of the swell until the outer lamps join
 glow:.4,settle:7, // glow of the heads after the hit, beats until only the laser row is left
 ride:32,blend:4,  // longest ride before the drop, beats to leave the shot before
 land:10,home:[8,20] // beats of the way out after the hit, beats in which the ride hands over to the drop camera
};
const entryOn=()=>entryConfig.genres.includes(genre);
// 0..1 in the last moment before the drop, null everywhere else.
function entrySwell(plan,t){
 if(!entryOn()||t>=plan.at)return null;
 const q=entryConfig,last=plan.events.at(-1),from=clamp(last?last.time+last.len:0,plan.at-q.longest*plan.p,plan.up?.dark??plan.at-q.swell*plan.p);
 return t<from?null:clamp((t-from)/Math.max(.05,plan.at-from))
}
// The cue that follows. The drop section may begin a few milliseconds before its first kick.
// The picture of the build-up stays on the wall and gets brighter, the blinders warm up and pass into the hit.
function entryWall(d,b,own){
 const [from,to]=entryConfig.warm;d.flare=Math.max(d.flare||0,lerp(from*b.pace,to,Math.pow(b.swell,1.6)));
 if(!('wall' in own))d.wall=Math.max(d.wall,lerp(d.wall,.95*d.pr.wall*.01,b.swell))
}
const entryNext=c=>c.s.lab==='drop'?c:A.phrases[c.idx+1];
// Level of one head. b.pace = how fast the last pulses were, 0..1. before = what the build-up would show, so the swell starts without a step.
function entryLevel(h,b,before){
 const q=entryConfig,s=b.swell,from=lerp(...q.from,b.pace),open=ease(clamp((s-q.reach*Math.min(1,Math.abs(h.x)))/(1-q.reach)));
 return lerp(before,Math.max(before*(1-s),lerp(from,q.to,s*s)*lerp(lerp(.35,1,b.pace),1,open)),ease(clamp(s*lerp(3,9,b.pace))))
}
// 1 on the first hit, 0 when the drop has found its own picture. b = beats of the 140 grid since the start of the drop.
const entryGlow=(sys,b)=>entryOn()&&sys.drop&&sys.from===0&&b>=0?1-ease(clamp(b/entryConfig.settle)):0;

// Rides. Every row is one key: [angle around the stage, distance, height, height of the look, lens, roll].
// start = where the ride begins, hit = the kick of the drop, land = where the way out ends.
// Angles are written for the right side. The side changes with every drop.
const entryRides={
 orbit:  {name:'Bogen von der Seite',start:[.74,18.5,3.4,4.2,46,0],hit:[.42,15.5,3.2,4,44,0],land:[.12,25.5,5.2,4.6,39,0]},
 crane:  {name:'Kran von oben',start:[.2,21,15.5,3,44,0],hit:[.12,16.5,8.2,3.4,46,0],land:[-.06,26,4.6,4.7,38,0]},
 low:    {name:'tief am Boden nach vorn',start:[.42,22,1,4.6,44,0],hit:[.2,11.5,1.1,5.6,56,0],land:[.1,24,3.4,4.8,41,0]},
 lens:   {name:'Zoom aus der Ferne',start:[.3,30,5.4,4.8,40,0],hit:[.16,26,4.4,3.6,28,0],land:[.05,27.5,5.4,4.6,38,0]},
 climb:  {name:'Aufstieg vom Boden',start:[.6,15.5,.9,4.6,52,0],hit:[.46,19,8.6,4,44,0],land:[.2,26.5,7.6,4.4,38,0]},
 slide:  {name:'flache Fahrt quer vor der Bühne',start:[.7,17.5,1.7,4.2,48,0],hit:[-.18,15,2.2,4.4,48,0],land:[-.34,25,4.2,4.6,40,0]},
 tilt:   {name:'gekippte Kamera richtet sich auf',start:[.34,25,6.2,4.4,42,.02],hit:[.24,15,4,4,45,.2],land:[.08,25.5,5,4.6,39,0]},
 dive:   {name:'Sturzflug, nach dem Drop weiter hinein',start:[.34,30,11.5,4.2,40,0],hit:[.24,27,6.6,4.4,40,0],land:[.1,21,3.6,4.5,43,0]}
};
// The track itself is part of the dice: the seed of a fresh Dubstep show is the same for every song.
const entrySeed=p=>(p?.seed??0)+'|'+String(p?.id??'').split('-').slice(0,2).join('-');
// Which ride and which side a drop gets. The rides are shuffled once per song, so none comes back before all were seen.
function entryPick(seed,n){
 const ids=Object.keys(entryRides),rng=liRandom(seed,'drop-ride');
 for(let i=ids.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[ids[i],ids[j]]=[ids[j],ids[i]]}
 return {id:ids[n%ids.length],side:(n+Math.floor(n/ids.length)+(rng()<.5?1:0))%2?1:-1}
}
const entryFrame=(k,side)=>[side*Math.sin(k[0])*k[1],k[2],Math.cos(k[0])*k[1]-2,0,k[3],-3,k[4],side*k[5]];
// Place of the camera and how much of it counts at t. Null outside of all rides.
function entryRide(a,seed,t){
 const q=entryConfig;
 for(let n=0;n<a.drops.length;n++){
  const d=a.drops[n],at=d.bridge?.at??a.beats[4*d.bar],p=d.bridge?.p??a.period;
  let start=Math.max(at-q.ride*p,d.bridge?.start??at-16*p,0);
  const last=a.drops[n-1];if(last)start=Math.max(start,(last.bridge?.at??a.beats[4*last.bar])+q.home[1]*p);
  if(at-start<2*p||t<start||t>=at+q.home[1]*p)continue;
  const {id,side}=entryPick(seed,n),ride=entryRides[id],b=(t-at)/p,mix=(x,y,u)=>x.map((v,i)=>lerp(v,y[i],u));
  // Slow at first, faster towards the drop. The kick throws the camera out, then it drifts.
  const key=b<0?mix(ride.start,ride.hit,Math.pow((t-start)/(at-start),1.7)):mix(ride.hit,ride.land,1-Math.pow(1-clamp(b/q.land),3.2));
  const w=b<0?ease(clamp((t-start)/(Math.min(q.blend*p,(at-start)*.4)))):1-ease(clamp((b-q.home[0])/(q.home[1]-q.home[0])));
  return {id,side,n,frame:entryFrame(key,side),w}
 }
 return null
}
