# Show file: connects showfile.js with loading, analysis and the buttons.
change('function rhythmMap(a){',Path('showfile.js').read_text()+'\nfunction rhythmMap(a){')
change('<button id="stSave">Show speichern</button>','<span><button id="stFile" title="Speichert die Show mit dem Track in einer Datei. Öffnen mit „Show öffnen“.">Als Datei</button> <button id="stSave">Show speichern</button></span>')
change('<button class="btn hidden" id="localOpen"','<label class="btn up" title="Öffnet eine gespeicherte Show mit ihrem Track (.mainstage)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M10 10v6l5-3z"/></svg>Show öffnen<input type="file" class="fi" accept=".mainstage" aria-label="Gespeicherte Show öffnen"></label>\n  <button class="btn hidden" id="localOpen"')
assert s.count('accept="audio/*,.wav,.mp3,.flac,.ogg,.m4a,.aac"')==2
s=s.replace('accept="audio/*,.wav,.mp3,.flac,.ogg,.m4a,.aac"','accept="audio/*,.wav,.mp3,.flac,.ogg,.m4a,.aac,.mainstage"')
change("if (f) loadBlob(f, f.name.replace(/\\.[^.]+$/, '')); e.target.value = '';","if (f) openTrack(f); e.target.value = '';")
change("else loadBlob(f, f.name.replace(/\\.[^.]+$/, ''));","else openTrack(f);")
change('initDesk();bindPult();','initDesk();bindShowFile();bindPult();')
# The file brings its own grid and sections. No AI run and no rekordbox lookup.
change("if(!demoFile&&!j.native&&window.chrome?.webview","if(!demoFile&&!j.show&&!j.native&&window.chrome?.webview")
change('if(!demoFile)j.box=await rbPick(blob,name,dur);','if(j.show)j.box=sfEntry(j.show);else if(!demoFile)j.box=await rbPick(blob,name,dur);')
change("if(rbFinish(res,j.box))audioId+='-rb1-'+rbSign(j.box);","if(j.show){audioId+='-show1-'+j.show.id;res.secT=j.show.times.map(s=>({...s}));sfSeed(j.show,audioId,res.dur)}\n    else if(rbFinish(res,j.box))audioId+='-rb1-'+rbSign(j.box);")
change("   box=rbFit(entry,dur,","   box=entry.show?{beats:entry.grid.slice(),first:0,bpm:entry.bpm,show:true}:rbFit(entry,dur,")
change("(A.box?.beats?' · rekordbox':'')","(A.box?.beats&&!A.box.show?' · rekordbox':'')")
change("if(j.box)toast(","if(j.show)toast('Show geöffnet. Änderungen bleiben auf diesem PC, „Als Datei“ sichert sie neu.',4200);\n    else if(j.box)toast(")
