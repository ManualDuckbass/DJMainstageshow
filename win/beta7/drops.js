// Drop direction. One idea per picture: a figure that heads and lasers build together,
// and a riff that gives every instrument its own lamps.
//   figure = where the light points (stands still on the hit, moves in the dark before the next one)
//   riff   = who fires on kick, clap and off-beat
// Every drop of a song opens with its own figure and riff. A picture lasts eight bars:
// four to state it, four to develop it. Pure functions of (analysis, seed, time), so seek and export agree.
const dropConfig={
 picture:8,        // bars per picture
 early:.34,        // seconds before the hit at which the heads start to move, at least half a beat
 cap:.86,          // level of steady light
 tail:.34,         // afterglow of a kick until the next one, sparse riffs have none
 rest:.09,         // glow of the lamps that are not playing, keeps the figure visible
 fills:{run:1.2,dark:.9,flash:.8,'':.8}, // what may happen in the last two beats of every fourth bar
 clap:.4,offbeat:.35, // share of bars that must really contain claps / off-beats
 laserLevel:.92,
 // Bigger = more often. Missing entries count as 1.
 taste:{
  techno:{riff:{laser:1.7,invert:1.8,stab:1.7,run:1.4,wave:.7,beams:1.2},fig:{columns:1.7,parallel:1.6,jaw:1.6,spiral:1.2,fan:.7,sun:.7}},
  house:{riff:{wave:1.8,offbeat:1.8,stack:1.3,laser:.6,stab:.5,invert:.4},fig:{fan:1.4,tent:1.3,gate:1.3,sun:1.3,jaw:.7}},
  edm:{riff:{beams:1.4,stack:1.4,stab:1.1,run:1.2},fig:{fan:1.3,sun:1.4,tent:1.2,gate:1.2}}
 }
};

/* ---------- figures ---------- */
// name, laser partner, steps = positions in order, heads(h,v,s,a,g) -> [azimuth, elevation]
// azimuth 0 = towards the audience, positive = to the right. s = side, a = distance from the centre 0..1.
const dpUp=g=>g==='floor'||g==='outer';
// Lamps that stand or hang vertically lean sideways in the picture plane. q > 0 = to the right.
const dpLean=(g,q)=>[Math.PI/2,(dpUp(g)?1:-1)*(Math.PI/2)-(dpUp(g)?1:-1)*q];
const dpFigures={
 fan:     {name:'Fächer',laser:'fan',steps:[.3,.62,.95,.62],heads:(h,v,s,a,g)=>g==='back'?[s*a*v,.02]:dpLean(g,s*(.08+.8*a)*v)},
 gate:    {name:'Tor',laser:'gate',steps:[.16,.42,.7,.42],heads:(h,v,s,a,g)=>g==='back'?[s*v,-.05]:g==='ring'?dpLean(g,s*(.5+v)):dpLean(g,0)},
 parallel:{name:'Parallele Strahlen',laser:'lines',steps:[-.5,0,.5,0],heads:(h,v,s,a,g)=>g==='back'?[v*.8,-.05]:dpLean(g,dpUp(g)?v:-v)},
 columns: {name:'Säulen',laser:'sheet',steps:[0,.24,.48,.24],heads:(h,v,s,a,g)=>g==='back'?[0,-1.4+v*1.3]:[0,(dpUp(g)?1:-1)*(1.55-v*.6)]},
 jaw:     {name:'Klappe',laser:'jaw',steps:[1,.5,0,.5],heads:(h,v,s,a,g)=>[s*a*.22,dpUp(g)?lerp(.32,1.42,v):lerp(-.1,-1.25,v)]},
 tent:    {name:'Zelt',laser:'point',steps:[2,5,8,5],aim:(h,v,s,a,g)=>dpUp(g)?[0,17,v]:[s*.6,.5,v+6]},
 sun:     {name:'Sonne',laser:'sun',steps:[.35,.65,1,.65],heads:(h,v,s,a,g)=>g==='back'?[s*(.25+.85*a)*v,.32*(1-a)]:g==='ring'?[s*Math.PI/2,-.25-.5*(1-v)]:dpLean(g,s*(.25+.95*a)*v)},
 spiral:  {name:'Wirbel',laser:'cone',steps:[-.5,0,.5,0],heads:(h,v,s,a,g)=>g==='back'?[v+h.x*.25,-.05]:null},
 pairs:   {name:'Zacken',laser:'teeth',steps:[.12,.26,.4,.26],heads:(h,v,s,a,g)=>{const q=s*((h.rank??0)%2?-1:1)*v;return g==='back'?[s*a*.5+q,-.1]:dpLean(g,q)}},
 terrace: {name:'Treppe',laser:'levels',steps:[0,1,2,1],heads:(h,v,s,a,g)=>{const z=(Math.min(3,Math.floor(a*4))+v)%4/3;return g==='back'?[s*a*.4,lerp(-.75,.1,z)]:dpLean(g,s*lerp(.05,.85,z))}}
};
/* ---------- laser partners ---------- */
// x = emitter position -1..1, s = side, k = beam -1..1 inside its emitter, v = the same step value as the heads.
const dpLasers={
 fan:   (e,v)=>[e.x*v*.8+e.k*v*.13,e.top?.03:.16],
 gate:  (e,v)=>[e.s*v*.85,(e.top?.02:.2)+e.k*.17],
 lines: (e,v)=>[v,(e.top?-.02:.2)+e.k*.12],
 sheet: (e,v)=>[e.k*.62,e.top?-.2+v*.5:.34-v*.5],
 jaw:   (e,v)=>[e.k*.6,e.top?lerp(-.04,.3,v):lerp(.1,.5,v)],
 point: (e,v)=>({at:[e.k*.5,e.top?2.5+v*.4:15-v*.4,17]}),
 sun:   (e,v)=>{const p=Math.atan2(e.top?1:.45,Math.abs(e.x)*1.5+.05)+e.k*.24;return [e.s*Math.cos(p)*v*.9,Math.sin(p)*.55*v+(e.top?-.06:.05)]},
 cone:  (e,v)=>{const p=TAU*(e.j/9)+v*2;return [e.s*(.12+.2*Math.cos(p)),(e.top?.05:.3)+.2*Math.sin(p)]},
 teeth: (e,v)=>[e.s*(Math.abs(e.x)*.4+(Math.floor(e.j/3)-1)*v)+(e.j%3-1)*.022,e.top?.02:.2],
 levels:(e,v)=>[e.s*(.06+.3*(e.k+1)),(e.top?-.12:.08)+.11*((Math.floor(Math.abs(e.x)*2.99)+v)%4)]
};

/* ---------- riffs ---------- */
// lamps(g,z,f,s) -> [level, colour]; g group, z zone 0..3 from the centre outwards, s side.
// laser(f,top,z) -> level. f = the hits of this moment (dpHits). needs = which instruments must be there.
const dpRiffs={
 stack:  {name:'Kick, Clap und Off-Beat haben eigene Lampen',needs:['clap','off'],open:1,end:1.4,
  lamps:(g,z,f)=>g==='back'?[f.kick,0]:g==='ring'?[.85*f.off,1]:[f.clap,1],laser:(f,top)=>top?.8*f.clap:0},
 call:   {name:'Frage und Antwort zwischen hinten und vorn',open:1,end:.6,
  lamps:(g,z,f)=>{const rear=g==='back'||g==='ring';return [rear===(f.bar%2===0)?f.kick:0,rear?0:1]},laser:(f,top)=>top===(f.bar%2===0)?.75*f.kick*(f.n%4===3):0},
 run:    {name:'Lauf von innen nach außen',open:.7,end:1.2,
  lamps:(g,z,f)=>{const q=f.n%8<4?f.n%4:3-f.n%4;return [z===q?f.kick:.1*f.kick,z%2]},laser:(f,top,z)=>f.n%4===3&&top?.85*f.kick:0},
 invert: {name:'Dauerlicht, der Kick schneidet Schwarz hinein',calm:1,wall:.7,open:.7,end:.4,
  lamps:(g,z,f)=>g==='floor'||g==='outer'?[.75*f.clap,1]:[dropConfig.cap*(1-f.cut),0],laser:()=>0},
 stab:   {name:'ein Schlag pro Takt, dazwischen Dunkelheit',calm:1,wall:.45,open:1.2,end:.3,
  lamps:(g,z,f)=>[f.n%4===0?f.long:g==='back'?.22*f.kick:0,g==='back'?0:1],laser:(f,top)=>top&&f.n%4>0?.5*(.6+.4*f.kick):0},
 laser:  {name:'nur Laser, die Köpfe bleiben dunkel',calm:1,wall:.3,solo:1,open:.8,end:.3,
  lamps:(g)=>[g==='outer'?.1:0,0],laser:(f,top)=>top?f.kick:Math.max(.85*f.clap,.7*f.off)},
 beams:  {name:'alle Strahlen gemeinsam, ohne Laser',wall:.6,open:1.4,end:1,
  lamps:(g)=>[0,0],all:true,laser:()=>0},
 offbeat:{name:'Kick hinten, Antwort auf dem Off-Beat',needs:['off'],open:.8,end:1,
  lamps:(g,z,f)=>g==='back'||g==='floor'?[(g==='back'?1:.55)*f.kick,0]:[f.off,1],laser:(f,top)=>top?0:.8*f.off},
 pingpong:{name:'links und rechts im Wechsel',needs:['clap'],open:.4,end:.8,
  lamps:(g,z,f,s)=>g==='ring'?[.8*f.clap,2]:[(f.n%2?1:-1)===s?f.kick:0,g==='back'?0:1],laser:(f,top)=>top?.7*f.clap:0},
 wave:   {name:'Welle von hinten nach vorn',open:.6,end:.7,
  lamps:(g,z,f)=>{const q=['back','ring','floor','outer'].indexOf(g),d=(f.n%4-q+4)%4;return [d===0?f.kick:d===1?.25*f.kick:0,q%2]},laser:(f,top)=>f.n%4===(top?0:2)?.7*f.kick:0}
};

/* ---------- planning ---------- */
const dpNear=(list,t,w)=>{const i=lowerHit(list,t);return (i<list.length&&list[i]-t<w)||(i>0&&t-list[i-1]<w)};
// Keeps only hits that sit where the ear expects this instrument.
function dpInstruments(a,s){
 const clap=[],off=[],snare=a.hits.snare?.t||[],hats=a.hats?.t||[],bass=a.hits.bass?.t||[];let bars=0,kicks=0;
 const find=(list,t,w)=>{const i=lowerHit(list,t);const c=[list[i-1],list[i]].filter(x=>x!==undefined&&Math.abs(x-t)<w);return c.sort((x,y)=>Math.abs(x-t)-Math.abs(y-t))[0]};
 for(let i=s.b0;i<s.b1;i++){bars++;for(let k=0;k<4;k++){
   const t=a.beats[4*i+k],next=a.beats[4*i+k+1]??t+a.period,p=next-t;if(t===undefined)continue;
   if(dpNear(a.hits.sync.t,t,.12*p))kicks++;
   if(k%2){const x=find(snare,t,.12*p);if(x!==undefined)clap.push(x)}
   const x=find(bass,t+p/2,.12*p)??find(hats,t+p/2,.1*p);if(x!==undefined)off.push(x)
 }}
 bars=Math.max(1,bars);
 return {clap,off,clapShare:clap.length/2/bars,offShare:off.length/4/bars,kickShare:kicks/4/bars}
}
function dpPlan(a,plans,seed,genre,variations){
 const used={riff:[],fig:[]},opened={riff:new Set(),fig:new Set()},taste=dropConfig.taste[genre]||{};
 const heard=new Map(),pictures=[];let pic=null,part=null;
 // 1 = fresh. The last pictures weigh most.
 const fresh=(kind,id)=>{const i=used[kind].lastIndexOf(id);return i<0?1.6:1-Math.exp(-(used[kind].length-i-1)/2.2)};
 for(const plan of plans){
  const c=plan.c,d=c.direction;if(plan.role!=='drop'||!d){pic=null;continue}
  if(plan.part!==part){part=plan.part;opened.riff.clear();opened.fig.clear()}
  const into=c.i-c.s.b0,again=variations?.[c.mark]|0,first=!pic||pic.s!==c.s;
  if(first||into>=pic.to||again){
   if(!heard.has(c.s))heard.set(c.s,dpInstruments(a,c.s));
   const m=heard.get(c.s),rng=liRandom(seed,'drop-picture',c.i,again),last=c.s.b1-c.i<=dropConfig.picture&&!first,heat=plan.mood.heat;
   const own=pictures.filter(p=>p.s===c.s);
   const pick=(kind,table,weight)=>{
    const seen=opened[kind].size<Object.keys(table).length-3?opened[kind]:new Set();
    const id=liPick(rng,Object.entries(table).map(([id,x])=>[id,(taste[kind]?.[id]??1)*(fresh(kind,id)**2)*(first&&seen.has(id)?.02:1)*weight(id,x)]));
    used[kind].push(id);if(first)opened[kind].add(id);return id
   };
   const riff=pick('riff',dpRiffs,(id,x)=>{
    if(x.needs?.includes('clap')&&m.clapShare<dropConfig.clap||x.needs?.includes('off')&&m.offShare<dropConfig.offbeat)return 0;
    if(x.solo&&(!first&&own.some(p=>dpRiffs[p.riff].solo)))return 0;
    // After a sparse picture comes a full one, and the other way round.
    const before=pic&&!first?dpRiffs[pic.riff].calm:null;
    return (first?x.open*(plan.hero&&x.calm?.35:1):last?x.end:1)*(before===null?1:before?(x.calm?.15:1.3):(x.calm?1.5:.8))*(m.kickShare<.5&&!x.calm?.5:1)*(x.calm?1.25-.5*heat:1)
   });
   const fig=pick('fig',dpFigures,id=>(riff==='laser'&&['sun','tent'].includes(id)?1.4:1)*(id===pic?.fig?.0:1));
   // The open and the return of a long drop share their figure, so the song keeps a face.
   const home=last&&own.length>1&&rng()<.55?own[0].fig:null;
   pic={s:c.s,from:into,to:into+dropConfig.picture-(into%dropConfig.picture),riff,fig:home&&home!==pic?.fig?home:fig,flip:rng()<.5?-1:1,
    offset:Math.floor(rng()*4),pace:liPick(rng,[[4,1.2],[2,.8+heat],[8,genre==='house'?1:.4]]),hits:m,at:c.i,early:clamp(dropConfig.early/a.period,.5,.9),fills:[0,1].map(()=>liPick(rng,Object.entries(dropConfig.fills)))};
   if(home)used.fig[used.fig.length-1]=pic.fig;
   pictures.push(pic)
  }
  d.sys=pic;d.dev=Math.min(1,Math.floor((into-pic.from)/4));
  d.why='Bild: '+dpFigures[pic.fig].name+', '+dpRiffs[pic.riff].name+(d.dev?' (zweite Hälfte: doppelt so schnell).':'.')+' '+d.why
 }
 return pictures
}

/* ---------- playing ---------- */
// Musical position in beats, counted on the real beat grid.
function dpBeat(a,t){
 const b=a.beats,i=Math.max(0,Math.min(b.length-2,lowerHit(b,t+1e-4)-1));
 return i+(t-b[i])/Math.max(.05,b[i+1]-b[i])
}
const dpHit=(list,t)=>{const i=lowerHit(list,t+1e-4)-1;return i<0?1e6:t-list[i]};
// f: levels per instrument plus the position of the last kick in the bar.
function dpHits(a,sys,flow,t,start){
 const calm=dpRiffs[sys.riff].calm;
 const p=a.period,shape=(age,len)=>age<len?1-ease(clamp((age/len-.25)/.75)):0;
 const kicks=a.hits.sync.t,i=lowerHit(kicks,t+1e-4)-1,at=kicks[i]??t,age=t-at,b=dpBeat(a,at)-start;
 const gap=Math.min(flow.gap||p,1.5*p),n=Math.max(0,Math.round(b)),kick=age<1.5*p?Math.max(shape(age,Math.min(.24,.62*gap)),calm?0:dropConfig.tail*(1-clamp(age/(1.5*p)))):0;
 return {kick,clap:shape(dpHit(sys.hits.clap,t),Math.min(.3,.7*p)),off:shape(dpHit(sys.hits.off,t),Math.min(.17,.4*p)),
  cut:age<p?1-ease(clamp(age/(.55*p)-.35)):0,long:age<2.5*p&&n%4===0?Math.exp(-age/(1.1*p)):0,
  n,bar:Math.floor(n/4),age,seq:flow.seq,run:!!flow.run,quiet:age>1.6*p}
}
// Step of the figure at a musical position. It changes shortly before the hit it belongs to.
function dpStep(sys,b,dev){
 const n=dpFigures[sys.fig].steps.length,len=Math.max(1,sys.pace/(dev?2:1)),k=Math.floor((b+sys.early)/len);
 return ((k*sys.flip+sys.offset)%n+n)%n
}
function dpDirection(h,id,v){
 const fig=dpFigures[id],s=h.o.x<0?-1:1,a=Math.min(1,Math.abs(h.x)),g=h.type;
 if(fig.aim){const q=fig.aim(h,v,s,a,g);return [q[0]-h.o.x,q[1]-h.o.y,q[2]-h.o.z]}
 const q=fig.heads(h,v,s,a,g);
 if(q)return [Math.cos(q[1])*Math.sin(q[0]),Math.sin(q[1]),Math.cos(q[1])*Math.cos(q[0])];
 const r=Math.hypot(h.o.x,h.o.z)||1,x=h.o.x/r,z=h.o.z/r; // every lamp of a circle leans along the circle
 return [z*v+x*.2,dpUp(g)?1:-1,z*.2-x*v]
}
// Direction in the world -> pan and tilt. Several yoke positions show the same beam:
// take the one with the shortest way from the previous step, so no head turns around between two hits.
function dpAim(h,[x,y,z],from){
 const l=Math.hypot(x,y,z)||1,c=Math.cos(h.ang),s=Math.sin(h.ang);x/=l;y/=l;z/=l;
 const lx=x*c-z*s,lz=x*s+z*c,t=Math.acos(clamp(h.up?y:-y,-1,1)),p=Math.atan2(lx,lz);let best=null,way=1e9;
 if(Math.sin(t)<.03)return [from[0],0]; // straight up or down: every pan is right
 for(const [q,u] of [[p,t],[p+Math.PI,-t]])for(const w of [-1,0,1]){
  const v=q+w*TAU,d=Math.abs(v-from[0])+Math.abs(u-from[1]);if(d<way&&Math.abs(v)<4.6){way=d;best=[v,u]}
 }
 return best
}
const dpTracks=new WeakMap(); // head -> figure -> poses of all steps
function dpPoses(h,id){
 let own=dpTracks.get(h);if(!own)dpTracks.set(h,own={});
 if(!own[id]){
  const steps=dpFigures[id].steps,widest=steps.reduce((m,v,i)=>Math.abs(v)>Math.abs(steps[m])?i:m,0),n=steps.length,list=[];
  const rest=[h.type==='back'?0:(h.o.x<0?-1:1)*(Math.atan2(Math.cos(h.ang),Math.abs(Math.sin(h.ang)))-.1),0];
  // The widest step fixes the yoke, all others follow it.
  for(let i=0,last=rest;i<n;i++){const k=(widest+i)%n;last=list[k]=dpAim(h,dpDirection(h,id,steps[k]),last)}
  own[id]=list
 }
 return own[id]
}
const dpPose=(h,sys,b,dev)=>dpPoses(h,sys.fig)[dpStep(sys,b,dev)];
// One call per frame. Null hands the moment back to the free direction.
function dpFrame(dir,t){
 const d=dir?.c?.direction,p=dir?.flow;
 if(dropStyle!=='system'||!d?.sys||!p||p.hold||dir.soft||dir.pr?.scene||dir.bridge?.pre||project?.focusDrop===false||project?.rig===false)return null;
 const start=4*(d.sys.s.b0+d.sys.from),b=dpBeat(A,t)-start;
 const four=((b%16)+16)%16,fill=four>=14?d.sys.fills[Math.floor(b/16)&1]:'';
 return {sys:d.sys,dev:d.dev,b,fill,part:four-14,f:dpHits(A,d.sys,p,t,start)}
}
function dpLevel(h,d,x){
 const {sys,f}=x,riff=dpRiffs[sys.riff],s=h.o.x<0?-1:1,z=Math.min(3,Math.floor(Math.abs(h.x)*4)),e=d.c.edited;
 let level,colour;
 if(f.run){ // fast kicks run through the zones in every riff
  const k=((f.seq-(sys.flip>0?z:3-z))%4+4)%4;level=k===0?f.kick:0;colour=z%2
 }else if(riff.all){level=f.kick*(h.type==='outer'?.7:1);colour=h.type==='back'||h.type==='outer'?0:1}
 else{[level,colour]=riff.lamps(h.type,z,f,s);
  // Second half: the resting groups join softly.
  if(!riff.calm)level=Math.max(level,dropConfig.rest);
  if(x.dev&&!riff.solo)level=Math.max(level,.2*f.kick)}
 // The turn of every fourth bar.
 if(x.fill&&!f.quiet){
  const e8=Math.floor(x.part*2),u=x.part*2-e8,pulse=1-ease(clamp((u-.25)/.6));
  if(x.fill==='run'){level=(sys.flip>0?z:3-z)===e8?pulse:0;colour=1}
  else if(x.fill==='dark'){if(x.part>=1)level=0}
  else if(x.part>=1){level=pulse;colour=2}
 }
 // No kick, no flashes: the figure stands in the haze and waits.
 if(f.quiet&&(h.type==='back'))level=Math.max(level,.3);
 if(!FX.strobe)level=lerp(riff.solo?.25:.55,level,.15);
 if(d.accent?.kind==='cut')level=0;
 if(d.bridge?.hit)level=Math.max(level,1.18*d.bridge.hit);
 if(e.section===undefined)h.C=colour===2?2:colour;
 return clamp(level,0,1.18)
}
function dpLaserRay(x,ray,em,j,top){
 const v=dpFigures[x.sys.fig].steps[dpStep(x.sys,x.b,x.dev)],s=em.p.x<0?-1:1,z=top?(Math.abs(em.p.x)>9?2:Math.abs(em.p.x)>4?1:0):1;
 const q=dpLasers[dpFigures[x.sys.fig].laser]({x:em.p.x/11.4,s,k:j/4-1,j,top},v);
 if(!Array.isArray(q)){const dx=q.at[0]-em.p.x,dy=q.at[1]-em.p.y,dz=q.at[2]-em.p.z;ray.yaw=Math.atan2(dx,dz);ray.el=Math.atan2(dy,Math.hypot(dx,dz))}
 else [ray.yaw,ray.el]=q;
 const f=x.f,riff=dpRiffs[x.sys.riff];if(x.fill&&!(x.fill==='flash'&&x.part<1)&&!(x.fill==='dark'&&x.part<1))return 0;
 return f.run?(top===(f.seq%2===0)?.6*f.kick*(riff.laser===dpRiffs.beams.laser?0:1):0):FX.strobe?riff.laser(f,top,z):riff.solo&&top?.5:0
}

let dropStyle='system';
function bindDrops(){
 const box=$('dropStyle');dropStyle=readLocal('ms-drop','system')==='free'?'free':'system';box.value=dropStyle;
 box.onchange=()=>{dropStyle=box.value;writeLocal('ms-drop',dropStyle);toast(dropStyle==='system'?'Drops folgen einem festen System':'Drops laufen frei wie in 2.0.0.5')}
}
