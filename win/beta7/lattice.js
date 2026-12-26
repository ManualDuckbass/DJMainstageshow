/* ---------- laser lattice ----------
   The ten projectors of the row behind the desk, each with a fan of nine beams. The outline never moves:
   every beam only wanders to the place of its neighbour, once per sixteenth, then the next one takes over.
   So the picture stands still and shimmers in time with the music. */
const latticeConfig={
 reach:1.13,  // outermost beam, rad from the vertical
 beams:9,
 edge:.07,    // soft rim of the fan, share of its half width
 width:.45,    // extra thickness of the beams, the row of the drop has 1.5
 floor:.55,   // how much the fog on the floor takes the colour of the beams
 air:.27      // and the air of the whole hall
};
// Width of a scene: 0..100 = the fan opens from its centre, 100..160 = it clears again from the centre outwards.
const latticeOpen=spread=>({open:Math.min(1,Math.max(0,spread/100)),hole:Math.min(1,Math.max(0,(spread-100)/60))});
// n = place in the row, j = beam. Null = dark.
function latticeRay(beat,spread,n,j){
 const c=latticeConfig,{open,hole}=latticeOpen(spread),q=4*beat,p=q-Math.floor(q);
 const u=2*(j+p)/c.beams-1,r=Math.abs(u),soft=v=>Math.min(1,Math.max(0,v/c.edge));
 const on=soft(1-r)*soft(open*(1+c.edge)-r)*(hole?soft(r-hole):1);
 return on>.01?{lean:(n<5?-1:1)*u*c.reach,on,white:0,wide:c.width}:null
}
const latticeGlow=spread=>{const {open,hole}=latticeOpen(spread);return Math.max(0,open-hole)};
const latticeFor=(look,genre)=>look==='grid'&&genre!=='trap'?'apex':look;
