// Runs inside the Mainstage page (module scope, through eval). Everything here only reads the show.
(()=>{
const F32=a=>{const u=new Uint8Array(a.buffer,a.byteOffset,a.byteLength);let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(s)};
const TILE={w:1024,h:226,wall:[0,0,640,226],pillar:[640,0,86,226],halo:[730,0,294,71],tubes:[730,80,294,9]};
const RANGE=2.2; // brightest value stored in the LED atlas

/* ---------- static stage: merged by material ---------- */
function stage(){
  fine.visible=true;distant.visible=false;scene.updateMatrixWorld(true);
  const out={},maps={},skip=new Set([confMesh,mBase,mYoke,mHead,mLens,laserMesh,...strobes,...blind]);
  const hidden=o=>{for(let q=o;q;q=q.parent)if(q===distant||!q.visible)return true;return false};
  const v=new THREE.Vector3(),n=new THREE.Vector3(),im=new THREE.Matrix4(),nm=new THREE.Matrix3();
  const put=(key,meta,o,uvMap)=>{
    const g=out[key]=out[key]||{...meta,p:[],n:[],u:[],i:[]},q=o.geometry,P=q.attributes.position,N=q.attributes.normal,U=q.attributes.uv;
    for(let c=0;c<(o.isInstancedMesh?o.count:1);c++){
      const M=o.matrixWorld.clone();if(o.isInstancedMesh){o.getMatrixAt(c,im);M.multiply(im)}nm.getNormalMatrix(M);const flip=M.determinant()<0,idx=q.index?[...q.index.array]:[...Array(P.count).keys()],back=o.material.side===THREE.BackSide;
      if(uvMap){ // unshared vertices, so a repeated picture can be cut
        for(let t=0;t<idx.length;t+=3){const tri=[idx[t],idx[t+1],idx[t+2]];if(flip!==back)tri.reverse();const cu=(U.getX(tri[0])+U.getX(tri[1])+U.getX(tri[2]))/3;
          for(const k of tri){v.fromBufferAttribute(P,k).applyMatrix4(M);n.fromBufferAttribute(N,k).applyMatrix3(nm).normalize();if(back)n.negate();g.i.push(g.p.length/3);g.p.push(v.x,v.y,v.z);g.n.push(n.x,n.y,n.z);g.u.push(...uvMap(U.getX(k),U.getY(k),cu))}}
        continue}
      const b=g.p.length/3;for(let k=0;k<P.count;k++){v.fromBufferAttribute(P,k).applyMatrix4(M);n.fromBufferAttribute(N,k).applyMatrix3(nm).normalize();if(back)n.negate();g.p.push(v.x,v.y,v.z);g.n.push(n.x,n.y,n.z);g.u.push(U?U.getX(k):0,U?1-U.getY(k):0)}
      for(let t=0;t<idx.length;t+=3)flip!==back?g.i.push(b+idx[t+2],b+idx[t+1],b+idx[t]):g.i.push(b+idx[t],b+idx[t+1],b+idx[t+2]);
    }};
  const hex=c=>[c.r,c.g,c.b].map(x=>+x.toFixed(5));
  const into=(r,u,v)=>{const x=r[0]+.75+u*(r[2]-1.5),y=r[1]+.75+(1-v)*(r[3]-1.5);return [x/TILE.w,y/TILE.h]};
  let id=0;const texKey=new Map();
  scene.traverse(o=>{
    if(!o.isMesh||skip.has(o)||hidden(o))return;const m=o.material;
    if(m.isShaderMaterial){const u=m.uniforms;
      if(u.uBright&&u.uAsp){const a=u.uAsp.value,k=u.uFlip.value?'wall':u.uRep.value>1?'halo':'pillar';put('led',{kind:'led'},o,(x,y,cu)=>into(TILE[k],k==='halo'?x*4-Math.floor(cu*4+1e-6):x,y))}
      else if(u.uRM&&u.uId){const i=u.uId.value,r=[TILE.tubes[0],TILE.tubes[1]+i*9,TILE.tubes[2],9];put('tubes',{kind:'led'},o,(x,y)=>[(r[0]+.75+(u.uAx.value?y:x)*(r[2]-1.5))/TILE.w,(r[1]+4.5)/TILE.h])}
      return}
    if(m.blending!==1)return;                                   // glow sprites and sparks are made new in Unreal
    if(m.isMeshBasicMaterial&&!m.map&&m.color.getHex()===0)return;
    if(o.isInstancedMesh&&m.transparent)return;                 // painted contact shadows: Unreal has real ones
    let tex='';
    if(m.map){const im2=m.map.image;if(!texKey.has(m.map)){const c=document.createElement('canvas');c.width=im2.width;c.height=im2.height;c.getContext('2d').drawImage(im2,0,0);texKey.set(m.map,'map'+(id++));maps['map'+(id-1)]=c.toDataURL('image/png')}tex=texKey.get(m.map)}
    const big=o===floor?'floor':m===wallM?'wall':o===roof?'roof':'';
    const e=m.isMeshBasicMaterial;const key=big||[e?'glow':'std',m.color.getHexString(),m.roughness??'',m.metalness??'',tex,m.transparent?'t':''].filter(x=>x!=='').join('_').replace(/\./g,'');
    put(key,{kind:big||(e?'glow':'std'),color:hex(m.color),rough:m.roughness??.5,metal:m.metalness??0,tex,alpha:!!m.transparent,repeat:m.map?[m.map.repeat.x,m.map.repeat.y]:[1,1]},o)
  });
  return {parts:Object.fromEntries(Object.entries(out).map(([k,g])=>[k,{...g,p:F32(Float32Array.from(g.p)),n:F32(Float32Array.from(g.n)),u:F32(Float32Array.from(g.u)),i:F32(Uint32Array.from(g.i))}])),maps}
}
/* ---------- moving parts, in the axes Unreal uses (see README) ---------- */
function parts(){
  const S=FS,get=(g,f,flip)=>{const P=g.attributes.position,N=g.attributes.normal,p=[],n=[];const t=(x,y,z)=>f(x,flip?-y:y,flip?-z:z);
    for(let k=0;k<P.count;k++){p.push(...t(P.getX(k)*S,P.getY(k)*S,P.getZ(k)*S));n.push(...t(N.getX(k),N.getY(k),N.getZ(k)))}
    const u=[],U=g.attributes.uv;for(let k=0;k<P.count;k++)u.push(U.getX(k),1-U.getY(k));
    return {p:F32(Float32Array.from(p)),n:F32(Float32Array.from(n)),u:F32(Float32Array.from(u)),i:F32(Uint32Array.from(g.index?g.index.array:[...Array(P.count).keys()]))}};
  const body=(x,y,z)=>[z,y,-x],head=(x,y,z)=>[y,-z,-x],yoke=G_yoke.clone().translate(0,.14,0);
  return {base_up:get(G_base,body),base_down:get(G_base,body,true),yoke_up:get(yoke,body),yoke_down:get(yoke,body,true),head:get(G_head,head),lens:get(G_lens,head)};
}
/* ---------- LED tile ---------- */
let rig=null;
function ledRig(){
  const W=TILE.w,H=TILE.h,rt=new THREE.WebGLRenderTarget(W,H,{depthBuffer:false}),sc=new THREE.Scene(),cam=new THREE.OrthographicCamera(0,W,H,0,-1,1);
  const enc=s=>s.replace(/gl_FragColor\s*=\s*vec4\((col|c\*v\*uLv[^;]*),1\.\);\s*}\s*`?$/,(_,c)=>'gl_FragColor=vec4(pow(clamp(('+c+')/'+RANGE.toFixed(1)+',0.,1.),vec3(1./2.2)),1.); }');
  const add=(r,src,u0,u1)=>{const m=src.clone();m.uniforms=src.uniforms;m.side=THREE.DoubleSide;m.fragmentShader=enc(src.fragmentShader);if(m.fragmentShader===src.fragmentShader)throw Error('LED shader not recognised');
    const g=new THREE.PlaneGeometry(r[2],r[3]),U=g.attributes.uv;for(let k=0;k<U.count;k++)U.setX(k,u0+(u1-u0)*U.getX(k));const q=new THREE.Mesh(g,m);q.frustumCulled=false;q.position.set(r[0]+r[2]/2,H-r[1]-r[3]/2,0);sc.add(q)};
  const seen=new Set();
  scene.traverse(o=>{const u=o.isMesh&&o.material.isShaderMaterial&&o.material.uniforms;if(!u)return;
    if(u.uBright&&u.uAsp){const k=u.uFlip.value?'wall':u.uRep.value>1?'halo':'pillar';if(seen.has(k))return;seen.add(k);add(TILE[k],o.material,0,k==='halo'?.25:1)}
    else if(u.uRM&&u.uId){const i=u.uId.value;if(seen.has(i))return;seen.add(i);const r=[TILE.tubes[0],TILE.tubes[1]+i*9,TILE.tubes[2],9];add(r,o.material,0,1);
      if(u.uAx.value){const q=sc.children.at(-1).geometry.attributes.uv,L=[...q.array];for(let k=0;k<q.count;k++)q.setXY(k,L[k*2+1],L[k*2])}}});
  return rig={rt,sc,cam,buf:new Uint8Array(W*H*4),seen:[...seen]};
}
function ledFrame(){
  const r=rig||ledRig(),t=renderer.getRenderTarget(),tm=renderer.toneMapping;renderer.toneMapping=THREE.NoToneMapping;
  renderer.setRenderTarget(r.rt);renderer.clear();renderer.render(r.sc,r.cam);renderer.readRenderTargetPixels(r.rt,0,0,TILE.w,TILE.h,r.buf);renderer.setRenderTarget(t);renderer.toneMapping=tm;
  const o=new Uint8Array(TILE.w*TILE.h*3);for(let y=0;y<TILE.h;y++)for(let x=0;x<TILE.w;x++){const a=(y*TILE.w+x)*3,b=((TILE.h-1-y)*TILE.w+x)*4;o[a]=r.buf[b];o[a+1]=r.buf[b+1];o[a+2]=r.buf[b+2]}return o;
}
/* ---------- the show, frame by frame ---------- */
const jetsAll=()=>[...jetFx.map(f=>({f,kind:f.m.material.uniforms.uKind.value?'co2':'flame',mini:!!f.quick,p:f.m.position})),...gerbFx.map(f=>({f,kind:'spark',mini:false,p:f.m.position}))];
const amp=f=>{const timed=f.autoOn!=null,on=timed||f.on>-5;if(!on)return 0;const age=timed?f.autoOn:showT-f.on,e=timed?f.autoOff:showT-f.off;if(age<0)return 0;return e<0?clamp(age*6):e<1.3?Math.exp(-e*4.5):0};
let warm=false;
function run(from,frames,fps,ledEvery){
  if(!warm){renderMode=true;prevB=-1;lastSec=-1;previousScore=null;showT=0;resetEvents(-1);clearFx();for(let t=Math.max(0,from-14);t<from-1e-6;t+=1/fps){renderT=t;update(1/fps)}warm=true}
  const rows=[],led=[],conf0=[];
  for(let k=0;k<frames;k++){
    renderT=from+k/fps;const I=update(1/fps),r=[];
    // 0..3 global: kick, energy, fire, silence
    r.push(S.kick,S.energy,S.fire||0,confActive>0?1:0);
    heads.forEach((h,i)=>{const c=h.C===0?S.A:h.C===1?S.B:S.C,q=h.stageLevel;r.push(c.r*q,c.g*q,c.b*q,h.cz)});
    heads.forEach(h=>r.push(h.cp,h.ct,h.stageLevel,0));
    for(let i=0;i<6;i++){const c=blind[i*4].material.color;r.push(c.r,c.g,c.b,0)}
    strobes.forEach(m=>r.push(m.material.color.r,0,0,0));
    jetsAll().forEach(j=>r.push(amp(j.f),0,0,0));
    for(let i=0;i<LN;i++){const a=aStart.array,e=aEnd.array,c=aCol.array;r.push(a[i*3],a[i*3+1],a[i*3+2],1,e[i*3],e[i*3+1],e[i*3+2],1,c[i*4]*c[i*4+3],c[i*4+1]*c[i*4+3],c[i*4+2]*c[i*4+3],1)}
    rows.push(...r);
    if(k%ledEvery===0){led.push(ledFrame());conf.forEach(c=>conf0.push(c.p.x,c.p.y,c.p.z,c.r.x))}
  }
  const L=new Uint8Array(led.length*TILE.w*TILE.h*3);led.forEach((f,i)=>L.set(f,i*f.length));
  return {w:rows.length/frames/4,rows:F32(Float32Array.from(rows)),led:F32(L),conf:F32(Float32Array.from(conf0))};
}
const info=()=>({bpm:A.bpm,dur:A.dur,beats:[...A.beats],secs:A.secs.map(s=>[s.lab,s.t0]),tile:TILE,range:RANGE,ringY:RING_Y,laserCount:LN,confetti:CONF,
  heads:heads.map(h=>({type:h.type,up:h.up,ang:h.ang,pos:h.root.position.toArray(),pivot:.44*FS})),
  strobes:strobes.map(m=>{const p=new THREE.Vector3(),q=new THREE.Vector3(0,0,1);m.getWorldPosition(p);q.transformDirection(m.matrixWorld);return {pos:p.toArray(),dir:q.toArray()}}),
  blinders:[0,1,2,3,4,5].map(i=>({pos:[blind[i*4].position.x+.17,BACK_Y+.67,BACK_Z+.26]})),
  jets:jetsAll().map(j=>({kind:j.kind,mini:j.mini,pos:j.p.toArray()}))});
window.__ue={stage,parts,run,info,ledRig};
return 'ok'})()
