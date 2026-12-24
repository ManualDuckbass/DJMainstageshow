// Aftermovie cameras: every shot is a small real move (crane, dolly, drone, hand), cuts sit on beats.
// Coordinates as in Mainstage: metres, y up, the audience stands at +z.
const mix=(a,b,u)=>a+(b-a)*u,mix3=(a,b,u)=>a.map((x,i)=>mix(x,b[i],u)),ease=u=>u*u*(3-2*u);
const line=(a,b,la,lb,mm,o={})=>({at:u=>({p:mix3(a,b,o.linear?u:ease(u)),l:mix3(la,lb,u)}),mm,...o});
const SHOTS={
  crane:line([-9,2.2,26],[-4,8.2,21],[0,4,-6],[0,4.6,-7],22),
  push:line([0,2.6,27],[0,2.2,17],[0,4.4,-8],[0,4.8,-8],26,{linear:true}),
  low:line([5.5,.45,17],[2.2,.7,9.5],[0,4.2,-6],[0,4.6,-6],18),
  drone:{at:u=>{const a=mix(.72,-.55,u);return {p:[Math.sin(a)*20,mix(9.5,6.5,u),Math.cos(a)*20],l:[0,4,-3]}},mm:21},
  dj:line([6.4,2.1,5.2],[4.4,1.95,6.6],[0,1.7,0],[0,1.75,0],62),
  hand:line([-1.6,1.75,15],[-.6,1.8,13.4],[.6,4.2,-6],[-.4,4.4,-6],24,{shake:1}),
  top:line([0,17,12],[0,14.5,8],[0,.8,-3],[0,1,-4],20),
  side:line([-11.5,1.7,13],[-9,2.4,18],[0,3.4,-4],[0,4,-5],28),
  tele:line([9,3.2,24],[6.5,3.4,24],[-1,4,-6],[.8,4.4,-6],55),
  rise:line([1.2,1,12],[.4,4.8,16],[0,3,-6],[0,5,-8],20)};
const noise=(t,s)=>Math.sin(t*2.1+s)*.5+Math.sin(t*5.3+s*2.7)*.3+Math.sin(t*9.7+s*4.1)*.2;
module.exports=(beats,from,len,drop,fps)=>{
  const b=beats.filter(t=>t>from+.2&&t<from+len-.6),hit=b.reduce((a,t,i)=>Math.abs(t-drop)<Math.abs(b[a]-drop)?i:a,0);
  const cut=[from],name=['push'];
  const calm=['side','dj','rise'];                                  // before the drop: long shots
  for(let k=hit-32,i=0;k<hit-8;k+=16)if(k>=4){cut.push(b[k]);name.push(calm[i++%3])}
  if(b[hit-8]>cut.at(-1)+2){cut.push(b[hit-8]);name.push('low')}
  cut.push(b[hit]);name.push('crane');                                // the drop: wide, everything visible
  const hot=['hand','drone','dj','low','top','tele','side','rise','hand','crane','drone'];
  for(let k=hit+12,i=0;k<b.length-4;k+=[4,8,4,8,8][i%5],i++){cut.push(b[k]);name.push(hot[i%hot.length])}
  return cut.map((t0,i)=>{const t1=cut[i+1]??from+len,s=SHOTS[name[i]],n=Math.round((t1-t0)*fps),K=[];
    for(let k=0;k<=n;k++){const t=t0+k/fps,{p,l}=s.at(k/Math.max(1,n)),h=s.shake?.055:.006;
      K.push([...p.map((x,j)=>+(x+noise(t,j*1.7)*h).toFixed(4)),...l.map((x,j)=>+(x+noise(t*.8,j+5)*h*2.5).toFixed(4))])}
    return {name:name[i],start:+(t0-from).toFixed(4),end:+(t1-from).toFixed(4),mm:s.mm,fps,keys:K}})};
