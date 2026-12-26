from pathlib import Path
import os,re,uuid
src=Path('../../focus131.html').read_text()
s=src.replace('Mainstage · Kick-Flammen','Mainstage').replace('Du kannst eine Audiodatei auch hierher ziehen. Deine Musik bleibt im Browser.', 'Ziehe deinen Track ins Fenster oder öffne ihn mit Strg + O. Deine Musik bleibt auf dem PC.').replace('Szenen bleiben in diesem Browser gespeichert.','Szenen werden in deinem Windows-Profil gespeichert.').replace('Speichern im Browser nicht möglich.', 'Lokales Speichern nicht möglich.').replace('Dieses Audioformat kann der Browser nicht abspielen.', 'Dieses Audioformat wird auf diesem PC nicht unterstützt.').replace('Bitte Seite neu laden oder Chrome/Edge verwenden.', 'Starte Mainstage neu und prüfe deinen Grafiktreiber sowie Microsoft Edge WebView2.').replace('Videoexport wird von diesem Browser nicht unterstützt – bitte Chrome oder Edge verwenden.', 'Auf diesem PC ist kein kompatibler Video-Encoder verfügbar.').replace('Dein Browser kann nicht offline rendern – die Show wird einmal komplett abgespielt und dabei aufgenommen.', 'Mainstage spielt die Show einmal vollständig ab und zeichnet sie in Echtzeit auf.').replace('Der Browser konnte die Aufnahme nicht starten.', 'Mainstage konnte die Aufnahme nicht starten.').replace('title="Vollbild"','title="Vollbild (F11)"')
s=s.replace("window.__ok = true;", """window.addEventListener('keydown',e=>{
 if(e.repeat||e.altKey||e.metaKey)return;
 if(e.ctrlKey&&e.key.toLowerCase()==='o'){
  e.preventDefault();
  if(!renderMode&&!recMode&&$('prog').classList.contains('hidden')&&$('render').classList.contains('hidden'))document.querySelector('.fi').click()
 }else if(e.key==='F11'){e.preventDefault();$('fs').click()}
},true);
window.__ok = true;""")
s=s.replace('<meta charset="utf-8">','<meta charset="utf-8"><link rel="icon" href="data:,">')
Path('app.html').write_text(s)
head=Path('wv/build/native/include/WebView2.h').read_text()
with open('guid.inc','w') as f:
 for guid,name in re.findall(r'MIDL_INTERFACE\("([^"]+)"\)\s+(\w+) : public',head):
  u=uuid.UUID(guid)
  vals=[u.time_low,u.time_mid,u.time_hi_version,*u.bytes[8:]]
  f.write('__CRT_UUID_DECL('+name+','+','.join(map(hex,vals))+')\n')
links=re.findall(r'<a href="(https://[^"]+)"',s)
Path('links.inc').write_text(''.join(f'L"{l}",\n' for l in links))
Path('Hinweise.txt').write_text('Mainstage 1.3.1 · Windows x64\n\nMicrosoft WebView2 SDK\n'+Path('wv/LICENSE.txt').read_text()+'\n\n'+Path('wv/NOTICE.txt').read_text()+'\n\n'+s[s.index('Bundled libraries and fonts'):s.index('<script>(()=>{var Og')].split('-->')[0])
s=s.replace('<button id="demo"', '<button class="btn hidden" id="localOpen">Lokal prüfen + laden</button><button id="demo"',1)
s=s.replace('id="progBar"></div></div></div>','id="progBar"></div></div><button id="cancelAnalysis" class="btn hidden" style="margin-top:15px">Analyse abbrechen</button></div>')
s=s.replace('async function loadBlob(blob, name, demoFile=false) {',Path('adapter.js').read_text()+'\nasync function loadBlob(blob, name, demoFile=false,j=beginJob(false)) {')
s=s.replace('audio.onloadedmetadata = res;', 'j.reject=rej;audio.onloadedmetadata = res;')
s=s.replace('const res=await analyze(bytes,dur,setProg);res.id=audioId;',"""checkJob(j);
    const res=await rawAnalysis(bytes,dur,j);checkJob(j);res.id=audioId;
    pendingAnalysis=null;$('cancelAnalysis').classList.add('hidden');
    if(j.cached)toast('Gespeicherte Analyse geladen');
    j.finished=true;""")
s=s.replace('loadingScore=false;console.error(e); document.body',"""if(!j.finished&&pendingAnalysis!==j)return;
    if(pendingAnalysis===j)stopAnalysis();
    loadingScore=false;console.error(e); document.body""")
Path('app.html').write_text(s)
s=s.replace("if(j.cached)toast('Gespeicherte Analyse geladen');","$('prog').dataset.source=j.cached?'cache':'classic';").replace("if(stash()&&hadDraft)toast('Dein Showplan wurde geladen.',1900);","if(stash()&&hadDraft)toast(j.cached?'Analyse und Showplan geladen.':'Dein Showplan wurde geladen.',1900);else if(j.cached)toast('Gespeicherte Analyse geladen');")
Path('app.html').write_text(s)
s=s.replace('const bytes=await blob.arrayBuffer(),audioId=await songIdentity(bytes,demoFile);','const bytes=await blob.arrayBuffer();let audioId=await songIdentity(bytes,demoFile);')
s=s.replace('checkJob(j);res.id=audioId;',"""checkJob(j);
    if(j.grid){
     if(applyGrid(res,j.grid))audioId+='-grid1-'+j.grid.revision;
     else j.invalid=true;
    }
    res.id=audioId;""")
s=s.replace('prevB = -1; clearFx(); S.palIdx = 0; lastSec = -1; selSec = 0; view0 = 0; view1 = 1;',"""prevB = -1; clearFx(); S.palIdx = 0; lastSec = -1; selSec = 0; view0 = 0; view1 = 1;
    if(j.invalid)toast('Analysebericht passt nicht. Klassische Analyse aktiv.',5500);
    else if(j.failed)toast('Hilfsprozess nicht verfügbar. Klassische Analyse aktiv.',5500);
    else if(res.gridSource)toast((res.gridSource==='B'?'All-In-One-Infer':'All-In-One')+' · '+res.alignedBars+' Takte angepasst · separater Entwurf',5500);""")
s=s.replace("textContent = curName;", "textContent = curName+(A.gridSource?' · Raster '+A.gridSource:'');")
s=s.replace('Lokal prüfen + laden','Mit Analyse laden')
Path('app.html').write_text(s)
s=s.replace("if(!hadDraft)for(const [prefix,suffix]", "if(!hadDraft&&!res.gridSource)for(const [prefix,suffix]")
s=s.replace("else if(res.gridSource)toast(", "else if(j.native&&!res.gridSource)toast('Kein Analysebericht gefunden. Klassische Analyse aktiv.',4100);else if(res.gridSource)toast(")
s=s.replace('id="localOpen">','id="localOpen" title="Öffnet eine Audiodatei mit passendem Phase-1-Bericht im gleichen Ordner">')
Path('app.html').write_text(s)
s=s.replace("function mapDropLights(a){",Path('context.js').read_text()+"\nfunction mapDropLights(a){")
s=s.replace('analyseSet(A);suggest(A);return A;', 'analyseSet(A);musicalContext(A);suggest(A);return A;')
s=s.replace('const lift=a.beats[4*s.b0+8]??endTime;', 'const lift=project?.dynamicBass===false?(a.beats[4*s.b0+8]??endTime):densityGate(a,s);')
s=s.replace('function updateCard(){\n const c=chosen(),v=c.program;', 'function updateCard(){\n const c=chosen(),v=c.program;drawContext(c);')
s=s.replace('function initStudio(){',"""function initStudio(){
 $('densityChoice').onchange=()=>{
   if(!project||isIdle)return;
   project.dynamicBass=$('densityChoice').checked;
   mapDropLights(A);musicalContext(A);refreshScore();bassControls();stash();updateCard();
   toast(project.dynamicBass?'Bassfolgen nach Anschlägen':'Bassfolgen ab Beat 9 · wie in 1.3.1')
 };
""")
s=s.replace('<div id="stCustom"', '''<details id="musicContext" style="border:1px solid #ffffff20;background:#11141f;padding:10px;border-radius:10px;margin:9px 0;color:#e2ebff;font-size:12px">
 <summary style="cursor:pointer;font-weight:650;color:#85e6d6">Musikalischer Kontext</summary>
 <div style="margin-top:10px" id="contextStats"></div>
 <div id="tensionCurve" style="display:flex;align-items:end;gap:4px;height:38px;margin:8px 0 4px"></div>
 <div style="color:#afb6cc">Geschätzte Spannung pro Takt · ? = Hörvorschlag</div>
 <div id="ctxList" style="display:flex;flex-wrap:wrap;gap:5px;margin:9px 0;max-height:122px;overflow:auto"></div>
 <label style="display:flex;align-items:center;gap:6px"><input type="checkbox" id="densityChoice" style="width:auto;accent-color:#68dfc7">Techno · Bassfolgen nach Anschlägen</label>
 <div style="color:#afb6cc;margin-top:5px">Aus = zusätzliche Bassimpulse erst ab Beat 9. Die Hauptkicks bleiben gleich.</div>
 </details><div id="stCustom"''',1)
s=s.replace('ms-phase2-analysis','ms-phase3-analysis')
Path('app.html').write_text(s)
def change(x,y):
 global s
 assert s.count(x)==1,(x,s.count(x))
 s=s.replace(x,y)
change('function suggest(a){',Path('engine.js').read_text()+'\n'+Path('director.js').read_text()+'\nfunction suggest(a){')
change('seed=p.seed;arrangeSet(a);','seed=p.seed;arrangeSet(a);buildDirection(a,p,g);')
change('c.suggestion=z;c.mark=String(Math.round(c.t*1000));','c.mark=String(Math.round(c.t*1000));scoreDirection(c,z,fixed);c.suggestion=z;')
change('const geometry=dropGeometry(rig,dir,I,t);','const geometry=dropGeometry(rig,dir,I,t);directFrame(dir,t,geometry);')
change('if(geometry?.heads)dropAxes(h,geometry);','if(geometry?.heads)dropAxes(h,geometry);directAxes(h,dir,t);')
change('if(bridge)shutter=connectLevel(h,bridge,shutter);','if(bridge)shutter=connectLevel(h,bridge,shutter);shutter=directorLevels(h,dir,shutter);')
change('showStyle=b.dataset.style;setMode','showStyle=b.dataset.style;if(project&&!isIdle){suggest(A);stash()}setMode')
change('drawContext(c);\n $(\'stCuesRow\')','drawContext(c);directionPanel(c);\n $(\'stCuesRow\')')
change('function initStudio(){','function initStudio(){bindDirector();')
change('stash();drawContext(c)','stash();suggest(A);fillStudio()')
change('<details id="musicContext"', '''<div id="dirPanel" style="border:1px solid #61d6c644;border-radius:10px;padding:10px;background:#102123;color:#e3faf6;font-size:12px;margin:9px 0">
<div class="stFlex"><label style="display:flex;align-items:center;gap:6px;cursor:pointer;font-weight:650"><input id="dirActive" type="checkbox" style="width:auto;accent-color:#77efd3">Lichtregie</label><span id="dirShape" style="color:#83e5cf"></span><button type="button" id="dirChange">Variante ↻</button></div>
<div id="dirText" style="line-height:1.45;margin-top:6px;color:#c3dad7"></div>
<div class="stFlex" style="margin-top:8px"><button type="button" id="takeBack" title="Zur vorherigen Fassung der ganzen Show" aria-label="Vorherige Fassung">‹</button><span id="takeName" style="font-weight:650"></span><label style="display:flex;align-items:center;gap:6px;color:#9fbcb7">Code<input id="takeCode" type="text" spellcheck="false" autocomplete="off" maxlength="16" title="Gleicher Track, gleicher Stil und gleicher Code ergeben dieselbe Show" style="width:118px;background:#0b1819;border:1px solid #61d6c644;border-radius:6px;color:#e3faf6;padding:4px 6px;font:inherit"></label></div></div>
<details id="musicContext"''')
s=s.replace('ms-phase3-analysis','ms-phase4-analysis')
Path('app.html').write_text(s)
change('const black = bridge?.pre?+bridge.mute:',"const black = dir?.c.direction&&!dir.pr?.scene?(dir.c.direction.next?.quiet&&gap&&I.toDrop<.16?1:0):bridge?.pre?+bridge.mute:")
change('const spread=(.69+.24*u+.055*a)*(1-.47*coil);','const spread=(.69+.24*u+.055*a)*(1-.47*coil)*(v.concertWidth??1);')
change('directFrame(dir,t,geometry);','''directFrame(dir,t,geometry);
  if(geometry?.rays&&dir?.c.direction&&!dir.c.edited.laser&&!dir.pr?.scene){
    const c=dir.c,v=c.direction,prev=A.phrases[c.idx-1]?.direction;
    geometry.concertWidth=lerp(prev?.main?prev.width:v.width,v.width,ease(clamp(dir.u*6)))
  }''')
s=s.replace('ms-phase3-analysis','ms-phase4-analysis')
Path('app.html').write_text(s)
# Planned looks take the place of the fixed banks and of the fixed left/right change.
change('const draw=lerp(1,mask,r.weight*(.85-.24*r.drive));','const draw=d.c.direction?1:lerp(1,mask,r.weight*(.85-.24*r.drive));')
change('const strike=p.breakIn?1:','const strike=directStrike(h,v,p,same)??(p.breakIn?1:')
change('p.cycle===1?.36:.18;','p.cycle===1?.36:.18);')
change('if(side!==r.side||!r.amp)return bed;',"if(!r.amp||side!==r.side&&(r.hot||dir?.c.direction?.look.strike!=='unison'))return bed;")
change('function rollHead(h,r,base){','function rollHead(h,r,base,dir){')
change('roll?rollHead(h,roll,h.ci)','roll?rollHead(h,roll,h.ci,dir)')
change('yaw=ray.yaw;el=ray.el;tg=null','if(geometry.cue)on=directRay(geometry.cue,lp,ray,on,pair,sx,kk,em.top);\n        yaw=ray.yaw;el=ray.el;tg=null')
change('const bl = Math.max(clamp((flashEnd-showT)*2.5),','const bl = Math.max(clamp((flashEnd-showT)*2.5),(dir?.flare||0)*live,')
change("h.f = h.i / cnt[h.type];","h.f = h.i / cnt[h.type]; h.rank = Math.min(h.i, cnt[h.type] - 1 - h.i);")
# The same seed renders the same video, including confetti and sparks.
change('const rnd = (a = 0, b = 1) => a + Math.random() * (b - a);','let fxRandom = Math.random;\nconst rnd = (a = 0, b = 1) => a + fxRandom() * (b - a);')
change('for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;',"const noiseRandom=liRandom('demo'); for (let i = 0; i < nd.length; i++) nd[i] = noiseRandom() * 2 - 1;")
change('s.start(t, Math.random());','s.start(t, noiseRandom());')
change('const s = Math.random() < .5 ? -1 : 1; c.p.set','const s = fxRandom() < .5 ? -1 : 1; c.p.set')
change('if (e < 0 && Math.random() < dt * 22)','if (e < 0 && fxRandom() < dt * 22)')
change('  // deterministic start state','  // deterministic start state\n  fxRandom=liRandom(project?.seed??0,"video",start);')
change('renderMode = false; resetEvents(audio.currentTime-.001);','renderMode = false; fxRandom=Math.random; resetEvents(audio.currentTime-.001);')
change("""    const old={shape:project.shape,color:project.color};project.seed=hash(project.seed+117);changeSeed(A,old);rememberDesign();refreshScore();stash();fillStudio();
    toast('Neuer Vorschlag. Deine eigenen Änderungen bleiben erhalten.')""","    showTake((project.take|0)+1)")
change('<div id="prog" class=',Path('blind.html').read_text()+'<div id="prog" class=')
change('<button id="stPlay"', '<button id="blindLaunch" title="Zwei 30-Sekunden-Ausschnitte ansehen">Blindtest</button><button id="stPlay"')
change('function initStudio(){bindDirector();',Path('blind.js').read_text()+'\nfunction initStudio(){bindDirector();setupBlind();')
change("if($('qual').value==='auto'&&!recMode", """if(blindRun?.running){if(blindRun.last)blindRun.dt.push(now-blindRun.last);blindRun.last=now}
  if(!blindRun&&$('qual').value==='auto'&&!recMode""")
change('function stash(checkpoint=false){','function stash(checkpoint=false){if(blindRun)return false;')
change('if(e.repeat||e.altKey||e.metaKey)return;', 'if(blindRun||e.repeat||e.altKey||e.metaKey)return;')
s=s.replace('ms-phase4-analysis','ms-phase5-analysis')
Path('app.html').write_text(s)
change('if(!blindRun&&$(\'qual\')','if(!blindRun&&$(\'qual\')')
change('if(!project||isIdle||loadingScore||A.id!==project.id)return false;', 'if(!project||isIdle||loadingScore||A.id!==project.id)return false;')
s=s.replace('ms-phase5-analysis','ms-beta2-analysis').replace('Lichtshow zu deinem Set</h1>', 'Lichtshow zu deinem Set</h1>').replace('Mit Analyse laden</button>', 'Analysebericht nutzen</button>')
s=s.replace('Öffnet eine Audiodatei mit passendem Phase-1-Bericht im gleichen Ordner','Wähle die Audiodatei. Ein gleichnamiger Bericht mit der Endung .analysis.json wird mitgeladen.')
s=s.replace('Ziehe deinen Track ins Fenster oder öffne ihn mit Strg + O. Deine Musik bleibt auf dem PC.', 'Mainstage 2.0 Beta 2 · Strg + O öffnet einen Track. Deine Musik bleibt auf diesem PC.')
Path('app.html').write_text(s)
p=Path('Hinweise.txt')
p.write_text(p.read_text().replace('Mainstage 1.3.1 · Windows x64','Mainstage 2.0 Beta 2 · Windows x64\nPython 3.12.10 Embeddable Distribution · siehe Runtime/LICENSE.txt'))
change('<h1>Lichtshow zu deinem Set</h1>', '''<h1>Lichtshow zu deinem Set</h1>
<label style="display:block;color:#9ce8d9;font-size:14px;cursor:pointer"><input id="autoAI" type="checkbox" checked style="width:auto;accent-color:#77efd3"> KI-Analyse · All-In-One-Infer + Demucs</label>
<div style="color:#bcc4d3;font-size:12px;margin:6px auto">Einmalig ca. 850 MB Download · lokale CPU-Analyse · Modellrechte vor kommerzieller Nutzung klären</div>''')
change('const bytes=await blob.arrayBuffer();let audioId=',"""if(!demoFile&&!j.native&&window.chrome?.webview&&$('autoAI').checked)await inferJob(blob,j);
    checkJob(j);setProg(.11,'Kicks und Lichtregie …');
    const bytes=await blob.arrayBuffer();let audioId=""")
change('Hilfsprozess nicht verfügbar. Klassische Analyse aktiv.', 'KI nicht verfügbar · klassische Analyse aktiv. Hilfe im Kurzstart.')
change("raw.beats=beats;raw.secT=sections;", """raw.beats=beats;raw.secT=sections;
 if(g.ai){raw.ai=true;analyseSet(raw);musicalContext(raw)}""")
change("A.gridSource?' · Raster '+A.gridSource:''", "A.ai?' · KI + Demucs':A.gridSource?' · Raster '+A.gridSource:''")
change("if(matches<Math.max(2,bars*.65)", """if(g.ai){
   for(let i=0;i<beats.length;i++)beats[i]=near(g.beats,beats[i],Math.min(.09,raw.period*.23))??beats[i];
   matches=0;
   for(let k=0;k<bars;k++)if(near(g.beats,beats[k*4],.01)!==null)matches++
 }
 if(matches<Math.max(2,bars*.65)""")
# stage dressing and lamp physics
change('const jets = [], CONF',Path('stage.js').read_text()+'\nconst jets = [], CONF')
change('new THREE.InstancedMesh(g, alu, tubes.length)','new THREE.InstancedMesh(g, trussMat, tubes.length)')
change('Math.exp(-S.dropT*3.1)','Math.exp(-S.dropT*3.1)*(1-Math.exp(-S.dropT/.035))')
change('blind.forEach(m => m.material.color.setRGB(bl * 7, bl * 4.6, bl * 2.5)); flare.forEach(s => s.material.opacity = bl * .5);',
 """blind.forEach(m => filament(bl,m.material.color)); flare.forEach(s => {filament(bl||1,s.material.color,1/7);s.material.opacity = bl * .5});
  dressStage(dt,I,dir,manual,live,manual?sc.tubes*.01:1,g.beat,firstFrame);""")
change('white, st * 55 + bl * 30)','bl>st?filament(bl,tmpC,1/7/Math.max(bl,.001)):white, st * 55 + bl * 30)')
change('if(rig)motor(h,dt,firstFrame);','if(rig||dir?.c.direction)(dir?.c.direction?directMotor:motor)(h,dt,firstFrame);')
# --- build-up and drop ---
exec(Path('buildup.py').read_text())
# --- drop pictures ---
exec(Path('drops.py').read_text())
# --- rekordbox ---
exec(Path('rekordbox.py').read_text())
# --- second window with scenes ---
exec(Path('pult.py').read_text())
# --- show file ---
exec(Path('showfile.py').read_text())
# --- listening for Trap and Dubstep ---
exec(Path('dub.py').read_text())
# --- free selection ---
exec(Path('spots.py').read_text())
# --- entrance of a drop ---
exec(Path('entry.py').read_text())
exec(Path('rise.py').read_text())
# --- length of the build-up, entrance of every drop, AI grid ---
exec(Path('lead.py').read_text())
# --- playback ---
exec(Path('live.py').read_text())
# --- export ---
exec(Path('export.py').read_text())
# --- show planned by Claude ---
exec(Path('claude.py').read_text())
# beams are hottest where they leave the lens
change('ph*=1.+.11*exp(-max(0.,P.y)*.65);','ph*=1.+.11*exp(-max(0.,P.y)*.65);ph*=1.+.75*exp(-t*.62);')
# Only for the test on Windows: lets the test read the state of the running show. Never set for a release.
if os.environ.get('MAINSTAGE_TEST'):change('window.__ok = true;','window.__ok = true;window.__e=x=>eval(x);')
# The library of the Claude API comes last, so that no replacement above looks into it.
sdk=Path('sdk/anthropic.js').read_text()
assert '</script' not in sdk and '<!--' not in sdk
change('<!-- Bundled libraries and fonts','<!-- Bundled libraries and fonts\n@anthropic-ai/sdk 1.25.0, Apache License 2.0 and MIT License, see Hinweise.txt\n')
change('<script>(()=>{var Og','<script>'+sdk+'</script>\n<script>(()=>{var Og')
Path('app.html').write_text(s)
