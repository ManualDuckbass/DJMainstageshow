/* ---------- the way up to a drop ----------
   A build-up announces its drop with one thing that everybody can follow from the first beat to the last:
   the LED walls fill from the floor to the top, one step per beat, and are full exactly when the rhythm stops.
   The lamps join group by group on whole bars, their beams travel from wide to one point, the lasers come last.
   Few things at once and one direction. Pure functions of the plan of the build-up (buildup.js) and the time. */
const riseConfig={
 steps:4,                             // moments in which new lamps join, evenly over the build-up
 join:{back:0,ring:0,floor:.25,outer:.5}, // when a group joins, share of the build-up
 laser:.5,                            // the lasers join in the second half
 level:[.62,1],power:.92,             // brightness of a pulse at the start and at the end, least power in every genre
 fade:.45,                            // a pulse loses this share until it ends: it reads as a hit, not as a block
 wall:[.42,.95],pulse:.25,            // walls at the start and at the end, their pulse
 low:.07,quick:3,                     // first line of light on the walls, speed of a step (per beat)
 white:.8,                            // from here the ring flashes white
 aim:.95,                             // share of the common picture in the movement, the rest is the look of the section
 hit:.45,flash:.9,flare:.6            // the hit: length (seconds), walls, blinders
};
// 0..1 on the way up, 1 while the rhythm rests before the drop, null without a build-up.
function riseAt(plan,t){
 const up=plan.up;if(!up||t<up.from||t>=plan.at)return null;
 const end=up.rest??up.dark,u=clamp((t-up.from)/Math.max(.2,end-up.from));
 return {u,stage:u>=1?1:up.bars>=4?Math.floor(u*riseConfig.steps+1e-6)/riseConfig.steps:u}
}
// Height of the light on the walls: one step per beat, quick at first, then it waits for the next beat.
function riseFill(plan,t){
 const q=riseConfig,up=plan.up,n=Math.max(1,Math.round(((up.rest??up.dark)-up.from)/plan.p)),b=clamp((t-up.from)/((up.rest??up.dark)-up.from))*n,k=Math.floor(b+1e-6);
 return Math.min(1,q.low+(1-q.low)*Math.min(n,k+ease(clamp((b-k)*q.quick)))/n)
}
const riseJoined=(h,b)=>b.climb.stage>=(riseConfig.join[h.type]??0)-1e-6;
function riseWall(d,b,own){
 const q=riseConfig,{u}=b.climb;
 if(!('wall' in own))d.wall=lerp(d.wall,(lerp(q.wall[0],q.wall[1],u)+q.pulse*b.amp)*d.pr.wall*.01,b.mix)
}
// All beams start wide and low and meet above the DJ. Mirrored, without any wandering.
function riseAim(h,b){
 const side=h.o.x<0?-1:1,x=ease(b.climb.u);
 if(h.type==='back')return [h.x*lerp(.85,-.5,x),lerp(1.32,.92,x)];
 if(h.type==='floor')return [side*lerp(.7,-.36,x),lerp(.42,-.62,x)];
 if(h.type==='ring')return [side*lerp(.62,-.4,x),lerp(-.05,-.62,x)];
 return [side*lerp(.6,-.42,x),lerp(-.5,-.8,x)]
}
