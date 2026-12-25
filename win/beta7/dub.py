# Trap and Dubstep: own listening. dub.js runs only when this genre is chosen while a track is loaded.
change('function rhythmMap(a){',Path('dub.js').read_text()+'\nfunction rhythmMap(a){')
change('async function analyze(ab, durHint, P, entry=null) {','async function analyze(ab, durHint, P, entry=null, dub=false) {')
change('const jump=dur>420||box?.beats?null:tpBeats(on,fps,dur,rb,level,tpDown,punch);','''const ears=dur<=420?{fps,low:Array.from(lowR),sn:Array.from(snR),high:Array.from(highR)}:null;
  const jump=dur>420||box?.beats?null:tpBeats(on,fps,dur,rb,level,dub?(b,l)=>dubDown(dubBeats(ears,b,dur))??tpDown(b,l):tpDown,steady?punch:null);''')
change('  const diffs = []; for (let i = 1; i < beats.length; i++) diffs.push','''  // The show needs the 140 grid. A track counted at 70 BPM gets one beat in between, by us here and by rekordbox below.
  if(dub&&!jump&&!box?.beats&&dur<=420&&60/rb>=dubConfig.slow){beats=dubDouble(beats,dur);rb*=2}
  if(dub&&!jump&&!box?.beats&&dur<=420&&60/rb<dubConfig.slow){
   const g=dubGrid(ears,on,rb,dur,beats);
   if(g){const own=g.beats.filter(t=>t<dur),first=dubDown(dubBeats(ears,own,dur))??tpDown(own,level);
    beats=g.beats;box={beats:g.beats.slice(),first,bpm:g.bpm,dub:true,why:box?.why}}
  }
  if(dub&&entry&&!entry.show&&dur<=420&&box?.beats&&!box.dub&&60/box.bpm>=dubConfig.slow){beats=dubDouble(box.beats,dur);box={...box,beats:beats.slice(),first:2*box.first%4,bpm:2*box.bpm}}
  // rekordbox may begin the bar on the snare. A clear snare on 3 decides.
  if(dub&&entry&&!entry.show&&box?.beats&&!box.dub&&60/box.bpm<dubConfig.slow){const o=dubDown(dubBeats(ears,box.beats.filter(t=>t<dur),dur));if(o!==null&&o!==box.first)box={...box,first:o,turned:true}}
  const diffs = []; for (let i = 1; i < beats.length; i++) diffs.push''')
change("  P(.97, 'Tonart und Farben …'); await tick();","""  const heard=dub&&dur<=420&&Pm<dubConfig.slow?dubListen(ears,beats,nbar,dur):null;
  if(heard?.lab&&!entry?.show)heard.lab.forEach((x,k)=>lab[k]=x);
  P(.97, 'Tonart und Farben …'); await tick();""")
change('hits, roll, hats, tone, env: {fps,','hits, roll, hats, tone, ...(heard?{dub:{half:heard.half}}:null), env: {fps,')
change("const result=await analyze(bytes,dur,progress,j.box);","const result=await analyze(bytes,dur,progress,j.box,!!j.dub);")
change("key='analysis.v4:flow:'+","key='analysis.v4:flow:'+(j.dub?'dub2:':'')+")

# Which listening a track gets. Drafts of older versions with own changes keep theirs.
change("    const res=await rawAnalysis(bytes,dur,j);checkJob(j);","    j.dub=j.show?!!j.show.dub:!demoFile&&(j.dub??dubWanted(audioId,j));\n    const res=await rawAnalysis(bytes,dur,j);checkJob(j);")
change("    res.id=audioId;\n","    res.trap=!!j.dub;if(j.dub&&!j.show){audioId+='-dub1';if(!readLocal('ms-show-v2:'+audioId,null))genre='trap'}\n    res.id=audioId;\n")
change("(A.box?.beats&&!A.box.show?","(A.box?.beats&&!A.box.show&&!A.box.dub?")
change('function prependBeats(n) { if (!n) return;','function prependBeats(n) { if (!n) return; if(A.dub)A.dub=null;')
# Sets over seven minutes keep the usual listening and the AI grid. No AI run and no AI grid for this listening. An edited older draft stays, with a hint how to get the new show.
change("&&$('autoAI').checked)await inferJob(blob,j);","&&$('autoAI').checked&&!(await dubFirst(blob,j)&&dur<=420))await inferJob(blob,j);")
change("    if(j.grid){\n","    if(j.grid&&!(j.dub&&dur<=420)){\n")
change("    if(j.invalid)toast(","    if(res.dub&&!j.show)toast('Dubstep-Analyse aktiv · '+Math.round(res.bpm)+' BPM · '+res.drops.length+(res.drops.length===1?' Drop':' Drops'),3500);\n    else if(j.stays)toast('Dein bearbeiteter Showplan bleibt. Das rekordbox-Raster gilt erst, wenn du die Änderungen an diesem Song zurücksetzt.',7000);\n    else if(j.kept)toast('Dein bearbeiteter Showplan bleibt. Für die neue Dubstep-Analyse oben noch einmal auf „Trap/Dubstep“ klicken.',7000);\n    else if(j.invalid)toast(")
# Changing between Trap/Dubstep and another genre needs the other analysis. The second time it comes from the cache.
change('function setGenre(v){\n if(!stylesByGenre[v])return;','function setGenre(v){\n if(!stylesByGenre[v])return;\n if(dubReload(v))return;')
# A refused rekordbox grid is reported as refused, also when the exact grid of this genre takes its place.
change("res.box?.beats?'rekordbox-Raster aktiv","res.box?.beats&&!res.box.dub?'rekordbox-Raster aktiv")
change("' ms ausgeglichen'+","' ms ausgeglichen'+(res.box.turned?' · Taktanfang nach der Snare korrigiert':'')+")

# The other genres get an exact grid too when the tracker slid off the beat. Drafts with own changes keep the grid they were made on.
change("  const diffs = []; for (let i = 1; i < beats.length; i++) diffs.push","""  if(!dub&&steady&&!jump&&!box?.beats&&dur<=420){const g=tpSteady(on,punch,fps,dur,rb,beats);if(g){beats=g.beats.filter(t=>t<dur);rb=g.bpm}}
  const diffs = []; for (let i = 1; i < beats.length; i++) diffs.push""")
change("async function analyze(ab, durHint, P, entry=null, dub=false) {","async function analyze(ab, durHint, P, entry=null, dub=false, steady=true) {")
change("const result=await analyze(bytes,dur,progress,j.box,!!j.dub);","const result=await analyze(bytes,dur,progress,j.box,!!j.dub,!j.edited);")
change("key='analysis.v4:flow:'+","key='analysis.'+(j.edited?'v4':'v7')+':flow:'+")
change("    const res=await rawAnalysis(bytes,dur,j);checkJob(j);","""    j.edited=dubDrafts(audioId).some(d=>d.dub===!!j.dub&&d.edits);
    // Own changes were made on the grid of that time. A rekordbox grid that was refused then would replace them.
    if(j.edited&&j.box&&!j.box.show&&!dubDrafts(audioId).some(d=>d.box&&d.dub===!!j.dub&&d.edits)){j.box=null;j.stays=true}
    const res=await rawAnalysis(bytes,dur,j);checkJob(j);""")
# A clear half-time track keeps the sections of its bass, whatever genre plays it: the usual labels take growls and fills for drops.
change("  P(.97, 'Tonart und Farben …'); await tick();","""  const other=!dub&&steady&&!entry?.show&&dur<=420&&Pm<dubConfig.slow?dubForeign(ears,beats,nbar,dur):null;
  if(other)other.forEach((x,k)=>lab[k]=x);
  P(.97, 'Tonart und Farben …'); await tick();""")
