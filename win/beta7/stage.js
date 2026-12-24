// Stage dressing: what a crew adds before the first cue. Cable looms, truss toners and
// pixel battens in front of the LED wall. The scene stays inside the existing light model.
const DRESS={uToneA:{value:new THREE.Color(0)},uToneB:{value:new THREE.Color(0)},
 uA:ledU.uA,uB:ledU.uB,uLv:{value:0},uBeat:{value:0},uPace:{value:8},uKind:{value:0},uAir:{value:1}};
const PAR_POS=[...[-1,1].map(s=>[s*11.9,BACK_Z]),...PIL_A.map(a=>[Math.sin(a)*(PIL_R+.42),Math.cos(a)*(PIL_R+.42)])];
// Truss chords take the light of the toners standing at their feet and between the ring heads.
const trussMat=(()=>{
 const m=std(0x868a94,.29,.47),base=m.onBeforeCompile;
 m.customProgramCacheKey=()=>'truss-toner-1';
 m.onBeforeCompile=sh=>{
  base(sh);sh.uniforms.uToneA=DRESS.uToneA;sh.uniforms.uToneB=DRESS.uToneB;
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
 uniform vec3 uToneA,uToneB;
 vec3 toner(vec3 p,vec3 n){
  float r=length(p.xz);
  if(p.y>${(BACK_Y+.4).toFixed(2)})return vec3(0.);
  float up=.35+.65*max(0.,-n.y),side=.45+.55*abs(n.x);
  float tower=smoothstep(10.4,11.2,r)*(exp(-p.y*.27)*1.15+.05)*side;
  float ring=smoothstep(${(RING_Y-.45).toFixed(2)},${(RING_Y-.3).toFixed(2)},p.y)*(1.-smoothstep(8.7,9.,r));
  float cell=.5+.5*cos(atan(p.x,p.z)*14.);
  ring*=smoothstep(7.5,7.9,r)*(.22+.78*cell*cell)*up;
  return uToneB*tower+uToneA*ring*.8;
 }`).replace('#include <opaque_fragment>',`outgoingLight+=toner(vWP,inverseTransformDirection(normal,viewMatrix));
 #include <opaque_fragment>`);
 };
 return m
})();
const parLens=PAR_POS.map(([x,z])=>{
 // Small LED cans on the base plates, tilted into the tower.
 const g=new THREE.Group();g.position.set(x*.965,.2,z*.965);g.lookAt(x,1.6,z);scene.add(g);
 g.add(new THREE.Mesh(new THREE.CylinderGeometry(.11,.09,.2,20).rotateX(Math.PI/2),blackMetal));
 const m=new THREE.Mesh(new THREE.CircleGeometry(.092,20),new THREE.MeshBasicMaterial({color:0}));m.position.z=.102;g.add(m);
 shade(x*.965,z*.965,.7,.7,.6);return m
});
{ // cabling: loom slung between the ring heads, along the back truss and down one tower
 const parts=[],sag=(a,b,drop,r=.016)=>{const c=a.clone().lerp(b,.5);c.y-=drop;parts.push(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a,c,b),10,r,5))};
 const ring=i=>{const a=i/14*TAU;return V(Math.sin(a)*(RING_R+.2),RING_Y-.2,Math.cos(a)*(RING_R+.2))};
 for(let i=0;i<14;i++){sag(ring(i),ring(i+1),.24+.07*(i%3));const h=heads.find(h=>h.type==='ring'&&h.i===i);sag(ring(i),h.root.position.clone().setY(RING_Y-.3),.13,.011)}
 for(let i=0;i<8;i++){const x=-11.2+i*2.8;sag(V(x,BACK_Y-.22,BACK_Z+.27),V(x+2.8,BACK_Y-.22,BACK_Z+.27),.16+.06*(i%2))}
 for(const dx of [0,.05,.1])parts.push(new THREE.TubeGeometry(new THREE.LineCurve3(V(11.55-dx,BACK_Y-.3,BACK_Z+.3),V(11.55-dx,.04,BACK_Z+.3)),1,.018,5));
 // floor runs from the heads to the riser, taped flat
 for(const h of heads)if(h.type==='floor'){
  const p=h.root.position,a=h.ang+.05;
  parts.push(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(V(p.x*.97,.02,p.z*.97),V(Math.sin(a+.07)*4.1,.02,Math.cos(a+.07)*4.1),V(Math.sin(a)*3.42,.02,Math.cos(a)*3.42)),8,.014,5))
 }
 const m=new THREE.Mesh(mergeGeometries(parts),rubber);scene.add(m)
}
// Pixel battens at the foot of the wall. The curtain is additive haze above each pixel.
const BATTEN_R=WALL_R-.55,BATTENS=12;
const batten=[0,1].map(kind=>{
 const len=WALL_A*2*.97,g=kind?new THREE.CylinderGeometry(BATTEN_R,BATTEN_R,3.4,96,1,true,Math.PI-len/2,len):new THREE.CylinderGeometry(BATTEN_R,BATTEN_R,.075,96,1,true,Math.PI-len/2,len);
 const m=new THREE.Mesh(g,new THREE.ShaderMaterial({uniforms:DRESS,side:THREE.DoubleSide,transparent:!!kind,depthWrite:!kind,blending:kind?THREE.AdditiveBlending:THREE.NormalBlending,vertexShader:VERT_UV,
  fragmentShader:`uniform vec3 uA,uB;uniform float uLv,uBeat,uPace,uKind,uAir;varying vec2 vUv;
 float pattern(float x){
  float m=abs(x-.5)*2.,p=uBeat/uPace;
  if(uKind<.5)return .62+.3*sin(6.2832*(p*.5-m*.6));
  if(uKind<1.5)return .14+.86*pow(.5+.5*cos(6.2832*(p-m)),3.);
  return .14+.86*pow(.5+.5*cos(6.2832*(p-x*2.)),3.);
 }
 void main(){
  float n=${BATTENS*4}.,q=vUv.x*n,cell=floor(q),f=fract(q)-.5,x=(cell+.5)/n;
  float bar=floor(vUv.x*${BATTENS}.),v=pattern(x)*uLv;
  vec3 c=mix(uA,uB,mod(min(bar,${BATTENS-1}.-bar),2.));
  ${kind?`float y=vUv.y,w=.17+.42*y;
  float beam=exp(-f*f/(w*w))*exp(-y*3.6)*(1.-smoothstep(.72,1.,y))*smoothstep(0.,.02,y);
  gl_FragColor=vec4(c*v*beam*.85*uAir,1.);`
  :`float gap=step(.03,min(fract(vUv.x*${BATTENS}.),1.-fract(vUv.x*${BATTENS}.)));
  float dot=smoothstep(.42,.2,abs(f))*gap;gl_FragColor=vec4(vec3(.012)*gap+(c*2.6+vec3(.3))*v*dot,1.);`}
 }`}));
 m.position.y=kind?1.86:.13;m.layers.enable(2);m.renderOrder=kind?3:0;scene.add(m);return m
});
for(let i=0;i<BATTENS;i++){const a=Math.PI+((i+.5)/BATTENS-.5)*WALL_A*2*.97,r=BATTEN_R-.07;box(1.52,.15,.1,blackMetal,Math.sin(a)*r,.1,Math.cos(a)*r+(-.14)*Math.cos(a),a)}

let toneLevel=0;
// Toners hold the picture together between the cues. They sink before a drop so the opening has room.
function dressStage(dt,I,dir,manual,live,lv,beat,first){
 const soft=!!dir?.soft,look=dir?.c.direction?.look;
 const rise=I.lab==='build'&&!manual?1-.82*ease(clamp(I.secP*1.15)):1;
 const goal=(manual?lv*.6:I.lab==='drop'?.62:soft?.4:.5)*rise;
 toneLevel=first?goal:lerp(toneLevel,goal,1-Math.exp(-dt*(goal>toneLevel?9:2.4)));
 const k=toneLevel*live*GAIN;
 DRESS.uToneA.value.copy(S.A).multiplyScalar(k*.5);DRESS.uToneB.value.copy(S.B).multiplyScalar(k*.9);
 parLens.forEach(m=>m.material.color.copy(S.B).multiplyScalar(k*2.2));
 // Battens belong to the leading picture: full in drops, a low footlight in calm parts.
 const role=manual?lv*.5:I.lab==='drop'?(look?.lead==='all'?.95:look?.lead==='back'?.5:.72):I.lab==='build'?.25+.5*I.secP:soft?.2:.36;
 DRESS.uLv.value=role*live*GAIN*(I.lab==='drop'?.8+.2*S.kick:1);
 DRESS.uBeat.value=beat;DRESS.uPace.value=look?.pace||8;
 DRESS.uKind.value=soft||manual||!look?0:look.timing==='chase'?2:look.timing==='breathe'||look.timing==='unison'?0:1;
 DRESS.uAir.value=volMat.uniforms.uHaze.value
}
// Tungsten blinders heat up in a few frames and cool through amber into red.
function filament(level,out,gain=1){
 const v=Math.max(0,level),x=Math.min(1,v);
 return out.setRGB(7*v*gain,4.6*v*Math.pow(x,.42)*gain,2.5*v*Math.pow(x,1.05)*gain)
}
