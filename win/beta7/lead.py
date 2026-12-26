# Analysis: length of the build-up, every drop gets its entrance, the AI does not move an exact grid.
change("  if(jump||box?.beats&&!entry?.show)tpPickup(lab,k=>level(beats[4*k],beats[4*k+4]??dur));","""  const perBar=a=>Float64Array.from({length:nbar},(_,k)=>a[4*k]+a[4*k+1]+a[4*k+2]+a[4*k+3]),bassBars=perBar(lowB);
  if(jump||box?.beats&&!entry?.show)tpPickup(lab,k=>level(beats[4*k],beats[4*k+4]??dur),steady?k=>bassBars[k]:null);""")
change("  if(other)other.forEach((x,k)=>lab[k]=x);","""  if(other)other.forEach((x,k)=>lab[k]=x);
  else if(steady&&!dub&&!entry?.show&&dur<=420)tpLead(lab,{low:bassBars,mid:perBar(midB),high:perBar(highB),roll:Float64Array.from({length:nbar},(_,k)=>buFirst(roll.t,beats[4*k+4]??dur)-buFirst(roll.t,beats[4*k]))});""")
# A track with one tempo gets its exact grid from the whole track. Single passages only count when that grid does not hold.
change("  const jump=dur>420||box?.beats?null:tpBeats(on,","  const whole=!dub&&steady&&!box?.beats&&dur<=420?tpWhole(on,punch,fps,dur,rb):null;let oneBar=null;\n  const jump=dur>420||box?.beats||whole&&whole.miss<=tempoConfig.steady.miss?null:tpBeats(on,")
change("const g=tpSteady(on,punch,fps,dur,rb,beats);if(g){beats=g.beats.filter(t=>t<dur);rb=g.bpm}}","const g=tpSteady(on,punch,fps,dur,rb,beats,level,whole);if(g){beats=g.beats.filter(t=>t<dur);rb=g.bpm;if(g.first!==null)oneBar=beats[g.first]}gridFixed=!!g||whole.miss<=tempoConfig.steady.miss}")
change("  const pad = (4 - bo) % 4;","  if(oneBar!==null)bo=beats.findIndex(t=>Math.abs(t-oneBar)<1e-6)%4;\n  const pad = (4 - bo) % 4;")
change("  if(jump)beats=jump.beats.slice();","  let gridFixed=!!jump;if(jump)beats=jump.beats.slice();")
change("box:box&&{...box,beats:!!box.beats}, p8,","box:box&&{...box,beats:!!box.beats}, gridFixed, p8,")
# A drop counts on the first beat of its bar, also without a kick there. A late kick does not hold the light back.
change("    if(!before||!(p>0)||s.sync0>=s.sync1)continue;\n    const at=ts[s.sync0];\n    if(at-s.t0>Math.min(.6,p*1.15))continue;","    if(!before||!(p>0))continue;\n    const first=ts[s.sync0],at=s.sync0<s.sync1&&Math.abs(first-s.t0)<=.3*p?first:s.t0;")
# The AI grid comes in steps of 10 ms and knows no ramps. It keeps its sections, the exact beats stay.
change("if(raw.box?.beats)matches=beats.set(raw.beats)??bars;","const fixed=raw.box?.beats||raw.gridFixed;\n if(fixed)matches=beats.set(raw.beats)??bars;")
change("edge===null?null:raw.box?.beats?near(","edge===null?null:fixed?near(")
change("raw.beats=g.ai&&!raw.box?.beats?","raw.beats=g.ai&&!fixed?")
change("(j.edited?'v4':'v7')","(j.edited?'v4':'v8')")
