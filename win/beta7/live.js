/* ---------- playback on a real computer ----------
   A rendered video has all the time in the world, the running show does not. Three things made it worse than the video:
   the sound leaves the speakers later than the clock says, the graphics driver built its programs in the moment they were
   first seen (new lights and the ride at the drop), and the picture quality could change in the middle of a drop. */
const liveConfig={
 screen:.02,        // a drawn frame reaches the eye this much later (seconds)
 most:.6,jump:.08,  // longest delay of a sound device that is believed, a change that counts at once
 slow:[24,41],      // longer frames (ms) lower the quality to the middle step, to the lowest step
 before:4,after:4,  // beats before and seconds after a drop without a change of quality
 again:20000        // a step up that has to be taken back within this time (ms) is not tried again
};
let soundDelay=null,levelCap=2,levelRaised=-1e9;
// Time between the clock of the track and the moment that is heard, as the sound device reports it.
function soundLag(){
 if(!actx||actx.state!=='running'||audio.paused)return soundDelay??0;
 const now=clamp((actx.baseLatency||0)+(actx.outputLatency||0),0,liveConfig.most);
 return soundDelay=soundDelay===null||Math.abs(now-soundDelay)>liveConfig.jump?now:lerp(soundDelay,now,.02)
}
const nearDrop=t=>!isIdle&&!!A.bridges?.some(b=>t>b.at-liveConfig.before*b.p&&t<b.at+liveConfig.after);
// Next step of the automatic quality: -1, 0 or 1. ms = mean length of a frame
const levelSlow=(ms,level)=>ms>liveConfig.slow[level>1?0:1];
function levelMoved(move,level,now){
 if(move>0)levelRaised=now;
 else if(now-levelRaised<liveConfig.again)levelCap=level
}
/* Draws everything once, also what is hidden, far away or not switched on yet. After that no light of the show is new
   to the graphics driver. The picture stays black meanwhile. */
function warmUp(){
 const back=[],keep=(o,k,v)=>{back.push([o,k,o[k]]);o[k]=v},master=finalFx.uniforms.uMaster;
 try{
  scene.traverse(o=>{
   if(!o.visible)keep(o,'visible',true);
   if(o.frustumCulled)keep(o,'frustumCulled',false);
   if(o.isInstancedMesh&&!o.count)keep(o,'count',1);
   if(o.geometry?.drawRange.count===0)keep(o.geometry.drawRange,'count',3)
  });
  keep(master,'value',0);composer.render(0);
  // Waits until the driver is really done
  const gl=renderer.getContext();gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4))
 }finally{for(const [o,k,v] of back.reverse())o[k]=v}
}
