# Second stage and the choice at the start. Every line of the Mainstage stays as it is and only moves into the
# branch that runs without NAVE.
import base64
_shot=lambda n:'data:image/jpeg;base64,'+base64.b64encode(Path('stages/'+n+'.jpg').read_bytes()).decode() if Path('stages/'+n+'.jpg').exists() else ''
def only(line,other=''):
 "line runs on the Mainstage only, `other` in the Kathedrale"
 change(line,('if(NAVE){'+other+'}else{' if other else 'if(!NAVE){')+line+'}')
def head(start,end='\n'):
 "the whole source line that begins with start"
 assert s.count(start)==1,(start,s.count(start));i=s.index(start);return s[i:s.index(end,i)]
change("const HX = 34, HZ = 34, HH = 20;",Path('stages.js').read_text()+Path('nave.js').read_text()+"\nconst HX = 34, HZ = 34, HH = NAVE ? 26 : 20;")
# room and rig
only(head("for (let i = -3; i <= 3; i++) { const p = i * 10.8;"))
only(head("for (let i = -3; i <= 3; i++) hprof(HX * 2"))
change("RING_Y = 9.2, BACK_Z = -13.4, BACK_Y = 9.6,","RING_Y = NAVE ? 8.9 : 9.2, BACK_Z = NAVE ? -13.6 : -13.4, BACK_Y = NAVE ? .1 : 9.6,")
only("ringTruss(RING_R, RING_Y);")
only(head("truss(V(-RING_R, RING_Y, 0)"));only(head("truss(V(-12.2, BACK_Y, BACK_Z)"))
only(head("for (const s of [-1, 1]) { truss(V(s * 11.9, .05, BACK_Z)"))
only(head("for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .3; hoist("),"naveGallery()")
# LED surfaces and light lines
only(head("cyl(WALL_R, WH, Math.PI - WALL_A"),"naveSun()")
only(head("cyl(WALL_R + .12, WH + .16"));only(head("for (let i = 0; i <= 8; i++) { const a = Math.PI + lerp(-WALL_A"));only(head("cyl(WALL_R - .02, 1.02"))
only(head("cyl(HALO_R, 1.25, 0, TAU"));only(head("cyl(HALO_R - .1, 1.29"))
only(head("for (const y of [-.645, .645])"));only(head("for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; tube(V(Math.sin(a) * HALO_R"))
change("for (const a of PIL_A) {\n  const g = new THREE.Group()","if(NAVE)naveWindows();else for (const a of PIL_A) {\n  const g = new THREE.Group()")
only(head("lightRing(RING_R + .22, RING_Y - .24, .03, 0);"),"naveLines()")
change("const x = Math.sin(a) * 6.9, z = Math.cos(a) * 6.9, m =","const [x, z] = NAVE ? naveTube(i) : [Math.sin(a) * 6.9, Math.cos(a) * 6.9], m =")
# podium, no speaker towers, no cases
change("  for (let i = 0; i < 9; i++) cab(1.15","  if(!NAVE)for (let i = 0; i < 9; i++) cab(1.15")
_l=head("  truss(V(s * 14.2, .05, -12.3)");change(_l,"  if(!NAVE){"+_l+"}")
_l=head("  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) cab(");change(_l,"  if(!NAVE){"+_l+"}")
change("  for (let i = 0; i < 3; i++) { const x = s * (18.5 + i * .3), z","  if(!NAVE)for (let i = 0; i < 3; i++) { const x = s * (18.5 + i * .3), z")
change("for (const [a, b] of [[-2.6, -2.12]","if(!NAVE)for (const [a, b] of [[-2.6, -2.12]")
# lamps and lasers
_a="for (let i = 0; i < 10; i++) { const a = (i + .5) / 10 * TAU; addHead('floor'";_b=head("for (const a of PIL_A) { const x = Math.sin(a) * 14.2")
_l=s[s.index(_a):s.index(_b)+len(_b)];only(_l,"naveHeads()")
only(head("for (const x of [-10.6, -6.4, -2.2, 2.2, 6.4, 10.6]) EMIT.push"),"naveLasers()")
only(head("for (const x of [-9.4, -5.6, 5.6, 9.4]) EMIT.push"));only(head("for (const s of [-1, 1]) EMIT.push"))
_a="sCyl(HALO_R, HALO_Y - .69";_b=head("for (const q of [-1, 1]) { sBox(q * 11.9, 4.8, BACK_Z")
_l=s[s.index(_a):s.index(_b)+len(_b)];only(_l,"naveSolids()")
change("const a = i / 8 * TAU, x = Math.sin(a) * (RING_R + .02), z = Math.cos(a) * (RING_R + .02);","const a = i / 8 * TAU, [x, z] = NAVE ? [(i < 4 ? 1 : -1) * naveConf.galleryX, .8 - 5.4 * (i < 4 ? i : 7 - i)] : [Math.sin(a) * (RING_R + .02), Math.cos(a) * (RING_R + .02)];")
for _n,_f in (('FLAME','naveFlame'),('CO2','naveCo2'),('GERB','naveGerb')):
 _l=re.search(r"\b"+_n+r" = (round\(\[[^\]]*\], [\d.]+, [\d.]+\))",s).group(0);change(_l,_l.replace(' = ',' = NAVE ? '+_f+'() : ',1))
# dressing
change("const PAR_POS=[","const PAR_POS=NAVE?Array.from({length:2*naveConf.rows},(_,i)=>[(i%2?-1:1)*(naveConf.half-1.5),naveZ(i>>1)+.2]):[")
change("{ // cabling: loom slung","if(!NAVE){ // cabling: loom slung")
change(",g=kind?new THREE.CylinderGeometry(BATTEN_R,BATTEN_R,3.4",",g=NAVE?new THREE.PlaneGeometry(15.6,kind?3.4:.075):kind?new THREE.CylinderGeometry(BATTEN_R,BATTEN_R,3.4")
change(" m.position.y=kind?1.86:.13;m.layers"," m.position.y=kind?1.86:.13;if(NAVE)m.position.z=-14.4;m.layers")
_l=head("for(let i=0;i<BATTENS;i++){const a=Math.PI+");only(_l,"for(let i=0;i<BATTENS;i++)box(1.3,.15,.1,blackMetal,((i+.5)/BATTENS-.5)*(15.6),.1,-14.5);naveHall();naveCandles()")
change(" DRESS.uAir.value=volMat.uniforms.uHaze.value\n"," DRESS.uAir.value=volMat.uniforms.uHaze.value;if(NAVE)naveFrame(dt,I,manual,live,first)\n")
change("setP(i, (i - 1) * 6.4, 4.6, -14.6 + (i === 1 ? -1 : 0), 7,","setP(i, (i - 1) * (NAVE ? 5 : 6.4), NAVE ? 7.5 : 4.6, NAVE ? -13.4 : -14.6 + (i === 1 ? -1 : 0), 7,")
change(" bounceUniforms.uWet.value=1;"," bounceUniforms.uWet.value=NAVE?naveConf.water:1;")
# water: soft ripples that drift, instead of the grain of the concrete
change("uFinish:{value:CONB}","uFinish:{value:NAVE?naveRipples():CONB},uDrift:ledU.uT")
change(" uniform float uWet;"," uniform float uWet;${NAVE?'uniform float uDrift;':''}")
change("   vec2 grain=pos.xz*.119;","   vec2 grain=pos.xz*.119${NAVE?'+vec2(.012,-.009)*uDrift':''};")
# plan from above
_l=" for(const r of [49,82]){g.beginPath();g.arc(180,163,r,0,TAU);g.stroke()}\n"+head(" g.beginPath();g.moveTo(77,29)")+"\n"+head(" g.beginPath();g.moveTo(88,19)")
only(_l,"navePlot(g)")
change("g.fillText('PUBLIKUM',180,273)","g.fillText(NAVE?'KAMERA':'PUBLIKUM',180,273)")
# start page
_card=lambda k,n,t:f'<button data-stage="{k}"><img src="{_shot(k)}" alt=""><b>{n}</b><span>{t}</span></button>'
change('<section id="intro" class="ui">','<section id="stages" class="ui" aria-label="Stage wählen">\n <h1>Wähle deine Stage</h1>\n <div>'
 +_card('mainstage','Mainstage','Industriehalle mit rundem Rig, LED-Ring und gebogener LED-Wand')
 +_card('kathedrale','Kathedrale','Gewölbe mit Wasserboden, Kerzen und runder LED-Sonne')
 +'</div>\n <small id="stageWait" role="status">Jede Show läuft auf beiden Stages. Ein geöffneter Track kommt beim Wechseln mit.</small>\n <button id="stageBack" class="btn" type="button">Zurück zur Show</button>\n</section>\n<section id="intro" class="ui">')
change('  <h1>Lichtshow zu deinem Set</h1>','  <button id="stageChange" type="button" title="Andere Stage wählen">Stage: <b id="stageName"></b> · wechseln</button>\n  <h1>Lichtshow zu deinem Set</h1>')
change('#returnHome{background:none;',Path('stages.css').read_text()+'#returnHome{background:none;')
change('initDesk();bindShowFile();','initDesk();bindStages();bindShowFile();')
# button beside "Show speichern" while a track is open
_l=head(' <button id="saveShow"');change(_l,_l+'\n <button id="stageSwitch" title="Diese Show auf der anderen Stage ansehen">Stage wechseln</button>')
s=s.replace('#genreModes,#openStudio,#saveShow{','#genreModes,#openStudio,#saveShow,#stageSwitch{').replace('#genreBar #openStudio,#genreBar #saveShow{','#genreBar #openStudio,#genreBar #saveShow,#genreBar #stageSwitch{').replace('#genreBar #saveShow:hover{','#genreBar #saveShow:hover,#genreBar #stageSwitch:hover{')
change("j=beginJob(false);j.show=show;","j=beginJob(false);j.show=show;j.file=file;")
change("curBlob = blob; curName = name;","curBlob = blob; curName = name; stageFile = j.file ?? null; stageDemo = demoFile;")
