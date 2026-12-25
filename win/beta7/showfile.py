# Show file: connects showfile.js with loading, analysis and the buttons.
change('function rhythmMap(a){',Path('showfile.js').read_text()+'\nfunction rhythmMap(a){')
change('<button id="stSave">Show speichern</button>','<span><button id="stFile" title="Speichert die Show mit dem Track in einer Datei. Laden mit „Show laden“ auf der Startseite.">Als Datei speichern</button> <button id="stSave">Show speichern</button></span>')
# Start page: own button at the bottom. With a track loaded: save button next to "Show bearbeiten".
icon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M10 10v6l5-3z"/></svg>'
change('  <small>Mainstage 2.0 Beta 2 · ','  <div class="row" id="showRow"><label class="btn up" title="Lädt eine gespeicherte Show mit ihrem Track (.mainstage)">'+icon+'Show laden<input type="file" class="fi" accept=".mainstage" aria-label="Gespeicherte Show laden"></label><span>Gespeicherte Show-Datei (.mainstage) mit Track und allen Lichtern öffnen</span></div>\n  <small>Mainstage 2.0 Beta 2 · ')
change('Show bearbeiten</button>\n</div>','Show bearbeiten</button>\n <button id="saveShow" aria-label="Show speichern" title="Speichert die ganze Show mit dem Track in einer Datei (.mainstage)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M5 3h11l4 4v14H4V4zM8 3v6h7V3M8 21v-7h8v7"/></svg>Show speichern</button>\n</div>')
change('#genreModes,#openStudio{display:flex;align-items:center;gap:2px;','#showRow{margin-top:14px;padding-top:14px;border-top:1px solid #ffffff20;font-size:12px;color:#bcc4d3}#showRow .btn{border-color:#77efd3;color:#c9fff1}#intro #showRow{max-width:none}@media(max-width:890px){#intro #showRow{display:flex}#intro #showRow .btn{width:auto}}@media(max-width:1350px){#genreBar #saveShow{font-size:0;gap:0;padding:0 12px}}\n#genreModes,#openStudio,#saveShow{display:flex;align-items:center;gap:2px;')
change('#genreBar #openStudio{color:','#genreBar #openStudio,#genreBar #saveShow{color:')
change('#openStudio svg{','#openStudio svg,#saveShow svg{')
change('#genreBar #openStudio:hover{','#genreBar #openStudio:hover,#genreBar #saveShow:hover{')
change('body.home #openStudio,','body.home #openStudio,body.home #saveShow,body:not(.loadedShow) #saveShow,')
change('#genreBar #openStudio{padding:0 8px}#genreModes,#openStudio{height:36px}','#genreBar #openStudio,#genreBar #saveShow{padding:0 8px}#genreModes,#openStudio,#saveShow{height:36px}')
assert s.count('accept="audio/*,.wav,.mp3,.flac,.ogg,.m4a,.aac"')==2
s=s.replace('accept="audio/*,.wav,.mp3,.flac,.ogg,.m4a,.aac"','accept="audio/*,.wav,.mp3,.flac,.ogg,.m4a,.aac,.mainstage"')
change("if (f) loadBlob(f, f.name.replace(/\\.[^.]+$/, '')); e.target.value = '';","if (f) openTrack(f); e.target.value = '';")
change("else loadBlob(f, f.name.replace(/\\.[^.]+$/, ''));","else openTrack(f);")
change('initDesk();bindPult();','initDesk();bindShowFile();bindPult();')
# The file brings its own grid and sections. No AI run and no rekordbox lookup.
change("if(!demoFile&&!j.native&&window.chrome?.webview","if(!demoFile&&!j.show&&!j.native&&window.chrome?.webview")
change('if(!demoFile)j.box=await rbPick(blob,name,dur);','if(j.show)j.box=sfEntry(j.show);else if(!demoFile)j.box=await rbPick(blob,name,dur);')
change("if(rbFinish(res,j.box))audioId+='-rb1-'+rbSign(j.box);","if(j.show){audioId+='-show1-'+j.show.id;res.secT=j.show.times.map(s=>({...s}));sfSeed(j.show,audioId,res.dur)}\n    else if(rbFinish(res,j.box))audioId+='-rb1-'+rbSign(j.box);")
change("  if(entry)box=rbFit(entry,dur,","  if(entry)box=entry.show?{beats:entry.grid.slice(),first:0,bpm:entry.bpm,show:true}:rbFit(entry,dur,")
change("(A.box?.beats?' · rekordbox':'')","(A.box?.beats&&!A.box.show?' · rekordbox':'')")
change("if(j.box)toast(","if(j.show)toast('Show geladen. Änderungen bleiben auf diesem PC, „Als Datei speichern“ sichert sie neu.',4200);\n    else if(j.box)toast(")
