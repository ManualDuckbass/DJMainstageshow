# Drop direction: connects drops.js with the planner, the heads, the lasers and the controls.
change('function buildDirection(a,p,g){',Path('drops.js').read_text()+'\nfunction buildDirection(a,p,g){')
change(' liEffects(plans,p.seed,genre,x=>x.c.direction.at);',' liEffects(plans,p.seed,genre,x=>x.c.direction.at);\n dpPlan(a,plans,p.seed,genre,p.dirVariations,p.feel);')
change(" dir.accent=FX.strobe?liAccentAt(d.plan,t):null;"," dir.accent=FX.strobe?liAccentAt(d.plan,t):null;\n const sys=dir.sys=dpFrame(dir,t);\n // One operator: the free accents pause while the system plays, lasers stay in reserve in grooves.\n if(sys){if(dir.accent?.kind!=='blind')dir.accent=null;if(!sys.sys.drop&&!own.laser){dir.l='off';dir.lv=0}}")
change("  geometry.cue={l,flow:dir.flow,beat}\n }","""  geometry.cue={l,flow:dir.flow,beat,sys}
  if(sys)dir.wall*=(dpAll[sys.sys.riff].wall??1)*(sys.fill==='dark'&&sys.part>=1?0:1)*(1+.4*sys.flash);
  if(dpHarpOn(sys)&&dir.accent?.kind!=='cut')dir.wall=sys.scene.wall;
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
change('<option value="steps">Gestuft</option></select></label>','<option value="steps">Gestuft</option></select></label><label id="dropBox" title="Mit System: Köpfe und Laser bilden gemeinsam eine Figur, jedes Instrument hat seine Lampen, Laser und Weiß kommen erst, wenn die Musik sie verlangt. Frei: wie in 2.0.0.5." style="display:flex;align-items:center;gap:8px;font-size:12px">Groove und Drop <select id="dropStyle"><option value="system">Mit System</option><option value="free">Frei</option></select></label><label id="feelBox" title="Nur für Trap/Dubstep. Immer: Snare auf der 3 in jedem Drop, auch wenn die Erkennung einen geraden Beat hört. Wird mit der Show gespeichert." style="display:flex;align-items:center;gap:8px;font-size:12px">Halftime <select id="dropFeel"><option value="">Erkennen</option><option value="half">Immer</option></select></label>')
change('bindLead();bindBuild();','bindLead();bindBuild();bindDrops();')
# Wall and strobes follow the riff: sparse pictures stay sparse
change('if (S.dropT < .1) st = .9;',"if(dir?.sys){const q=dpAll[dir.sys.sys.riff];if(q.calm)st=0;if(dir.sys.fill==='dark'&&dir.sys.part>=1)st=0}if (S.dropT < .1) st = .9;")
# Half-time drops: strobes only on the snare, together with the whole rig
change("  if(liveProgram&&liveProgram.strobe!=='auto')st=","  if(dir?.sys?.f.half&&dir.sys.stage>1&&!dpHarpOn(dir.sys)&&!dir.bridge?.pre&&FX.strobe)st=live*GAIN*dropConfig.half.strobe*dir.sys.f.snare;\n  if(dpHarpOn(dir?.sys))st=live*GAIN*.8*dir.sys.scene.head;\n  if(liveProgram&&liveProgram.strobe!=='auto')st=")
# The laser row for half-time drops: twelve small projectors on the floor along the front edge, one thick beam each
change("for (const e of EMIT) { box(.42, .2, .5, blackMetal,","for (let n = 0; n < 12; n++) EMIT.push({p: V((n - 5.5) * 1.8, .42, 9.6), yaw: 0, top: false, row: n});\nEMIT.push({p: V(0, RING_Y - .5, RING_R + .3), yaw: 0, top: true, row: 12}); // hangs at the front of the ring\nconst rowParts = [], rowSolid = []; let rowOn = null;\nfor (const e of EMIT) { if (e.row !== undefined) continue; box(.42, .2, .5, blackMetal,")
# Their boxes belong to Trap/Dubstep. In every other genre the stage has none, and no light is stopped by them.
change("const LPB = 9, LN = EMIT.length * LPB;","for (const e of EMIT) if (e.row !== undefined) rowParts.push(box(.42, .2, .5, blackMetal, e.p.x, e.p.y, e.p.z - .27, e.yaw), e.top ? box(.08, .4, .08, blackMetal, e.p.x, e.p.y + .28, e.p.z - .27) : box(.5, e.p.y - .1, .5, caseMat, e.p.x, (e.p.y - .1) / 2, e.p.z - .27, e.yaw));\nconst LPB = 9, LN = EMIT.length * LPB;")
change("for (const p of EMIT) sBall(p.p.x, p.p.y, p.p.z - .3, .26);","for (const p of EMIT) { sBall(p.p.x, p.p.y, p.p.z - .3, .26); if (p.row !== undefined) rowSolid.push(SOLID.at(-1)); }\nfunction rowStage(on) { if (rowOn === on) return; rowOn = on; for (const m of rowParts) m.visible = on; for (const q of rowSolid) q.off = !on; }")
change("    if (big && !q.big) continue;","    if (q.off || big && !q.big) continue;")
change("  showT += dt; frameTime=","  rowStage(genre==='trap');showT += dt; frameTime=")
change('const aStart = dyn(LN, 3), aEnd = dyn(LN, 3), aCol = dyn(LN, 4);','const aStart = dyn(LN, 3), aEnd = dyn(LN, 3), aCol = dyn(LN, 4), aWide = dyn(LN, 1); lGeo.setAttribute(\'aWide\', aWide); const rowColour = new THREE.Color();')
change('attribute vec3 aStart,aEnd; attribute vec4 aCol;','attribute vec3 aStart,aEnd; attribute vec4 aCol; attribute float aWide;')
change('float w=max(.026,dc*uPx*2.85);','float w=max(.026,dc*uPx*2.85)*(1.+aWide);')
change("""      if(manual){
        yaw=em.yaw+(yaw-em.yaw)*sc.spread*.01;""","""      const x=geometry?.cue?.sys,row=em.row!==undefined,harp=dpHarpOn(x)&&!dir.c.edited.laser&&lp==='music';
      let mark=null;
      if(row){
        mark=harp?dpHarpRay(x,em.row,j):null;on=mark?mark.on:0;tg=null;
        if(mark){const w=Math.sin(mark.lean),y=Math.cos(mark.lean);yaw=Math.atan2(w,.1);el=Math.atan2(mark.down?-y:y,Math.hypot(w,.1))}
      }
      aWide.array[n]=mark?1.5:0;
      if(manual){
        yaw=em.yaw+(yaw-em.yaw)*sc.spread*.01;""")
change('const c = manual?(sc.laserColor','const c = mark?rowColour.set(dpRowColour(x,S.A,S.B,ownPalette()).main).lerp(white,mark.white).multiplyScalar(2.2):manual?(sc.laserColor')
change('aStart.needsUpdate = aEnd.needsUpdate =','aWide.needsUpdate = aStart.needsUpdate = aEnd.needsUpdate =')
# The whole room takes the colour of the look, as it does in a hall full of haze. In between it is really dark.
change('fg.uFog.value.r += S.fire * .5 + st * .10;',"if(dpHarpOn(dir?.sys)){const s=dir.sys.scene,k=s.air*live*GAIN;tmpC.set(dpRowColour(dir.sys,S.A,S.B,ownPalette()).main).lerp(white,s.pale);fg.uFog.value.multiplyScalar(.1);fg.uFog.value.r+=tmpC.r*k*dropConfig.half.mist;fg.uFog.value.g+=tmpC.g*k*dropConfig.half.mist;fg.uFog.value.b+=tmpC.b*k*dropConfig.half.mist}\n  fg.uFog.value.r += S.fire * .5 + st * .10;")
change('fg.uAir.value.r += S.fire * .10',"fg.uCut.value=dpHarpOn(dir?.sys)?1:0;if(fg.uCut.value)fg.uAir.value.multiplyScalar(.1).add(tmpC.multiplyScalar(dir.sys.scene.air*live*GAIN*dropConfig.half.air)); fg.uAir.value.r += S.fire * .10")
# Light lines follow the look, the wall shows graphics in the contrasting colour, words come and go hard
change(' ringU.uH.value = S.hat;',' ringU.uLv.value *= dpTrim(dir?.sys); ringU.uH.value = S.hat;')
change(' const k=toneLevel*live*GAIN;',' const k=toneLevel*live*GAIN*dpTrim(dir?.sys);')
change('DRESS.uLv.value=role*live*GAIN*','DRESS.uLv.value=role*dpTrim(dir?.sys)*live*GAIN*')
change('  const mode = LED[look.led]; if',"  const cutArt=dpHarpOn(dir?.sys)&&!dir.c.edited.led?dir.sys:null,wallArt=cutArt&&cutArt.sys.art[cutArt.scene.phrase%2],mode = LED[cutArt?wallArt:look.led]; if")
change('ledU.uB.value.copy(S.B);',"ledU.uB.value.copy(S.B);\n  if(cutArt){ledU.uFade.value=1;const q=dpRowColour(cutArt,S.A,S.B,ownPalette());ledU.uA.value.set(q.wall);ledU.uB.value.set(cutArt.scene.id==='V'?'#ffffff':q.main);ledU.uText.value=cutArt.scene.id==='V'&&wallArt!=='marquee'?1:0}")
change('function dressStage(',"const ownPalette=()=>$('theme').value!=='song',dpTrim=x=>dpHarpOn(x)?x.scene.trim:1;\nfunction dressStage(")
change("$('speed').value=project.speed;SPEED=+project.speed;","$('speed').value=project.speed;SPEED=+project.speed;$('dropFeel').value=project.feel==='half'?'half':'';")
change(' updateLogo(dt, I, drop, build, gate, black);'," if(dpHarpOn(dir?.sys))ledU.uFlash.value*=Math.min(1,dir.sys.scene.wall); updateLogo(dt, I, drop, build, gate, black);")
# Haze is never flat: brightest above the crowd, darker towards the corners. Only while the looks play.
change('uAir: {value: new THREE.Color()}},','uAir: {value: new THREE.Color()}, uCut: {value: 0}},')
change('uniform float uT,uHaze,uLow; varying vec2 vUv;','uniform float uT,uHaze,uLow,uCut; varying vec2 vUv;')
change('col+=uFog*fa+uAir*air;','vec2 cq=(vUv-vec2(.5,.34))*vec2(1.25,1.5); col+=uFog*fa+uAir*air*mix(1.,(.3+1.35*exp(-dot(cq,cq)*2.6))*(.55+1.1*patches),uCut);')
