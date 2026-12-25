# Free selection: connects spots.js with the timeline, the section editor, the show plan and the playback.
def between(start,end,new):
 global s
 assert s.count(start)==1 and s.count(end)==1,(start,end)
 a,b=s.index(start),s.index(end);assert a<b
 s=s[:a]+new+s[b:]
between('function hitBoundary(px, w) {',"tl.addEventListener('wheel', e => {",Path('spots.js').read_text())
# Sections keep the time they were given
change('function rebuild(A) {\n','function rebuild(A) {\n  const oldParts = A.phrases;\n')
change("  const drops = []; let run = 0;\n","  spSections(A, lab);\n  const drops = []; let run = 0;\n")
change('s.t0 = Math.max(0, barTime(A, s.b0)); s.t1 = barTime(A, s.b1);','s.t0 = Math.max(0, cutTime(A, s.b0)); s.t1 = cutTime(A, s.b1);')
change('arrange(A);mapKicks(A);','arrange(A);spKeepEdits(oldParts, A);mapKicks(A);')
change('  return {b, bp, bar, bib, lab, secP, toDrop, barF, P, s};','  return spInfo(A, t, {b, bp, bar, bib, lab, secP, toDrop, barF, P, s});')
change('len=n*4, t=barTime(a,i), until=barTime(a,end);','len=n*4, t=cutTime(a,i), until=cutTime(a,end);')
change('start:c.t,end:barTime(a,c.end),at:','start:c.t,end:cutTime(a,c.end),at:')
change('b=dpBeat(A,t)-start,','b=Math.max(0,dpBeat(A,t)-start),')
change('t0: i ? barTime(A, nearestBar(A, s.t0)) : 0}))','t0: !i ? 0 : s.x ? s.t0 : barTime(A, nearestBar(A, s.t0))}))')
change("for (let i = 1; i < A.secT.length; i++) A.secT[i].t0 = barTime(","for (let i = 1; i < A.secT.length; i++) if (!A.secT[i].x) A.secT[i].t0 = barTime(")
between('function splitAt(t) {','function setType(l) {','''function splitAt(t) {
  if (t < spMin || t > dur() - spMin) return;
  if (A.secT.some(s => Math.abs(s.t0 - t) < spMin)) { selSec = secIndexAt(t + spMin); drawTLBase(); markType(); return; }
  const i = secIndexAt(t);
  A.secT.splice(i + 1, 0, {t0: t, lab: A.secT[i].lab, x: 1}); selSec = i + 1; pick = null; rebuild(A); afterEdit(); spShow();
  toast('Genau bei ' + spTime(t) + ' geteilt. Jetzt den Typ wählen (z. B. Drop).', 2600);
}
''')
change('  A.secT[selSec].lab = l;\n','''  const own = spRange();
  if (own) {
    A.secT = spRetype(A.secT, own.t0, own.t1, l, dur()); selSec = secIndexAt(own.t0 + .002); pick = null;
    rebuild(A); afterEdit(); prevB = -1; spShow(); toast(SEC_DE[l] + ' genau von ' + spTime(own.t0) + ' bis ' + spTime(own.t1) + '.', 2400); return;
  }
  A.secT[selSec].lab = l;
''')
change("span = clamp((view1 - view0) * k, 8 * A.period / dur(), 1);","span = clamp((view1 - view0) * k, Math.min(1, 1 / dur()), 1);")
# While editing, the view only follows a playhead that runs out of it, never one that was left behind
change("if (!isIdle && playing && view1 - view0 < 1) { const p = audio.currentTime / dur(); if (p < view0 || p > view1) {","if (!isIdle && playing && !drag && view1 - view0 < 1) { const p = audio.currentTime / dur(), seen = spSeen; spSeen = p >= view0 && p <= view1; if (!spSeen && (seen || !spMode)) {")
change("function drawTLBase() {\n","function drawTLBase() {\n  spSeen = false;\n")
change("  // energy curve\n","  spWave(g, w, h);\n  // energy curve\n")
change("  const x = t2x(renderMode ? renderT : audio.currentTime, w);\n","  spDraw(tlg, w, h, d);\n  const x = t2x(renderMode ? renderT : audio.currentTime, w);\n")
change('aria-label="Zeitleiste: Klick springt, im Bearbeitungsmodus lassen sich Grenzen ziehen"','aria-label="Zeitleiste: Klick springt. Beim Bearbeiten wählt Klicken eine Stelle, Ziehen einen Bereich"')
# Playback
change(' const c=A.bars[I.bar],v=chapters[c.key],soft=',' const c=partAt(I),v=chapters[c.key],soft=')
change('const beat=I.b+I.bp,local=beat-c.i*4;','const beat=I.b+I.bp,local=Math.max(0,beat-c.i*4);')
change('A.bars[info(A,t).bar]?.program?.scene||null:null;','partAt(info(A,t))?.program?.scene||null:null;')
change("scoreValves(I,dir||(sc&&sc===A.bars[I.bar]?.program?.scene?{c:A.bars[I.bar]}:null),t);","scoreValves(I,dir||(sc&&sc===partAt(I)?.program?.scene?{c:partAt(I)}:null),t);")
change("(sc&&sc===A.bars[I.bar]?.program?.scene?{drop:I.lab==='drop',pr:A.bars[I.bar].program}:null)","(sc&&sc===partAt(I)?.program?.scene?{drop:I.lab==='drop',pr:partAt(I).program}:null)")
change(" const c=v?.c,fx=c&&!dark?enabledAccent(c):'';"," let c=v?.c;if(c&&c.fxT===undefined)c=spTail(t)||c;\n const fx=c&&!dark?enabledAccent(c):'';")
change('const elapsed=t-(v?.bridge&&','const elapsed=t-(c.fxT!==undefined?c.fxT:v?.bridge&&')
change('if(confMark!==c&&elapsed>=0','const mark=c.fxT??c.mark;if(confMark!==mark&&elapsed>=0')
change('confettiBurst();confMark=c}','confettiBurst();confMark=mark}')
change('valve(p,A.beats[4*c.i+Math.min(i,7-i)]-c.t,I.P*.65)','valve(p,c.fxT!==undefined?Math.min(i,7-i)*I.P:A.beats[4*c.i+Math.min(i,7-i)]-c.t,I.P*.65)')
change('Math.min(6*I.P,barTime(A,c.end)-c.t)','Math.min(6*I.P,(c.fxEnd??cutTime(A,c.end))-(c.fxT??c.t))')
# Colours, wall and lamps switch hard at both ends of an own range, unless it has a fade of its own
change("  const manual=!!sc,dir=","  const spot=partAt(I)?.spot||null,spotCut=spot!==liveSpot&&!(spot?.edit.fade>0);liveSpot=spot;\n  const manual=!!sc,dir=")
change('const ahead=bridge?.dark?','const ahead=bridge?.dark&&!spot?')
change('const cl = firstFrame||ahead?1:','const cl = firstFrame||ahead||spotCut&&!manual?1:')
change("&&genre!=='house') || firstFrame ? 1 : 0; }","&&genre!=='house') || firstFrame || spotCut ? 1 : 0; }")
change('(manual?(firstFrame?1:1-Math.exp(-dt*18)):ik)','(manual?(firstFrame?1:1-Math.exp(-dt*18)):spotCut?1:ik)')
change('c.startPhase=phaseBeat;phaseBeat+=4*(c.end-c.i)*c.velocity;\n }','c.startPhase=phaseBeat;phaseBeat+=4*(c.end-c.i)*c.velocity;\n }\n a.spotParts=null;')
# Show plan
change('const chosen=()=>A.phrases[clamp(draftIndex,0,A.phrases.length-1)];',"const chosen=()=>pick?.mode==='studio'&&pick.t1!==null&&!isIdle?spPickPart():A.phrases[clamp(draftIndex,0,A.phrases.length-1)];")
change(" project=restore?stored:{id,"," pick=null;liveSpot=null;\n project=restore?stored:{id,")
change("genre=project.genre;rememberDesign();showGenre();applyPreferences();","project.spots=spClean(project.spots);genre=project.genre;rememberDesign();showGenre();applyPreferences();")
change("   project=b.plan;genre=project.genre;","   project=b.plan;project.spots=spClean(project.spots);pick=null;genre=project.genre;")
change("function updateDraft(patch,replace=false){\n","function updateDraft(patch,replace=false){\n if(chosen()?.pick)return spDraft(patch,replace);\n")
change(" $('studio').classList.remove('hidden');\n"," $('studio').classList.remove('hidden');pick=null;\n")
change("   audio.pause();setPlay(false);stopPreview();goToMark(chosen().t+.08)","   audio.pause();setPlay(false);stopPreview();goToMark(spInside(chosen()))")
change("function choosePart(i){\n stopPreview();\n","function choosePart(i){\n stopPreview();pick=null;\n")
change(" goToMark(Math.min(A.dur-.01,chosen().t+.08));updateCard();\n"," goToMark(Math.min(A.dur-.01,chosen().t+.08));updateCard();spShow();\n")
change("$('stRange').textContent='Takt '+(c.i+1)+'–'+c.end+' · '","$('stRange').textContent=(c.pick?spTime(c.t)+' – '+spTime(c.until):'Takt '+(c.i+1)+'–'+c.end)+' · '")
change("$('stName').textContent=v.scene?","$('stName').textContent=(c.pick?'Eigener Bereich · ':'')+(v.scene?")
change(":v.move==='score'?chapters[v.section][0]:moves[v.move];\n $('stRange')",":v.move==='score'?chapters[v.section][0]:moves[v.move]);\n $('stRange')")
change("   $(id).children[c.idx]?.setAttribute('aria-current','true')","   if(!c.pick)$(id).children[c.idx]?.setAttribute('aria-current','true')")
change(" updateCard()\n}\nfunction toDesk(){"," updateCard();spShow()\n}\nfunction toDesk(){")
change("editFromDesk={i:c.idx,key:projectKey};goToMark(c.t+.08);","editFromDesk={i:c.idx,key:projectKey,pick:c.pick?pick:null,at:spInside(c)};goToMark(editFromDesk.at);")
change("goToMark(A.phrases[ref.i].t+.08);\n openStudio();draftIndex=ref.i;","goToMark(ref.at);\n openStudio();draftIndex=ref.i;pick=ref.pick;")
change("previewEnd=barTime(A,chosen().end);","previewEnd=chosen().until??cutTime(A,chosen().end);")
change('<div class="stFlex stFoot"><b>Ablauf</b>','<div id="stSpots" class="hidden"></div>\n <div class="stFlex stFoot"><b>Ablauf</b>')
change('bindPult();initStudio();','bindPult();bindSpots();initStudio();')
change('  <div class="tlrow">\n','''  <div id="pickBar" class="hidden" role="group" aria-label="Auswahl in der Zeitleiste">
    <label>Anfang<input id="pkA" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" placeholder="0:00,000"></label><button id="pkAHere" title="Anfang auf die Abspielstelle setzen" aria-label="Anfang auf die Abspielstelle setzen">⇤ hier</button>
    <label>Ende<input id="pkB" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" placeholder="0:00,000"></label><button id="pkBHere" title="Ende auf die Abspielstelle setzen" aria-label="Ende auf die Abspielstelle setzen">hier ⇥</button>
    <span id="pkLen"></span>
    <label title="Klicken und Ziehen springen auf den nächsten Beat"><input id="pkSnap" type="checkbox">Am Beat einrasten</label>
    <span class="pkTools"><button id="pkOut" aria-label="Zeitleiste verkleinern">−</button><button id="pkIn" aria-label="Zeitleiste vergrößern">+</button><button id="pkZoom" title="Zeitleiste auf die Auswahl vergrößern">Auswahl groß</button><button id="pkOff">Aufheben</button></span>
    <small id="pkHint"></small>
  </div>
  <div class="tlrow">
''')
change('</style>\n<footer id="bar"','''#pickBar{display:flex;flex-wrap:wrap;gap:6px 8px;align-items:center;padding:8px 12px;border-radius:12px;background:var(--panel);border:1px solid var(--line);font:600 12px Inter,sans-serif;color:#d2d2d8}
#pickBar.hidden{display:none}#pickBar label{display:inline-flex;align-items:center;gap:6px}
#pickBar input[type=text]{width:84px;height:30px;box-sizing:border-box;border-radius:7px;border:1px solid #ffe14a88;background:#0b0b13;color:#fff;padding:0 8px;font:600 13px Inter,sans-serif;font-variant-numeric:tabular-nums}
#pickBar input[type=checkbox]{width:15px;height:15px;margin:0;accent-color:#ffe14a}
#pickBar button{min-height:30px;padding:0 9px;border-radius:7px;border:0;background:#ffffff14;color:var(--ink);cursor:pointer;font:600 12px Inter,sans-serif}#pickBar button:hover{background:#ffffff2b}#pickBar button:disabled{opacity:.4;cursor:default}
#pkLen{font-variant-numeric:tabular-nums;color:#ffe14a}#pickBar .pkTools{display:inline-flex;gap:6px;margin-left:auto}#pkHint{flex-basis:100%;font-weight:500;color:#a9a9b8}
#stSpots{margin:0 0 12px}#stSpots b{display:block;font-size:12px;margin-bottom:5px}#stSpots .stFlex{margin-bottom:4px}#plan #stSpots .stFlex button:first-child{flex:1;text-align:left;font-variant-numeric:tabular-nums;padding-left:12px}#plan #stSpots button[aria-current=true]{background:#32304c;color:#fff}
body.picking .tlrow{flex-wrap:wrap}body.picking #tl{order:-1;flex:1 0 100%;height:64px}body.picking #time{margin-right:auto}
body.picking #zOut,body.picking #zIn{display:none}
body.picking #toast,body.picking.console #toast{bottom:calc(var(--foot) + 8px)}
@media(max-width:620px),(max-height:570px){#pkHint{display:none}body.picking #tl{height:44px}}
</style>
<footer id="bar"''')
