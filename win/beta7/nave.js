/* ---------- second stage: Kathedrale ----------
   Not a rig in a hall but a building that is lit: a vaulted nave under shallow water, stone columns, lancet windows
   and a round LED sun behind the desk. No truss and no rectangular wall. The lamps stand and hang in the building,
   in the same groups, number and order as on the Mainstage (10 floor, 14 ring, 8 back, 6 outer, 22 lasers), so every
   cue, scene, tool and show works on both. Only runs when NAVE is set. The Mainstage never calls anything in here. */
const naveConf={
 half:12,pitch:5.5,first:-4,rows:5,          // columns: distance from the middle, spacing, first and number of pairs
 spring:8,apex:21,wall:15.6,end:-28,front:-3, // where the arches start, their top, side walls, apse, start of the nave
 sun:{y:8.6,z:-16.5,r:7.6},                  // LED sun
 galleryX:11.2,galleryY:8.7,                 // iron walkways that carry the 14 upper lamps
 window:[2.7,7],big:[3.6,11.5],bigX:[20.4,27], // lancet windows in the nave and in the crossing
 warm:{calm:1,build:.55,drop:.22},           // candles. They stay calm and never follow the kick
 water:3                                     // strength of the mirror
};
const naveU={uWarm:{value:0}};
const naveAdd=(g,m,x,y,z,p)=>{const o=new THREE.Mesh(g,m);o.position.set(x,y,z);p.add(o);return o};
const naveTex=(w,h,f)=>{const t=canvasTex(w,h,f);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t};
const naveZ=k=>naveConf.first-naveConf.pitch*k;
const naveOuter=()=>[[-9.9,-15],[-10,-8.6],[-16.6,-1.2],[16.6,-1.2],[10,-8.6],[9.9,-15]];
const naveFlame=()=>[[-2.4,-12.6],[-6.6,-12.6],[-9.8,-5.6],[-13.2,-1.4],[13.2,-1.4],[9.8,-5.6],[6.6,-12.6],[2.4,-12.6]].map(([x,z])=>V(x,.42,z));
const naveCo2=()=>[[-4.5,-12.6],[-9.9,-3],[-10.4,1.2],[10.4,1.2],[9.9,-3],[4.5,-12.6]].map(([x,z])=>V(x,.42,z));
const naveGerb=()=>[[-6.6,-7],[-6.8,-1.2],[-6.8,3.4],[6.8,3.4],[6.8,-1.2],[6.6,-7]].map(([x,z])=>V(x,.3,z));
const naveTube=i=>[(i%2?-1:1)*8.3,2.2-2.1*(i>>1)];

// Right half of a pointed arch from the springing (t = 0) to the top (t = 1).
function naveArc(t,x=naveConf.half,y0=naveConf.spring,y1=naveConf.apex){
 const h=y1-y0,R=(x*x+h*h)/(2*x),a=Math.atan2(h,R-x)*t;return [x-R+R*Math.cos(a),y0+R*Math.sin(a)]
}
const naveArch=(z,x,y0,y1,foot=null,n=14)=>{
 const r=[];if(foot!==null)for(let i=0;i<6;i++)r.push([x,lerp(foot,y0,i/6)]);
 for(let i=0;i<=n;i++)r.push(naveArc(i/n,x,y0,y1));
 return [...r.map(([a,b])=>V(-a,b,z)),...r.slice(0,-1).reverse().map(([a,b])=>V(a,b,z))]
};
const naveSweep=(pts,r,mat,sides=8)=>{const m=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),pts.length*4,r,sides),mat);scene.add(m);return m};
// Pointed window. uv covers the bounding box, so LED pictures keep their shape.
function naveLancet(w,h){
 const s=new THREE.Shape(),y=h-w*1.15;s.moveTo(-w/2,0);s.lineTo(-w/2,y);
 for(let i=1;i<=10;i++){const [a,b]=naveArc(i/10,w/2,y,h);s.lineTo(-a,b)}
 for(let i=9;i>=0;i--){const [a,b]=naveArc(i/10,w/2,y,h);s.lineTo(a,b)}
 s.lineTo(w/2,0);const g=new THREE.ShapeGeometry(s),p=g.attributes.position,uv=g.attributes.uv;
 for(let i=0;i<p.count;i++)uv.setXY(i,p.getX(i)/w+.5,p.getY(i)/h);
 return g
}

/* --- stone: squared blocks, lit from the floor in the colours of the show and by candles --- */
let naveStone=null,naveDark=null;
function naveMaterials(){
 const blocks=(hue)=>{const t=naveTex(1024,1024,(g,w)=>{
  let q=41;const r=()=>(q=q*16807%2147483647)/2147483647;
  for(let y=0;y<8;y++)for(let x=-1;x<6;x++){const v=118+r()*44,X=(x+(y%2)*.5)*w/5,Y=y*w/8;g.fillStyle=`rgb(${v*1.03|0},${v|0},${v*.93|0})`;g.fillRect(X,Y,w/5,w/8);
   for(let k=0;k<70;k++){g.fillStyle=r()<.5?'rgba(0,0,0,.055)':'rgba(255,255,255,.04)';g.beginPath();g.arc(X+r()*w/5,Y+r()*w/8,2+r()*16,0,TAU);g.fill()}
   g.strokeStyle='rgba(22,19,17,.8)';g.lineWidth=5;g.strokeRect(X,Y,w/5,w/8)}
  });t.wrapS=t.wrapT=THREE.RepeatWrapping;return t};
 const map=blocks();
 const make=(color,key)=>{
  const m=std(color,.86,0,{map,side:THREE.DoubleSide}),before=m.onBeforeCompile;
  m.customProgramCacheKey=()=>'nave-stone-'+key;
  m.onBeforeCompile=sh=>{
   before(sh);sh.uniforms.uToneA=DRESS.uToneA;sh.uniforms.uToneB=DRESS.uToneB;sh.uniforms.uWarm=naveU.uWarm;
   // one size of block everywhere, whatever the shape
   sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform vec3 uToneA,uToneB;uniform float uWarm;')
    .replace('#include <map_fragment>',`vec3 nW=normalize(cross(dFdx(vWP),dFdy(vWP)));
    vec2 sUv=abs(nW.y)>.72?vWP.xz:abs(nW.x)>abs(nW.z)?vWP.zy:vWP.xy;diffuseColor*=texture2D(map,sUv*vec2(.2,.2));`)
    .replace('#include <opaque_fragment>',`{ // one lamp at the foot of every column, another one between the windows of the crossing
     bool nave=vWP.z<${(naveConf.front-.4).toFixed(2)};
     float along=nave?(vWP.z+${(-naveConf.first).toFixed(1)})/${naveConf.pitch.toFixed(1)}:(abs(vWP.x)-17.1)/6.6;
     float cell=floor(along+.5),k=(along-cell)*${naveConf.pitch.toFixed(1)},w=.75+vWP.y*.15;
     float up=exp(-k*k/(w*w))*(exp(-vWP.y*.115)+.05)*(nave?1.:.62);
     vec3 c=mix(uToneA*1.9,uToneB,mod(abs(cell),2.));
     outgoingLight+=diffuseColor.rgb*(c*up*3.4+vec3(1.,.55,.24)*uWarm*(.62*exp(-vWP.y*.55)+.012));}
     #include <opaque_fragment>`)
  };return m};
 naveStone=make(0x9a938a,'a');naveDark=make(0x57534f,'b')
}
// Height map of calm water for the mirror in the floor.
function naveRipples(){
 const n=256,a=tileNoise(n,7,5),b=tileNoise(n,19,8);
 const t=canvasTex(n,n,g=>{const d=g.createImageData(n,n);for(let i=0;i<n*n;i++){const v=128+(a[i]-.5)*62+(b[i]-.5)*34;d.data.set([v,v,v,255],i*4)}g.putImageData(d,0,0)});
 t.wrapS=t.wrapT=THREE.RepeatWrapping;return t
}
/* --- the building --- */
function naveHall(){
 const c=naveConf;
 floor.material.map=floor.material.bumpMap=null;floor.material.color.set(0x070a0d);floor.material.roughness=.8;floor.material.metalness=.1;
 wallM.map=wallM.bumpMap=null;wallM.color.set(0x1b1a1a);roof.material.color.set(0x0a0a0c);
 const wall=(w,h,x,y,z,ry,mat=naveDark)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),mat);m.position.set(x,y,z);m.rotation.y=ry;scene.add(m)};
 const L=c.front-c.end;
 for(const s of [-1,1]){
  wall(L,HH,s*c.wall,HH/2,(c.front+c.end)/2,-s*Math.PI/2);wall(HX-c.wall,HH,s*(c.wall+HX)/2,HH/2,c.front,0,naveStone);
  box(HX-c.wall,.5,.5,naveStone,s*(c.wall+HX)/2,.25,c.front+.2);box(HX-c.wall,.3,.35,naveStone,s*(c.wall+HX)/2,15.4,c.front+.12)
 }
 wall(2*c.wall,HH,0,HH/2,c.end,0);
 // gable above the opening of the nave
 {const s=new THREE.Shape();s.moveTo(-c.wall,c.spring);s.lineTo(-c.wall,HH);s.lineTo(c.wall,HH);s.lineTo(c.wall,c.spring);s.lineTo(c.half+.5,c.spring);
  for(let i=0;i<=16;i++){const [x,y]=naveArc(i/16,c.half+.5,c.spring,c.apex+.5);s.lineTo(x,y)}for(let i=15;i>=0;i--){const [x,y]=naveArc(i/16,c.half+.5,c.spring,c.apex+.5);s.lineTo(-x,y)}
  const m=new THREE.Mesh(new THREE.ShapeGeometry(s),naveStone);m.position.z=c.front-.01;scene.add(m)}
 // vault
 {const n=20,pos=[],idx=[],row=[];for(let i=0;i<=n;i++)row.push(naveArc(i/n,c.half+.35,c.spring,c.apex+.35));const P=[...row.map(([x,y])=>[-x,y]),...row.slice(0,-1).reverse()];
  for(const [x,y] of P)pos.push(x,y,c.front,x,y,c.end);for(let i=0;i<P.length-1;i++)idx.push(2*i,2*i+1,2*i+2,2*i+1,2*i+3,2*i+2);
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(pos.length/3*2),2));g.setIndex(idx);g.computeVertexNormals();scene.add(new THREE.Mesh(g,naveDark))}
 // clustered columns, arches across and diagonal ribs
 const col=[];
 const put=(g,x,y,z)=>col.push(g.translate(x,y,z));
 for(let k=0;k<c.rows;k++){
  const z=naveZ(k);
  for(const s of [-1,1]){
   const x=s*c.half,H=c.spring;
   put(new THREE.CylinderGeometry(.5,.5,H,20),x,H/2,z);
   for(let i=0;i<4;i++){const a=i*Math.PI/2;put(new THREE.CylinderGeometry(.17,.17,H,12),x+Math.sin(a)*.52,H/2,z+Math.cos(a)*.52)}
   put(new THREE.CylinderGeometry(.86,.98,.42,8),x,.21,z);put(new THREE.CylinderGeometry(.74,.84,.22,16),x,.52,z);
   put(new THREE.CylinderGeometry(.95,.6,.55,8),x,H-.1,z);shade(x,z,3,3,.6)
  }
  naveSweep(naveArch(z,c.half,c.spring,c.apex),.34,naveStone);
  if(k<c.rows-1)for(const s of [-1,1]){const a=naveArch(0,c.half,c.spring,c.apex),n=a.length-1;naveSweep(a.map((p,i)=>V(s*p.x,p.y+.12,z-c.pitch*i/n)),.15,naveStone,6)}
  // arcade between two columns
  if(k<c.rows-1)for(const s of [-1,1])naveSweep(naveArch(0,c.pitch/2-.3,c.spring-1.6,c.spring+1.6).map(p=>V(s*c.half,p.y,z-c.pitch/2+p.x)),.22,naveStone,6)
 }
 scene.add(new THREE.Mesh(mergeGeometries(col.map(g=>g.toNonIndexed())),naveStone))
}
/* --- LED sun --- */
function naveSun(){
 naveMaterials();
 const {y,z,r}=naveConf.sun,mat=ledMat(1,{flip:1}),g=new THREE.CircleGeometry(r,128),uv=g.attributes.uv;
 for(let i=0;i<uv.count;i++)uv.setX(i,1-uv.getX(i));
 // Lyrics are drawn for a wide wall. Here they keep their proportions, and the picture ends in a circle.
 mat.fragmentShader=LED_FRAG.replace('texture2D(uVerseMap,uv)','texture2D(uVerseMap,vec2((uv.x-.5)*1.08+.5,clamp((uv.y-.5)*3.05+.5,0.,1.)))')
  .replace('if(uRep<1.5) col*=smoothstep(0.,.012,min(e.x,e.y));','col*=smoothstep(.5,.492,length(uv-.5));');
 const m=new THREE.Mesh(g,mat);m.position.set(0,y,z);scene.add(m);
 const rim=new THREE.Mesh(new THREE.CylinderGeometry(r+.16,r+.16,.4,128).rotateX(Math.PI/2),blackMetal);rim.position.set(0,y,z-.22);scene.add(rim);
 for(const s of [-1,1])box(.3,y,.3,blackMetal,s*3.4,y/2,z-.6);box(9,.12,1.6,blackMetal,0,.07,z-.4);shade(0,z,12,3,.8)
}
/* --- lancet windows with LED glass --- */
function naveGlass(x,y,z,ry,w,h){
 const g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=ry;scene.add(g);
 const f=new THREE.Mesh(naveLancet(w,h),ledMat(w/h,{txt:0}));f.position.z=.06;g.add(f);
 const back=new THREE.Mesh(naveLancet(w+.5,h+.45),blackMetal);back.position.set(0,-.18,.03);g.add(back);
 // stone frame and tracery
 const a=naveArch(0,w/2+.14,h-w*1.15,h+.16,0,10),frame=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(a),60,.15,6),naveStone);frame.position.z=.1;g.add(frame);
 naveAdd(new THREE.BoxGeometry(w+.6,.24,.5),naveStone,0,-.12,.18,g);naveAdd(new THREE.BoxGeometry(.09,h-w*.55,.1),blackMetal,0,(h-w*.55)/2,.1,g);
 for(let k=1;k*1.5<h-w*.9;k++)naveAdd(new THREE.BoxGeometry(w,.055,.08),blackMetal,0,k*1.5,.1,g)
}
function naveWindows(){
 const c=naveConf;
 for(const s of [-1,1]){
  for(let k=0;k<c.rows-1;k++)naveGlass(s*(c.wall-.05),1.3,naveZ(k)-c.pitch/2,-s*Math.PI/2,...c.window);
  for(const x of c.bigX)naveGlass(s*x,1.7,c.front+.04,0,...c.big)
 }
 // light of the windows, in the order of the outer lamps
 for(const [x,z] of [[-14,-17.7],[-14,-8],[-20.4,-1],[20.4,-1],[14,-8],[14,-17.7]])PILP.push(V(x,4.4,z));
 // rose window above the entrance, only seen from behind the desk
 const rose=naveTex(1024,1024,g=>{
  g.translate(512,512);g.fillStyle='#070608';g.beginPath();g.arc(0,0,510,0,TAU);g.fill();
  const ring=(n,r0,r1,cols)=>{for(let i=0;i<n;i++){g.save();g.rotate(i/n*TAU);const w=TAU/n*.4;g.beginPath();g.moveTo(0,-r0);g.quadraticCurveTo(r1*Math.sin(w)*1.15,-(r0+r1)/2,0,-r1);g.quadraticCurveTo(-r1*Math.sin(w)*1.15,-(r0+r1)/2,0,-r0);g.fillStyle=cols[i%cols.length];g.fill();g.restore()}};
  ring(24,330,492,['#20468a','#7c2434','#20468a','#a3701f']);ring(12,120,330,['#8c2a35','#1d4d86']);ring(8,18,118,['#c08a2c','#7c2434'])
 });
 naveU.rose=new THREE.MeshBasicMaterial({map:rose,transparent:true,color:0});const m=new THREE.Mesh(new THREE.CircleGeometry(6.4,80),naveU.rose);m.position.set(0,12,HZ-.1);m.rotation.y=Math.PI;scene.add(m);
 for(const s of [-1,0,1])naveSweep(naveArch(HZ-.15,1.5,2.6,4.8,0,8).map(p=>p.setX(p.x+s*4.2)),.16,naveStone,6)
}
/* --- iron walkways for the upper lamps, hung from the vault --- */
function naveGallery(){
 const {galleryX:x,galleryY:y}=naveConf,z0=3.4,z1=-20.4;
 for(const s of [-1,1]){
  box(.8,.07,z0-z1,blackMetal,s*x,y+.16,(z0+z1)/2);for(const d of [-.4,.4])box(.06,.2,z0-z1,steel,s*x+d,y+.1,(z0+z1)/2);
  tube(V(s*x-s*.4,y+1.15,z0),V(s*x-s*.4,y+1.15,z1),.022);tube(V(s*x-s*.4,y+.7,z0),V(s*x-s*.4,y+.7,z1),.014);
  for(let z=z0;z>=z1-.01;z-=1.7)tube(V(s*x-s*.4,y+.2,z),V(s*x-s*.4,y+1.15,z),.018);
  for(const z of [3,-1,naveZ(0),naveZ(1),naveZ(2)])tube(V(s*x,y+.2,z),V(s*x,z>naveConf.front?HH:naveConf.spring+4,z),.014)
 }
}
/* --- light lines: one along every pair of columns and its arch, one around the sun --- */
function naveLines(){
 const c=naveConf,{y,z,r}=c.sun;
 const line=(pts,th,id)=>naveSweep(pts,th,tubeMat(id),6);
 for(let k=0;k<c.rows;k++)line(naveArch(naveZ(k)+.05,c.half-.78,c.spring,c.apex-.5,.6,18),.045,k%2);
 for(const [d,id] of [[.2,3],[.42,4]]){const m=new THREE.Mesh(new THREE.TorusGeometry(r+d,.045,8,220).rotateZ(Math.PI/2),tubeMat(id));m.position.set(0,y,z+.05);scene.add(m)}
 lightRing(3.44,.53,.022,2)
}
/* --- candles on the steps, at the columns and in the windows --- */
function naveCandles(){
 const c=naveConf,list=[];let q=97;const r=()=>(q=q*16807%2147483647)/2147483647;
 const step=new THREE.Mesh(new THREE.CylinderGeometry(4.25,4.35,.2,80),naveStone);step.position.y=.1;scene.add(step);
 for(let i=0;i<46;i++){const a=.5+(TAU-1)*(i+r()*.7)/46,R=3.68+r()*.42;list.push([Math.sin(a)*R,.2,Math.cos(a)*R])}
 for(let k=0;k<c.rows;k++)for(const s of [-1,1])for(let i=0;i<7;i++){const a=r()*TAU,R=1.08+r()*.5;list.push([s*c.half+Math.sin(a)*R,.02,naveZ(k)+Math.cos(a)*R])}
 for(const s of [-1,1])for(const x of c.bigX)for(let i=0;i<9;i++)list.push([s*x+(r()-.5)*3.6,.5,c.front+.2+r()*.2]);
 const n=list.length,wax=new THREE.InstancedMesh(new THREE.CylinderGeometry(.045,.05,1,10),std(0xd9c8a6,.6),n),o=new THREE.Object3D(),pos=new Float32Array(n*3),seed=new Float32Array(n);
 list.forEach(([x,y,z],i)=>{const h=.12+r()*.26;o.position.set(x,y+h/2,z);o.scale.set(1,h,1);o.updateMatrix();wax.setMatrixAt(i,o.matrix);pos.set([x,y+h+.05,z],i*3);seed[i]=r()});scene.add(wax);
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('aSeed',new THREE.BufferAttribute(seed,1));
 naveU.flame=new THREE.ShaderMaterial({uniforms:{uTex:{value:GLOW},uT:ledU.uT,uLv:naveU.uWarm,uScale:{value:900}},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
  vertexShader:'attribute float aSeed;uniform float uT,uScale;varying float vF;void main(){vF=.86+.09*sin(uT*(5.+3.*aSeed)+aSeed*40.)+.05*sin(uT*11.+aSeed*90.);vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=max(2.,.62*vF*uScale/-mv.z);gl_Position=projectionMatrix*mv;}',
  fragmentShader:'uniform sampler2D uTex;uniform float uLv;varying float vF;void main(){vec2 p=gl_PointCoord-.5;float a=texture2D(uTex,gl_PointCoord).a,core=exp(-(p.x*p.x*900.+p.y*p.y*260.));gl_FragColor=vec4((vec3(1.,.5,.16)*a*.55+vec3(3.4,2.1,.9)*core)*uLv*vF,1.);}'});
 const m=new THREE.Points(g,naveU.flame);m.frustumCulled=false;m.layers.enable(2);scene.add(m)
}
/* --- lamps and lasers --- */
function naveHeads(){
 const c=naveConf;
 for(let i=0;i<10;i++){const a=(i+.5)/10*TAU,k=i<5?i:9-i,x=(i<5?1:-1)*(k===4||k===0?4.9:5.7),z=4.3-2.3*k;addHead('floor',x,.11,z,a,true);shade(x,z,1.2,1.2,.6)}
 for(let i=0;i<14;i++){const a=(i+.5)/14*TAU,k=i<7?i:13-i;addHead('ring',(i<7?1:-1)*c.galleryX,c.galleryY-.12,2.6-3.6*k,a,false)}
 // on the upper rim of the sun
 for(let i=0;i<8;i++){const a=(i/7*2-1)*1.22,R=c.sun.r+.95;addHead('back',Math.sin(a)*R,c.sun.y+Math.cos(a)*R,c.sun.z+.15,0,false);
  const p=heads.at(-1).root.position,o=V(Math.sin(a)*(c.sun.r+.1),c.sun.y+Math.cos(a)*(c.sun.r+.1),c.sun.z-.2);tube(o,p.clone().setZ(o.z).setY(p.y+.3),.035);tube(p.clone().setZ(o.z).setY(p.y+.3),p.clone().setY(p.y+.3),.03)}
 for(const [x,z] of naveOuter()){addHead('outer',x,.11,z,Math.atan2(x,z),true);shade(x,z,1.2,1.2,.6)}
}
// Same number, order and pairs as on the Mainstage. The row behind the desk stays shared.
function naveLasers(){
 const {y,z,r}=naveConf.sun;
 for(const x of [-10.6,-6.4,-2.2,2.2,6.4,10.6])EMIT.push({p:Math.abs(x)>9?V(x,naveConf.galleryY-.3,1):V(x,y+Math.sqrt((r+.45)**2-x*x),z+.5),yaw:-x*.012,top:true});
 for(const x of [-9.4,-5.6,5.6,9.4])EMIT.push({p:V(x,.95,-11.9),yaw:-x*.02,top:false});
 for(const s of [-1,1])EMIT.push({p:V(s*11.6,.95,-1.2),yaw:-s*.95,top:false})
}
function naveSolids(){
 const c=naveConf,{y,z,r}=c.sun,mid=(c.front+c.end)/2,len=(c.front-c.end)/2;
 sCyl(3.4,0,.53,true);sDisc(3.4,.53,true);sBox(0,1.09,.06,1.35,.57,.43,0,true);
 sBox(0,y,z-.2,r*.95,r*.42,.2,0,true);sBox(0,y,z-.2,r*.74,r*.74,.2,0,true);sBox(0,y,z-.2,r*.42,r*.95,.2,0,true);
 sBox(0,HH/2,c.end,c.wall,HH/2,.1,0,true);
 for(const s of [-1,1]){
  sBox(s*c.wall,HH/2,mid,.1,HH/2,len,0,true);sBox(s*(c.wall+HX)/2,HH/2,c.front,(HX-c.wall)/2,HH/2,.1,0,true);
  sBox(s*2.35,.95,-.55,.3,.44,.3);sBox(s*c.galleryX,c.galleryY+.2,-8.5,.42,.12,11.9);
  for(let k=0;k<c.rows;k++)sBox(s*c.half,c.spring/2,naveZ(k),.6,c.spring/2,.6,0,true)
 }
}
/* --- once per frame: candles follow the song, never the kick --- */
let naveLevel=0;
function naveFrame(dt,I,manual,live,first){
 const w=naveConf.warm,goal=manual?.5:I.lab==='drop'?w.drop:I.lab==='build'?lerp(w.calm,w.build,ease(clamp(I.secP*1.1))):w.calm;
 naveLevel=first?goal:lerp(naveLevel,goal,1-Math.exp(-dt*(goal<naveLevel?3:1)));
 const k=naveLevel*live*GAIN;naveU.uWarm.value=k;naveU.rose.color.setScalar(.5*k);
 naveU.flame.uniforms.uScale.value=renderer.domElement.height/(2*Math.tan(THREE.MathUtils.degToRad(camera.fov/2)))
}
/* --- plan from above --- */
function navePlot(g){
 const c=naveConf,X=x=>180+x*10,Z=z=>163+z*10,dot=(x,z,r)=>{g.beginPath();g.arc(X(x),Z(z),r,0,TAU);g.stroke()};
 dot(0,0,34);g.beginPath();for(const s of [-1,1]){g.moveTo(X(s*18),Z(c.front));g.lineTo(X(s*c.wall),Z(c.front));g.lineTo(X(s*c.wall),0);g.moveTo(X(s*c.galleryX),Z(3.4));g.lineTo(X(s*c.galleryX),0)}g.stroke();
 for(let k=0;k<c.rows-2;k++)for(const s of [-1,1])dot(s*c.half,naveZ(k),5);
 g.strokeStyle='#747a96';g.lineWidth=3;g.beginPath();g.moveTo(X(-c.sun.r),4);g.lineTo(X(c.sun.r),4);g.stroke()
}
function naveWords(){
 plotNotes.floor='Zehn Geräte stehen in zwei Reihen links und rechts vom Pult im Wasser. Ihre Strahlen stehen wie Säulen im Raum.';
 plotNotes.ring='14 Scheinwerfer hängen an den beiden Eisenstegen unter dem Gewölbe. Ihre Strahlen kreuzen sich über dem Pult.';
 plotNotes.back='Acht Geräte sitzen auf dem oberen Rand der LED-Sonne und bilden ihren Strahlenkranz.';
 plotNotes.outer='Sechs Geräte stehen zwischen den Säulen und vor den großen Fenstern und verbreitern das Bild.'
}
