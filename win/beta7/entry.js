/* ---------- entrance of a drop ----------
   Three things: when the fast part of the build-up ends, the light gets calm but never goes out, the build-up already
   wears the colours of its drop, and the camera takes another ride into every drop of a song.
   Pure functions of (analysis, seed, time), so seek and export agree. */
const entryConfig={
 swell:1,longest:4, // beats before the drop in which the light is calm. It starts with the end of the last pulse, at most `longest` beats before
 calm:.27,to:.46,   // level of the heads in the breath and right before the kick. The hit itself is far brighter
 fall:.45,rise:.6, // beats until the fast light has settled, share of the breath after which it lifts a little
 warm:.14,         // blinders right before the kick
 hold:[.24,.4],wall:.3, // lamps and wall while the rhythm pauses for longer: they breathe with the voice and never go out
 glow:.4,settle:7, // glow of the heads after the hit, beats until only the picture of the drop is left
 hue:.1,           // colours closer than this (share of the colour wheel) count as the same direction
 ride:16,blend:4,  // longest ride before the drop, beats to leave the shot before
 close:2,         // longest ride with a cut: only the breath, the build-up itself plays on the stage
 land:10,home:[8,20] // beats of the way out after the hit, beats in which the ride hands over to the drop camera
};
// 0..1 in the last moment before the drop, null everywhere else.
function entrySwell(plan,t){
 if(t>=plan.at)return null;
 const q=entryConfig,last=plan.events.at(-1),from=clamp(last?last.time+last.len:0,plan.at-q.longest*plan.p,plan.up?.dark??plan.at-q.swell*plan.p);
 return t<from?null:clamp((t-from)/Math.max(.05,plan.at-from))
}
// The cue that follows. The drop section may begin a few milliseconds before its first kick.
// The breath belongs neither to the build-up nor to the drop: the picture stays, the wall gets calm, nothing flashes.
const entryLift=b=>ease(clamp((b.swell-entryConfig.rise)/(1-entryConfig.rise)));
function entryWall(d,b,own){
 const u=entryLift(b);d.flare=Math.max(d.flare||0,entryConfig.warm*u*u);
 if(!('wall' in own))d.wall=lerp(d.wall,lerp(.4,.62,u)*d.pr.wall*.01,ease(clamp(b.age/entryConfig.fall)))
}
const entryNext=c=>c.s.lab==='drop'?c:A.phrases[c.idx+1];
// Level of one head in the breath: one steady light, a little stronger in the centre, that lifts just before the kick.
// before = what the build-up showed last, so the fast light settles without a step. b.age = beats since the last pulse.
function entryLevel(h,b,before){
 const q=entryConfig;return lerp(before,lerp(q.calm,q.to,entryLift(b))*(1-.25*Math.min(1,Math.abs(h.x))),ease(clamp(b.age/q.fall)))
}
// A longer pause of the rhythm: a steady glow that breathes with the voice, the centre a little brighter.
const entryHold=(h,b)=>lerp(entryConfig.hold[0],entryConfig.hold[1],Math.max(b.draw,b.voice??0))*(1-.3*Math.min(1,Math.abs(h.x)));
// 1 on the first hit, 0 when the drop has found its own picture. b = beats of the 140 grid since the start of the drop.
// Only the dark laser drops of Trap/Dubstep need it, elsewhere it would cover the beat.
const entryGlow=(sys,b)=>genre==='trap'&&sys.drop&&sys.from===0&&b>=0?1-ease(clamp(b/entryConfig.settle)):0;

// Colours. The drop keeps its pair, the build-up in front of it moves into the same family.
// White and very pale colours go with everything.
const entryPale=x=>x[1]<.3||x[2]>.84;
function entryColours(own,drop){
 const goal=drop.map(liHsl),near=x=>{const v=liHsl(x);return entryPale(v)||goal.some(g=>!entryPale(g)&&Math.abs(liHueGap(g[0],v[0]))<=entryConfig.hue)};
 const main=entryPale(goal[0])&&!entryPale(goal[1])?drop[1]:drop[0],other=main===drop[0]?drop[1]:drop[0];
 const out=own.map(near),pair=[out[0]?own[0]:main,out[1]?own[1]:liPalette('analog',main,other)[1]];
 if(pair[0]===pair[1])pair[1]=liPalette('analog',main,other)[1];
 // Two pale colours would lose the direction
 return pair.every(x=>entryPale(liHsl(x)))?[main,pair[1]]:pair
}
function entryTint(a){
 for(const c of a.phrases)if(c.opening){
  const drop=[c.program.a,c.program.b];
  for(let i=c.idx-1;i>=0;i--){
   const x=a.phrases[i],own=x.edited;if(x.s.lab==='drop'||i<c.idx-1&&x.s.lab!=='build')break;
   const pair=entryColours([x.suggestion.a,x.suggestion.b],drop);
   [x.suggestion.a,x.suggestion.b]=pair;x.program.a=own.a??pair[0];x.program.b=own.b??pair[1];
   if(x.direction)x.direction.palette=pair
  }
 }
}

// Rides around the stage. Every row is one key: [angle around the stage, distance, height, height of the look, lens, roll].
// start = where the ride begins, hit = the kick of the drop, land = where the way out ends.
// Rides with cut are written as places: [x, y, z, look x, look y, look z, lens, roll]. They stand where no way leads
// in front of the stage, so they begin with a cut and jump with the kick to `hit`.
// Everything is written for the right side. The side changes with every drop.
// group = where the camera is, calm = suits a drop with a quiet breath before it.
const entryRides={
 orbit:  {group:'front',name:'Bogen von der Seite',start:[.74,18.5,3.4,4.2,46,0],hit:[.42,15.5,3.2,4,44,0],land:[.12,25.5,5.2,4.6,39,0]},
 low:    {group:'front',name:'tief am Boden nach vorn',start:[.42,22,1,4.6,44,0],hit:[.2,11.5,1.1,5.6,56,0],land:[.1,24,3.4,4.8,41,0]},
 lens:   {group:'front',calm:true,name:'Zoom aus der Ferne',start:[.3,30,5.4,4.8,40,0],hit:[.16,26,4.4,3.6,28,0],land:[.05,27.5,5.4,4.6,38,0]},
 climb:  {group:'front',name:'Aufstieg vom Boden',start:[.6,15.5,.9,4.6,52,0],hit:[.46,19,8.6,4,44,0],land:[.2,26.5,7.6,4.4,38,0]},
 slide:  {group:'front',name:'flache Fahrt quer vor der Bühne',start:[.7,17.5,1.7,4.2,48,0],hit:[-.18,15,2.2,4.4,48,0],land:[-.34,25,4.2,4.6,40,0]},
 tilt:   {group:'front',calm:true,name:'gekippte Kamera richtet sich auf',start:[.34,25,6.2,4.4,42,.02],hit:[.24,15,4,4,45,.2],land:[.08,25.5,5,4.6,39,0]},
 crane:  {group:'above',calm:true,name:'Kran von oben',start:[.2,21,15.5,3,44,0],hit:[.12,16.5,8.2,3.4,46,0],land:[-.06,26,4.6,4.7,38,0]},
 dive:   {group:'above',name:'Sturzflug, nach dem Drop weiter hinein',start:[.34,30,11.5,4.2,40,0],hit:[.24,27,6.6,4.4,40,0],land:[.1,21,3.6,4.5,43,0]},
 spiral: {group:'above',name:'Spirale von oben herab',start:[.62,23,15.5,2.6,44,0],hit:[-.3,15,6.4,3.4,48,0],land:[-.12,25.5,4.4,4.6,39,0]},
 top:    {group:'above',calm:true,cut:true,name:'senkrecht von oben auf die Bühne',start:[1.6,15.5,8.5,0,.5,-2,48,.3],pre:[.3,13.4,6.6,0,.5,-2,44,-.12],hit:[1.5,13,15,0,2.6,-3,46,0],land:[1.2,5.4,25.5,0,4.6,-3,39,0]},
 desk:   {group:'desk',calm:true,cut:true,name:'hinter dem DJ ins Publikum',start:[1.9,3,-5.4,-.6,2.4,6,48,0],pre:[.7,3.3,-4.6,-.2,2.1,6,44,0],hit:[1.2,2.6,10,0,3.4,-4,50,0],land:[2.6,5.2,25,0,4.6,-3,39,0]},
 hands:  {group:'desk',calm:true,cut:true,name:'neben dem DJ über das Pult',start:[1.1,2.75,-2.3,.1,2.15,4,44,0],pre:[.5,2.6,-1.9,-.1,2.35,4,40,0],hit:[-3.4,1.4,11.5,0,4.4,-4,52,0],land:[-3.8,4.8,24.5,0,4.6,-3,40,0]},
 above:  {group:'desk',cut:true,name:'über die Schulter der Bühne',start:[4.2,6.1,-9.5,0,1.6,3.5,46,0],pre:[2,5.2,-8,0,1.7,3.5,40,0],hit:[4.6,7.4,15.5,0,3.8,-4,46,0],land:[3.4,5.8,25.5,0,4.6,-3,39,0]},
 pull:   {group:'desk',name:'nah am DJ, mit dem Drop zurück',start:[.5,17,3.6,3.6,42,0],hit:[.3,8.2,2.5,2.3,42,0],land:[.16,25.5,5,4.6,39,0]}
};
// The track itself is part of the dice: the seed of a fresh Dubstep show is the same for every song.
const entrySeed=p=>(p?.seed??0)+'|'+String(p?.id??'').split('-').slice(0,2).join('-');
// Which ride and which side drop n gets. The three groups take turns, inside a group nothing comes back before all were seen.
// calm = one flag per drop: was there a breath before it?
function entryPick(seed,n,calm=[]){
 const rng=liRandom(seed,'drop-ride'),mix=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
 const groups=mix(['front','above','desk']),deck={},left={};let id;
 for(const g of groups){deck[g]=mix(Object.keys(entryRides).filter(k=>entryRides[k].group===g));left[g]=[]}
 const odd=rng()<.5?1:0;
 for(let i=0;i<=n;i++){
  const g=groups[i%3];if(!left[g].length)left[g]=deck[g].slice();
  const at=left[g].findIndex(k=>!!entryRides[k].calm===!!calm[i]);id=left[g].splice(Math.max(0,at),1)[0]
 }
 return {id,side:(n+odd)%2?1:-1}
}
const entryFrame=(k,side)=>[side*Math.sin(k[0])*k[1],k[2],Math.cos(k[0])*k[1]-2,0,k[3],-3,k[4],side*k[5]];
const entryPlace=(k,side)=>k.map((v,i)=>i===0||i===3||i===7?side*v:v);
// Place of the camera and how much of it counts at t. Null outside of all rides.
function entryRide(a,seed,t){
 const q=entryConfig;
 for(let n=0;n<a.drops.length;n++){
  const d=a.drops[n],at=d.bridge?.at??a.beats[4*d.bar],p=d.bridge?.p??a.period;
  if(t>=at+q.home[1]*p)continue;
  const {id,side}=d.ask||entryPick(seed,n,a.drops.map(x=>x.bridge?.up?.calm!=null||x.bridge?.up?.rest!=null)),ride=entryRides[id];
  let start=Math.max(at-(ride.long??(ride.cut?q.close:q.ride))*p,d.bridge?.start??at-16*p,0);
  const last=a.drops[n-1];if(last)start=Math.max(start,(last.bridge?.at??a.beats[4*last.bar])+q.home[1]*p);
  if(at-start<2*p||t<start)continue;
  const b=(t-at)/p,mix=(x,y,u)=>x.map((v,i)=>lerp(v,y[i],u));
  // Slow at first, faster towards the drop. The kick throws the camera out, then it drifts.
  const key=b<0?mix(ride.start,ride.pre||ride.hit,Math.pow((t-start)/(at-start),ride.cut?1.2:1.7)):mix(ride.hit,ride.land,1-Math.pow(1-clamp(b/q.land),3.2));
  const w=b<0?ride.cut?1:ease(clamp((t-start)/(Math.min(q.blend*p,(at-start)*.4)))):1-ease(clamp((b-q.home[0])/(q.home[1]-q.home[0])));
  return {id,side,n,frame:(ride.cut?entryPlace:entryFrame)(key,side),w}
 }
 return null
}
