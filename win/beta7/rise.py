# The way up to a drop: connects rise.js with the transition, the heads, the walls and the lasers.
change('function transitionAt(a,t,dir){',Path('rise.js').read_text()+'\nfunction transitionAt(a,t,dir){')
change("   return {pre:true,hold,draw,","   return {pre:true,climb:riseAt(plan,t),fill:up&&t>=up.from?riseFill(plan,t):0,hold,draw,")
change("const level=beatRoll?+buLit(e,t,frameTime)*(e.w??1):","const level=beatRoll?+buLit(e,t,frameTime)*(e.w??1)*(1-riseConfig.fade*clamp((t-e.time)/Math.max(e.len,.02))):")
change("const amp=level*(.65+.35*(e?.strength||0))*power;","const amp=level*(.65+.35*(e?.strength||0))*(beatRoll?Math.max(power,riseConfig.power):power);")
change("const attack=t-origin,span=Math.min(.24,p*.68);","const attack=t-origin,span=plan.up&&!lift?Math.min(riseConfig.hit,p*.95):Math.min(.24,p*.68);")
# Walls: brightness and height of the light
change("   if(b.flow)d.wall*=lerp(1,.35+.65*b.amp,clamp(b.rate-1));else","   if(b.climb)riseWall(d,b,own);else if(b.flow)d.wall*=lerp(1,.35+.65*b.amp,clamp(b.rate-1));else")
change("d.lv=hold?0:d.pr.laserGain*.01*mix*(.32+.41*tight)*b.power;","d.lv=hold?0:d.pr.laserGain*.01*mix*(b.climb?b.climb.stage<riseConfig.laser?0:.45+.45*b.climb.u:(.32+.41*tight)*b.power);")
change("   d.wall*=.85+.15*b.open+.36*b.hit;","   d.wall*=.85+.15*b.open+(b.up?riseConfig.flash:.36)*b.hit;if(b.up&&!b.lift)d.flare=Math.max(d.flare||0,riseConfig.flare*b.hit);")
change("uProg: {value: 0}, uPh:","uProg: {value: 0}, uRise: {value: 0}, uPh:")
change("uniform float uKn,uT,","uniform float uRise,uKn,uT,")
change("  float panel=max(col.r,max(col.g,col.b));","""  if(uRise>.001){
    float y=uv.y,f=fwidth(y)*1.5+.004,lit=smoothstep(-f,f,uRise-y),open=1.-step(.995,uRise);
    col=mix(col*.05,col*1.1+mix(uB,uA,y)*(.26+.34*uKick),lit)+mix(uA,vec3(1.),.45)*exp(-abs(uRise-y)*(y>uRise?70.:26.))*(.55+.6*uKick)*open;
  }
  float panel=max(col.r,max(col.g,col.b));""")
change("ledU.uSnare.value = S.snare; ledU.uProg.value","ledU.uRise.value=bridge?.pre&&bridge.climb&&!dir.c.edited.led&&!('wall' in dir.c.edited)?bridge.fill:0;ledU.uSnare.value = S.snare; ledU.uProg.value")
# Heads: one common movement, new groups on whole bars
change(" if(b.pre){\n   const x=b.hold?b.draw:b.tight,m=b.mix;"," if(b.pre&&b.climb&&!b.hold){\n   const [pan,tilt]=riseAim(h,b);\n   h.P=lerp(h.P,pan,b.mix);h.T=lerp(h.T,tilt,b.mix);h.Z=lerp(h.Z,(.043-.024*b.climb.u)*d.pr.zoom*.01,b.mix);\n }else if(b.pre){\n   const x=b.hold?b.draw:b.tight,m=b.mix;")
change("const mine=b?.pre?(b.hold?0:h.ready?1:1-.45*b.mix):1;","const mine=b?.pre?(b.hold?0:h.ready?1:1-(b.climb?riseConfig.aim:.45)*b.mix):1;")
change("   const on=lerp(+g[l],+g[l+1],b.rate-l);\n","   const on=lerp(+g[l],+g[l+1],b.rate-l)*(b.climb&&!riseJoined(h,b)?0:1);\n")
change("   if(on>.5&&b.amp>.08)h.C=b.rate>2.6&&ring?2:back?1:0;","   if(on>.5&&b.amp>.08)h.C=(b.rate>2.6||b.climb?.u>riseConfig.white)&&ring?2:back?1:0;")
change("   return lerp(base,Math.max(bed,on*(.62+.38*b.rise)*b.amp),b.mix)\n }\n if(b.sub){","   return lerp(base,Math.max(bed,on*(b.climb?lerp(riseConfig.level[0],riseConfig.level[1],b.climb.u):.62+.38*b.rise)*b.amp),b.mix)\n }\n if(b.sub){")
