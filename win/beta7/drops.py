# Drop direction: connects drops.js with the planner, the heads, the lasers and the controls.
change('function buildDirection(a,p,g){',Path('drops.js').read_text()+'\nfunction buildDirection(a,p,g){')
change(' liEffects(plans,p.seed,genre,x=>x.c.direction.at);',' liEffects(plans,p.seed,genre,x=>x.c.direction.at);\n dpPlan(a,plans,p.seed,genre,p.dirVariations);')
change(" dir.accent=FX.strobe?liAccentAt(d.plan,t):null;"," dir.accent=FX.strobe?liAccentAt(d.plan,t):null;\n const sys=dir.sys=dpFrame(dir,t);\n // One operator: the free accents pause while the system plays, lasers stay in reserve in grooves.\n if(sys){if(dir.accent?.kind!=='blind')dir.accent=null;if(!sys.sys.drop&&!own.laser){dir.l='off';dir.lv=0}}")
change("  geometry.cue={l,flow:dir.flow,beat}\n }","""  geometry.cue={l,flow:dir.flow,beat,sys}
  if(sys)dir.wall*=(dpAll[sys.sys.riff].wall??1)*(sys.fill==='dark'&&sys.part>=1?0:1)*(1+.4*sys.flash);
  if(sys&&dir.accent?.kind!=='cut'&&!dir.bridge?.hold){dir.l=FX.laser?'music':'off';dir.lv=FX.laser?dropConfig.laserLevel*(dir.club?1:.94):0}
 }""")
change('function directRay(cue,lp,ray,on,pair,sx,kk,top){','function directRay(cue,lp,ray,on,pair,sx,kk,top,em,j){\n if(cue.sys)return dpLaserRay(cue.sys,ray,em,j,top);')
change('directRay(geometry.cue,lp,ray,on,pair,sx,kk,em.top)','directRay(geometry.cue,lp,ray,on,pair,sx,kk,em.top,em,j)')
change(' if(d.vocal&&h.type===\'ring\'&&Math.abs(h.x)>.9)return;',""" if(d.vocal&&h.type==='ring'&&Math.abs(h.x)>.9)return;
 if(dir.sys){
  // The last moment of a picture already belongs to the next one.
  const x=dir.sys,n=A.phrases[dir.c.idx+1]?.direction?.sys,over=n&&n!==x.sys&&n.s===x.sys.s&&x.b+x.sys.early>=n.at*4-4*(x.sys.s.b0+x.sys.from);
  [h.P,h.T]=over?dpPose(h,n,0,0):dpPose(h,x.sys,x.b,x.dev);h.snap=true;h.Z=.03;return
 }""")
change("const goal=()=>liPose(d.next.look,h,4*next.i,0,tidy,0);","const goal=()=>d.next.sys&&dropStyle==='system'&&tidy?dpPose(h,d.next.sys,0,0):liPose(d.next.look,h,4*next.i,0,tidy,0);")
change(' const l=v.look,x=d.bridge?.sub?null:d.accent,spot='," if(d.sys)return dpLevel(h,d,d.sys);\n const l=v.look,x=d.bridge?.sub?null:d.accent,spot=")
change('<option value="steps">Gestuft</option></select></label>','<option value="steps">Gestuft</option></select></label><label id="dropBox" title="Mit System: Köpfe und Laser bilden gemeinsam eine Figur, jedes Instrument hat seine Lampen, Laser und Weiß kommen erst, wenn die Musik sie verlangt. Frei: wie in 2.0.0.5." style="display:flex;align-items:center;gap:8px;font-size:12px">Groove und Drop <select id="dropStyle"><option value="system">Mit System</option><option value="free">Frei</option></select></label>')
change('bindLead();bindBuild();','bindLead();bindBuild();bindDrops();')
# Wall and strobes follow the riff: sparse pictures stay sparse
change('if (S.dropT < .1) st = .9;',"if(dir?.sys){const q=dpAll[dir.sys.sys.riff];if(q.calm)st=0;if(dir.sys.fill==='dark'&&dir.sys.part>=1)st=0}if (S.dropT < .1) st = .9;")
# Half-time drops: strobes only on the snare, together with the whole rig
change("  if(liveProgram&&liveProgram.strobe!=='auto')st=","  if(dir?.sys?.f.half&&dir.sys.stage>1&&!dir.bridge?.pre&&FX.strobe)st=live*GAIN*dropConfig.half.strobe*dir.sys.f.snare;\n  if(liveProgram&&liveProgram.strobe!=='auto')st=")
