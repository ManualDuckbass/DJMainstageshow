# Build-up and drop: connects buildup.js with analysis, transition, fixtures and controls.
change('function rhythmMap(a){',Path('buildup.js').read_text()+'\nfunction rhythmMap(a){')
# Analysis: locked clock before anything is measured per beat, fast onsets, spectral features
change('  beats = smoothBeats(beats);','  beats = buLockBeats(smoothBeats(beats),pickHits(lowR,fps,.13).t);')
change("  P(.93, 'Breakdowns, Build-ups und Drops …'); await tick();","""  P(.928,'Snare-Rolls und Klangfarbe …');await tick();
  const roll=buOnsets(chs,sr);await tick();const hats=buOnsets(chs,sr,buildConfig.hats);await tick();const tone=buTone(chs,sr,fft);
  P(.93, 'Breakdowns, Build-ups und Drops …'); await tick();""")
change('    hits, env: {fps, low: envN(lowR)','    hits, roll, hats, tone, env: {fps, low: envN(lowR)')
change("key='analysis.v1:classic131:'+sum;","key='analysis.v3:flow:'+sum;")
change('raw.beats=beats;raw.secT=sections;','raw.beats=g.ai?Float64Array.from(buLockBeats(Array.from(beats),raw.hits.kick.t,true)):beats;raw.secT=sections;')
# One pulse per roll hit replaces the 66 ms filter and the 56 ms minimum flash
change(" a.bridges=[];a.pickups={t:[],v:[]};\n if(!a.hits?.sync||!a.env)return;"," a.bridges=[];a.pickups={t:[],v:[]};\n if(!a.hits?.sync||!a.env)return;\n buTrackPhases(a);")
change("    // A kick fill resolving back onto the basic pulse can be the real","""    const up=buPlan(a,d,at,before,start,genre,buildStyle);
    if(up){
      const kept=events.filter(e=>e.time<up.from-.03);
      events.splice(0,events.length,...kept,...up.pulses.map(x=>({...x,strength:1,kind:'roll',roll:true,fast:x.sub>1})))
    }
    // A kick fill resolving back onto the basic pulse can be the real""")
change("const plan={start,from,cut,at,p,end,lifts,events,","const plan={start,from:up?up.from:from,cut:up?Math.min(cut,up.rest??up.dark):cut,up,at,p,end,lifts,events,")
change("   const i=lowerHit(times,t+.00001)-1,e=events[i];\n   const level=e&&!hold?","   const i=lowerHit(times,t+.00001)-1,e=events[i],up=plan.up,black=!!up&&t>=up.dark,beatRoll=e?.roll&&!hold;\n   const next=events[i+1],rate=beatRoll&&up.flow?lerp(e.r,next?.r??e.r,next?clamp((t-e.time)/(next.time-e.time)):0):0;\n   const level=beatRoll?+buLit(e,t,frameTime)*(e.w??1):e&&!hold?")
change("     mute:t>at-breath,fast:","     dark:black,sub:beatRoll?(up.flow?2**Math.round(rate):e.sub):0,slot:e?.slot||0,strobe:beatRoll?level*(up.flow?buTable(up.set.strobe,rate):up.set.strobe[e.sub]):0,\n     flow:!!(beatRoll&&up.flow),rate,pos:e?.pos||0,voice:hold&&up?.rest!=null?clamp(envAt(a.env.mid,t)):null,\n     mute:black||t>at-breath,fast:")
change("return {pre:false,p,at,hit:hit*mass*power,","return {pre:false,p,at,up:plan.up,hit:hit*mass*(plan.up?.set.hit??power),")
change("function transitionAt(a,t,dir){","let frameTime=0;\nfunction transitionAt(a,t,dir){")
change("showT += dt; if(!renderMode&&previewEnd!==null)previewTick(songTime());const t = songTime(),","showT += dt; frameTime=clamp(dt,0,.05);if(!renderMode&&previewEnd!==null)previewTick(songTime());const t = Math.max(0,songTime()+leadTime()),")
change('seed=p.seed;arrangeSet(a);','seed=p.seed;if(a.bridges&&a.bridgeStyle!==genre)mapBridges(a);arrangeSet(a);')
change("p,amp,side:i%2?1:-1,i,","p,amp,side:(beatRoll&&up.flow?Math.floor(e.pos):i)%2?1:-1,i,")
change("a.pickups={t:[],v:[]};\n if(!a.hits?.sync||!a.env)return;","a.pickups={t:[],v:[]};a.bridgeStyle=genre;\n if(!a.hits?.sync||!a.env)return;")
# The first kick belongs to the whole rig at full level
change(" return clamp(out,0,1.18)\n}\n// Which lamps"," if(d.bridge?.up&&d.bridge.hit)out=Math.max(out,1.18*d.bridge.hit);\n return clamp(out,0,1.18)\n}\n// Which lamps")
change(' const l=v.look,x=d.accent,spot=',' const l=v.look,x=d.bridge?.sub?null:d.accent,spot=') # no accents between roll hits
# Fixtures: 1/4 sides, 1/8 groups, 1/16 steps across the rig, 1/32 everything
# Between the last hit and the blackout the singer leads: side ring lamps follow the voice
change("h.C=2;return .25+.24*b.draw}","h.C=2;return b.voice===null||b.voice===undefined?.25+.24*b.draw:.1+.5*b.voice}")
change(" if(b.hold){\n   if(ring&&Math.abs(h.x)>.7){h.C=2;return",""" if(b.dark)return 0;
 if(b.flow){
   // The four patterns of the stepped build-up melt into each other along the rate.
   const n=Math.min(3,Math.floor(Math.abs(h.x)*4)),half=Math.floor(b.pos*2+.01),quarter=Math.floor(b.pos*4+.01);
   const g=[side===b.side,(back||ring)===!(half%2),(n+quarter)%2===0,true],l=Math.min(2,Math.floor(b.rate));
   const on=lerp(+g[l],+g[l+1],b.rate-l);
   if(on>.5&&b.amp>.08)h.C=b.rate>2.6&&ring?2:back?1:0;
   const bed=buTable({1:.09,2:.03,4:0,8:0},b.rate);
   return lerp(base,Math.max(bed,on*(.62+.38*b.rise)*b.amp),b.mix)
 }
 if(b.sub){
   const odd=b.i%2,n=Math.min(3,Math.floor(Math.abs(h.x)*4)),step=(b.i%4+4)%4;
   const on=b.sub===1?side===b.side:b.sub===2?(back||ring)===!odd:b.sub===4?(n+step)%2===0:true;
   if(on&&b.amp)h.C=b.sub===8&&ring?2:back?1:0;
   // Slow pulses keep a trace of light. Fast ones go fully dark in between.
   const bed=b.sub===1?.09:b.sub===2?.03:0;
   return lerp(base,Math.max(bed,on?(.62+.38*b.rise)*b.amp:0),b.mix)
 }
 if(b.hold){
   if(ring&&Math.abs(h.x)>.7){h.C=2;return""")
change(" const v=d?.c.direction;\n if(!v||d.pr?.scene||d.c.edited.move"," const v=d?.c.direction;\n if(d?.bridge?.dark||d?.bridge?.sub>=4&&!d.bridge.flow)return level;\n if(!v||d.pr?.scene||d.c.edited.move")
change(" if(x){\n  const lead=h.type===l.lead"," if(d.bridge?.flow)out=lerp(out,1.3*level,d.bridge.mix); // one line of brightness across phrase changes\n if(x){\n  const lead=h.type===l.lead")
change("   if(hold){\n     d.led=own.led||'silk';","   if(b.flow)d.wall*=lerp(1,.35+.65*b.amp,clamp(b.rate-1));else if(b.sub>=4)d.wall*=.35+.65*b.amp;\n   if(hold){\n     d.led=own.led||'silk';")
change("if(bridge||pulse||feel?.hold||feel?.active)st=0;","if(bridge||pulse||feel?.hold||feel?.active)st=0;\n  if(bridge?.strobe&&FX.strobe&&!dir.soft)st=live*GAIN*bridge.strobe*bridge.mix;")
change("const black = dir?.c.direction","const black = bridge?.dark?1:dir?.c.direction")
# The colours of the drop are set in the dark, the blinder opens with the first kick
change("  if(liveProgram){S.tA.set(liveProgram.a);S.tB.set(liveProgram.b)}","  const ahead=bridge?.dark?A.phrases[dir.c.idx+1]?.program:null;\n  if(liveProgram){S.tA.set((ahead||liveProgram).a);S.tB.set((ahead||liveProgram).b)}")
change("const cl = firstFrame?1:","const cl = firstFrame||ahead?1:")
change("(1-Math.exp(-S.dropT/.035))","(bridge?.up?1:1-Math.exp(-S.dropT/.035))")
# Light offset and display
change('<p id="syncHelp"></p></div>','<p id="syncHelp"></p><label id="leadBox" title="Positiv = Licht früher, negativ = Licht später (z. B. Bluetooth-Lautsprecher). Gilt nicht für Videos." style="display:flex;align-items:center;gap:8px;font-size:12px">Licht-Versatz <input type="number" min="-150" max="150" step="5" value="0" style="width:72px"> ms</label><label id="buildBox" title="Fließend: Die Blitze werden ohne Sprung schneller, nie schneller als die Musik. Gestuft: 1/4, 1/8, 1/16, 1/32." style="display:flex;align-items:center;gap:8px;font-size:12px">Aufbau <select id="buildStyle"><option value="flow">Fließend</option><option value="steps">Gestuft</option></select></label></div>')
change('function bindBass(){','function bindBass(){\n bindLead();bindBuild();')
change("arc?.pre?(arc.hold?'Spannung halten':arc.tight","arc?.pre?(arc.dark?'Blackout vor dem Drop':arc.hold?(arc.voice!=null?'Pause · Licht folgt der Stimme':'Spannung halten'):arc.sub?'Aufbau · 1/'+4*arc.sub:arc.tight")
# Presets: warm and rich in contrast for house, cold and monochrome for techno
change("['#ff596a','#ffe985'],['#36aeff','#eb76ff']]","['#ffb53d','#e0218a'],['#ffd9a0','#12b8a6']]")
change("colors:[['#f82d16','#ff9b44'],['#268aff','#d6f1ff'],['#932fff','#edd5ff'],['#00e7ba','#dbfffa'],['#e62159','#ffcfed'],['#3365ff','#37ecff']]","colors:[['#d3060f','#eaf2ff'],['#268aff','#d6f1ff'],['#7a1cff','#e6dcff'],['#8fdcff','#f2f8ff'],['#b00018','#5a0dff'],['#3365ff','#a9e4ff']]")
# The gain of single phrases would cut a flowing build-up into steps
change("lvl*(dir?.gain??1)","lvl*(bridge?.flow&&!('level' in (dir.c.edited||{}))?lerp(dir.gain,.9,bridge.mix):dir?.gain??1)")
