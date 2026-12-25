# Entrance of a drop: connects entry.js with the transition, the heads, the wall and the camera.
change('function transitionAt(a,t,dir){',Path('entry.js').read_text()+'\nfunction transitionAt(a,t,dir){')
change("   const hold=t>=cut,draw=","   const swell=entrySwell(plan,t),hold=t>=cut&&(swell===null||cut<at-(at-(plan.up?.dark??at))-p),draw=")
change("black=!!up&&t>=up.dark,","black=!!up&&t>=up.dark&&swell===null,")
change("     dark:black,sub:","     swell,pace:swell===null||!events.at(-1)?.roll?0:clamp(((events.at(-1).r??Math.log2(events.at(-1).sub||1))-1)/2),dark:black,sub:")
change("     mute:black||t>at-breath,","     mute:black||swell===null&&t>at-breath,")
# Heads: the swell takes over from the last pulse, nobody turns in the dark any more
change("function connectLevel(h,b,base){","function connectLevel(h,b,base){\n if(b.pre&&b.swell!=null){const before=(b.flow?1.3:1)*connectLevel(h,{...b,swell:null,amp:Math.max(b.amp,lerp(.4,1,b.pace)*b.power)},base);if(b.swell>.12)h.C=0;return entryLevel(h,b,before)}")
change(" if(d?.bridge?.dark||"," if(d?.bridge?.dark||d?.bridge?.swell!=null||")
change("if(bridge?.pre&&rig&&!bridge.hold&&h.type==='back'","if(bridge?.pre&&bridge.swell==null&&!entryOn()&&rig&&!bridge.hold&&h.type==='back'")
change("c.direction.prep=next.quiet?","c.direction.prep=next.quiet&&!entryOn()?")
# They travel into the first picture of the drop while they grow brighter
change(" if(l.gobo&&!d.main)h.G="," const coming=b?.swell!=null?entryNext(dir.c):null,to=coming?.direction;\n if(to&&!coming.edited.move&&!coming.edited.section&&!coming.program.scene){\n  const w=ease(b.swell),q=to.sys&&dropStyle==='system'&&tidy?dpPose(h,to.sys,0,0):liPose(to.look,h,4*coming.i,0,tidy,0);\n  h.P=lerp(h.P,q[0],w);h.T=lerp(h.T,q[1],w);h.Z=lerp(h.Z,.03,w)\n }\n if(l.gobo&&!d.main)h.G=")
# Wall, toners and colours grow with them
change("   if(FX.laser&&(!own.laser||own.laser==='auto')){\n     d.l='gather'","   if(b.swell!=null)entryWall(d,b,own);\n   if(FX.laser&&(!own.laser||own.laser==='auto')){\n     d.l='gather'")
change("ledU.uKick.value = bridge?.pre?bridge.amp*.7:","ledU.uKick.value = bridge?.pre?Math.max(bridge.amp*.7,(bridge.swell??0)*.8):")
change(" const goal=(manual?lv*.6:I.lab==='drop'?.62:soft?.4:.5)*rise;"," const grow=manual?0:dir?.bridge?.swell??0,goal=(manual?lv*.6:I.lab==='drop'?.62:soft?.4:.5)*Math.max(rise,grow);")
change("if(liveProgram){S.tA.set((ahead||liveProgram).a);S.tB.set((ahead||liveProgram).b)}","if(liveProgram){S.tA.set((ahead||liveProgram).a);S.tB.set((ahead||liveProgram).b)}\n  const coming=bridge?.swell!=null&&!spot?entryNext(dir.c)?.program:null;\n  if(coming){const w=ease(bridge.swell);S.tA.lerp(tmpC.set(coming.a),w);S.tB.lerp(tmpC.set(coming.b),w)}")
change("liveProgram?(liveProgram.fade?","coming?1-Math.exp(-dt*9):liveProgram?(liveProgram.fade?")
change("const black = bridge?.dark?1:","const black = bridge?.dark?1:entryOn()&&dir&&!dir.pr?.scene?0:")
# The first two bars of a drop let go of the heads and the wall step by step
change(" if(dpHarpOn(x)&&!dpAnswer(sys,x.b)&&!dpOpening(sys,x.b))return [h.type===sys.accent&&Math.floor(dpPace(sys)*(x.b+4*sys.from)/4+1e-6)%2?.55*f.snare:0,2];"," const glow=entryConfig.glow*entryGlow(sys,dpPace(sys)*x.b)*(.6+.4*f.step);\n if(dpHarpOn(x)&&!dpAnswer(sys,x.b)&&!dpOpening(sys,x.b)){const mark=h.type===sys.accent&&Math.floor(dpPace(sys)*(x.b+4*sys.from)/4+1e-6)%2?.55*f.snare:0;return mark>=glow?[mark,2]:[glow,0]}")
change(" const snare=f.snare*(riff.solo?.45:spare?.5:1);"," level=Math.max(level,glow);const snare=f.snare*(riff.solo?.45:spare?.5:1);")
change("&&!dpOpening(sys.sys,sys.b)?dropConfig.half.wall:1)","&&!dpOpening(sys.sys,sys.b)?lerp(dropConfig.half.wall,1,entryGlow(sys.sys,dpPace(sys.sys)*sys.b)):1)")
# Camera: one ride per drop, without a cut on the kick
change("    const arc=dir.bridge;\n    if(arc?.pre){","    const arc=dir.bridge,ride=entryOn()?entryRide(A,entrySeed(project),songTime()):null;\n    if(ride)for(let j=0;j<8;j++)frame[j]=lerp(frame[j]||0,ride.frame[j],ride.w);\n    else if(arc?.pre){")
change("[camIndex]*(1-progress);\n       frame[1]","[camIndex]*(entryOn()?0:1-progress);\n       frame[1]")
change("[0,-1.2,.1,2.4][camIndex]*(1-progress)","[0,-1.2,.1,2.4][camIndex]*(entryOn()?0:1-progress)")
change("[3,-3,1,2][camIndex]*(1-progress)","[3,-3,1,2][camIndex]*(entryOn()?0:1-progress)")
change("lerp(frame[j],lock[j],lyricFocus*(","lerp(frame[j],lock[j],lyricFocus*(ride?1-ride.w:1)*(")
change("camLook.set(frame[3],frame[4],frame[5]);camera.lookAt(camLook);","camLook.set(frame[3],frame[4],frame[5]);camera.lookAt(camLook);if(ride&&frame[7])camera.rotateZ(frame[7]);")
change("arc?.pre?(arc.dark?'Blackout vor dem Drop'","arc?.pre?(arc.swell!=null?'Licht wächst in den Drop':arc.dark?'Blackout vor dem Drop'")
