# Laser lattice: a look for the row of projectors that Trap/Dubstep already has. Scenes, cues and own ranges can pick it.
change('function dpHarpRay(x,n,j){',Path('lattice.js').read_text()+'\nfunction dpHarpRay(x,n,j){')
change("scan:'Scanner'};","scan:'Scanner',grid:'Lasergitter (Trap/Dubstep)'};")
change('mark=harp?dpHarpRay(x,em.row,j):null;',"mark=lp==='grid'?latticeRay(manual?g.beat:I.b+I.bp,manual?sc.spread:100,em.row,j):harp?dpHarpRay(x,em.row,j):null;")
change('aWide.array[n]=mark?1.5:0;','aWide.array[n]=mark?mark.wide:0;')
change('      if(manual){\n        yaw=em.yaw+','      if(manual&&!mark){\n        yaw=em.yaw+')
change('const c = mark?rowColour',"const c = mark&&lp!=='grid'?rowColour")
# So many beams are too much for the other genres: there a scene with this look gets the peaks instead.
change("lp = pultLaser(second && 'l2' in look ? look.l2 : look.l)","lp = latticeFor(pultLaser(second && 'l2' in look ? look.l2 : look.l),genre)")
# In the one bar of an automatic drop the fog and the air fill up as well
change('r.push(dpHarpRay(x,n,0));','r.push(dpHarpRay(x,n,x.scene.full?4:0));')
# The whole hall fills with the colour of the beams, on the floor and in the air. Both values are set anew every frame, other looks keep theirs.
change('fg.uAir.value.b += st * .05;',"fg.uAir.value.b += st * .05;"
"const own=lp==='grid',auto=dpHarpOn(dir?.sys)&&dir.sys.scene.full&&dir.sys.scene.on;if(own||auto){const k=(own?latticeGlow(manual?sc.spread:100):1)*lv*live*GAIN;if(own)tmpC.copy(S.B).lerp(S.A,.3);else tmpC.copy(dpRowColour(dir.sys,S.A,S.B)).multiplyScalar(.6);for(const [u,v] of [[fg.uFog,latticeConfig.floor],[fg.uAir,latticeConfig.air]]){u.value.r+=tmpC.r*k*v;u.value.g+=tmpC.g*k*v;u.value.b+=tmpC.b*k*v}}")
# A fan that has cleared completely opens again from its centre
change(' if(from&&w<1)for(const n of pultFades)out[n]=from[n]+(to[n]-from[n])*w;'," if(from&&w<1){for(const n of pultFades)out[n]=from[n]+(to[n]-from[n])*w;if(to.laser==='grid'&&from.laser==='grid'&&from.spread>=160)out.spread=to.spread*w}")
