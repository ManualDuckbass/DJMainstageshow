// A single offline pass. No frame-count or random state in cue selection.
function buildDirection(a,p,g){
 const cues=a.phrases,ctx=a.context;
 for(const c of cues)c.direction=null;
 if(!ctx||p.director===false||!['festival','club'].includes(showStyle))return;
 const motifBank=new Map();
 const keyFor=m=>m.kind+'-'+Math.round(m.t*1000/10);
 const marks=ctx.marks.filter(m=>!p.contextMuted?.[keyFor(m)]);
 const times=marks.map(m=>m.t);
 let previous=null,seq=0;
 for(const c of cues){
   const b=ctx.bars.slice(c.i,c.end),end=barTime(a,c.end);
   const nearby=marks.slice(lowerHit(times,c.t-.025),lowerHit(times,end-.025));
   const contains=k=>nearby.some(m=>m.kind.startsWith(k));
   const tension=b.reduce((s,x)=>s+x.tension,0)/b.length;
   const movement=b.at(-1).tension-b[0].tension;
   const open=c.s.lab==='drop'&&!c.step;
   const motif=nearby.find(m=>m.kind.startsWith('Motiv '))?.kind.slice(6);
   const fast=contains('Schnelle Folge')||b.some(x=>x.kick>4);
   const vocal=c.s.lab==='vocal';
   const impact=nearby.some(m=>m.kind.includes('Impact'));
   const main=c.s.lab==='drop',bridge=c.s.bridge;
   const rising=contains('Riser')||c.s.lab==='build'&&movement>.055;
   const blend=contains('Mixübergang')||!!c.stage?.carry;
   const strength=.38*c.energy+.26*tension+.17*c.drum+.1*Number(fast)+.09*Number(impact);
   const identity=motif&&motifBank.get(motif);
   const hold=previous&&previous.lab===c.s.lab&&Math.abs(previous.tension-tension)<.115&&!open;
   const entrance=open?(p.shape+seq++)%3:0;
   const shape=open?entrance:identity?.shape??(hold?previous.shape:fast?1:tension>.55?2:0);
   let why=identity?'Motiv '+motif+' kehrt wieder. Farbe und Form bleiben erkennbar.':
     blend?'Übergang im Mix. Eine Farbe verbindet beide Titel.':
     vocal?'Die Stimme bleibt im Mittelpunkt. Die Seiten antworten leise.':
     rising?'Die Spannung steigt. Die Strahlen rücken zur Mitte.':
     open?'Der erste Kick öffnet das Lichtbild.':
     fast?'Schnelle Anschläge wechseln die Seiten. Die Achsen bleiben ruhig.':
     hold?'Der Groove bleibt stabil. Das Bild darf stehen bleiben.':
     main?'Der Drop bekommt Raum für die nächste Steigerung.':'Ruhige Fläche mit einem klaren Blickpunkt.';
   const d=c.direction={shape,why,lab:c.s.lab,tension,open,main,fast,blend,rising,vocal,impact,strength,
      motif,identity,hold:!!hold,peak:false,acc:'',chops:nearby.filter(m=>m.kind==='Vocal-Chops').map(m=>m.t),
      start:c.t,end,at:open?(bridge?.at??c.t):c.t,quiet:false};
   if(open){
     const n=lowerHit(a.hits.sync.t,d.at-.045);
     const gap=d.at-(a.hits.sync.t[n-1]??d.at);
     const lo=a.env.low,from=Math.max(0,Math.floor((d.at-.48)*a.env.fps)),to=Math.floor((d.at-.05)*a.env.fps);
     let energy=0;for(let i=from;i<to;i++)energy+=lo[i]||0;
     d.quiet=gap>1.45*a.period&&energy/Math.max(1,to-from)<.15;

   }
   for(let i=c.i;i<c.end;i++)motifBank.set('M'+(i+1),d);
   previous=d;
 }
 // Only one primary reveal per musical part of a DJ mix.
 const winners=new Map();
 for(const c of cues){
   const d=c.direction;if(!d.open)continue;
   const part=c.stage?.part??0,old=winners.get(part);
   if(!old||d.strength>old.strength+.015)winners.set(part,d)
 }
 for(const d of winners.values()){d.peak=true;d.why=d.quiet?'Basspause vor dem Hauptdrop. Die hinteren Scheinwerfer richten sich im Dunkeln aus.':'Hauptdrop ohne Pause. Der Fächer öffnet sich direkt auf der Kick.'}
 let lastFx=-Infinity,lastType='';
 for(const c of cues){
   const d=c.direction;
   if(d.open&&d.at-lastFx>12&&(d.peak||d.impact)&&!d.blend){
     const choices=genre==='techno'?['chase','co2','fire']:genre==='house'?['spark','co2']:['fire','spark','co2'];
     d.acc=choices[(d.shape+(p.seed%3))%choices.length];
     if(d.acc===lastType)d.acc=choices[(choices.indexOf(lastType)+1)%choices.length];
     lastType=d.acc;lastFx=d.at
   }
   const next=cues[c.idx+1]?.direction;
   if(next?.open){d.next=next;d.prep=next.quiet?Math.min(1.05,2.4*a.period):0}
 }
}
function scoreDirection(c,z,fixed){
 const d=c.direction;if(!d)return;
 const q=project.dirVariations?.[c.mark]||0;
 d.form=(d.shape+q)%3;
 const prev=A.phrases[c.idx-1]?.direction;
 const color=(x,y,k)=>'#'+new THREE.Color(x).lerp(new THREE.Color(y),k).getHexString();
 if(!fixed){
   if(d.identity?.palette)[z.a,z.b]=d.identity.palette;
   else if(d.blend&&prev?.palette)z.a=prev.palette[0];
   else if(d.vocal||d.lab==='break')z.b=color(z.a,z.b,.26);
   else if(d.main&&d.peak)z.b=color(z.b,'#fff1d2',.21);
   else if(d.hold&&prev?.palette)[z.a,z.b]=prev.palette;
   else if(d.rising)z.b=color(z.a,z.b,.54)
 }
 d.palette=[z.a,z.b];
 d.width=([1,.76,.9][d.form])*(d.peak?1:d.identity?1.01:d.vocal?.57:d.main?.88:.73);
 z.level=d.main?(d.peak?100:d.fast?94:88):d.vocal?62:d.lab==='break'?50:Math.round(59+32*d.tension);
 z.wall=d.main?(d.fast?52:69):d.vocal?67:d.lab==='break'?45:Math.round(48+34*d.tension);
 z.zoom=d.main?[102,77,91][d.form]:d.vocal?75:94;
 z.laserGain=d.main?(d.peak?100:83):d.vocal?0:60;
 z.fx=d.acc;z.mini=d.main&&genre!=='house'&&(!d.open||!d.acc)&&(d.fast||d.strength>.6);
 z.move='score';
 if(d.main){
   z.section=['open','cross','wheel'][d.form];
   z.led=['rays','moire','spiral'][d.form];
   z.laser='auto';z.ring=String(chapters[z.section][2])
 }else if(d.vocal||d.lab==='break'){
   z.section=d.vocal?'solo':'veil';z.led='silk';z.ring='0';z.laser='off';
 }else if(d.rising||d.next){
   z.section=d.next?'focus':'rise';z.led=d.next?'tunnel':'moire';z.ring='2';
 }else if(d.hold&&prev?.led)z.led=prev.led;
 d.led=z.led;
 if(d.blend)z.fade=2.2;
}
function directFrame(dir,t){
 const d=dir?.c.direction;
 if(!d||dir.soft||!dir.pr||dir.pr.scene||dark)return;
 const own=dir.c.edited;
 if(own.laser&&own.laser!=='auto'&&FX.laser){dir.l=own.laser;dir.lv=own.laser==='off'?0:dir.pr.laserGain*.008}
 if(d.vocal&&!('laser' in own)){dir.l='off';dir.lv=0}
 if(d.vocal&&!('wall' in own))for(const hit of d.chops){
   const u=(t-hit)/.36;if(u>=0&&u<1)dir.wall*=1+.21*Math.sin(Math.PI*u)
 }
 if(d.prep&&project.rig!==false&&project.focusDrop!==false&&t>d.next.at-d.prep&&t<d.next.at){
   const u=ease(clamp((t-d.next.at+d.prep)/d.prep));
   dir.prepare=u;
   if(!('wall' in own))dir.wall*=1-.8*u;
   if(!('level' in own))dir.gain*=1-.68*u;
   if(!('laser' in own))dir.lv*=1-u;
 }
}
function directAxes(h,dir,t){
 const d=dir?.c.direction;
 if(!d||dir.soft||dir.pr?.scene||project?.rig===false||dir.c.edited.move||dir.c.edited.section||project.focusDrop===false)return;
 const prep=dir.prepare||0;
 if(prep&&h.type==='back'){
   const v=d.next;
   h.ready=clamp(prep*3);
   const mix=ease(clamp((prep-.27)/.6));
   h.P=lerp(h.P,h.x*.52*v.width,mix);h.T=lerp(h.T,1.22,mix)
 }else if(d.main){
   const local=clamp((t-d.at)/Math.max(.001,d.end-d.at));
   const blend=ease(clamp(local*6));
   const prev=A.phrases[dir.c.idx-1]?.direction;
   const width=lerp(prev?.main?prev.width:d.width,d.width,blend);
   if(h.type==='back'){
     h.P=lerp(h.x*.52*width,h.P*width,d.open?ease(clamp((t-d.at)/(.85*A.period))):1);
     if(d.open)h.T=lerp(1.22,h.T,ease(clamp((t-d.at)/(.85*A.period))))
   }
 }else if(d.rising&&h.type==='back')h.P*=1-.55*dir.u
}
function directorLevels(h,d,level){
 const v=d?.c.direction;
 if(!v||d.soft||d.pr?.scene||'level' in d.c.edited)return level;
 if(v.vocal)return level*(h.type==='back'?.22:h.type==='ring'?.48:.78);
 if(v.main){
   const main=v.form===2?'ring':v.form===1?'outer':'back';
   const focus=h.type===main?1:h.type==='floor'?.82:.68;
   return level*lerp(1,focus,Math.min(1,Math.min(d.u,1-d.u)*10))
 }
 return level
}
function directionPanel(c){
 const d=c.direction;
 $('dirActive').checked=project.director!==false;
 $('dirChange').disabled=!d||!!c.program.scene||!!c.edited.move||!!c.edited.section||!d.main;
 $('dirChange').hidden=!d?.main;
 $('dirText').textContent=!d?(project.director===false?'Bisherige Regie aktiv.':'Für die neue Regie Festival oder Club wählen.'):
 c.program.scene?'Eigene Szene hat Vorrang.':d.why+(Object.keys(c.edited).length?' Manuelle Werte bleiben erhalten.':'');
 $('dirShape').textContent=d?.main?['Fächer','Flügel','Krone'][d.form]:'';
}
function bindDirector(){
 $('dirActive').onchange=e=>{
  if(!project)return;
  project.director=e.target.checked;refreshScore();stash();fillStudio()
 };
 $('dirChange').onclick=()=>{
  const c=chosen();if(!c?.direction?.main)return;
  const variants=project.dirVariations??={};
  variants[c.mark]=((variants[c.mark]||0)+1)%3;
  refreshScore();stash();fillStudio()
 }
}
