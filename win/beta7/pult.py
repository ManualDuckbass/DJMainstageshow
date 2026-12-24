# Pult-Fenster: connects pultscenes.js and pult.js with the desk, the stage and the track schedule.
import json
change('function sceneAt(t){',Path('pultscenes.js').read_text()+'\nconst pultCss='+json.dumps(Path('pult.css').read_text()).replace('</','<\\/')+';\n'+Path('pult.js').read_text()+'\nfunction sceneAt(t){')
change('const sc=sceneAt(t), changed=','pultTick(dt,t,I);const sc=sceneAt(t), changed=')
change("if(mode==='live')return current;","if(mode==='live')return pultLive()||current;")
change('return cues[idx]?.scene||planned;','return cues[idx]?.show?pultCue(cues[idx],t,planned):cues[idx]?.scene||planned;')
change("if(c.scene)makeButton(row,'Laden'","if(c.scene&&!c.show)makeButton(row,'Laden'")
# Whoever touches the desk or picks another mode takes over from the scene
change('function setMode(m){',"function setMode(m){\n  if(m!=='live')pultDrop();")
change("function customize(){","function customize(){pultDrop();")
change("current=clone(scene);selectedBank=n;","pultDrop();current=clone(scene);selectedBank=n;")
change("undoing=true;current=old.current;","undoing=true;pultDrop();current=old.current;")
change("live:'Manuell – aktuelles Lichtbild für den ganzen Track'","live:pult.active?'Pult-Szene „'+(pultFind(pult.active.id)?.name||'')+'“ ab dem ersten Takt':'Manuell – aktuelles Lichtbild für den ganzen Track'")
change("mode==='live'?(selectedBank<0?'Eigene Auswahl'","mode==='live'?(pult.active?'Pult-Fenster':selectedBank<0?'Eigene Auswahl'")
# Movement and beat of a scene. The desk beat goes on while the music is paused.
change('g.beat=(I.b+I.bp)*Number(sc.tempo);','g.beat=sc.beat??(I.b+I.bp)*Number(sc.tempo);')
change('g.p=(g.beat/32)%1;','g.p=sc.progress??(g.beat/32)%1;')
change('if(isIdle){g.kick=S.kick=Math.exp(-I.bp*I.P*8);S.snare=I.bib%2?Math.exp(-I.bp*I.P*11):0}','if(isIdle||sc.free){const c=sc.free?sc.clock:I.b+I.bp,bp=c-Math.floor(c);g.kick=S.kick=Math.exp(-bp*I.P*8);S.snare=Math.floor(c)%2?Math.exp(-bp*I.P*11):0}')
change("sc.strobe==='beat'?(I.bp<.16?.82:0)","sc.strobe==='beat'?((sc.clock??I.bp)%1<.16?.82:0)")
change("((t*Number(sc.strobe))%1<.38?.84:0)","(((sc.free?showT:t)*Number(sc.strobe))%1<.38?.84:0)")
change('HP[cfg.move](h,g);\n','HP[cfg.move](h,g);\n  if(sc.size!==undefined){h.P*=sc.size;h.T=lerp(tl_(h,.5),h.T,sc.size)}\n')
for x in ["lerp(16, 8.5, I.secP)","lerp(4, -1, I.secP)","kk * 4 * (1 - I.secP)","lerp(.12, .6, I.secP)","(.4 + .6 * I.secP));"]:
 if x.startswith('(.4'):change("((q % 8) / 7) * (.4 + .6 * I.secP)","((q % 8) / 7) * (.4 + .6 * (sc?.progress??I.secP))")
 else:change(x,x.replace('I.secP','(sc?.progress??I.secP)'))
# Mixer
change('if(rig&&h.ready)shutter*=1-ease(clamp(h.ready*3));','if(rig&&h.ready)shutter*=1-ease(clamp(h.ready*3));\n    shutter=pultShutter(h,shutter);')
change("lp = second && 'l2' in look ? look.l2 : look.l, tb","lp = pultLaser(second && 'l2' in look ? look.l2 : look.l), tb")
change("const lv = !lp || lp==='off' || !FX.laser ? 0 : manual","const lv = !lp || lp==='off' || !FX.laser ? 0 : pultFlash('laser')?1:pultGain('laser')*(manual")
change("calm ? .28 : .5, sd = I.s.b0","calm ? .28 : .5), sd = I.s.b0")
change("const lb = manual?sc.ledLevel","const lb = pultWall(manual?sc.ledLevel")
change("+ .004; ledU.uBright.value = lb;","+ .004); ledU.uBright.value = lb;")
change("ringU.uLv.value = live * GAIN * (","ringU.uLv.value = live * GAIN * pultTubes(")
change("const bl = Math.max(clamp((flashEnd-showT)*2.5)","const bl = pultGain('blind')*Math.max(pultFlash('blind')?1:clamp((flashEnd-showT)*2.5)")
change("if(showT<burstEnd&&FX.strobe)st=(showT*9)%1<.45?GAIN:0;","if((showT<burstEnd||pultFlash('strobe'))&&FX.strobe)st=(showT*9)%1<.45?GAIN:0;\n  st*=pultGain('strobe');")
# Buttons that open the window
icon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 4h10v6H4zM14 7h6v13H8V10M11 14h6M11 17h4"/></svg>'
change('Lichtpult</button><button id="openRig"','Lichtpult</button><button id="pultHome" class="btn" title="Szenen, Mixer und Szenen-Editor in einem eigenen Fenster">'+icon+'Pult-Fenster</button><button id="openRig"')
change('<button id="bEd" class="btn"','<button id="pultBar" class="btn" aria-label="Pult-Fenster" title="Pult-Fenster mit Szenen für Intro, Build-Up, Drop und Outro">'+icon+'<span>Pult-Fenster</span></button>\n    <button id="bEd" class="btn"')
change('<section id="cues" class="hidden">','<section id="cues" class="hidden">\n      <button id="pultDesk" style="width:100%;margin-bottom:12px" title="Mehrstufige Szenen, Mixer und Szenen-Editor in einem eigenen Fenster">Szenen für Drop, Build-Up und mehr im Pult-Fenster öffnen</button>')
change('initDesk();initStudio();','initDesk();bindPult();initStudio();')
# Another track or a restored plan resets the mode without a click
change('function loadCues(){\n','function loadCues(){\n  pultDrop();\n')
change("cues=b.cues||[];includeCues=!!project.custom;mode='auto';","pultDrop();cues=b.cues||[];includeCues=!!project.custom;mode='auto';")
