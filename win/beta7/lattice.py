# Laser lattice: a look for the row of projectors that Trap/Dubstep already has. Scenes, cues and own ranges can pick it.
change('function dpHarpRay(x,n,j){',Path('lattice.js').read_text()+'\nfunction dpHarpRay(x,n,j){')
change("scan:'Scanner'};","scan:'Scanner',grid:'Lasergitter'};")
change('mark=harp?dpHarpRay(x,em.row,j):null;',"mark=lp==='grid'?latticeRay(manual?g.beat:I.b+I.bp,manual?sc.spread:100,em.row,j):harp?dpHarpRay(x,em.row,j):null;")
change('aWide.array[n]=mark?1.5:0;','aWide.array[n]=mark?mark.grid?latticeConfig.width:1.5:0;')
change('      if(manual){\n        yaw=em.yaw+','      if(manual&&!mark){\n        yaw=em.yaw+')
change('const c = mark?rowColour','const c = mark&&!mark.grid?rowColour')
# The boxes of the row stand on the stage while the lattice plays, in other genres only then
change("rowStage(genre==='trap');","rowStage(genre==='trap'||liveScene?.laser==='grid'||partAt(info(A,Math.max(0,songTime())))?.edited?.laser==='grid');")
# The whole hall fills with the colour of the beams, on the floor and in the air. Both values are set anew every frame, other looks keep theirs.
change('fg.uAir.value.b += st * .05;',"fg.uAir.value.b += st * .05;"
"if(lp==='grid'){const k=latticeGlow(manual?sc.spread:100)*lv*live*GAIN;tmpC.copy(S.B).lerp(S.A,.3);for(const [u,v] of [[fg.uFog,latticeConfig.floor],[fg.uAir,latticeConfig.air]]){u.value.r+=tmpC.r*k*v;u.value.g+=tmpC.g*k*v;u.value.b+=tmpC.b*k*v}}")
# A fan that has cleared completely opens again from its centre
change(' if(from&&w<1)for(const n of pultFades)out[n]=from[n]+(to[n]-from[n])*w;'," if(from&&w<1){for(const n of pultFades)out[n]=from[n]+(to[n]-from[n])*w;if(to.laser==='grid'&&from.laser==='grid'&&from.spread>=160)out.spread=to.spread*w}")
