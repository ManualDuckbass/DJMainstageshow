// Lighting Intelligence Engine.
// Plans a whole show in one offline pass: set > song part > section > phrase > accent.
// Every decision is a weighted draw. The music sets the weights, the show memory
// lowers what was seen recently, and a seed makes the result reproducible.
// Pure functions of (analysis, seed): no Math.random, no clock, no frame state.

/* ---------- seeded randomness ---------- */
function liSeed(...path){
 let h=0x811c9dc5;
 for(const part of path)for(const ch of String(part)+'|'){h^=ch.charCodeAt(0);h=Math.imul(h,0x01000193)}
 h^=h>>>16;h=Math.imul(h,0x85ebca6b);h^=h>>>13;h=Math.imul(h,0xc2b2ae35);return (h^h>>>16)>>>0
}
// Independent stream per decision path. A change in one part never shifts the dice of another.
function liRandom(...path){
 let s=liSeed(...path);
 return ()=>{s=s+0x6d2b79f5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296}
}
function liPick(rng,entries){
 let sum=0;for(const [,w] of entries)sum+=Math.max(0,w)||0;
 if(!(sum>0))return entries[0]?.[0];
 let x=rng()*sum;
 for(const [value,w] of entries){x-=Math.max(0,w)||0;if(x<0)return value}
 return entries.findLast(e=>e[1]>0)[0]
}

/* ---------- vocabulary ---------- */
// at = [heat, smoothness, brightness] where an ingredient feels at home.
// in = relative weight per musical role. Missing roles use 1, 0 excludes the ingredient.
const liFamilies={
 fan:    {name:'Fächer',at:[.75,.5,.5],W:[.5,.72],Aw:[.1,.3],At:[.03,.12],T:[1.05,1.24],in:{vocal:.5}},
 wings:  {name:'Schwingen',at:[.65,.7,.5],W:[.4,.6],Aw:[.2,.36],At:[.12,.24],T:[.98,1.14],spread:[.12,.3],in:{vocal:.7}},
 wave:   {name:'Welle',at:[.55,.8,.5],W:[.42,.62],Aw:[.03,.1],At:[.2,.34],T:[.9,1.05],spread:[.5,1.1],in:{}},
 crown:  {name:'Krone',at:[.7,.4,.7],W:[.55,.78],Aw:[.05,.16],At:[.06,.14],T:[1.14,1.28],curve:[-.34,-.2],in:{build:.3}},
 valley: {name:'Tor',at:[.6,.5,.4],W:[.5,.7],Aw:[.06,.18],At:[.06,.16],T:[.82,.94],curve:[.22,.36],in:{build:.4}},
 columns:{name:'Säulen',at:[.45,.3,.3],W:[.05,.14],Aw:[.0,.05],At:[.02,.06],T:[.68,1.08],in:{build:1.3}},
 cascade:{name:'Kaskade',at:[.8,.3,.6],W:[.4,.62],Aw:[.08,.2],At:[.18,.3],T:[.94,1.08],spread:[.8,1.4],step:.75,in:{vocal:0,break:.4,intro:.4,outro:.4}},
 steps:  {name:'Bildwechsel',at:[.88,.1,.7],W:[.36,.56],Aw:[.24,.36],At:[.12,.22],T:[.98,1.14],step:1,in:{vocal:0,break:.15,intro:.2,outro:.2}},
 focus:  {name:'Bündelung',at:[.5,.5,.6],W:[.1,.2],Aw:[.06,.14],At:[.05,.12],T:[1,1.16],in:{build:2.2,vocal:1.4}},
 drift:  {name:'Drift',at:[.25,.95,.35],W:[.3,.52],Aw:[.06,.16],At:[.06,.14],T:[.86,1.1],spread:[.2,.5],in:{drop:.25,build:.5}},
 still:  {name:'Standbild',at:[.4,.6,.3],W:[.42,.74],Aw:[0,0],At:[0,0],T:[.9,1.26],in:{drop:.5,build:.2}},
 // These cross the centre line. The option "Strahlen im Drop ordnen" keeps them out of drops.
 cross:  {name:'Kreuz',at:[.85,.2,.6],W:[-.72,-.5],Aw:[.08,.2],At:[.06,.14],T:[1.06,1.24],wild:1,in:{vocal:0,outro:.4}},
 sweep:  {name:'Schwenk',at:[.55,.8,.5],W:[.1,.3],Aw:[0,.06],Ap:[.24,.42],At:[.05,.14],T:[.92,1.1],spread:[.0,.4],wild:1,in:{vocal:.4}},
 scissor:{name:'Schere',at:[.82,.2,.6],W:[.14,.3],Aw:[.04,.1],As:[.3,.46],At:[.04,.1],T:[.96,1.12],wild:1,in:{vocal:0,break:.3}}
};
const liTimings={
 unison:  {name:'gemeinsam',at:[.8,.4,.5],in:{}},
 chase:   {name:'als Lauflicht',at:[.6,.5,.6],in:{vocal:.3}},
 centre:  {name:'aus der Mitte',at:[.7,.4,.5],in:{vocal:.4}},
 answer:  {name:'im Wechsel',at:[.75,.15,.6],flash:1,in:{vocal:0,intro:.3,outro:.2,break:.2}},
 odd:     {name:'versetzt',at:[.85,.1,.7],flash:1,in:{vocal:0,intro:.2,outro:0,break:.1}},
 sparkle: {name:'funkelnd',at:[.7,.3,.9],flash:1,in:{vocal:0,outro:.3}},
 stack:   {name:'schichtweise',at:[.5,.5,.4],in:{build:3,outro:0,drop:.6}},
 breathe: {name:'atmend',at:[.2,.95,.3],in:{drop:.12,build:.3}}
};
const liImages={
 silk:[.2,.95,.2],aurora:[.3,.9,.4],bars:[.6,.2,.6],tunnel:[.6,.4,.4],kaleido:[.8,.4,.8],shock:[.95,.1,.7],
 chevron:[.8,.1,.6],horizon:[.35,.8,.4],beams:[.8,.3,.7],strikes:[.95,.05,.9],warp:[.85,.3,.7],moire:[.65,.4,.6],
 hexa:[.7,.3,.7],blobs:[.35,.9,.5],spiral:[.7,.5,.6],rays:[.85,.4,.6],dunes:[.15,.9,.2]
};
const liLeads={back:[.75,.5,.6],floor:[.6,.5,.4],ring:[.6,.6,.7],outer:[.5,.5,.3],all:[1,.2,.6]};
const liGroupNames={back:'Rückwand',floor:'Boden',ring:'Ring',outer:'Außen',all:'Das ganze Rig'};
const liStrikes={alternate:[.7,.3,.5],unison:[.85,.4,.5],duo:[.6,.5,.4],groups:[.75,.2,.6],inside:[.65,.4,.6],downbeat:[.8,.5,.5]};
const liHues={main:[.6,.5,.5],inverse:[.7,.4,.5],analog:[.4,.8,.5],deep:[.2,.8,.1],mono:[.35,.6,.4],ice:[.85,.2,.95],contrast:[.95,.2,.7]};
const liPaint={split:[.6,.5,.5],swap:[.6,.5,.5],mono:[.4,.7,.4],pairs:[.75,.3,.7]};
const liLaserBanks={
 roof:{on:[1,1,0,0,0,0],at:[.7,.5,.5]},centre:{on:[0,1,1,0,0,0],at:[.6,.5,.6]},floor:{on:[0,0,0,1,1,0],at:[.6,.4,.4]},
 frame:{on:[1,0,0,0,0,1],at:[.7,.3,.4]},gate:{on:[0,1,0,1,0,0],at:[.8,.3,.6]},full:{on:[1,1,.8,1,.6,1],at:[1,.1,.8]}
};
const liAirLasers={off:[.3,.6,.2],slow:[.3,.9,.4],ribbon:[.5,.8,.6],sheet:[.45,.7,.5],fan:[.6,.4,.6],sweep:[.75,.2,.6]};
const liRings={0:[.2,.9,.3],1:[.6,.4,.6],3:[.85,.1,.6],4:[.7,.3,.8]};
const liShapes={flat:1.1,swell:.8,fall:.35,terrace:.7};
// Real yokes: comfortable peak speeds in rad/s. Slower than the motor limit, so no move is cut short.
const liSpeed={house:1.15,edm:1.75,techno:2.1,trap:2.1};
// Movement curves an operator would pick in a phaser: even, dwelling at the ends, quick out and slow back.
const liCurves={house:[['sine',1],['hang',.35],['sway',1.1]],edm:[['sine',.9],['hang',.65],['sway',.8]],techno:[['sine',.8],['hang',1.4],['sway',.4]],trap:[['sine',.6],['hang',1.6],['sway',.5]]};
const liPeak={sine:1,hang:1.55,sway:1.42}; // steepest slope compared with a sine
const liTaste={
 house:{wave:1.5,wings:1.5,drift:1.3,steps:.5,cascade:.8,breathe:1.5,silk:1.3,aurora:1.4,blobs:1.5,horizon:1.3,strikes:.3,shock:.5,analog:1.6,odd:.5},
 edm:{fan:1.3,crown:1.3,steps:1.1,shock:1.3,kaleido:1.3,rays:1.2,unison:1.2,contrast:1.2},
 techno:{columns:1.6,cascade:1.4,scissor:1.4,cross:1.3,fan:.8,strikes:1.4,moire:1.4,tunnel:1.4,bars:1.4,blobs:.4,aurora:.5,odd:1.3,mono:1.6,deep:1.4,chase:1.2},
 trap:{columns:1.5,steps:1.5,cross:1.4,scissor:1.3,crown:1.2,wave:.6,drift:.8,strikes:1.4,shock:1.4,warp:1.3,chevron:1.3,tunnel:1.2,blobs:.4,aurora:.6,contrast:1.4,deep:1.4,odd:1.3,answer:1.3,breathe:.8}
};

/* ---------- show memory ---------- */
// span = bars after which an ingredient feels fresh again.
const liSpan={fam:20,led:28,lead:10,timing:12,strike:9,hue:10,paint:10,bank:12,air:14,ring:8};
const liDistinct={fam:.3,led:.18,lead:.14,timing:.13,hue:.12,strike:.05,bank:.05,paint:.03};
const liDifference=(a,b)=>{let d=0;for(const k in liDistinct)if(a[k]!==b[k])d+=liDistinct[k];return d};
function liMemory(){
 const seen=[];
 return {
  seen,
  add(at,look){seen.push({at,look});if(seen.length>14)seen.shift()},
  // 1 = fresh, near 0 = just used. Repeated use adds up, time heals.
  fresh(key,value,at){
   let m=1;
   for(const s of seen)if(s.look[key]===value)m*=1-.72*Math.exp(-Math.abs(at-s.at)/liSpan[key]);
   return m
  },
  // Compares complete pictures, not only their ingredients.
  novelty(look,at){
   let m=1;
   for(const s of seen){
    const same=1-liDifference(look,s.look);
    m*=1-.95*Math.pow(same,3)*Math.exp(-Math.abs(at-s.at)/40)
   }
   return m
  }
 }
}

/* ---------- reading the music ---------- */
function liRanks(values){
 const sorted=[...values].sort((a,b)=>a-b),n=sorted.length;
 return v=>{if(n<2||sorted[n-1]-sorted[0]<1e-6)return .5;let lo=0,hi=0;for(const x of sorted){if(x<v)lo++;if(x<=v)hi++}return (lo+hi)/2/n}
}
function liKeyDistance(a,b){ // steps on the circle of fifths, 0..6
 if(!a||!b)return 0;
 const pos=k=>((k.pc+(k.minor?3:0))*7)%12,d=Math.abs(pos(a)-pos(b));
 return Math.min(d,12-d)
}
// Decoders and audio threads differ in the last digits. Coarse steps keep the draw identical.
const liRound=(x,step=.02)=>Math.round(x/step)*step;
function liMoods(a){
 const ctx=a.context,raw=a.phrases.map(c=>{
  const b=ctx.bars.slice(c.i,c.end),n=Math.max(1,b.length),mean=k=>liRound(b.reduce((s,x)=>s+x[k],0)/n);
  const kicks=mean('kick')/4,tension=mean('tension'),hi=mean('hi'),mid=mean('mid');
  return {energy:liRound(c.energy),kicks,tension,hi,mid,rise:liRound(b.length?b.at(-1).tension-b[0].tension:0),change:liRound(b[0]?.change||0)}
 });
 const energy=liRanks(raw.map(r=>r.energy)),tension=liRanks(raw.map(r=>r.tension)),bright=liRanks(raw.map(r=>r.hi));
 const base={drop:.72,build:.5,groove:.5,vocal:.24,break:.2,intro:.2,outro:.16};
 return raw.map((r,i)=>{
  const c=a.phrases[i],lab=c.s.lab;
  const heat=clamp((base[lab]??.4)+.24*(energy(r.energy)-.5)+.2*(tension(r.tension)-.5)+.12*clamp(r.kicks-1));
  const smooth=clamp(.8-.42*clamp(r.kicks)-.25*clamp(r.kicks-1)+.35*r.mid-.2*liRound(c.snap||0,.05));
  return {...r,heat:liRound(heat),smooth:liRound(smooth),bright:liRound(clamp(.5*bright(r.hi)+.5*r.hi)),novel:clamp(r.change/.22)}
 })
}

/* ---------- composing one look ---------- */
function liComposer(seed,genre,options){
 const taste=liTaste[genre]||{},cache=new Map();
 // A personal hand for each take: stable likes and dislikes for the whole show.
 const liking=(kind,id)=>{
  const k=kind+id;
  if(!cache.has(k))cache.set(k,Math.exp((liRandom(seed,'taste',k)()-.5)*1.1)*(taste[id]??1));
  return cache.get(k)
 };
 const affinity=(at,m)=>Math.exp(-(3.4*(at[0]-m.heat)**2+2*(at[1]-m.smooth)**2+1.1*(at[2]-m.bright)**2));
 const between=(rng,r,fallback=0)=>r?lerp(r[0],r[1],rng()):fallback;
 const draw=(rng,kind,table,s,extra)=>{
  const list=[];
  for(const id in table){
   const item=table[id],at=Array.isArray(item)?item:item.at,role=item.in?.[s.role]??1;
   let w=role*affinity(at,s.mood)*liking(kind,id)*s.memory.fresh(kind,id,s.at);
   if(extra)w*=extra(id,item);
   if(w>0)list.push([id,w])
  }
  return liPick(rng,list)
 };
 const parts={
  fam(l,rng,s){l.fam=draw(rng,'fam',liFamilies,s,(id,f)=>f.wild&&s.tidy||id===s.avoid?0:1);parts.motion(l,rng,s)},
  // Shape, size and pace are drawn inside the family, then slowed to what a yoke can follow.
  motion(l,rng,s){
   const f=liFamilies[l.fam];
   // Quarter turns put the turning points and picture changes on a beat.
   Object.assign(l,{W:between(rng,f.W),Aw:between(rng,f.Aw),Ap:between(rng,f.Ap),As:between(rng,f.As),At:between(rng,f.At),
    T:between(rng,f.T),curve:between(rng,f.curve),spread:between(rng,f.spread)*(rng()<.5?-1:1),
    rake:lerp(-.04,.34,rng()),lean:between(rng,[.85,1.35]),shape:rng()<Math.min(1,(f.step||0)+(s.role==='drop'&&f.Aw[1]>.1&&genre!=='house'?.3*clamp(s.mood.kicks):0))?'step':liPick(rng,liCurves[genre]||liCurves.edm),
    grow:rng()<.3?0:lerp(.05,.17,rng())*(rng()<.72?1:-1),turn:Math.floor(rng()*4)/4,flip:rng()<.5?-1:1});
   if(s.mood.heat<.4){l.Aw*=.8;l.At*=.8}
   if(s.role==='drop'){const k=1+(genre==='house'?.2:.55)*clamp(s.mood.kicks);l.Aw*=k;l.As*=k;l.Ap*=k;l.At*=.5+.5*k}
   // Drops driven by kicks ask for shorter moves than their sound alone suggests.
   const push=s.role==='drop'?(genre==='house'?.1:.24)*clamp(s.mood.kicks):0;
   const wish=clamp(1-.75*s.mood.heat+.25*s.mood.smooth-push)*4; // 0 = 2 beats, 4 = 32 beats
   const reach=Math.max(l.Aw+l.Ap+l.As,l.At*1.15,.001);
   const fits=c=>reach*(l.shape==='step'?1.97/(.0875*c):TAU*liPeak[l.shape]/c)*(1+Math.abs(l.grow))/s.period<=(liSpeed[genre]||1.6);
   const cycles=[2,4,8,16,32].filter(fits);
   if(!cycles.length){cycles.push(32);l.Aw*=.6;l.Ap*=.6;l.As*=.6}
   l.cycle=liPick(rng,cycles.map(c=>[c,Math.exp(-.8*(Math.log2(c)-1-wish)**2)]))
  },
  lead(l,rng,s){
   l.lead=draw(rng,'lead',liLeads,s,id=>id==='all'?(s.role==='drop'?(s.hero&&s.open?6:s.budget>.86?.8:.12):.04):id==='outer'?.45:1);
   parts.duty(l,rng,s)
  },
  // Who leads, who answers, who rests. A full rig is a resource, not the default.
  duty(l,rng,s){
   const d=l.duty={back:.2,floor:.2,ring:.2,outer:.12};
   if(l.lead==='all'){d.back=1;d.floor=.94;d.ring=.94;d.outer=.86;return}
   const rest=['back','floor','ring','outer'].filter(g=>g!==l.lead),active=s.role==='drop'?1+(s.budget*rng()>.34)+(s.budget*rng()>.72):1+(s.mood.heat*rng()>.4);
   for(let i=0;i<active;i++){
    const g=liPick(rng,rest.map(x=>[x,x==='outer'?.5:1]));
    rest.splice(rest.indexOf(g),1);d[g]=i?lerp(.42,.6,rng()):lerp(.62,.82,rng())
   }
   d[l.lead]=1
  },
  timing(l,rng,s){
   l.timing=draw(rng,'timing',liTimings,s);
   l.pace=liPick(rng,s.mood.heat>.6?[[2,1],[4,1.6],[8,.7]]:[[4,.4],[8,1.4],[16,1]])
  },
  strike(l,rng,s){l.strike=draw(rng,'strike',liStrikes,s)},
  hue(l,rng,s){
   l.hue=draw(rng,'hue',liHues,s,id=>
    s.fixed&&!['main','inverse','mono'].includes(id)?0:
    id==='contrast'?(s.stay?0:s.role==='drop'?1.2:.1):
    id==='ice'?(s.role==='drop'?(s.hero?1.5:.5):.2):
    id==='main'?(s.open?2:1.2):1)
  },
  paint(l,rng,s){l.paint=draw(rng,'paint',liPaint,s)},
  led(l,rng,s){
   l.led=draw(rng,'led',liImages,s,id=>s.styled?.includes(id)&&s.role==='drop'?1.35:1);
   // Now and then the wall steps back and leaves the picture to the beams.
   l.wall=rng()<(s.role==='drop'&&!s.open?.16:.1)?.42:lerp(.8,1,rng())
  },
  laser(l,rng,s){
   l.bank=draw(rng,'bank',liLaserBanks,s,id=>id==='full'?(s.hero?2:.12):1);
   l.rule=liPick(rng,[['alternate',1.2],['both',.7+s.mood.heat*.4],['relay',.6]]);
   l.twist=lerp(-.16,.16,rng());l.lift=lerp(-.035,.075,rng());
   l.air=s.role==='vocal'?'off':draw(rng,'air',liAirLasers,s,id=>s.role==='groove'?1:id==='sweep'||id==='fan'?.1:id==='off'?1.6:1);
   l.beam=s.role==='drop'?liPick(rng,[[1,1.6],[.72,.8],[0,s.open?0:.42*(1.1-s.budget)]]):.6
  },
  ring(l,rng,s){l.ring=draw(rng,'ring',liRings,s)},
  optics(l,rng,s){
   l.zoom=s.role==='drop'?lerp(.72,1.12,rng()):lerp(.85,1.35,rng());
   l.gobo=rng()<.25+.45*s.mood.smooth?lerp(.25,.7,rng()):0;
   l.arc=liPick(rng,Object.entries(liShapes).map(([k,w])=>[k,k==='swell'&&s.mood.rise>.04?w*2:w]))
  }
 };
 const compose=(rng,s)=>{const l={};for(const k of ['fam','lead','timing','strike','hue','paint','led','laser','ring','optics'])parts[k](l,rng,s);return l};
 const change=(look,rng,s,keys)=>{const l={...look,duty:{...look.duty}};for(const k of keys)parts[k](l,rng,s);return l};
 // Draft a few looks, judge each one as a whole, then draw among the good ones.
 const best=(rng,s,make,from,target)=>{
  const drafts=[];
  for(let i=0;i<28&&drafts.length<7;i++){
   const l=make(rng);
   if(from&&liDifference(l,from)===0)continue; // a variation has to be visible
   const step=from?Math.exp(-7*(liDifference(l,from)-target)**2):1;
   const fit=affinity(liFamilies[l.fam].at,s.mood)*affinity(liImages[l.led],s.mood);
   drafts.push([l,(s.memory.novelty(l,s.at)*step*(.35+fit))**2])
  }
  return liPick(rng,drafts)??make(rng)
 };
 return {compose,change,best,liking}
}

/* ---------- dramaturgy ---------- */
function liPlan(a,o){
 const {seed,genre}=o,cues=a.phrases,moods=liMoods(a),studio=liComposer(seed,genre,o),memory=liMemory();
 const parts=1+Math.max(0,...cues.map(c=>c.stage?.part??0)),bars=Math.max(1,a.nbar);
 // SET: warm up, peak late, land softly. A single track keeps its full range.
 const setArc=part=>{if(parts<2)return 1;const u=part/(parts-1),k=u<.72?u/.72:1-.45*(u-.72)/.28;return .74+.26*ease(clamp(k))};
 // SONG: number the drops of each part and find the one the show works towards.
 const drops=[];
 for(const c of cues)if(c.s.lab==='drop'&&!c.step)drops.push({c,part:c.stage?.part??0});
 for(let p=0;p<parts;p++){
  const own=drops.filter(d=>d.part===p);
  own.forEach((d,i)=>{d.n=i;d.of=own.length;d.weight=.55*moods[d.c.idx].heat+.25*moods[d.c.idx].energy+.2*(own.length>1?i/(own.length-1):1)});
  const hero=own.reduce((x,d)=>!x||d.weight>x.weight?d:x,null);
  for(const d of own){d.hero=d===hero;d.budget=clamp((d.hero?1:own.length<2?1:lerp(.66,.86,d.n/(own.length-1)))*(.55+.45*setArc(p)))}
 }
 const byDrop=new Map(drops.map(d=>[d.c.s,d])),motifs=new Map(),signatures=new Map(),plans=[];
 const motifAt=c=>o.motifs?.get(c);
 let section=null,first=null,last=null,hold=0,age=0,run=0,wallRun=0,sectionLead=null;
 for(const c of cues){
  const role=c.s.lab,mood=moods[c.idx],info=byDrop.get(c.s),part=c.stage?.part??0,open=c.s!==section;
  if(open){section=c.s;first=null;age=0;run=0}
  const rng=liRandom(seed,'phrase',c.i),period=a.period||.47;
  const budget=info?info.budget:clamp(.45+.4*mood.heat)*setArc(part);
  const s={role,mood,memory,at:c.i,period,open:open&&role==='drop',hero:!!info?.hero,budget,tidy:o.tidy&&role==='drop',fixed:o.fixed,stay:o.stay,styled:o.images};
  const motif=motifAt(c),known=motif&&motifs.get(motif)?.role===role?motifs.get(motif):null,sign=signatures.get(part);
  // PHRASE: keep, vary, contrast, return or quote. What happens in the music decides the odds.
  const calm=role!=='drop'&&role!=='groove',odds=[];
  if(open){
   odds.push(['contrast',1]);
   if(role==='drop'&&sign)odds.push(['quote',info?.hero?1.9:.55]);
   if(known&&role!=='drop')odds.push(['recall',1.4/(1+.6*known.uses)])
  }else{
   // The same basic movement carries a few phrases at most, calm parts a little longer.
   const tired=[1,1,.6,0][Math.max(0,Math.min(3,calm?run-1:run))],left=k=>k?.look.fam===last.look.fam?tired:1;
   odds.push(['hold',hold||last.look.lead==='all'?0:(calm?.9:.22)*tired*Math.exp(-2.4*mood.novel)]);
   odds.push(['vary',(1+.3*mood.heat)*tired]);
   odds.push(['contrast',.22+1.3*mood.novel+.5*age+(mood.heat>.8?.2:0)]);
   if(first&&c.step>1&&age)odds.push(['return',(.7+(c.step%4===0?.8:0))*left(first)/(1+1.5*(first.returned||0))]);
   if(known)odds.push(['recall',1.3/(1+.6*known.uses)*(last?.motif===motif?.3:1)*left(known)])
  }
  let action=liPick(rng,odds),look,source=null;
  const small=()=>{
   const n=mood.heat>.6?2:1,keys=['timing','lead','led','motion','strike','laser','hue','paint'],w={timing:1.2,lead:1.1,led:.9,motion:1.2,strike:.8,laser:.7,hue:.7,paint:.4},out=[];
   while(out.length<n){const k=liPick(rng,keys.map(x=>[x,w[x]]));if(!out.includes(k))out.push(k)}
   return out[0]==='motion'&&n<2?['motion','timing']:out
  };
  // A motif keeps its movement and colour. Everything around it may evolve.
  const quote=(from,uses)=>{
   source=from;const keys=['timing','lead','strike','laser','led','ring','motion'],n=Math.min(4,2+(uses>1)+(uses>3)),out=wallRun>1&&from.look.led===last.look.led?['led']:[];
   while(out.length<n){const k=liPick(rng,keys.map(x=>[x,x==='motion'||x==='led'?.6:1]));if(!out.includes(k))out.push(k)}
   return studio.best(rng,s,r=>studio.change(from.look,r,s,out),from.look,.3)
  };
  if(action==='hold')look={...last.look};
  else if(action==='vary'){
   // The full rig is spent after one phrase, then the roles split up again.
   const spent=last.look.lead==='all'?['lead']:[];
   if(wallRun>1)spent.push('led');
   look=studio.best(rng,s,r=>studio.change(last.look,r,s,[...new Set([...spent,...small()])]),last.look,.28)
  }
  else if(action==='return'){look=quote(first,1);first.returned=(first.returned||0)+1}
  else if(action==='recall'){look=quote(known,known.uses);known.uses++}
  else if(action==='quote'){sign.uses++;look=quote(sign,sign.uses);if(info.hero){look.lead='all';look.duty={back:1,floor:.94,ring:.94,outer:.86}}}
  else look=studio.best(rng,s,r=>studio.compose(r,{...s,avoid:last?.look.fam}),last?.look,role==='drop'&&open?.85:calm?.6:.75);
  // Neighbouring sections share a leading group only by chance twice in a row.
  if(open&&role!=='drop'&&look.lead===sectionLead&&rng()<.6)look=studio.change(look,rng,s,['lead']);
  if(open)sectionLead=look.lead;
  run=last&&!open&&last.look.fam===look.fam?run+1:1;
  wallRun=last?.look.led===look.led?wallRun+1:1;
  hold=action==='hold'?hold+1:0;age=action==='contrast'||action==='quote'?0:age+1;
  const plan={c,look,action,motif,source,role,mood,budget,hero:!!info?.hero,drop:info,part,uses:known?.uses||0,open,s,accents:[]};
  // How long the rig travels into the new picture, in beats.
  plan.glide=action==='hold'?0:role==='drop'?(open?1:liPick(rng,[[1,.6],[2,1.4],[4,.8]])):role==='build'?2:liPick(rng,[[4,1],[8,1]]);
  plan.blend=!!c.stage?.carry;
  if(plan.blend)plan.glide=8;
  if(open)first=plan;
  if(motif&&!motifs.has(motif))motifs.set(motif,Object.assign(plan,{uses:0}));
  if(role==='drop'&&open&&!sign)signatures.set(part,Object.assign(plan,{uses:0}));
  if(action!=='hold')memory.add(c.i,look);
  plans.push(plan);last=plan
 }
 // Single phrases drawn again by hand. Their neighbours stay exactly as they are.
 for(const p of plans){
  const n=o.variations?.[p.c.mark]|0;if(n<=0)continue;
  const near=liMemory(),k=p.c.idx;
  for(let i=Math.max(0,k-4);i<Math.min(plans.length,k+3);i++)near.add(plans[i].c.i,plans[i].look);
  const s={...p.s,memory:near},rng=liRandom(seed,'again',p.c.i,n);
  p.look=studio.best(rng,s,r=>studio.compose(r,s),p.look,.8);p.action='again';p.source=null
 }
 liAccents(a,plans,o);
 return plans
}

/* ---------- accents ---------- */
const liAccentNames={white:'Weißlicht',blind:'Blinder',cut:'kurzes Dunkel',bump:'Lichtstoß',pinch:'Bündelung',race:'Durchlauf'};
const liAccentBeats={white:1,blind:1.6,cut:.5,bump:1,pinch:2,race:2};
function liAccents(a,plans,o){
 const kicks=a.hits.sync.t,memory={},near=(t,w)=>{const i=lowerHit(kicks,t);const b=[kicks[i-1],kicks[i]].filter(x=>Math.abs(x-t)<w).sort((x,y)=>Math.abs(x-t)-Math.abs(y-t));return b[0]??t};
 const beatAt=i=>a.beats[Math.min(i,a.beats.length-1)];
 let lastAt=-99;
 for(const p of plans){
  const c=p.c;if(p.role==='vocal'||p.role==='outro')continue;
  const rng=liRandom(o.seed,'accent',c.i),spots=[];
  for(let i=c.i;i<c.end;i++){
   const b=a.context.bars[i],prev=a.context.bars[i-1];if(!b)continue;
   const change=liRound(b.change);
   // The turn of a phrase, a sudden change of sound, a marked impact.
   if(i===c.end-1)spots.push([4*i+2,.75+.5*p.mood.heat,'turn']);
   if(i>c.i&&change>.09)spots.push([4*i,.5+3*change,'change']);
   else if(i>c.i&&(i-c.i)%2===0)spots.push([4*i,.3*p.mood.heat,'pulse']);
   if(prev&&i>c.i&&liRound(b.hi-prev.hi)>.11)spots.push([4*i,.9,'change'])
  }
  const limit=p.role==='drop'?(p.budget*rng()>.4?2:1):p.mood.heat*rng()>.32?1:0;
  for(let n=0;n<limit&&spots.length;n++){
   const spot=liPick(rng,spots.map(x=>[x,x[1]]));spots.splice(spots.indexOf(spot),1);
   const beat=spot[0],at=spot[2]==='turn'?beatAt(beat):near(beatAt(beat),.07);
   if(!(at>=c.t)||p.accents.some(x=>Math.abs(x.at-at)<4*a.period)||at-lastAt<3*a.period)continue;
   const turn=spot[2]==='turn',drop=p.role==='drop',following=plans[c.idx+1];
   const w={white:drop?1:.1,blind:drop?.7*p.budget:.08,cut:turn&&drop&&following?.action==='contrast'?1.2:0,bump:1,pinch:turn?1:.5,race:turn?1.1:.6};
   const kind=liPick(rng,Object.entries(w).map(([k,v])=>[k,v*(1-.85*Math.exp(-(c.i-(memory[k]??-99))/12))]));
   const start=kind==='cut'?beatAt(4*c.end)-.5*a.period:at;
   memory[kind]=c.i;lastAt=start;
   p.accents.push({kind,at:start,length:liAccentBeats[kind]*a.period,power:lerp(.7,1,p.budget)})
  }
  p.accents.sort((x,y)=>x.at-y.at)
 }
}
function liAccentAt(p,t){
 for(const x of p.accents){const u=(t-x.at)/x.length;if(u>=0&&u<1)return {kind:x.kind,u,amp:x.power*(x.kind==='cut'?1:x.kind==='pinch'||x.kind==='race'?Math.sin(Math.PI*u):(1-u)**2)}}
 return null
}

/* ---------- stage effects ---------- */
const liBlasts={house:{spark:1.5,co2:1,conf:.5,'':1.2},edm:{fire:1.4,spark:1,co2:1,conf:.6,chase:.8,'':.6},techno:{co2:1.4,chase:1.2,fire:.8,spark:.4,'':1.2},trap:{fire:1.5,co2:1.5,chase:1,spark:.5,conf:.2,'':.7}};
function liEffects(plans,seed,genre,times){
 const memory={},table=liBlasts[genre]||liBlasts.edm;let last=-Infinity;
 for(const p of plans){
  p.fx='';
  if(p.role!=='drop'||p.blend)continue;
  const at=times(p),rng=liRandom(seed,'fx',p.c.i),wait=at-last;
  if(wait<12||!p.open&&(p.action!=='contrast'||rng()>.45*p.budget))continue;
  const list=Object.entries(table).map(([id,w])=>[id,w*(1-.9*Math.exp(-(at-(memory[id]??-1e9))/70))*
   (id===''?(p.hero&&p.open?0:p.open?1:2):1)*(id==='conf'?(p.hero&&p.open?5:.06):1)*(id==='fire'&&p.hero?1.5:1)]);
  p.fx=liPick(rng,list);
  if(p.fx){memory[p.fx]=at;last=at}
 }
}

/* ---------- colour ---------- */
function liHsl(hex){
 const [r,g,b]=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255),max=Math.max(r,g,b),min=Math.min(r,g,b),d=max-min,l=(max+min)/2;
 const h=!d?0:max===r?((g-b)/d+6)%6:max===g?(b-r)/d+2:(r-g)/d+4;
 return [h/6,d?d/(1-Math.abs(2*l-1)):0,l]
}
function liHex(h,s,l){
 h=((h%1)+1)%1;s=clamp(s);l=clamp(l);
 const a=s*Math.min(l,1-l),f=n=>{const k=(n+h*12)%12;return Math.round(255*(l-a*Math.max(-1,Math.min(k-3,9-k,1)))).toString(16).padStart(2,'0')};
 return '#'+f(0)+f(8)+f(4)
}
const liHueGap=(a,b)=>{const d=((b-a)%1+1.5)%1-.5;return d};
// Every variant keeps one colour of the pair, so neighbouring scenes always share a hue.
function liPalette(kind,a,b){
 const A=liHsl(a),B=liHsl(b),gap=liHueGap(A[0],B[0]);
 switch(kind){
  case 'inverse':return [b,a];
  case 'analog':return [a,liHex(A[0]+(Math.sign(gap)||1)*Math.min(.09,Math.max(.045,Math.abs(gap)*.4)),Math.max(.6,A[1]),clamp(A[2]+.04,.35,.62))];
  case 'deep':return [a,liHex(A[0]+gap*.08,A[1],Math.max(.2,A[2]*.55))];
  case 'mono':return [a,liHex(A[0],A[1]*.85,Math.min(.78,A[2]+.17))];
  case 'ice':return [a,liHex(B[0],B[1]*.55,.86)];
  case 'contrast':return [a,liHex(A[0]+.5,Math.max(.75,B[1]),.52)];
  default:return [a,b]
 }
}
const liShareHue=(p,q)=>Math.min(...p.flatMap(x=>q.map(y=>Math.abs(liHueGap(liHsl(x)[0],liHsl(y)[0])))));

/* ---------- playing a look ---------- */
// Stateless poses: the same instant gives the same picture after a seek and in the export.
function liWave(shape,x){
 if(shape==='hang')return Math.tanh(1.35*Math.sin(TAU*x))/Math.tanh(1.35);
 if(shape==='sway')return Math.sin(TAU*x+.42*Math.sin(TAU*x));
 if(shape!=='step')return Math.sin(TAU*x);
 // Travel for about a third of the quarter, then stand still. The move starts early so it lands with the kick.
 x+=.05;
 const q=Math.floor(x*4),u=ease(clamp((x*4-q)/.35)),v=n=>Math.sin(TAU*n/4+.4);
 return lerp(v(q-1),v(q),u)
}
// u = progress of the phrase. The picture opens or closes slowly around its middle.
function liPose(l,h,beat,tight=0,tidy=false,u=.5){
 const s=h.o.x<0?-1:1,x=h.x,a=Math.abs(x),odd=(h.rank??0)%2?-1:1,k=(1-.78*tight)*(1+l.grow*(2*u-1));
 const base=beat/l.cycle+l.turn,shift=l.spread*(l.fam==='sweep'?(x+1)/2:a);
 // Stepping heads follow each other in eighths, never between the grid.
 const phase=base+(l.shape==='step'?Math.round(shift*l.cycle*2)/2/l.cycle:shift);
 const o=liWave(l.shape,phase),q=liWave(l.shape,phase+.25),slow=liWave('sine',base+.12*a);
 const fan=(l.W+l.Aw*o+l.As*odd*q)*k;
 if(h.type==='back'){
  let p=x*fan+l.Ap*q*k;
  if(tidy)p=s*Math.max(.018,s*p);
  return [p,clamp(l.T+l.At*q+l.curve*(a-.5)-.1*tight,.55,1.38)]
 }
 // Floor, ring and pillars swing in the plane that leans away from the stage centre.
 const ring=h.type==='ring',outer=h.type==='outer';
 const rail=Math.atan2(Math.cos(h.ang),Math.abs(Math.sin(h.ang)));
 const rake=(outer?.08:l.rake)+.1*slow*l.flip;
 let t=outer?-.32-.13*o-.1*l.W:(ring?.1:.07)+l.lean*fan*(.22+.45*a)+l.At*.55*q+(ring?-.12:.12)*l.curve*(a-.5);
 if(!outer&&tidy)t=Math.max(.02,t);
 if(l.Ap&&!outer)t+=s*l.Ap*.7*q*k;
 return [s*(rail-rake),clamp(t*(outer?1-.3*tight:1),-.85,1.05)]
}
// Fast kick runs: the shutter carries the rhythm, the yokes stand and change position on the grid.
// Each position is a quarter of the same movement, reached in the first half of its slot.
function liRunBeat(beat,cycle,slot){
 const x=beat/slot,k=Math.floor(x);return (k-1+ease(clamp((x-k)*2)))*cycle/4
}
// A run travels across the rig instead of flicking between two sides. Each lamp fires on every fourth kick.
function liRunStrike(l,h,seq){
 const n=Math.min(3,Math.floor(Math.abs(h.x)*4)),d=((seq-(l.flip>0?n:3-n))%4+4)%4;
 return d===0?1.3:d===1?.5:d===3?.18:.1
}
function liTiming(l,h,beat,u,calm){
 const x=Math.abs(h.x),kind=calm&&liTimings[l.timing].flash?'chase':l.timing,lead=h.type===l.lead||l.lead==='all'&&(h.type==='back'||h.type==='ring');
 switch(kind){
  case 'chase':return .24+.8*Math.pow(.5+.5*Math.cos(TAU*(beat/l.pace-h.f*l.flip)),3);
  case 'centre':return .26+.78*Math.pow(.5+.5*Math.cos(TAU*(beat/l.pace-x*.7)),2);
  case 'answer':{const n=Math.max(2,l.pace/2),q=beat/n,f=Math.min(1,(q-Math.floor(q))*n*5),on=v=>(Math.floor(v)%2===0)===lead?1:.2;return lerp(on(q-1),on(q),f)}
  case 'odd':return (Math.floor(beat)+(h.rank??0))%2?.26:1;
  case 'sparkle':{const n=Math.floor(beat),r=liSeed(n,h.type,h.rank??0)%5;return r<2?1-.35*(beat-n):.24}
  case 'stack':{const order=['floor','back','ring','outer'],i=(order.indexOf(h.type)-order.indexOf(l.lead==='all'?'floor':l.lead)+4)%4;return lerp(.16,1,ease(clamp(u*4.4-i*.9+.35)))}
  case 'breathe':return .66+.34*Math.sin(TAU*(beat/(l.pace*2)+x*.35));
  default:return 1
 }
}
// Sparse looks burn brighter, dense looks hold back. Energy follows the music, not the draw.
const liOpen={unison:1,chase:.56,centre:.58,answer:.62,odd:.63,sparkle:.5,stack:.62,breathe:.66};
function liBalance(l){
 const d=l.duty,filled=(10*d.floor+14*d.ring+8*d.back+6*d.outer)/38*liOpen[l.timing];
 return clamp(Math.sqrt(.42/filled),.86,1.6)
}
function liArc(kind,u){return kind==='swell'?.86+.16*ease(u):kind==='fall'?1.02-.16*ease(u):kind==='terrace'?.88+.045*Math.floor(clamp(u,0,.999)*4):1}

/* ---------- words for the panel ---------- */
function liExplain(p){
 const l=p.look,sentence={
  hold:'Die Musik bleibt stabil, das Bild darf stehen.',vary:'Kleine Abwandlung des letzten Bildes.',
  contrast:p.open&&p.role==='drop'?(p.hero?'Hauptdrop. Das Rig öffnet sich ganz.':'Der erste Kick öffnet ein neues Bild.'):p.mood.novel>.5?'Der Klang wechselt, das Licht setzt einen Kontrast.':'Neues Bild für frische Aufmerksamkeit.',
  return:'Das Eröffnungsbild kehrt abgewandelt zurück.',recall:'Bekanntes Musikmotiv. Bewegung und Farbe kehren wieder.',
  quote:p.hero?'Hauptdrop. Das Bild des ersten Drops kommt mit vollem Rig zurück.':'Zitat aus dem ersten Drop.',again:'Von dir neu ausgelost.'
 }[p.action];
 const acc=[...new Set(p.accents.map(x=>liAccentNames[x.kind]))];
 return sentence+' '+liGroupNames[l.lead]+(l.lead==='all'?' spielt ':' führt ')+liTimings[l.timing].name+
  (l.Aw+l.At>0?', eine Bewegung in '+l.cycle+' Schlägen':Math.abs(l.grow)>.04?', der Fächer '+(l.grow>0?'öffnet':'schließt')+' sich langsam':', die Köpfe stehen still')+'.'+(acc.length?' Akzent: '+acc.join(', ')+'.':'')
}
