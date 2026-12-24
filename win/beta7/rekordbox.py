# rekordbox collection: connects rekordbox.js with loading, analysis, AI grid and start page.
change('function rhythmMap(a){',Path('tempo.js').read_text()+'\n'+Path('rekordbox.js').read_text()+'\nfunction rhythmMap(a){')
change('<div class="row"><label class="btn pri up">','''<div style="font-size:13px;color:#bcc4d3;margin:6px auto 12px;display:flex;gap:10px;align-items:center;justify-content:center;flex-wrap:wrap"><label style="cursor:pointer"><input id="rbUse" type="checkbox" disabled style="width:auto;accent-color:#77efd3"> <span id="rbState">rekordbox</span></label><label class="btn up" title="In rekordbox: Datei > Sammlung im xml-Format exportieren">rekordbox-XML laden<input type="file" id="rbFile" style="position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer;font-size:0" accept=".xml,text/xml,application/xml" aria-label="rekordbox-XML laden"></label></div>
  <div class="row"><label class="btn pri up">''')
change('function bindBass(){','function bindBass(){\n bindRekordbox();')
change("if (/\\.lrc$/i.test(f.name)){loadVerseFile(f);return}","if (/\\.lrc$/i.test(f.name)){loadVerseFile(f);return}\n  if (/\\.xml$/i.test(f.name)){rbLoad(f);return}")
# The grid replaces our beat tracking before anything is measured per beat
change('async function analyze(ab, durHint, P) {','async function analyze(ab, durHint, P, entry=null) {')
# The raw low hits still contain bass notes and lag behind. Only the checked kicks measure the offset.
change('  beats = buLockBeats(smoothBeats(beats),pickHits(lowR,fps,.13).t);','''  const lows=pickHits(lowR,fps,.13);
  beats = buLockBeats(smoothBeats(beats),lows.t);
  // One tempo per track is not enough for mashups. Long sets already follow their local tempo.
  const lm=pct(lowR,.99)||1e-9,fm=pct(fullR,.99)||1e-9,level=(l,r)=>{let s=0;const i=Math.max(0,Math.round(l*fps)),j=Math.min(N,Math.max(i+1,Math.round(r*fps)));for(let f=i;f<j;f++)s+=.6*lowR[f]/lm+.4*fullR[f]/fm;return s/Math.max(1,j-i)};
  const jump=dur>420||entry?null:tpBeats(on,fps,dur,rb,level);
  if(jump)beats=jump.beats.slice();
  let box=null;
  if(entry){
   const p=60/rb,own=Array.from(beats);while(own[0]-p>=-.001)own.unshift(own[0]-p);while(own.at(-1)<dur)own.push(own.at(-1)+p);
   box=rbFit(entry,dur,checkKicks(realKicks(lows,chs,sr,own,p),lows,lowR,fps,own,p).t);
   if(box.beats)beats=box.beats.slice()
  }''')
change('  const pad = (4 - bo) % 4;','''  // The extra beats in front of the grid shift the first downbeat
  if(box?.beats)bo=(beats.findIndex(t=>Math.abs(t-box.beats[0])<1e-6)+box.first)%4;
  if(jump)bo=(beats.findIndex(t=>Math.abs(t-jump.beats[0])<1e-6)+jump.first)%4;
  const pad = (4 - bo) % 4;''')
change('secT, bpm: rb, p8,','secT, bpm: box?.beats?box.bpm:rb, box:box&&{...box,beats:!!box.beats}, p8,')
change("const result=await analyze(bytes,dur,progress);","const result=await analyze(bytes,dur,progress,j.box);")
change("key='analysis.v3:flow:'+sum;","key='analysis.v4:flow:'+(j.box?'rb'+rbSign({grid:j.box.grid,cues:[]})+':':'')+sum;")
change('const res=await rawAnalysis(bytes,dur,j);checkJob(j);','''if(!demoFile)j.box=await rbPick(blob,name,dur);
    const res=await rawAnalysis(bytes,dur,j);checkJob(j);
    if(rbFinish(res,j.box))audioId+='-rb1-'+rbSign(j.box);''')
change('if(!hadDraft&&!res.gridSource)for','if(!hadDraft&&!res.gridSource&&!res.box?.beats)for')
# The AI keeps its sections, the beats stay with rekordbox
change('if(g.ai){\n   for(let i=0;i<beats.length;i++)','if(raw.box?.beats)matches=beats.set(raw.beats)??bars;\n else if(g.ai){\n   for(let i=0;i<beats.length;i++)')
change('const aligned=edge===null?null:near(g.down,edge,.10);','const aligned=edge===null?null:raw.box?.beats?near(raw.beats.filter((t,i)=>i%4===0),edge,raw.period*2):near(g.down,edge,.10);')
change('raw.beats=g.ai?','raw.beats=g.ai&&!raw.box?.beats?')
change("curName+(A.ai?","curName+(A.box?.beats?' · rekordbox':'')+(A.ai?")
change("    $('prog').classList.add('hidden');\n    audio.currentTime = 0;","""    if(j.box)toast(res.box?.beats?'rekordbox-Raster aktiv · '+res.box.bpm.toLocaleString('de-DE')+' BPM · Versatz '+Math.round(res.box.offset*1000)+' ms ausgeglichen'+(res.boxCues?.length?' · '+res.boxCues.length+' Cues':''):'rekordbox-Raster nicht genutzt: '+(res.box?.why||'unbekannter Grund')+' Eigene Analyse aktiv.',6500);
    $('prog').classList.add('hidden');
    audio.currentTime = 0;""")
# Cues appear with the listening marks
change(" // Compare four-bar phrases, with bounded search"," for(const c of a.boxCues||[])mark('Cue'+(c.num>=0?' '+String.fromCharCode(65+c.num):'')+(c.name?' '+c.name:''),c.t,c.t+.1,'Aus rekordbox','hoch');\n // Compare four-bar phrases, with bounded search")
# Mashups often put a pick-up bar with vocals or a fill in front of the drop. It still belongs to the build-up.
change('  const {lab, p8} = labelBars({beats, nbar, lowB, midB, highB, fullB, hits, midEnv: M, fps, Pm});','''  const {lab, p8} = labelBars({beats, nbar, lowB, midB, highB, fullB, hits, midEnv: M, fps, Pm});
  if(jump)tpPickup(lab,k=>level(beats[4*k],beats[4*k+4]??dur));''')
