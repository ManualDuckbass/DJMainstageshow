// Smallest possible .glb writer: one mesh, one material, metres, y up.
module.exports=(name,g)=>{
  const buf=s=>Buffer.from(s,'base64'),P=buf(g.p),N=buf(g.n),U=buf(g.u),I=buf(g.i),E=g.u1?buf(g.u1):null,n=P.length/12,f=new Float32Array(P.buffer.slice(P.byteOffset,P.byteOffset+P.length)),lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];
  for(let k=0;k<f.length;k++){lo[k%3]=Math.min(lo[k%3],f[k]);hi[k%3]=Math.max(hi[k%3],f[k])}
  let o=0;const view=[P,N,U,I,...(E?[E]:[])].map((b,i)=>{const v={buffer:0,byteOffset:o,byteLength:b.length,target:i===3?34963:34962};o+=b.length;return v});
  const j={asset:{version:'2.0',generator:'Mainstage'},scene:0,scenes:[{nodes:[0]}],nodes:[{mesh:0,name}],materials:[{name:'M_'+name}],
    meshes:[{name,primitives:[{attributes:{POSITION:0,NORMAL:1,TEXCOORD_0:2,...(E?{TEXCOORD_1:4}:{})},indices:3,material:0}]}],buffers:[{byteLength:o}],bufferViews:view,
    accessors:[{bufferView:0,componentType:5126,count:n,type:'VEC3',min:lo,max:hi},{bufferView:1,componentType:5126,count:n,type:'VEC3'},{bufferView:2,componentType:5126,count:n,type:'VEC2'},{bufferView:3,componentType:5125,count:I.length/4,type:'SCALAR'},...(E?[{bufferView:4,componentType:5126,count:n,type:'VEC2'}]:[])]};
  let s=Buffer.from(JSON.stringify(j));s=Buffer.concat([s,Buffer.alloc((4-s.length%4)%4,32)]);const h=Buffer.alloc(20),c=Buffer.alloc(8);
  h.write('glTF',0);h.writeUInt32LE(2,4);h.writeUInt32LE(28+s.length+o,8);h.writeUInt32LE(s.length,12);h.write('JSON',16);c.writeUInt32LE(o,0);c.write('BIN\0',4);return Buffer.concat([h,s,c,P,N,U,I,...(E?[E]:[])])};
