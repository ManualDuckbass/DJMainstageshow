/* ---------- second stage: Studio ----------
   A set built for filming, not for a crowd. Everything is square: light portals behind the desk,
   a flat LED wall, LED blades in steps and a slatted timber wall. Same lamps in the same groups as on
   the Mainstage (10 floor, 14 ring, 8 back, 6 outer, 22 lasers), so every cue, scene and tool works on both.
   Only runs when STUDIO is set. The Mainstage never calls anything in here. */
const studioConf={
 rigX:8,rigZ:6.4,                             // half size of the rectangular rig above the desk
 floorX:4.9,floorZ:3.9,                       // floor lamps around the podium
 podium:[7.4,6.4],                            // podium, width and depth
 wallW:17,wallH:6,wallY:4.1,wallZ:-12.6,      // LED wall. 17:6 keeps the proportions of names and lyrics
 portals:[[-2.4,9.3,8.35],[-5.2,9,8],[-8,8.7,7.65]], // z, half width, height
 frame:[.26,.46],                             // width and depth of their black frames
  canopy:[3.1,2.5,8.85,.6],                   // LED frame above the desk: half x, half z, height, size of the band
 blades:[[11.3,-7.9,7],[13.5,-5.9,5.6],[15.6,-3.6,4.2]], // x, z, height of the LED blades on the right side
 setZ:-15,setX:20,setH:10.6,setFront:3,       // timber wall behind and on both sides
 warm:{calm:.62,build:.34,drop:.05},          // practical light on the timber. Almost out in the drop
 mirror:2.1                                   // polished floor
};
const studioU={uWarm:{value:0}};
// Point on a rectangle in the direction of angle a, 0 = towards the camera.
const studioAt=(a,x,z)=>{const s=Math.sin(a),c=Math.cos(a),k=1/Math.max(Math.abs(s)/x,Math.abs(c)/z);return [s*k,c*k]};
const studioSides=f=>{for(const s of [-1,1])studioConf.blades.forEach(([x,z,h],i)=>f(s*x,z,h,-s*(.34+.1*i),i,s))};
// Order of the outer lamps as on the Mainstage: from the back left to the front left, then front right to back right.
const studioOuter=()=>{const b=studioConf.blades,o=[];for(const i of [0,1,2])o.push([-b[i][0]+.5,b[i][1]+1.25]);for(const i of [2,1,0])o.push([b[i][0]-.5,b[i][1]+1.25]);return o};
const studioFlame=()=>[[-2.3,-11.5],[-6.9,-11.5],[-12.4,-7.2],[-14.7,-4.9],[14.7,-4.9],[12.4,-7.2],[6.9,-11.5],[2.3,-11.5]].map(([x,z])=>V(x,.42,z));
const studioCo2=()=>[[-9.6,-9.4],[-10.4,-4.6],[-10.2,.6],[10.2,.6],[10.4,-4.6],[9.6,-9.4]].map(([x,z])=>V(x,.42,z));
const studioGerb=()=>[[-7.4,-3.8],[-7.6,-.4],[-7.4,2.6],[7.4,2.6],[7.6,-.4],[7.4,-3.8]].map(([x,z])=>V(x,.3,z));

// Straight light line through all points. u runs from 0 to 1 along it, so chases travel around the corners.
function studioLine(pts,th,id,closed=true){
 const P=closed?[...pts,pts[0]]:pts,len=[0];
 for(let i=1;i<P.length;i++)len.push(len[i-1]+P[i].distanceTo(P[i-1]));
 const all=len.at(-1),parts=[];
 for(let i=1;i<P.length;i++){
  const a=P[i-1],b=P[i],L=len[i]-len[i-1],g=new THREE.BoxGeometry(L+th,th,th,Math.max(1,Math.round(L*2)),1,1),q=g.attributes.position,uv=g.attributes.uv;
  for(let k=0;k<q.count;k++)uv.setXY(k,(len[i-1]+clamp(q.getX(k)/L+.5)*L)/all,.5);
  g.applyMatrix4(new THREE.Matrix4().compose(a.clone().lerp(b,.5),new THREE.Quaternion().setFromUnitVectors(V(1,0,0),b.clone().sub(a).normalize()),V(1,1,1)));
  parts.push(g)
 }
 const m=new THREE.Mesh(mergeGeometries(parts),tubeMat(id));scene.add(m);return m
}
const studioRect=(x,z,y)=>[V(0,y,z),V(x,y,z),V(x,y,-z),V(-x,y,-z),V(-x,y,z)];
const studioGate=(z,x,h,y0=.05)=>[V(-x,y0,z),V(-x,h,z),V(0,h,z),V(x,h,z),V(x,y0,z)];

/* --- room --- */
function studioRoom(){
 floor.material.map=floor.material.bumpMap=null;floor.material.color.set(0x17171b);floor.material.roughness=.5;
 wallM.map=wallM.bumpMap=null;wallM.color.set(0x0d0d10);roof.material.color.set(0x08080a);
}
/* --- rig: rectangle above the desk, one truss above the wall --- */
function studioRig(){
 const {rigX:X,rigZ:Z}=studioConf,y=RING_Y;
 for(const s of [-1,1]){
  truss(V(-X-.2,y,s*Z),V(X+.2,y,s*Z));truss(V(s*X,y,-Z+.2),V(s*X,y,Z-.2));
  truss(V(s*3.1,y,-Z+.2),V(s*3.1,y,Z-.2),.3);
  for(const q of [-1,1])hoist(s*X,y,q*Z);
  truss(V(s*11.4,.05,BACK_Z),V(s*11.4,BACK_Y-.26,BACK_Z),.4);base(s*11.4,BACK_Z)
 }
 truss(V(-11.7,BACK_Y,BACK_Z),V(11.7,BACK_Y,BACK_Z),.4);
}
/* --- LED wall, portals, canopy --- */
function studioWall(){
 const c=studioConf,wall=(w,h,mat,x,y,z)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),mat);m.position.set(x,y,z);scene.add(m);return m};
 // The curved wall is seen from inside and turns its picture around. This one is flat, so its u axis is turned instead.
 const led=wall(c.wallW,c.wallH,ledMat(c.wallW/c.wallH,{flip:1}),0,c.wallY,c.wallZ),uv=led.geometry.attributes.uv;
 for(let i=0;i<uv.count;i++)uv.setX(i,1-uv.getX(i));
 box(c.wallW+.24,c.wallH+.24,.2,caseMat,0,c.wallY,c.wallZ-.12);
 box(c.wallW,c.wallY-c.wallH/2,.5,blackMetal,0,(c.wallY-c.wallH/2)/2,c.wallZ-.2);shade(0,c.wallZ,c.wallW+3,2.6,.8);
 c.portals.forEach(([z,x,h])=>{
  const [t,d]=c.frame;
  for(const s of [-1,1]){box(t,h,d,blackMetal,s*(x+t/2),h/2,z);box(.9,.05,1.1,blackMetal,s*(x+t/2),.03,z);shade(s*(x+t/2),z,1.7,1.8,.75)}
  box(2*(x+t),t,d,blackMetal,0,h+t/2,z);
 })
}
function studioCanopy(){
 const [x,z,y,h]=studioConf.canopy,mat=ledMat(2*x/h/2,{rep:2}),side=ledMat(2*z/h/2,{rep:2});
 for(const s of [-1,1])for(const [w,m,px,pz,ry] of [[2*x,mat,0,s*z,s>0?0:Math.PI],[2*z,side,s*x,0,s*Math.PI/2]]){
  const f=new THREE.Mesh(new THREE.PlaneGeometry(w,h),m);f.position.set(px+Math.sin(ry)*.012,y,pz+Math.cos(ry)*.012);f.rotation.y=ry;scene.add(f);
  box(w,h+.05,.08,caseMat,px-Math.sin(ry)*.04,y,pz-Math.cos(ry)*.04,ry)
 }
 for(const a of [-1,1])for(const b of [-1,1])tube(V(a*x,y+h/2,b*z),V(a*x,RING_Y-.2,b*z),.01);
}
function studioScreens(){
 studioSides((x,z,h,ry)=>{
  const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=ry;scene.add(g);
  const f=new THREE.Mesh(new THREE.PlaneGeometry(1.15,h),ledMat(1.15/h,{txt:0}));f.position.set(0,h/2+.25,.1);g.add(f);
  const c=new THREE.Mesh(new THREE.BoxGeometry(1.23,h+.08,.17),caseMat);c.position.y=h/2+.25;g.add(c);
  const b=new THREE.Mesh(new THREE.BoxGeometry(1.5,.12,1),blackMetal);b.position.y=.07;g.add(b);shade(x,z,2.6,2.1,.8)
 });
 // light of the blades, in the order of the lamps in front of them
 for(const [x,z] of studioOuter())PILP.push(V(x,3,z))
}
function studioLines(){
 const {rigX:X,rigZ:Z,podium:[w,d],portals,frame:[t,D],canopy:[cx,cz,cy,ch]}=studioConf;
 studioLine(studioRect(X+.22,Z+.22,RING_Y-.24),.05,0);studioLine(studioRect(X-.22,Z-.22,RING_Y-.24),.05,1);
 studioLine(studioRect(w/2+.02,d/2+.02,.46),.035,2);
 studioLine(studioRect(cx+.02,cz+.02,cy-ch/2-.04),.045,3);studioLine(studioRect(cx+.02,cz+.02,cy+ch/2+.04),.045,4);
 portals.forEach(([z,x,h],i)=>{ // one line towards the camera, one on the inner edge, one for the shots from behind
  studioLine(studioGate(z+D/2+.02,x+t/2,h+t/2),.075,i%2,false);
  studioLine(studioGate(z,x-.02,h-.02),.04,(i+1)%2,false);
  studioLine(studioGate(z-D/2-.02,x+t/2,h+t/2),.05,i%2,false)
 })
}
// Battery tubes: two straight rows beside the desk, order as on the Mainstage (right, left, from front to back).
const studioTube=i=>[(i%2?-1:1)*6.5,2.3-1.7*(i>>1)];

/* --- timber wall with warm light from below --- */
function studioSet(){
 const c=studioConf,H=c.setH,wood=std(0x7a5133,.62),before=wood.onBeforeCompile;
 wood.customProgramCacheKey=()=>'studio-timber-1';
 wood.onBeforeCompile=sh=>{
  before(sh);sh.uniforms.uWarm=studioU.uWarm;
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform float uWarm;')
   .replace('#include <opaque_fragment>',`{ // lamps on the floor, every 3.2 m one cone
    float along=abs(vWP.z+${(-c.setZ).toFixed(1)})<.6?vWP.x:vWP.z,k=(fract(along/3.2)-.5)*3.2,w=.42+vWP.y*.17;
    float cone=exp(-k*k/(w*w))*exp(-vWP.y*.27)+.1*exp(-vWP.y*.16);
    outgoingLight+=diffuseColor.rgb*vec3(1.,.63,.34)*cone*uWarm*2.6;}
    #include <opaque_fragment>`)
 };
 const slats=[],step=.4,put=(x,z,ry)=>slats.push([x,z,ry]);
 for(let x=-c.setX;x<=c.setX+.01;x+=step)put(x,c.setZ,0);
 for(const s of [-1,1])for(let z=c.setZ+step;z<=c.setFront;z+=step)put(s*c.setX,z,Math.PI/2);
 const m=new THREE.InstancedMesh(new THREE.BoxGeometry(.17,H,.13),wood,slats.length),o=new THREE.Object3D();
 slats.forEach(([x,z,ry],i)=>{o.position.set(x,H/2,z);o.rotation.y=ry;o.updateMatrix();m.setMatrixAt(i,o.matrix)});m.frustumCulled=false;scene.add(m);
 // black felt behind the slats, a cap on top
 const felt=std(0x060607,1),L=c.setFront-c.setZ,mid=(c.setFront+c.setZ)/2;
 box(2*c.setX+.4,H,.1,felt,0,H/2,c.setZ-.16);box(2*c.setX+.5,.14,.4,blackMetal,0,H+.05,c.setZ-.05);
 for(const s of [-1,1]){box(.1,H,L,felt,s*(c.setX+.16),H/2,mid);box(.4,.14,L,blackMetal,s*(c.setX+.05),H+.05,mid)}
 // floor lamps that throw the cones
 const lens=new THREE.MeshBasicMaterial({color:0}),spots=[];studioU.lens=lens;
 for(let x=-17.6;x<=17.7;x+=3.2)spots.push([x,c.setZ+.42]);
 for(const s of [-1,1])for(let z=-11.2;z<=2;z+=3.2)spots.push([s*(c.setX-.42),z]);
 for(const [x,z] of spots){box(.3,.16,.3,blackMetal,x,.09,z);const l=new THREE.Mesh(new THREE.CircleGeometry(.1,18).rotateX(-Math.PI/2),lens);l.position.set(x,.175,z);scene.add(l)}
}
/* --- what makes it a studio: softboxes, camera on rails, control room window. Beside and behind the camera positions --- */
function studioGear(){
 const white=new THREE.MeshBasicMaterial({color:0});studioU.soft=white;
 for(const s of [-1,1]){
  const x=s*16.6,z=4.6,g=new THREE.Group();g.position.set(x,3.7,z);g.rotation.set(.22,Math.atan2(-x,-z),0,'YXZ');scene.add(g);
  g.add(new THREE.Mesh(new THREE.BoxGeometry(1.7,1.7,.12),caseMat));const f=new THREE.Mesh(new THREE.PlaneGeometry(1.56,1.56),white);f.position.z=.066;g.add(f);
  tube(V(x,.5,z),V(x,3.6,z),.025);for(let i=0;i<3;i++){const a=i/3*TAU+.4;tube(V(x,.75,z),V(x+Math.sin(a)*.75,.02,z+Math.cos(a)*.75),.02)}shade(x,z,1.9,1.9,.6)
 }
 // rails and a camera at the left side
 for(const d of [-.35,.35])tube(V(-14.2+d,.06,6),V(-14.2+d,.06,13),.03);
 for(let z=6;z<=13;z+=1)box(.9,.04,.1,blackMetal,-14.2,.03,z);
 box(.8,.12,.8,blackMetal,-14.2,.16,9);for(const a of [.3,2.4,4.5])tube(V(-14.2,1.3,9),V(-14.2+Math.sin(a)*.36,.2,9+Math.cos(a)*.36),.025);
 {const g=new THREE.Group();g.position.set(-14.2,1.5,9);g.rotation.y=Math.atan2(14.2,-9);scene.add(g);
  add(new THREE.BoxGeometry(.24,.28,.5),caseMat,0,0,0,g);add(new THREE.CylinderGeometry(.09,.11,.3,20).rotateX(Math.PI/2),blackMetal,0,.02,.38,g);
  add(new THREE.BoxGeometry(.03,.2,.3),blackMetal,-.2,.12,-.05,g);add(new THREE.CircleGeometry(.014,12),M.red,.08,.11,.252,g)}
 // control room, only seen in the shots from behind the desk
 const view=tex(1024,320,(g,w,h)=>{
  g.fillStyle='#050506';g.fillRect(0,0,w,h);const l=g.createLinearGradient(0,40,0,280);l.addColorStop(0,'#3a2817');l.addColorStop(1,'#120c08');g.fillStyle=l;g.fillRect(210,60,604,200);
  for(let i=0;i<5;i++){g.fillStyle=['#12344a','#3a1d44','#12344a','#1d3a2a','#12344a'][i];g.fillRect(250+i*108,92,92,54)}
  g.fillStyle='#060505';g.fillRect(210,196,604,64);for(const x of [360,640]){g.beginPath();g.arc(x,176,20,0,TAU);g.fill();g.fillRect(x-32,192,64,40)}
  g.fillRect(508,60,8,200);g.fillStyle='#d3202a';g.fillRect(70,92,104,44);g.fillStyle='#fff';g.font='700 24px Archivo,sans-serif';g.textAlign='center';g.fillText('ON AIR',122,123)
 });
 const win=new THREE.Mesh(new THREE.PlaneGeometry(25.6,8),new THREE.MeshBasicMaterial({map:view}));win.position.set(0,5,HZ-.1);win.rotation.y=Math.PI;scene.add(win)
}
/* --- lamps and lasers --- */
function studioHeads(){
 const c=studioConf;
 for(let i=0;i<10;i++){const a=(i+.5)/10*TAU,[x,z]=studioAt(a,c.floorX,c.floorZ);addHead('floor',x,.11,z,a,true);shade(x,z,1.2,1.2,.75)}
 for(let i=0;i<14;i++){const a=(i+.5)/14*TAU,[x,z]=studioAt(a,c.rigX,c.rigZ);addHead('ring',x,RING_Y-.42,z,a,false)}
 for(let i=0;i<8;i++)addHead('back',-9.8+i*2.8,BACK_Y-.42,BACK_Z,0,false);
 for(const [x,z] of studioOuter()){addHead('outer',x,.11,z,Math.atan2(x,z),true);shade(x,z,1.2,1.2,.75)}
}
// Same number, order and pairs as on the Mainstage. The row behind the desk stays shared.
function studioLasers(){
 for(const x of [-10.6,-6.4,-2.2,2.2,6.4,10.6])EMIT.push({p:V(x,BACK_Y-.5,BACK_Z+.35),yaw:-x*.012,top:true});
 for(const x of [-9.7,-5.6,5.6,9.7])EMIT.push({p:V(x,.95,-11.2),yaw:-x*.02,top:false});
 for(const s of [-1,1])EMIT.push({p:V(s*11.5,.95,-2.6),yaw:-s*.95,top:false})
}
function studioSolids(){
 const c=studioConf,[w,d]=c.podium,[cx,cz,cy,ch]=c.canopy,y=RING_Y;
 sBox(0,.26,0,w/2,.26,d/2,0,true);sBox(0,1.09,.06,1.35,.57,.43,0,true);
 sBox(0,c.wallY-.5,c.wallZ-.1,c.wallW/2+.1,c.wallH/2+.6,.12,0,true);
 for(const s of [-1,1]){
  sBox(0,cy,s*cz,cx,ch/2+.05,.06,0,true);sBox(s*cx,cy,0,.06,ch/2+.05,cz,0,true);
  sBox(0,y,s*c.rigZ,c.rigX+.2,.22,.22);sBox(s*c.rigX,y,0,.22,.22,c.rigZ);sBox(s*3.1,y,0,.17,.17,c.rigZ);
  sBox(s*11.4,BACK_Y/2,BACK_Z,.22,BACK_Y/2,.22);sBox(s*2.35,.95,-.55,.3,.44,.3);
  sBox(s*(c.setX+.05),c.setH/2,(c.setFront+c.setZ)/2,.14,c.setH/2,(c.setFront-c.setZ)/2,0,true);
  for(const [z,x,h] of c.portals)sBox(s*(x+.13),h/2,z,.13,h/2,.23,0,true)
 }
 for(const [z,x,h] of c.portals)sBox(0,h+.13,z,x+.26,.13,.23,0,true);
 sBox(0,BACK_Y,BACK_Z,11.7,.22,.22);sBox(0,c.setH/2,c.setZ-.05,c.setX,c.setH/2,.14,0,true);
 studioSides((x,z,h,ry)=>sBox(x,h/2+.25,z,.62,h/2+.04,.1,ry,true))
}
/* --- once per frame: practical light follows the song, never the kick --- */
let studioLevel=0;
function studioFrame(dt,I,manual,live,first){
 const w=studioConf.warm,goal=manual?.3:I.lab==='drop'?w.drop:I.lab==='build'?lerp(w.calm,w.build*.3,ease(clamp(I.secP*1.1))):w.calm;
 studioLevel=first?goal:lerp(studioLevel,goal,1-Math.exp(-dt*(goal<studioLevel?5:1.1)));
 const k=studioLevel*live*GAIN;studioU.uWarm.value=k;
 studioU.lens.color.setRGB(3*k,1.9*k,1.05*k);studioU.soft.color.setRGB(1.1*k,.98*k,.84*k)
}
/* --- plan from above --- */
function studioPlot(g){
 const c=studioConf,X=x=>180+x*10,Z=z=>163+z*10,r=(x,z)=>g.strokeRect(X(-x),Z(-z),20*x,20*z);
 r(c.floorX,c.floorZ);r(c.rigX,c.rigZ);
 g.beginPath();for(const [z,x] of c.portals){g.moveTo(X(-x),Z(z));g.lineTo(X(x),Z(z))}g.moveTo(X(-11.4),Z(BACK_Z));g.lineTo(X(11.4),Z(BACK_Z));g.stroke();
 g.strokeStyle='#747a96';g.lineWidth=3;g.beginPath();g.moveTo(X(-c.wallW/2),Z(c.wallZ));g.lineTo(X(c.wallW/2),Z(c.wallZ));
 studioSides((x,z,h,ry)=>{const u=Math.cos(ry)*.6,v=-Math.sin(ry)*.6;g.moveTo(X(x-u),Z(z-v));g.lineTo(X(x+u),Z(z+v))});g.stroke()
}
function studioWords(){
 plotNotes.floor='Zehn Geräte stehen um das Podest. Sie werfen Licht von unten nach oben und zeichnen die Silhouette des DJs nach.';
 plotNotes.ring='14 Scheinwerfer hängen am rechteckigen Rahmen über dem Pult. Ihre Strahlen können ein Dach bilden oder sich über dem Pult kreuzen.';
 plotNotes.outer='Sechs Geräte stehen vor den LED-Säulen an den Seiten und verbreitern das Bild.'
}
