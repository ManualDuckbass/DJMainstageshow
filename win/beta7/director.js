// Connects the planned looks (engine.js) with the rig. One offline pass, no frame state.
function buildDirection(a,p,g){
 const cues=a.phrases,ctx=a.context;
 for(const c of cues){c.direction=null;c.mark=String(Math.round(c.t*1000))}
 if(!ctx||!a.hits?.sync||p.director===false||showStyle==='original')return;
 const marks=ctx.marks.filter(m=>!p.contextMuted?.[m.kind+'-'+Math.round(m.t*100)]),times=marks.map(m=>m.t);
 // Runs of fast kicks, joined when only a short breath lies between them.
 a.runs=[];
 for(const b of a.rhythm?.bursts||[])if(b.count>=4){
  const last=a.runs.at(-1);
  if(last&&b.start-last.end<2*a.period)last.end=b.stop;else a.runs.push({at:b.start,end:b.stop})
 }
 a.runStarts=a.runs.map(r=>r.at-a.period);
 const near=cues.map(c=>marks.slice(lowerHit(times,c.t-.025),lowerHit(times,barTime(a,c.end)-.025)));
 const motifs=new Map();
 cues.forEach((c,i)=>{const m=near[i].find(m=>m.kind.startsWith('Motiv '));if(m)motifs.set(c,m.kind.slice(6))});
 // The first occurrence carries no mark of its own. "M9" was first heard in bar 9.
 for(const id of new Set(motifs.values())){const c=a.bars[+id.slice(1)-1];if(c&&!motifs.has(c))motifs.set(c,id)}
 const theme=$('theme').value,plans=liPlan(a,{seed:p.seed,genre,motifs,images:g.images,variations:p.dirVariations,
   tidy:p.focusDrop!==false,fixed:theme!=='song',stay:$('cchg').value==='stay'});
 for(const plan of plans){
  const c=plan.c,b=ctx.bars.slice(c.i,c.end),nearby=near[c.idx],lab=c.s.lab;
  const contains=k=>nearby.some(m=>m.kind.startsWith(k)),main=lab==='drop',open=main&&!c.step;
  const d=c.direction={plan,look:plan.look,lab,main,open,vocal:lab==='vocal',tension:plan.mood.tension,
   fast:contains('Schnelle Folge')||b.some(x=>x.kick>4),blend:plan.blend||contains('Mixübergang'),
   rising:lab==='build',peak:open&&plan.hero,motif:plan.motif,
   chops:nearby.filter(m=>m.kind==='Vocal-Chops').map(m=>m.t),
   start:c.t,end:barTime(a,c.end),at:open?(c.s.bridge?.at??c.t):c.t,quiet:false,why:liExplain(plan)};
  plan.blend=d.blend;
  if(open){
   // A real gap in the bass right before the drop. The rear row can turn in the dark.
   const n=lowerHit(a.hits.sync.t,d.at-.045),gap=d.at-(a.hits.sync.t[n-1]??d.at),lo=a.env.low;
   const from=Math.max(0,Math.floor((d.at-.48)*a.env.fps)),to=Math.floor((d.at-.05)*a.env.fps);
   let energy=0;for(let i=from;i<to;i++)energy+=lo[i]||0;
   d.quiet=gap>1.45*a.period&&energy/Math.max(1,to-from)<.15
  }
 }
 liEffects(plans,p.seed,genre,x=>x.c.direction.at);
 for(const c of cues){
  const next=cues[c.idx+1]?.direction;
  if(next?.open){c.direction.next=next;c.direction.prep=next.quiet?Math.min(1.05,2.4*a.period):0}
 }
}
// Wash from the old key into the new one: distant keys and hues take longer.
function directFade(c,d,prev,house){
 if(!prev)return .6;
 const gap=liShareHue(prev.palette,d.palette),key=liKeyDistance(A.phrases[c.idx-1].s.key,c.s.key);
 if(d.blend)return clamp(1.6+.2*key+2*gap,1.6,3);
 if(d.open)return house?.5:0;
 return d.main?(house?.7:.25):clamp(.7+.09*key+1.6*gap,.7,2.2)
}
function scoreDirection(c,z,fixed){
 const d=c.direction;if(!d)return;
 const {plan,look:l}=d,prev=A.phrases[c.idx-1]?.direction,heat=plan.mood.heat,house=genre==='house';
 const base=[z.a,z.b];
 [z.a,z.b]=liPalette(l.hue,...base);
 // A blend of two songs starts with one colour from each.
 if(d.blend&&prev?.palette&&!fixed)z.a=prev.palette[0];
 d.palette=[z.a,z.b];
 d.width=d.main?clamp(.62+.5*Math.abs(l.W),.62,1):.75;
 z.level=Math.round(d.main?lerp(84,100,plan.budget):d.vocal?64:lerp(56,96,heat));
 z.wall=Math.round((d.main?lerp(72,96,plan.budget):d.vocal?70:lerp(56,92,heat))*l.wall);
 z.zoom=Math.round(100*l.zoom);
 z.led=l.led;z.ring=String(d.rising?2:d.vocal?0:l.ring);z.fx=plan.fx;z.move='score';
 z.mini=d.main&&!house&&!plan.fx&&(d.fast||heat>.72)&&l.timing!=='breathe';
 z.fade=directFade(c,d,prev,house);
 if(d.main){
  z.section={cross:'cross',scissor:'cross',cascade:'cross',wings:'sweep',wave:'sweep',sweep:'sweep',drift:'sweep',crown:'wheel',valley:'wheel',columns:'wheel'}[l.fam]||'open';
  z.laser='auto';z.laserGain=Math.round(100*l.beam*(plan.hero?1:.92))
 }else{
  z.section=d.vocal?'solo':d.next?'focus':d.rising?'rise':c.key==='solo'?'veil':c.key;
  z.laser=d.rising?'auto':l.air;z.laserGain=d.vocal?0:60;
  // Four run-ups take turns, so two drops in a row never share one.
  if(d.next)z.led=['tunnel','warp','spiral','rays'][(liSeed(project.seed,'run-up')+A.drops.findIndex(x=>x.bar===c.end))%4]
 }
}
// 0..1: how much a fast kick run owns the movement. The heads settle one beat ahead of it.
function directRun(t){
 const r=A.runs?.[lowerHit(A.runStarts,t+.0001)-1];if(!r)return 0;
 return Math.min(ease(clamp((t-r.at)/A.period+1)),1-ease(clamp((t-r.end)/(1.5*A.period))))
}
// Position of the show clock in beats. Continuous across phrases and safe to seek.
const directBeat=dir=>4*dir.c.i+dir.local*(dir.pr?.rate??100)*.01*SPEED;
function directFrame(dir,t,geometry){
 const d=dir?.c.direction;
 if(!d||dir.soft||!dir.pr||dir.pr.scene||dark)return;
 const own=dir.c.edited,l=d.look,beat=directBeat(dir);
 const u=clamp((t-d.at)/Math.max(.001,d.end-d.at));
 dir.accent=FX.strobe?liAccentAt(d.plan,t):null;
 if(!('level' in own))dir.gain*=liArc(l.arc,u);
 if(own.laser&&own.laser!=='auto'&&FX.laser){dir.l=own.laser;dir.lv=own.laser==='off'?0:dir.pr.laserGain*.008}
 if(d.vocal&&!('laser' in own)){dir.l='off';dir.lv=0}
 if(d.vocal&&!('wall' in own))for(const hit of d.chops){
   const v=(t-hit)/.36;if(v>=0&&v<1)dir.wall*=1+.21*Math.sin(Math.PI*v)
 }
 const x=dir.accent;
 if(x){
  if(x.kind==='bump'&&!('wall' in own))dir.wall*=1+.45*x.amp;
  if(x.kind==='blind')dir.flare=.5*x.amp;
  if(x.kind==='cut'){dir.lv=0;if(!('wall' in own))dir.wall*=.14}
 }
 // Lasers share the look: same clock, own bank of projectors, own shape.
 if(geometry?.rays&&d.main&&!own.laser){
  const phase=beat/l.cycle+l.turn;
  geometry.opening=.5+.5*liWave(l.shape,phase);
  geometry.pan=clamp((l.Aw+l.As)*3)*liWave(l.shape,phase+.25);
  geometry.tilt=clamp(l.At*4)*liWave('sine',phase+.1);
  geometry.cue={l,flow:dir.flow,beat}
 }
 if(d.prep&&project.rig!==false&&t>d.next.at-d.prep&&t<d.next.at){
   const v=ease(clamp((t-d.next.at+d.prep)/d.prep));
   dir.prepare=v;
   if(!('wall' in own))dir.wall*=1-.8*v;
   if(!('level' in own))dir.gain*=1-.68*v;
   if(!('laser' in own))dir.lv*=1-v;
 }
}
// Called per projector after dropRay. Changes shape and choice, never the measured kick times.
function directRay(cue,lp,ray,on,pair,sx,kk,top){
 const {l,flow}=cue,sway=.05*Math.sin(TAU*cue.beat/l.cycle+pair);
 ray.el+=l.twist*kk+l.lift+sway*(top?1:.6);
 if(lp!=='music'||!flow?.active)return on;
 const bank=liLaserBanks[l.bank].on[pair];
 const mine=sx===flow.side,both=l.rule==='both'&&!flow.run,relay=l.rule==='relay'&&!flow.run&&(flow.seq+pair)%2===0;
 return bank*flow.amp*(l.rule==='relay'&&!flow.run?+relay:mine||both||flow.breakIn?1:0)
}
function directAxes(h,dir,t){
 const d=dir?.c.direction;
 if(!d||dir.pr?.scene||project?.rig===false||dir.c.edited.move||dir.c.edited.section||dir.flow?.hold)return;
 const l=d.look,beat=directBeat(dir),b=dir.bridge,tidy=project.focusDrop!==false;
 // The singer keeps the two ring spots.
 if(d.vocal&&h.type==='ring'&&Math.abs(h.x)>.9)return;
 const u=b?.pre?b.tight:d.rising?dir.u:0,tight=d.rising?.75*u:.5*(b?.coil||0);
 let [P,T]=liPose(l,h,beat,tight,tidy&&d.main,dir.u);
 const run=dir.soft||b?.pre?0:directRun(t);
 if(run){const q=liPose(l,h,liRunBeat(beat,l.cycle,A.period<.4?4:2),tight,tidy&&d.main,dir.u);P=lerp(P,q[0],run);T=lerp(T,q[1],run)}
 // Travel from the previous picture into this one. Both keep moving while they cross.
 const prev=A.phrases[dir.c.idx-1],from=prev?.direction,glide=d.plan.glide,since=(t-d.at)/A.period;
 if(from&&glide&&since<glide&&!prev.edited.move&&!prev.edited.section&&!prev.program.scene){
  // At the drop the rear row already waits in position, the front opens on the kick.
  const w=since<0?0:ease(clamp(since/glide)),q=liPose(from.look,h,beat,from.rising?.75:0,tidy&&from.main,1);
  if(!(d.open&&h.type==='back')){P=lerp(q[0],P,w);T=lerp(q[1],T,w)}
 }
 const next=A.phrases[dir.c.idx+1],waits=d.next?.look&&h.type==='back'&&!next.edited.move&&!next.edited.section&&!next.program.scene;
 if(waits){
  const goal=()=>liPose(d.next.look,h,4*next.i,0,tidy,0);
  if(dir.prepare){
   h.ready=clamp(dir.prepare*3);
   const w=ease(clamp((dir.prepare-.27)/.6)),q=goal();P=lerp(P,q[0],w);T=lerp(T,q[1],w)
  }else if(h.ready){const w=ease(clamp(h.ready*1.4-.4)),q=goal();P=lerp(P,q[0],w);T=lerp(T,q[1],w)}
 }
 const mine=b?.pre?(b.hold?0:h.ready?1:1-.45*b.mix):1;
 h.P=lerp(h.P,P,mine);h.T=lerp(h.T,T,mine);
 if(l.gobo&&!d.main)h.G=Math.max(h.G,l.gobo);
 if(dir.accent?.kind==='pinch')h.Z*=1-.5*dir.accent.amp;
 if(b?.pre||d.rising)return;
 const rear=h.type==='back'||h.type==='outer',odd=(h.rank??0)%2;
 if(dir.soft)return;
 h.C=l.paint==='mono'?0:l.paint==='pairs'?+(!!odd!==rear):+(rear!==(l.paint==='swap'));
 h.I=d.main?.74+.26*S.kick:(dir.key==='walk'?.68:.6)+.1*S.snare+.1*Math.sin(TAU*beat/16+h.f*3)*l.At*4
}
// Yoke drive. Knows the speed of its target, so a curve is followed without lag, and
// limits the change of acceleration, so a move starts and lands softly like a belt drive.
function directMotor(h,dt,init){
 const goal=[clamp(h.P,-Math.PI*1.5,Math.PI*1.5),clamp(h.T,-2.36,2.36)],m=h.drive??=[{},{}];
 if(init){m.forEach((a,i)=>Object.assign(a,{x:goal[i],v:0,a:0,g:goal[i],f:0,r:0}));h.cp=goal[0];h.ct=goal[1];h.vp=h.vt=0;return}
 if(!(dt>0))return;
 const fast=h.snap,top=fast?6.6:genre==='techno'?5.15:4.15,pull=fast?58:genre==='house'?20:34;
 const n=Math.max(1,Math.ceil(dt*240)),step=dt/n;
 m.forEach((a,i)=>{
  const max=i?top*.83:top,acc=i?pull*.83:pull,jerk=acc*(fast?45:16);
  // The classic drive may have moved this head in the meantime.
  const x=i?h.ct:h.cp;if(a.x!==x){a.x=x;a.v=(i?h.vt:h.vp)||0;a.a=0;a.f=a.r=0;a.g=goal[i]}
  const rate=(goal[i]-a.g)/dt,from=a.g;a.g=goal[i];
  // A jump in the target is not a speed. Only a steady rate the yoke could reach is fed forward.
  const lead=Math.abs(rate)<max&&Math.abs(rate-a.r)<12*dt?rate:0;a.r=rate;
  for(let j=1;j<=n;j++){
   a.f+=(lead-a.f)*(1-Math.exp(-step*22));
   const aim=lead?from+(goal[i]-from)*j/n:goal[i],d=aim-a.x;
   const brake=Math.sqrt(1.05*acc*Math.abs(d)),want=clamp(a.f+clamp(d*(fast?12:9),-brake,brake),-max,max);
   const push=clamp((want-a.v)*(fast?60:38),-acc,acc);
   a.a+=clamp(push-a.a,-jerk*step,jerk*step);
   a.v=clamp(a.v+a.a*step,-max,max);a.x+=a.v*step
  }
 });
 h.cp=m[0].x;h.ct=m[1].x;h.vp=m[0].v;h.vt=m[1].v
}
function directorLevels(h,d,level){
 const v=d?.c.direction;
 if(!v||d.pr?.scene||d.c.edited.move||d.c.edited.section||d.flow?.hold)return level;
 const l=v.look,x=d.accent,spot=v.vocal&&h.type==='ring'&&Math.abs(h.x)>.9;
 let duty=spot?1:l.duty[h.type];
 if(v.vocal&&h.type==='back')duty*=.5;
 const beat=directBeat(d),fast=d.flow?.run||d.roll?.hot;
 let mask=spot?1:liTiming(l,h,beat,d.u,d.soft||!FX.strobe);
 // Fast kick runs already choose the side. The phrase pattern then only tints them.
 if(fast)mask=lerp(1,mask,.4);
 // The first hit belongs to everybody, the roles settle within four beats.
 if(v.open){const w=ease(clamp((d.local-1)/3));duty=lerp(Math.max(duty,v.plan.hero?1:.62),duty,w);mask=lerp(1,mask,w)}
 // Before the drop the build-up score leads. Roles only colour it.
 if(d.bridge?.pre){duty=lerp(duty,1,.6*d.bridge.mix);mask=lerp(mask,1,.75*d.bridge.mix)}
 // Techno lights one side per kick, so the few active lamps may burn brighter.
 let out=level*duty*mask*liBalance(l)*(d.roll&&!d.roll.hot?1.35:1);
 if(x){
  const lead=h.type===l.lead||l.lead==='all';
  if(x.kind==='cut')out=0;
  else if(x.kind==='bump')out=Math.max(out,.95*x.amp);
  else if(x.kind==='white'&&lead){out=Math.max(out,x.amp);if(x.amp>.12)h.C=2}
  else if(x.kind==='race'){const r=Math.exp(-((Math.abs(h.x)*1.1-1.4*x.u+.15)**2)*18);out=lerp(out,Math.max(.12*out,r),Math.min(1,1.6*x.amp))}
 }
 return clamp(out,0,1.18)
}
// Which lamps answer a kick. Null keeps the left/right change for fast runs.
function directStrike(h,v,p,same){
 const l=v.c.direction?.look;
 if(!l||p.breakIn||v.c.edited.move||v.c.edited.section)return null;
 const x=Math.abs(h.x),lead=h.type===l.lead||l.lead==='all',odd=p.seq%2;
 // Slow pairs may still change sides. Anything denser runs across the rig.
 if(p.run)return p.gap>.24&&l.strike==='alternate'?null:liRunStrike(l,h,p.seq);
 switch(l.strike){
  case 'unison':return 1;
  case 'duo':return (h.o.x<0)===((p.seq>>1)%2===0)?1:.24;
  case 'groups':return l.lead==='all'?((h.type==='back'||h.type==='outer')===!odd?1:.26):lead===!odd?1:.3;
  case 'inside':return (x<.55)===!odd?1:.26;
  case 'downbeat':return p.seq%4===0?1:same?.8:.2;
  default:return null
 }
}
function directionPanel(c){
 const d=c.direction;
 $('dirActive').checked=project.director!==false;
 $('dirChange').hidden=!d;
 $('dirChange').disabled=!d||!!c.program.scene||!!c.edited.move||!!c.edited.section;
 $('dirText').textContent=!d?(project.director===false?'Bisherige Regie aktiv.':'Der Stil Original nutzt die bisherige Regie.'):
 c.program.scene?'Eigene Szene hat Vorrang.':(dropStyle==='system'&&d.sysWhy||d.why)+(Object.keys(c.edited).length?' Manuelle Werte bleiben erhalten.':'');
 $('dirShape').textContent=d?liFamilies[d.look.fam].name:'';
 $('takeName').textContent='Fassung '+((project.take|0)+1);
 $('takeBack').disabled=!(project.take>0);
 if(document.activeElement!==$('takeCode'))$('takeCode').value=takeCode()
}

/* ---------- takes: alternative shows for the same song ---------- */
// The first take keeps the stored design. Every further take follows from it, so "back" is exact.
const takeBase=()=>project.takeBase??={seed:project.seed>>>0,color:project.color|0,shape:project.shape|0};
function applyTake(n){
 const b=takeBase(),colours=getStyle().colors.length,drawn=project.takeVariations??={};
 // Phrases drawn again by hand belong to their take and return with it.
 drawn[project.take|0]=project.dirVariations||{};
 project.take=Math.max(0,n|0);
 project.dirVariations=drawn[project.take]||{};
 project.seed=project.take?liSeed(b.seed,'take',project.take):b.seed;
 project.color=(b.color+project.take)%colours;
 project.shape=(b.shape+project.take)%4
}
function takeCode(){const b=takeBase();return b.seed.toString(36)+'-'+(b.color*4+b.shape).toString(36)+'-'+((project.take|0)+1)}
function readTake(text){
 const m=/^\s*([0-9a-z]{1,7})-([0-9a-n])-(\d{1,4})\s*$/i.exec(text);if(!m)return null;
 const seed=parseInt(m[1],36),look=parseInt(m[2],36),take=+m[3]-1;
 return seed<=0xffffffff&&look<24&&take>=0?{base:{seed,color:look>>2,shape:look&3},take}:null
}
function showTake(n,message){
 applyTake(n);rememberDesign();refreshScore();stash();fillStudio();toast(message??'Fassung '+(project.take+1)+'. Deine eigenen Änderungen bleiben erhalten.',2300)
}
function bindDirector(){
 $('dirActive').onchange=e=>{
  if(!project)return;
  project.director=e.target.checked;refreshScore();stash();fillStudio()
 };
 $('dirChange').onclick=()=>{
  const c=chosen();if(!c?.direction)return;
  const variants=project.dirVariations??={};
  variants[c.mark]=(variants[c.mark]||0)+1;
  refreshScore();stash();fillStudio()
 };
 $('takeBack').onclick=()=>showTake((project.take|0)-1);
 $('takeCode').onkeydown=e=>{e.stopPropagation();if(e.key==='Enter')e.target.blur()};
 $('takeCode').onchange=e=>{
  const q=readTake(e.target.value);
  if(!q){toast('Dieser Code passt nicht. Beispiel: '+takeCode());e.target.value=takeCode();return}
  project.takeBase=q.base;project.takeVariations={};project.dirVariations={};project.take=0;showTake(q.take,'Fassung aus Code geladen.')
 }
}
