// Drop direction. One idea per picture: a figure that heads and lasers build together,
// and a riff that gives every instrument its own lamps.
//   figure = where the light points (stands still on the hit, moves in the dark before the next one)
//   riff   = who fires on kick, clap and off-beat
// Every drop of a song opens with its own figure and riff. Grooves use the same system in a smaller form.
// operator = what a person at the desk would do: listen for new sounds and fills, keep lasers and white in
//            reserve, add one thing at a time, ride the master, change a picture when the music changes.
// half-time = Trap and Dubstep: kick on 1, snare on 3, the bass plays the rest. These drops have their own riffs
//            (dpHalf), which follow the measured hits instead of counting beats.
// Pure functions of (analysis, seed, time), so seek and export agree.
const dropConfig={
 picture:8,        // bars per picture
 early:.34,        // seconds before the hit at which the heads start to move, at least half a beat
 cap:.86,          // level of steady light
 tail:.42,         // afterglow of a kick until the next one, sparse riffs have none
 rest:.13,         // glow of the lamps that are not playing, keeps the figure visible
 // --- operator ---
 news:.09,         // change of sound between two bars that counts as "something new"
 stages:[.4,.75],  // how full the music must be for lasers and for everything
 flash:.7,         // length of a hand-pressed flash in beats
 hand:.022,        // a hand is up to this many seconds late on flashes; chases stay exact
 ride:.24,         // range of the master fader between thin and full bars
 beat:[1,.88,.94,.88], // weight of the four beats
 groove:1.12,      // master in grooves; fewer groups and no lasers keep them below the drop
 trim:.007,        // hanging tolerance of a lamp in rad
 ends:{run:1,dark:1,flash:.7,'':1.3}, // how a picture is closed when the music has no fill of its own
 moves:{house:{snap:.5,glide:1.6,hold:.5},edm:{snap:1.2,glide:.9,hold:.4},techno:{snap:1,glide:.8,hold:.7},trap:{snap:1.7,glide:.5,hold:.4}},
 clap:.4,offbeat:.35, // share of bars that must really contain claps / off-beats
 laserLevel:.92,
 half:{
  slow:.62,        // longer beats (seconds) mean that the track was counted at 70 instead of 140 BPM
  lead:1.3,        // how much stronger the snare beat must be than every other beat
  sure:1.1,        // enough when the kick also skips the snare beat and sits two beats away from it
  strong:.7,       // share of the usual snare strength from which a hit counts as a snare
  space:.34,       // seconds between two hits of the whole rig, so at most three per second. Faster hits travel
  picture:4,       // bars per picture
  rest:.05,        // darker than other genres, the gaps make the hits
  wobble:.35,hats:.6, // depth of the bass movement, share of eighths with a hat
  strobe:.45,      // strobes on the snare
  laser:[.8,.7],gap:.2, // free race of the lasers: steady light, share of it while the music is thin, dark beats before a snare
  snap:.045,glow:.72, // seconds of one step of the laser row, light of the beams between two hits
  rush:4,          // hits in one beat from which the row swings twice as fast
  answer:14,       // beats of sixteen that belong to the lasers, the rest is the answer of the other lights
  wall:.35,        // LED wall while the lasers play
  crowd:[2.3,2.9], // hits per beat over four bars from which every projector gets a second and a third beam
  full:3.2,        // hits per beat of the one bar in a drop that may get the whole lattice
  haze:.35,        // how much the fog on the floor takes the colour of the laser row
  ends:{run:1,dark:1.5,'':1.2}
 },
 // Bigger = more often. Missing entries count as 1.
 taste:{
  techno:{riff:{laser:1.7,invert:1.8,stab:1.7,run:1.4,wave:.7,beams:1.2},fig:{columns:1.7,parallel:1.6,jaw:1.6,spiral:1.2,fan:.7,sun:.7}},
  house:{riff:{wave:1.8,offbeat:1.8,stack:1.3,laser:.6,stab:.5,invert:.4},fig:{fan:1.4,tent:1.3,gate:1.3,sun:1.3,jaw:.7}},
  edm:{riff:{beams:1.4,stack:1.4,stab:1.1,run:1.2},fig:{fan:1.3,sun:1.4,tent:1.2,gate:1.2}},
  trap:{riff:{run:1.5,stab:1.4,invert:1.3,wave:.6,slam:1.3,wobble:1.6,hatrun:1.4},fig:{jaw:1.6,columns:1.5,pairs:1.5,parallel:1.3,gate:1.2,sun:.8,tent:.7}}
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
 terrace: {name:'Treppe',laser:'levels',steps:[0,1,2,1],heads:(h,v,s,a,g)=>{const z=Math.abs(Math.min(3,Math.floor(a*4))-v)/3;return g==='back'?[s*a*.4,lerp(-.75,.1,z)]:dpLean(g,s*lerp(.05,.85,z))}}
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
 levels:(e,v)=>[e.s*(.06+.3*(e.k+1)),(e.top?-.12:.08)+.11*Math.abs(Math.floor(Math.abs(e.x)*2.99)-v)]
};

// Fast lasers for Trap and Dubstep. q = beats, every move repeats after a whole beat, so the speed can change on any beat.
// Returns [azimuth, elevation, lit]. The light stays on and only changes place, so speed never turns into flicker.
const dpSwing=q=>{const u=q-Math.floor(q);return u<.5?ease(2*u)*2-1:1-ease(2*u-1)*2}; // -1 to 1 and back
const dpRaces={
 whip:   {name:'Peitsche',ray:(e,q)=>[.72*dpSwing(q+(e.top?0:.5))+e.k*.2,e.top?-.02:.2,1]},
 scissor:{name:'Schere',ray:(e,q)=>[e.s*.7*dpSwing(q)+e.k*.1,(e.top?-.03:.2)+e.k*.08,1]},
 jump:   {name:'Sprünge auf Sechzehntel',ray:(e,q)=>{const i=((Math.floor(4*q+1e-6)+(e.top?0:2))%4+4)%4;return [e.s*[.62,-.12,.36,-.4][i]+e.k*[.1,.42,.16,.3][i],(e.top?-.05:.13)+[.02,.16,-.03,.24][i],1]}},
 // Only an arc of the cone is lit. A full circle of equal beams would hide the rotation.
 spin:   {name:'Kreisel',ray:(e,q)=>{const p=TAU*(e.s*q+e.j/14);return [.42*Math.cos(p),(e.top?.04:.3)+.3*Math.sin(p),1]}},
 // Always three of the six emitters of a row, so the run does not pump.
 chase:  {name:'Lauf über die Traverse',ray:(e,q)=>[.55*dpSwing(q)+e.k*.34,e.top?0:.2,(((e.n-Math.floor(6*q+1e-6)+(e.top?0:3))%6)+6)%6<3?1:0]},
 wave:   {name:'Klappen auf und ab',ray:(e,q)=>[e.k*.6,(e.top?.05:.27)+.24*dpSwing(q+.5*Math.abs(e.x)+(e.top?0:.5)),1]}
};
// Position in beats of the 140 grid. The last beat of every second bar runs twice as fast.
const dpRaceBeat=(sys,f,b)=>{const q=sys.hits.slow?2*b:b,u=((q%8)+8)%8;return f.half?q+Math.max(0,u-7):.5*q};

// ---------- laser row ----------
// In every drop of Trap and Dubstep a row of ten thick beams behind the desk leads. The stage around it stays dark.
// A drop has one system from its first to its last bar: one movement, one way of switching the beams, one cut.
// What changes is only the size, in four parts. The next drop gets another system.
const dpMod=(x,n)=>((x%n)+n)%n;
// e: u = place in the row -1..1, s = side, w = +1/-1 for neighbours, g = pair of beams, i = place in it.
const dpRow=Array.from({length:10},(_,n)=>({n,u:(n-4.5)/4.5,s:n<5?-1:1,w:n%2?1:-1,g:Math.floor(n/2),i:n%2?.5:-.5}));
// The cut, two bars in eighths: L = lasers, W = snare or clap with all beams in white, dot = dark. peak = last part of the drop.
// Half-time: kick on place 0 and 8, snare on 4 and 12. Straight beat: claps on 2, 6, 10 and 14.
// Light and dark change at most once per eighth, so the whole row never flashes more than three times a second.
const dpShows={
 half:{
  puls:   {name:'Pulsieren',cut:'LLL.WLL.LLL.WLL.',peak:'L.L.WLL.L.L.WLL.'},
  atem:   {name:'langer Atem',cut:'LLL.WLLLLLL.WLLL',peak:'LLL.W.LLLLL.W.LL'},
  schnitt:{name:'kurze Schnitte',cut:'L.L.WLL.L.L.WLL.',peak:'L.L.W.L.L.L.W.L.'}
 },
 straight:{
  puls:   {name:'Pulsieren',cut:'L.WLL.W.L.WLL.W.',peak:'L.W.L.W.L.W.L.W.'},
  atem:   {name:'langer Atem',cut:'L.WLL.WLL.WLL.W.',peak:'L.WLL.W.L.WLL.W.'}
 }
};
// Switching the beams with every sixteenth, the same picture on every beat. i = beam 0..9, n = sixteenths since the start of the drop.
const dpPair=i=>Math.floor(Math.abs(i-4.5)); // 0 = centre
const dpGates={
 open:  {name:'gehen auf jeder Kick von innen nach außen an',lit:(i,n)=>dpPair(i)<=1+dpMod(n,4)},
 close: {name:'gehen auf jeder Kick von außen nach innen an',lit:(i,n)=>4-dpPair(i)<=1+dpMod(n,4)},
 zip:   {name:'wechseln wie ein Reißverschluss',lit:(i,n)=>dpMod(i+n,2)===0},
 run:   {name:'laufen über die Reihe',lit:(i,n)=>dpMod(i-2*n,10)<6},
 pairs: {name:'springen paarweise',lit:(i,n)=>dpMod(dpPair(i)+n,5)<3}
};
// One movement per drop. It opens and closes again within every beat of the 140 grid, in fast bars twice, always in the same way.
// v = how far it is open, q = turns since the start, a = width of this part of the drop. Returns the lean from the vertical in rad.
const dpMoves={
 harp:   {name:'Harfe öffnet und schließt',lean:(e,v)=>e.u*.85*v},
 lattice:{name:'Gitter schert auf und zu',lean:(e,v)=>e.w*.52*v},
 tent:   {name:'Zelt zieht sich zusammen',lean:(e,v)=>-e.u*.9*v},
 lines:  {name:'Parallelen schwenken nach rechts und links',lean:(e,v,q,a)=>.6*a*Math.cos(TAU*q)},
 blocks: {name:'zwei Bündel kreuzen sich',lean:(e,v)=>-e.s*.5*v},
 bundles:{name:'fünf Paare gehen auf',lean:(e,v)=>e.i*.8*v+(e.g-2)*.13},
 wave:   {name:'Welle von innen nach außen',lean:(e,v,q,a)=>e.s*(.12+.42*a*Math.sin(TAU*q-2.6*Math.abs(e.u)))}
};
// The build of a drop in four parts: the same movement gets wider, then swings through the middle.
const dpBuild=[[0,.8],[-.1,.9],[-.3,1],[-.5,1.1]];
// Beats that swing twice as fast: the way into the next drop bar, more of them in every part, and all beats full of hits.
// Every beat starts at the same place, so the speed can change on any beat without a jump.
const dpFast=(sys,i,stage)=>dpPace(sys)<1||[false,dpMod(i,8)===7,dpMod(i,4)===3,dpMod(i,2)===1][stage]||!!sys.hits.rush?.includes(i+4*sys.s.b0*dpPace(sys));
// Place of the movement at a beat of the section.
const dpSwingAt=(sys,r,stage)=>{const i=Math.floor(r+1e-6),q=i+(r-i)*(dpFast(sys,i,stage)?2:1),u=dpMod(q,1),p=u<.5?2*u:2-2*u,[lo,hi]=dpBuild[stage];return {v:lerp(lo,hi,p),q,a:hi}};
// The row at this moment. r = beats of the 140 grid since the start of the drop. Above 180 BPM the cut runs at half speed.
// It plays in every bar of a drop, whatever riff the heads have. Only "Strobe" switched off stops it.
const dpPace=sys=>sys.hits.slow?2:A.period<.33?.5:1;
// How many beams a projector has follows the speed of the music, heard over four bars: 1 in slow parts, up to 3 in fast ones.
// The whole lattice is a rare accent: only the fastest bar of a drop, not in its first four, and only when
// it is really fast and the bars around it are not slow.
function dpCrowd(a,s,runs){
 const C=dropConfig.half,per=[];for(let i=s.b0;i<s.b1;i++){const m=(runs.find(r=>i-s.b0<r.b1-s.b0)||runs.at(-1)).hits,n=m.step?lowerHit(m.step,(a.beats[4*i+4]??a.beats.at(-1))-.02)-lowerHit(m.step,a.beats[4*i]-.02):0;per.push(n/(m.slow?8:4))}
 const beams=per.map((_,i)=>{const k=i-i%4,w=per.slice(k,k+4),v=w.reduce((x,y)=>x+y,0)/w.length;return 1+C.crowd.filter(c=>v>=c).length});
 let full=-1;for(let i=4;i<per.length;i++)if(per[i]>=C.full&&beams[i]>1&&(full<0||per[i]>per[full]))full=i;
 return {beams,full}
}
const dpFan=[[0],[-.09,.09],[-.17,0,.17]]; // lean of the beams of one projector next to each other
function dpScene(x){
 const {sys,f}=x,pace=dpPace(sys),at0=x.b+4*sys.from,r=pace*at0,B=A.beats,m=Math.floor(4*sys.s.b0+at0+1e-6),beat=(B[m+1]-B[m]||A.period)/pace,q=2*r+1e-6,place=Math.floor(q),bars=sys.s.b1-sys.s.b0;
 const stage=Math.max(0,Math.min(3,Math.floor(4*(x.b/4+sys.from+1e-6)/bars))),show=dpShows[sys.hits.straight?'straight':'half'][sys.show],id=(stage>2?show.peak:show.cut)[dpMod(place,16)];
 const on=x.b>=0&&id!=='.'&&!f.quiet&&!dpAnswer(sys,x.b)&&!(x.fill&&x.fill!=='music'&&x.part>=1);
 const crowd=sys.crowd,bar=Math.floor((x.b+1e-6)/4)+sys.from,full=!!crowd&&crowd.full===bar&&(!sys.hits.slow||dpMod(r+1e-6,8)>=4);
 // The path is always the same. The row goes on with every sixteenth and with every hit in between.
 const step=f.fine,at=age=>dpSwingAt(sys,r-age/beat,stage),n=Math.floor(4*r+1e-6);
 return {on,id,stage,n,r,full,beams:crowd?.beams[bar]||1,white:id==='W'?1-ease(clamp(((q-place)*.5*beat-.06)/.2)):0,now:at(step.age),was:at(step.age+step.before),
  go:ease(clamp(step.age/Math.min(dropConfig.half.snap,.7*step.gap))),pulse:lerp(dropConfig.half.glow,1,f.step)}
}
// The end of every four bars and the first hit of a drop belong to the other lights.
const dpAnswer=(sys,b)=>dpMod(dpPace(sys)*(b+4*sys.from),16)>=dropConfig.half.answer-.02;
const dpOpening=(sys,b)=>sys.from===0&&dpPace(sys)*b<.9;
// One colour of the palette for each half of a drop. White is kept for the snare, so a pale colour is skipped.
const dpPale=c=>Math.min(c.r,c.g,c.b)>.45*Math.max(c.r,c.g,c.b);
const dpRowColour=(x,a,b)=>{const q=(x.sys.side+(x.scene.stage>>1))%2?b:a,other=q===a?b:a;return dpPale(q)&&!dpPale(other)?other:q};
const dpHarpOn=x=>!!x?.scene;
// n = place in the row, j = beam of the projector. Null = this beam is dark.
function dpHarpRay(x,n,j){
 const s=x.scene;if(!s.on)return null;
 if(s.full){const q=latticeRay(s.r,100,n,j);return q&&{...q,on:q.on*lerp(s.pulse,1,s.white),white:s.white}}
 // Beam 0 and its mirror image, then the same pair for every further beam of the fan.
 const k=j>>1,fan=dpFan[s.beams-1];if(k>=fan.length)return null;
 // The snare lights everything and gives every beam its mirror image. In between the beams go on and off.
 if(j%2?s.white<.05:s.id!=='W'&&s.stage<3&&!dpGates[x.sys.gate].lit(n,s.n))return null;
 const move=dpMoves[x.sys.motion],at=q=>move.lean(dpRow[n],q.v,q.q,q.a),lean=lerp(at(s.was),at(s.now),s.go)+fan[k];
 return {lean:j%2?-lean:lean,on:j%2?s.white:lerp(s.pulse,1,s.white),white:s.white,wide:1.5-.35*(fan.length-1)}
}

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
  lamps:(g,z,f)=>g==='floor'||g==='outer'?[Math.max(.75*f.clap,.35*(1-f.cut)),1]:[dropConfig.cap*(1-f.cut),0],laser:()=>0},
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

// Half-time riffs. The snare always belongs to the whole rig (dpHalfLevel), a riff only says what happens in between.
// kick, snare = hits of the whole rig, step = every hit including fast ones and bass notes, sn = its number,
// small = the last hit was too close for the whole rig, hat, hn = the same for hats, wob = movement of the bass sound 0..1. Fast things change place, not total brightness.
// z = zone 0..5 from the centre outwards. Six equal parts of the rig, the four zones of the other riffs are not equal.
const dpZone=h=>{const z=Math.floor(Math.abs(h.x)*4);return z<3?z:{back:2,ring:3,floor:4}[h.type]??5};
const dpHalf={
 slam:   {name:'Kick hinten und unten, Snare mit dem ganzen Rig',open:1.5,end:1.4,
  lamps:(g,z,f)=>[g==='back'||g==='floor'?f.kick:0,0],laser:(f,top)=>top?.9*f.snare:.6*f.kick},
 wobble: {name:'der Bass schwingt zwischen innen und außen',needs:['wob'],open:1.2,end:.8,
  lamps:(g,z,f)=>z<3?[.85*f.wob,0]:[.85*f.sound*(1-f.wob),1],laser:(f,top)=>top?.8*f.wob:.6*f.sound*(1-f.wob)},
 gun:    {name:'jeder Schlag springt eine Zone weiter',open:1,end:1.2,
  lamps:(g,z,f)=>[z===f.sn%6?f.step:0,z%2],laser:(f,top,z)=>top===(f.sn%2===0)?.75*f.step:0},
 split:  {name:'Schläge links und rechts im Wechsel',open:.8,end:1,
  lamps:(g,z,f,s)=>[(f.sn%2?1:-1)===s&&(!f.small||z>4)?f.step:0,g==='back'?0:1],laser:(f,top)=>top?.8*f.snare:0},
 hatrun: {name:'Hi-Hats laufen über den Ring, darunter schlägt die Kick',needs:['hats'],open:.8,end:.9,
  lamps:(g,z,f)=>g==='ring'||g==='outer'?[z===[0,2,3,5][f.hn%4]?.5*f.hat:0,1]:[f.kick,0],laser:(f,top)=>top?0:.7*f.kick},
 empty:  {name:'Dunkelheit, nur Kick und Snare reißen sie auf',calm:1,wall:.4,open:.15,end:.4,
  lamps:(g,z,f)=>[g==='floor'?.6*f.kick:0,0],laser:(f,top,z)=>top&&z===f.sn%3?.7*f.step:0},
 beamrun:{name:'Laser spielen den Bass, die Köpfe nur die Snare',calm:1,solo:1,wall:.35,open:.15,end:.3,
  lamps:()=>[0,0],laser:(f,top,z)=>top?(z===f.sn%3?f.step:0):.8*f.snare}
};
const dpAll={...dpRiffs,...dpHalf};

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
// Half-time: one beat of the bar carries a snare that is clearly stronger than everything else there.
// Null when the section is straight, then the usual riffs play. Only measured hits are used.
// force = set by hand: the snare is on 3, however loud the kick clicks on 1.
function dpHalfTime(a,s,force=false){
 const C=dropConfig.half,q=a.hits.snare,from=(a.beats[4*s.b0]??0)-.05,to=(a.beats[4*s.b1]??a.beats.at(-1))-.05,p=a.period,slow=p>C.slow,bars=Math.max(1,s.b1-s.b0);
 const cut=h=>{const i=lowerHit(h?.t||[],from),j=lowerHit(h?.t||[],to),x=[];for(let k=i;k<j;k++)x.push([h.t[k],h.v?.[k]??1]);return x};
 const snare=cut(q),power=[0,0,0,0];
 for(let i=s.b0;i<s.b1;i++)for(let k=0;k<4;k++){const t=a.beats[4*i+k];let v=0;for(const x of snare)if(Math.abs(x[0]-t)<.12*p)v=Math.max(v,x[1]);power[k]+=v/bars}
 const score=slow?[power[1]+power[3],power[0]+power[2]].map(x=>x/2):power,sorted=[...score].sort((x,y)=>y-x);
 const top=force?(slow?0:2):score.indexOf(sorted[0]),level=score[top],onKick=k=>{let n=0;for(let i=s.b0;i<s.b1;i++)if(dpNear(a.hits.sync.t,a.beats[4*i+k],.12*p))n++;return n/bars};
 const lead=!slow&&onKick(top)<.3&&onKick((top+2)%4)>=.5?C.sure:C.lead;
 if(!force&&(sorted[0]<.3||sorted[0]<lead*sorted[1]))return null;
 // Bright synths look like snares. Only a hit on the snare beat is one, other strong hits join the fast ones.
 const close=(list,t,w)=>dpNear(list,t,w),backs=[];for(let i=s.b0;i<s.b1;i++)for(const k of slow?[1-top,3-top]:[top])backs.push(a.beats[4*i+k]);
 const loud=snare.filter(x=>x[1]>=C.strong*level).map(x=>x[0]),hard=loud.filter(t=>close(backs,t,.12*p));
 const kicks=cut(a.hits.sync).map(x=>x[0]).filter(t=>!close(hard,t,.07)),big=[];
 // The whole rig: snares first, then every kick that leaves enough room.
 const room=(t,w)=>big.every(x=>Math.abs(x[0]-t)>=w);
 for(const t of hard)if(room(t,C.space))big.push([t,1]);
 for(const t of kicks)if(room(t,C.space))big.push([t,0]);
 big.sort((x,y)=>x[0]-y[0]);
 const step=[];for(const t of [...loud,...kicks,...cut(a.hits.bass).map(x=>x[0])].sort((x,y)=>x-y))if(!step.length||t-step.at(-1)>.06)step.push(t);
 const hats=cut(a.hats).map(x=>x[0]),grid=slow?4:2;let on=0,depth=0,n=0;
 for(let b=4*s.b0;b<4*s.b1;b++){
  const t=a.beats[b],len=(a.beats[b+1]??t+p)-t;for(let k=0;k<grid;k++)if(close(hats,t+k*len/grid,.1*len))on++;
  if(a.env?.mid){let lo=9,hi=0;for(let i=Math.floor(t*a.env.fps);i<(t+len)*a.env.fps;i++){const v=a.env.mid[i]||0;lo=Math.min(lo,v);hi=Math.max(hi,v)}if(hi>.1){depth+=(hi-lo)/hi;n++}}
 }
 // Moves of the laser row: every hit, and an eighth of the grid where nothing is hit.
 const moves=[...step];for(let b=4*s.b0;b<4*s.b1;b++){const t=a.beats[b],len=(a.beats[b+1]??t+p)-t;for(let k=0;k<grid;k++){const u=t+k*len/grid;if(!close(step,u,.4*len/grid))moves.push(u)}}
 moves.sort((x,y)=>x-y);
 const fine=[...moves];for(let i=1;i<moves.length;i++)if(moves[i]-moves[i-1]>.35*(slow?p/2:p))fine.push((moves[i]+moves[i-1])/2);
 fine.sort((x,y)=>x-y);
 // Beats of the 140 grid with a hit on nearly every sixteenth, counted from the start of the track.
 const rush=[],per=slow?2:1;for(let i=4*s.b0*per;i<4*s.b1*per;i++){const b=Math.floor(i/per),t=a.beats[b],len=((a.beats[b+1]??t+p)-t)/per,u=t+(i-b*per)*len;if(lowerHit(step,u+.9*len)-lowerHit(step,u-.1*len)>=C.rush)rush.push(i)}
 return {half:true,slow,moves,fine,rush,big:big.map(x=>x[0]),bigSnare:big.map(x=>x[1]),step,hats,hatShare:on/(4*bars*grid),wobble:n>2*bars?depth/n:0}
}
// The listening for this genre already knows which bars are in half-time.
// Straight bars of a drop get the same looks, cut to claps on 2 and 4.
function dpHeardRuns(a,s){
 const runs=[];for(let i=s.b0;i<s.b1;i++){const half=!!a.dub.half[i],r=runs.at(-1);if(r&&r.half===half)r.b1=i+1;else runs.push({b0:i,b1:i+1,half})}
 for(let i=0;i<runs.length&&runs.length>1;i++)if(runs[i].b1-runs[i].b0<4){const k=i?i-1:1;runs[k]={...runs[k],b0:Math.min(runs[k].b0,runs[i].b0),b1:Math.max(runs[k].b1,runs[i].b1)};runs.splice(i--,1)}
 return runs.map(r=>({...r,hits:{...dpInstruments(a,r),...dpHalfTime(a,r,true),...(r.half?null:{straight:true})}}))
}
// A section may start in half-time and turn into a straight beat, so every four bars are heard on their own.
function dpHalfRuns(a,s,force=false){
 if(force)return [{b0:s.b0,b1:s.b1,half:true,hits:{...dpInstruments(a,s),...dpHalfTime(a,s,true)}}];
 if(a.dub?.half&&s.lab==='drop'&&a.period<=dropConfig.half.slow)return dpHeardRuns(a,s);
 const runs=[];
 for(let i=s.b0;i<s.b1;i+=4){
  const end=s.b1-i<6?s.b1:i+4,half=!!dpHalfTime(a,{b0:i,b1:end}),r=runs.at(-1);
  if(r&&r.half===half)r.b1=end;else runs.push({b0:i,b1:end,half});
  if(end===s.b1)break
 }
 // Four bars that differ from both sides are a fill, not a change of style.
 for(let i=1;i+1<runs.length;i++)if(runs[i].b1-runs[i].b0<=4){runs[i-1].b1=runs[i+1].b1;runs.splice(i--,2)}
 return runs.map(r=>({...r,hits:{...dpInstruments(a,r),...(r.half?dpHalfTime(a,r):s.lab==='drop'?{...dpHalfTime(a,r,true),straight:true}:null)}}))
}
// What a listener notices, bar by bar: how full it is, what is new, where the drummer plays a fill.
function dpListen(a,s,hero){
 const C=dropConfig,bars=a.context.bars.slice(s.b0,s.b1),n=bars.length,kicks=a.hits.sync.t,drop=s.lab==='drop';
 const full=bars.map(b=>.6*b.hi+.25*b.mid+.15*b.tension),low=Math.min(...full),high=Math.max(...full),wide=clamp((high-low-.03)/.07);
 const lift=full.map((x,i)=>{const pos=n<2?.5:i/(n-1);return liRound(lerp(.3+.5*pos,.8*(x-low)/Math.max(.01,high-low)+.2*pos,wide))});
 const count=(i,k)=>{const b=4*(s.b0+i)+k,t=a.beats[b],e=a.beats[b+1]??t+a.period;return t===undefined?0:lowerHit(kicks,e-.04)-lowerHit(kicks,t-.04)};
 const grid=bars.map((_,i)=>[0,1,2,3].map(k=>count(i,k))),usual=[0,1,2,3].map(k=>{const x=grid.map(g=>g[k]).sort((p,q)=>p-q);return x[x.length>>1]});
 const news=bars.map((b,i)=>{
  if(!i||liRound(b.change)<C.news)return '';const p=bars[i-1];
  return b.hi-p.hi>.07?'neue Höhen':p.hi-b.hi>.07?'es wird dünner':b.lo-p.lo>.12?'der Bass kommt zurück':p.lo-b.lo>.12?'der Bass fällt weg':'ein neuer Klang'
 });
 // First beat of a real fill: more kicks than usual in the second half of the bar.
 const fills=grid.map(g=>{for(const k of [2,3])if(g[k]>usual[k]&&g[k]>1)return k;return -1});
 // Stages: 0 small, 1 heads, 2 with lasers, 3 everything. Lasers and white are held back until the music asks.
 const stage=[],cap=drop?(hero?3:2):1;let now=drop?cap:0,spent=0; // a drop hits with everything, then the hand pulls back
 for(let i=0;i<n;i++){
  if(i&&(i%4===0||news[i])){
   const want=Math.min(cap,drop?(lift[i]>C.stages[1]?3:lift[i]>C.stages[0]?2:1):(lift[i]>.45?1:0)),up=news[i]&&news[i]!=='es wird dünner';
   spent=now===3?spent+1:0;
   now=want>now?(up?want:now+1):want<now?now-1:now;
   if(spent>1&&!up){now=2;spent=0} // a breather, so that the next step up can be felt
   if(drop&&n>=12&&i>=n-4)now=cap
  }
  stage.push(now)
 }
 return {lift,news,fills,stage}
}
function dpPlan(a,plans,seed,genre,variations,feel=''){
 const used={riff:[],fig:[]},opened={riff:new Set(),fig:new Set()},taste=dropConfig.taste[genre]||{};
 const heard=new Map(),pictures=[];let pic=null,part=null;
 // 1 = fresh. The last pictures weigh most.
 const fresh=(kind,id)=>{const i=used[kind].lastIndexOf(id);return i<0?1.6:1-Math.exp(-(used[kind].length-i-1)/2.2)};
 for(const plan of plans){
  const c=plan.c,d=c.direction,drop=plan.role==='drop';if(!d||!drop&&plan.role!=='groove'){pic=null;continue}
  if(plan.part!==part){part=plan.part;opened.riff.clear();opened.fig.clear()}
  if(!heard.has(c.s))heard.set(c.s,{runs:genre==='trap'?dpHalfRuns(a,c.s,feel==='half'&&drop):[{b1:1/0,hits:dpInstruments(a,c.s)}],ear:dpListen(a,c.s,plan.hero||!!plan.drop?.hero)});
  const now=heard.get(c.s),{runs,ear}=now;if(genre==='trap'&&drop&&!now.crowd)now.crowd=dpCrowd(a,c.s,runs);
  const m=(runs.find(r=>c.i<r.b1)||runs.at(-1)).hits;
  const half=m.half?dropConfig.half:null,table=half?dpHalf:dpRiffs;
  if(!drop&&!m.half&&m.kickShare<.5){pic=null;continue} // no beat, no riff
  const into=c.i-c.s.b0,again=variations?.[c.mark]|0,turn=!!pic&&pic.s===c.s&&pic.hits!==m,first=!pic||pic.s!==c.s,age=first?0:into-pic.from;
  // A person changes the picture when something new is heard, otherwise at the end of a long phrase.
  if(first||again||turn||age>=4&&ear.news[into]||age>=(dpAll[pic.riff].solo?4:(half||dropConfig).picture*(drop?1:2))){
   const rng=liRandom(seed,'drop-picture',c.i,again),last=drop&&c.s.b1-c.i<=(half||dropConfig).picture&&!first,heat=plan.mood.heat;
   const own=pictures.filter(p=>p.s===c.s);
   const pick=(kind,table,weight)=>{
    const seen=opened[kind].size<Object.keys(table).length-3?opened[kind]:new Set(),open=first&&drop;
    const id=liPick(rng,Object.entries(table).map(([id,x])=>[id,(taste[kind]?.[id]??1)*(fresh(kind,id)**2)*(open&&seen.has(id)?.02:1)*weight(id,x)]));
    used[kind].push(id);if(open)opened[kind].add(id);return id
   };
   // Without news only one thing changes at a time.
   const keep=first||again||turn||ear.news[into]||dpAll[pic.riff].solo?'':rng()<.5?'fig':'riff';
   const riff=keep==='riff'?pic.riff:pick('riff',table,(id,x)=>{
    if(x.needs?.includes('wob')&&m.wobble<half.wobble||x.needs?.includes('hats')&&m.hatShare<half.hats)return 0;
    if(x.needs?.includes('clap')&&m.clapShare<dropConfig.clap||x.needs?.includes('off')&&m.offShare<dropConfig.offbeat||id===pic?.riff)return 0;
    if(!drop)return x.solo||id==='empty'||id==='stab'||id==='beams'?0:id==='wave'||id==='invert'?1.4:1;
    if(x.solo&&(!first&&own.some(p=>dpAll[p.riff].solo)))return 0;
    // After a sparse picture comes a full one, and the other way round. New sounds want a full one.
    const before=pic&&!first?dpAll[pic.riff].calm:null;
    return (first?x.open*(plan.hero&&x.calm?.35:1):last?x.end:1)*(before===null?1:before?(x.calm?.15:1.3):(x.calm?1.5:.8))*
     (!half&&m.kickShare<.5&&!x.calm?.5:1)*(x.calm?1.25-.5*heat:1)*(ear.stage[into]>1&&!first&&(x.calm||x.all)?.12:1)
   });
   const fig=keep==='fig'?pic.fig:pick('fig',dpFigures,id=>(riff==='laser'&&['sun','tent'].includes(id)?1.4:1)*(id===pic?.fig?0:own.some(p=>p.fig===id)?.05:1));
   // The open and the return of a long drop share their figure, so the song keeps a face.
   const home=!keep&&last&&own.length>1&&rng()<.55?own[0].fig:null;
   const move=liPick(rng,Object.entries(dropConfig.moves[genre]||dropConfig.moves.edm).map(([k,w])=>[k,w*(k==='glide'?(drop?1:2)*(dpAll[riff].calm?1.6:1):1)]));
   pic={s:c.s,from:into,riff,fig:home&&home!==pic?.fig?home:fig,flip:rng()<.5?-1:1,offset:Math.floor(rng()*4),move,
    pace:move==='hold'?16:move==='glide'?liPick(rng,[[4,.4+heat],[8,1]]):liPick(rng,[[4,1.2],[2,drop?.8+heat:.2],[8,genre==='house'?1:.4]]),
    mono:rng()<.6,rest:liPick(rng,[['outer',1],['floor',1],['ring',.8]]),end:liPick(rng,Object.entries(dropConfig.ends)),late:rng()*dropConfig.hand,
    hits:m,ear,drop,crowd:now.crowd,at:c.i,early:clamp(dropConfig.early/a.period,.5,.9)};
   // Quick cuts on kick and snare. A track counted at 70 BPM has half as many beats.
   if(half){if(move==='snap')pic.pace=liPick(rng,[[2,1.2+heat],[4,.8]]);if(m.slow)pic.pace/=2;pic.end=liPick(rng,Object.entries(half.ends))}
   if(genre==='trap'&&drop){ // two laser moves per picture, two bars each
    const own=liRandom(seed,'laser-race',c.i,again),last=pictures.at(-1)?.race?.[1],draw=not=>liPick(own,Object.keys(dpRaces).map(id=>[id,id===not?0:1]));
    const one=draw(last);pic.race=[one,draw(one)];
    if(half){
     // One movement, one way of switching and one cut for the whole drop. The next drop gets others, another song another order.
     const song=Math.round(100*a.beats.at(-1)),mix=(list,name)=>{const g=liRandom(seed,name,song);return list.map(id=>[g(),id]).sort((x,y)=>x[0]-y[0]).map(x=>x[1])},at=(L,q)=>L[q%L.length];
     const drops=[...new Set(pictures.filter(p=>p.show).map(p=>p.s))],nth=drops.includes(c.s)?drops.indexOf(c.s):drops.length;
     pic.motion=at(mix(Object.keys(dpMoves),'motion'),nth+again);
     pic.show=at(mix(Object.keys(dpShows[m.straight?'straight':'half']),'cuts'),nth+again);
     pic.gate=at(mix(Object.keys(dpGates),'gate'),nth+again);pic.side=nth%2;pic.accent=nth%2?'ring':'back'
    }
   }
   if(home)used.fig[used.fig.length-1]=pic.fig;
   pictures.push(pic)
  }
  pic.to=into+c.end-c.i;
  d.sys=pic;d.dev=into-pic.from>=4?1:0;
  const st=ear.stage[into],was=into?ear.stage[into-1]:st;
  const riff=dpAll[pic.riff];
  d.sysWhy=(pic.from===into?'Neues Bild: ':'Bild bleibt: ')+dpFigures[pic.fig].name+', '+riff.name+'.'+(ear.news[into]?' Gehört: '+ear.news[into]+'.':'')+
   (!drop?(st>was?' Eine Gruppe mehr.':' Laser bleiben für den Drop.'):riff.all||riff.solo?'':pic.show?'':first?' Erster Schlag mit vollem Rig.':st<2?' Laser gehen in Reserve.':was<2?' Die Laser kommen zurück.':st>was?' Volles Rig.':'')+
   (pic.race&&pic.from===into?' Laser: '+(pic.show?dpMoves[pic.motion].name+', die Strahlen '+dpGates[pic.gate].name+', im ganzen Drop. Schnitt: '+dpShows[pic.hits.straight?'straight':'half'][pic.show].name+'. Tempo: '+10*(pic.crowd?.beams[into]||1)+' Strahlen':pic.race.map(id=>dpRaces[id].name).join(', dann '))+'.':'')+
   (ear.fills.slice(into,into+c.end-c.i).some(x=>x>=0)?' Der Kick-Fill läuft über das Rig.':'')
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
 if(sys.hits.half)return dpHalfHits(a,sys,flow,t,start);
 const calm=dpRiffs[sys.riff].calm;
 const p=a.period,shape=(age,len)=>age<len?1-ease(clamp((age/len-.25)/.75)):0;
 const kicks=a.hits.sync.t,i=lowerHit(kicks,t+1e-4)-1,at=kicks[i]??t,age=t-at,b=dpBeat(a,at)-start;
 const gap=Math.min(flow.gap||p,1.5*p),n=Math.max(0,Math.round(b)),kick=age<1.5*p?Math.max(shape(age,Math.min(.24,.62*gap)),calm?0:dropConfig.tail*(1-clamp(age/(1.5*p)))):0;
 return {kick,clap:shape(dpHit(sys.hits.clap,t),Math.min(.3,.7*p)),off:shape(dpHit(sys.hits.off,t),Math.min(.17,.4*p)),
  gap:at-(kicks[i-1]??-9),v:.85+.15*(a.hits.sync.v?.[i]??1),
  cut:age<p?1-ease(clamp((age/p-.16)/.3)):0,long:age<2.5*p&&n%4===0?Math.exp(-age/(1.1*p)):0,
  n,bar:Math.floor(n/4),age,seq:flow.seq,run:!!flow.run,quiet:age>1.6*p}
}
// The same moment in a half-time drop. Levels come from measured hits and from the envelope of the synths.
function dpHalfHits(a,sys,flow,t,start){
 const m=sys.hits,p=m.slow?a.period/2:a.period,shape=(age,len)=>age<len?1-ease(clamp((age/len-.3)/.7)):0;
 const at=list=>{const i=lowerHit(list,t+1e-4)-1;return {i:Math.max(0,i),age:i<0?1e6:t-list[i],gap:(list[i+1]??1e6)-(list[i]??t),before:i>0?list[i]-list[i-1]:0}};
 const big=at(m.big),step=at(m.step),hat=at(m.hats),near=q=>q.age>9?{age:0,gap:9,before:0}:q,snare=big.age<1e6&&m.bigSnare[big.i],hit=shape(big.age,Math.min(snare?.34:.26,.8*big.gap));
 let wob=0,sound=0;
 if(a.env?.mid){
  const e=a.env,v=i=>((e.mid[i-1]||0)+(e.mid[i]||0)+(e.mid[i+1]||0))/3,c=Math.floor(t*e.fps),w=Math.round(p*e.fps);let lo=9,hi=0;
  for(let i=c-w;i<=c+w;i++){const x=v(i);lo=Math.min(lo,x);hi=Math.max(hi,x)}
  sound=clamp(hi*4);const u=t*e.fps-c;wob=hi-lo>.04?sound*clamp((lerp(v(c),v(c+1),u)-lo)/(hi-lo)):0
 }
 const n=Math.max(0,Math.floor(dpBeat(a,t)-start)),age=Math.min(big.age,step.age);
 const ahead=m.bigSnare[big.i+(big.age<1e6?1:0)]?m.big[big.i+(big.age<1e6?1:0)]-t:9;
 return {half:true,move:near(at(m.moves)),fine:near(at(m.fine)),toSnare:ahead/p,kick:snare?0:hit,snare:snare?hit:0,step:shape(step.age,Math.min(.24,.95*step.gap)),sn:step.i,small:step.age<big.age-.03,hat:shape(hat.age,Math.min(.16,.95*hat.gap)),hn:hat.i,
  wob,sound,clap:0,off:0,v:1,n,bar:Math.floor(n/4),age,gap:0,seq:step.i,run:!!flow.run,quiet:age>2.4*p&&sound<.3}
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
// Position inside the figure. snap: stand, then move before the hit. glide: always on the way. hold: one long picture.
function dpWay(sys,b,dev,late=0){
 if(sys.move!=='glide'){const k=dpStep(sys,b,dev&&sys.move!=='hold');return [k,k,0]}
 const n=dpFigures[sys.fig].steps.length,x=b/sys.pace-late,k=Math.floor(x),at=q=>((q*sys.flip+sys.offset)%n+n)%n;
 return [at(k),at(k+1),ease(clamp(x-k))]
}
function dpPose(h,sys,b,dev){
 // Lamps further out follow a little later. No lamp hangs exactly like its neighbour.
 const [i,j,u]=dpWay(sys,b,dev,.18*Math.abs(h.x)),q=dpPoses(h,sys.fig),w=k=>dropConfig.trim*Math.sin(h.i*12.9+h.type.length*7.3+k);
 return [lerp(q[i][0],q[j][0],u)+w(0),lerp(q[i][1],q[j][1],u)+w(2)]
}
// One call per frame. Null hands the moment back to the free direction.
function dpFrame(dir,t){
 const d=dir?.c?.direction,p=dir?.flow,sys=d?.sys;
 if(dropStyle!=='system'||!sys||!p||p.hold||dir.soft||dir.pr?.scene||dir.bridge?.pre||project?.focusDrop===false||project?.rig===false)return null;
 const start=4*(sys.s.b0+sys.from),b=dpBeat(A,t)-start,e=sys.ear,bar=clamp(Math.floor(b/4)+sys.from,0,e.stage.length-1),part=b+4*(sys.from-bar);
 const f=dpHits(A,sys,p,t,start),lift=lerp(e.lift[bar],e.lift[Math.min(bar+1,e.lift.length-1)],ease(clamp(part-3)));
 // The fill of the drummer comes first. Otherwise a picture may be closed by hand.
 const heardFill=e.fills[bar]>=0&&part>=e.fills[bar]-.05,close=!heardFill&&sys.drop&&part>=2&&bar===sys.to-1&&bar+1<e.stage.length;
 // New sound: one flash of the whole rig, pressed by hand.
 // Half-time counts the flashes of the whole rig, so there it needs a real hit to go with.
 const flash=bar&&e.news[bar]&&e.news[bar]!=='es wird dünner'&&(!f.half||dpNear(sys.hits.big,A.beats[4*(sys.s.b0+bar)],.15*A.period))?(t-A.beats[4*(sys.s.b0+bar)]-sys.late)/(dropConfig.flash*A.period):-1;
 // The first bars of a drop are played with the master fully up, then it is ridden.
 const push=sys.drop?1-ease(clamp((bar+part/4-2)/3)):0;
 const x={sys,dev:d.dev,b,f,push,stage:e.stage[bar],fill:heardFill?'music':close?sys.end:'',part:part-2,
  flash:flash>=0&&flash<1?(1-flash)**2:0,ride:(sys.drop?1:dropConfig.groove)*(1+.2*push-dropConfig.ride+dropConfig.ride*Math.max(push,.35*lift+.65*e.stage[bar]/(sys.drop?3:1)))};
 x.scene=sys.show&&f.half&&FX.strobe?dpScene(x):null;return x
}
// Half-time: the riff plays between the snares, fast kicks and fills run through the zones.
function dpHalfLevel(h,x,riff,s){
 const {sys,f,stage}=x,z=dpZone(h);
 // While the laser row plays, the heads stay dark. Only one group marks every second snare.
 if(dpHarpOn(x)&&!dpAnswer(sys,x.b)&&!dpOpening(sys,x.b))return [h.type===sys.accent&&Math.floor(dpPace(sys)*(x.b+4*sys.from)/4+1e-6)%2?.55*f.snare:0,2];
 const spare=stage<2&&h.type===sys.rest||stage<1&&h.type==='outer';
 let [level,colour]=!riff.calm&&(f.run||x.fill==='music')?dpHalf.gun.lamps(h.type,z,f,s):riff.lamps(h.type,z,f,s);
 if(!riff.calm)level=Math.max(level,dropConfig.half.rest,.8*x.push*f.kick); // first bars: the kick has everybody
 if(spare)level*=.5;
 const snare=f.snare*(riff.solo?.45:spare?.5:1);
 // White is kept for the snare when the music is full.
 if(snare>level){level=snare;colour=stage>2&&h.type!=='floor'?2:1}
 return [level,colour===1&&sys.mono&&stage<2?0:colour]
}
function dpLevel(h,d,x){
 const {sys,f,stage}=x,riff=dpAll[sys.riff],s=h.o.x<0?-1:1,z=Math.min(3,Math.floor(Math.abs(h.x)*4)),e=d.c.edited;
 let level,colour;
 if(f.half)[level,colour]=dpHalfLevel(h,x,riff,s);
 else if(f.run||x.fill==='music'){ // fast kicks and fills run through the zones in every riff
  const k=((f.seq-(sys.flip>0?z:3-z))%4+4)%4;level=k===0?f.kick:k===1?.25*f.kick:0;colour=z%2
 }else{
  if(riff.all){level=f.kick*(h.type==='outer'?.7:1);colour=h.type==='back'||h.type==='outer'?0:1}
  else [level,colour]=riff.lamps(h.type,z,f,s);
  if(!riff.calm)level=Math.max(level,dropConfig.rest);
  // Impact: the whole rig carries the kick of the first bars, later only as much as the stage allows.
  if(!riff.solo&&!riff.calm)level=Math.max(level,f.kick*Math.max(.75*x.push,stage>2?.5:stage>1?.35:sys.drop?.2:0));
  // Not every group is needed all the time.
  if(!riff.solo&&(stage<2&&h.type===sys.rest||stage<1&&h.type==='outer'))level*=.5;
  level*=dropConfig.beat[f.n%4]*f.v;
  if(colour===1&&sys.mono&&stage<(sys.drop?2:1))colour=0
 }
 // After a pause in the beat the first kick belongs to everybody.
 if(!f.half&&f.gap>1.9*A.period&&f.age<.4*A.period){level=Math.max(level,1.1*f.kick);colour=0}
 if(x.fill&&x.fill!=='music'&&!f.quiet){
  const e8=Math.floor(x.part*2),u=x.part*2-e8,pulse=1-ease(clamp((u-.25)/.6));
  if(x.fill==='run'){level=(sys.flip>0?z:3-z)===e8?pulse:0;colour=1}
  else if(x.fill==='dark'){if(x.part>=1)level=0}
  else if(x.part>=1){level=pulse;colour=2}
 }
 // No kick: the figure stands in the haze and breathes.
 if(f.quiet)level=Math.max(level,(h.type===sys.rest?.12:.3)+.08*Math.sin(TAU*(x.b/8+.3*Math.abs(h.x))));
 level*=x.ride*(1+.05*Math.sin(h.i*5.1+h.type.length)); // lamps age differently
 if(!FX.strobe)level=lerp(riff.solo?.25:.55,level,.15);
 else if(x.flash&&(!dpHarpOn(x)||dpAnswer(sys,x.b))){level=Math.max(level,1.1*x.flash);if(x.flash>.35)colour=2}
 if(d.accent?.kind==='cut')level=0;
 if(d.bridge?.hit&&(!dpHarpOn(x)||dpOpening(sys,x.b)))level=Math.max(level,1.18*d.bridge.hit);
 if(e.section===undefined)h.C=colour===2?2:colour;
 return clamp(level,0,1.18)
}
function dpLaserRay(x,ray,em,j,top){
 const list=dpFigures[x.sys.fig].steps,[a,b,u]=dpWay(x.sys,x.b,x.dev),v=lerp(list[a],list[b],u),s=em.p.x<0?-1:1,z=top?(Math.abs(em.p.x)>9?2:Math.abs(em.p.x)>4?1:0):1;
 const q=dpLasers[dpFigures[x.sys.fig].laser]({x:em.p.x/11.4,s,k:j/4-1,j,top},v);
 if(!Array.isArray(q)){const dx=q.at[0]-em.p.x,dy=q.at[1]-em.p.y,dz=q.at[2]-em.p.z;ray.yaw=Math.atan2(dx,dz);ray.el=Math.atan2(dy,Math.hypot(dx,dz))}
 else [ray.yaw,ray.el]=q;
 if(dpHarpOn(x))return 0; // the row plays alone
 const f=x.f,riff=dpAll[x.sys.riff],race=FX.strobe&&x.sys.race;let lit=1;
 if(race){
  const far=Math.abs(em.p.x),row=far<(top?4:7)?0:far<(top?9:10)?1:2; // emitters of a row, counted from the centre
  const bars=Math.floor(x.b/(x.sys.hits.slow?4:8)+1e-6),r=dpRaces[race[((bars%2)+2)%2]].ray({x:em.p.x/11.4,n:s<0?2-row:3+row,s,k:j/4-1,j,top},dpRaceBeat(x.sys,f,x.b));
  [ray.yaw,ray.el,lit]=r;
  // Few beams, so that each movement can be read: every second beam, and two pairs of emitters unless the light runs along the row.
  const move=race[((bars%2)+2)%2],pairs=x.stage<2&&!riff.solo?1:2;
  if(j%2)return 0;
  const sparse=f.half&&riff.calm&&!riff.solo; // here every hit picks the next pair
  if(sparse)lit=1;else if(row>=pairs&&move!=='chase')lit=0;
  if(f.half){
   // One row plays at a time. It races, goes dark for a moment and opens completely with the snare.
   const C=dropConfig.half,rest=x.stage<2&&!riff.solo,mine=top===((((bars%2)+2)%2===0)===(x.sys.flip>0));
   if(x.fill&&x.fill!=='music'&&x.part>=1||f.toSnare<C.gap||!mine)return 0;
   const alive=sparse?(row===f.sn%pairs?lerp(.4,1,f.step):0):Math.max(f.sound,1-ease(clamp(f.age/A.period-1)));
   return Math.max(f.snare*(rest?C.laser[1]:1),lit*alive*lerp(C.laser[0],1,f.step)*(rest?C.laser[1]:1))
  }
 }
 if(x.stage<2&&!riff.solo||x.fill==='run'||x.fill&&x.fill!=='music'&&x.part>=1)return 0;
 if(!f.half&&(f.run||x.fill==='music'))return riff.laser===dpRiffs.beams.laser?0:top===(f.seq%2===0)?.6*f.kick:0;
 return FX.strobe?Math.max(lit*riff.laser(f,top,z),top&&riff.laser!==dpRiffs.beams.laser?.8*x.flash:0):riff.solo&&top?.5:0
}

let dropStyle='system';
function bindDrops(){
 const box=$('dropStyle');dropStyle=readLocal('ms-drop','system')==='free'?'free':'system';box.value=dropStyle;
 $('dropFeel').onchange=()=>{if(!project||isIdle)return;project.feel=$('dropFeel').value;suggest(A);stash();if(studioVisible())fillStudio();toast(project.feel==='half'?'Alle Drops laufen im Halftime-Gefühl. Gilt für Trap/Dubstep.':'Halftime wird wieder erkannt')};
 box.onchange=()=>{dropStyle=box.value;writeLocal('ms-drop',dropStyle);toast(dropStyle==='system'?'Groove und Drop folgen einem festen System':'Groove und Drop laufen frei wie in 2.0.0.5')}
}
