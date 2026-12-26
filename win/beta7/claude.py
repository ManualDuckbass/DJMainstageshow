# Show planned by Claude: connects claude.js with planning, loading and the surface.
change('function suggest(a){',Path('claude.js').read_text()+'\nfunction suggest(a){')
change(' for(const plan of plans){\n  const c=plan.c,b=ctx.bars.slice'," clLook(a,plans,p,genre,{images:g.images,tidy:p.focusDrop!==false,fixed:theme!=='song',stay:$('cchg').value==='stay'});\n for(const plan of plans){\n  const c=plan.c,b=ctx.bars.slice")
change('scoreDirection(c,z,fixed);c.suggestion=z;','scoreDirection(c,z,fixed);clScore(c,z,fixed);c.suggestion=z;')
change("(dropStyle==='system'&&d.sysWhy||d.why)","(clWhy(c)||dropStyle==='system'&&d.sysWhy||d.why)")
change(' applyTake(n);rememberDesign();refreshScore();stash();fillStudio();toast(message??'," const planned=clOff();applyTake(n);rememberDesign();refreshScore();stash();fillStudio();toast(planned?'Vorschlag des Programms. Die Show von Claude schaltest du im Feld „Claude“ wieder ein.':message??")
# Every way a stored plan comes in: loading a track, the saved state, a show file (it is stored first, then loaded).
assert s.count('project.spots=spClean(project.spots);')==2
s=s.replace('project.spots=spClean(project.spots);','project.spots=spClean(project.spots);project.ai=clClean(project.ai,Object.keys(stylesByGenre))||undefined;')
change("  ensureAudio(); audio.pause(); setPlay(false); for(const id in PAN) panel(id,false);\n  $('intro')","  clStop(); ensureAudio(); audio.pause(); setPlay(false); for(const id in PAN) panel(id,false);\n  $('intro')")
change("    setProg(1,'Lichter vorbereiten …');","    // Another track may have been opened while Claude was planning. Then this one must not start any more.\n    if(!demoFile&&!j.show){await clOnLoad();if(pendingAnalysis||A!==res)return}\n    setProg(1,'Lichter vorbereiten …');")
change('function fillStudio(){','function fillStudio(){clPanel();')
change('initDesk();bindShowFile();','initDesk();bindClaude();bindShowFile();')
# Start page, loading screen, studio, dialog for the key
change('>Analyse abbrechen</button></div>','>Analyse abbrechen</button><button id="clSkip" class="btn hidden" style="margin-top:15px">Ohne Claude starten</button></div>')
change('Modellrechte vor kommerzieller Nutzung klären</div>','''Modellrechte vor kommerzieller Nutzung klären</div>
<div id="clStart"><label><input id="clAuto" type="checkbox" disabled> Claude plant die Lichtshow</label><button type="button" id="clConnect">Mit Claude verbinden</button><div id="clHint"></div></div>''')
change('<div id="stStrip" ','''<div id="clBox"><div class="stFlex"><b>Claude</b><label id="clOnRow" class="hidden"><input id="clOn" type="checkbox"> Show aktiv</label><span id="clCost"></span></div>
 <div id="clIdea"></div><input id="clWish" type="text" maxlength="500" placeholder="Wunsch, zum Beispiel: mehr Blau, ruhiger Anfang" aria-label="Wunsch an Claude">
 <div class="stFlex"><button type="button" id="clGo"></button><span id="clStep" role="status"></span></div></div>
 <div id="stStrip" ''')
change('<div id="prog" class=','''<div id="clDialog" class="panel mid hidden" role="dialog" aria-label="Mit Claude verbinden"><b>Mit Claude verbinden</b>
<ol><li>In der Claude Console anmelden und <a href="https://platform.claude.com/spending/billing" target="_blank" rel="noopener">Guthaben aufladen</a>.</li><li>Einen <a href="https://platform.claude.com/keys/api-keys" target="_blank" rel="noopener">API-Schlüssel anlegen</a> und kopieren.</li><li>Den Schlüssel hier einfügen.</li></ol>
<input id="clKeyField" type="password" autocomplete="off" spellcheck="false" placeholder="sk-ant-…" aria-label="API-Schlüssel">
<div id="clNote" role="status"></div><p>An Claude gehen Titel, Genre und die Messwerte der Analyse, nicht die Musik. Gib den Schlüssel niemandem weiter: Wer ihn hat, kann dein Guthaben verbrauchen.</p>
<div class="stFlex"><button type="button" id="clKeySave" class="btn">Verbinden</button><button type="button" id="clForget" class="btn">Entfernen</button><button type="button" id="clClose" class="btn">Schließen</button></div></div>
<div id="prog" class=''')
change('#showRow{margin-top:14px;','''#clStart{margin:10px auto;font-size:14px;color:#9ce8d9}#clStart label{cursor:pointer;margin-right:10px;font-size:14px}#clStart input,#clBox input[type=checkbox]{width:auto;accent-color:#77efd3}
#clConnect{background:#ffffff12;color:#e3faf6;border:1px solid #ffffff33;border-radius:8px;padding:5px 11px;font-size:13px;cursor:pointer}#clHint{color:#bcc4d3;font-size:12px;margin-top:5px}
#clBox{border:1px solid #8a7bff66;border-radius:10px;padding:10px;margin:9px 0;background:#171430;color:#e6e2ff;font-size:12px;line-height:1.45}#clBox .stFlex{flex-wrap:wrap}#clIdea{margin:6px 0}
#clWish,#clKeyField{width:100%;box-sizing:border-box;background:#0d0b1c;border:1px solid #8a7bff66;border-radius:7px;color:#fff;padding:8px 9px;font:inherit;margin:4px 0 8px}
#clDialog{z-index:9;width:min(480px,calc(100% - 32px));padding:22px;font-size:14px;line-height:1.5}#clDialog ol{padding-left:20px;margin:12px 0}#clDialog a{color:#b9adff}#clDialog p{color:#bcc4d3;font-size:12px}#clNote{min-height:1.5em;color:#ffd9a0}
#showRow{margin-top:14px;''')
with open('links.inc','a') as f:f.write('L"https://platform.claude.com/spending/billing",\nL"https://platform.claude.com/keys/api-keys",\n')
with open('Hinweise.txt','a') as f:f.write('\n\n@anthropic-ai/sdk 1.25.0\n'+Path('sdk/LICENSE').read_text()+'\n\n'+Path('sdk/LICENSE-MIT').read_text())
