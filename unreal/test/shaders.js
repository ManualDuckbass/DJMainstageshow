// node shaders.js <code.json from dryrun.py>: compiles the material code as GLSL to catch typos and type errors.
// Differences between HLSL and GLSL are translated here, so this is a syntax check, not a proof for Unreal.
const {chromium}=require('playwright'),fs=require('fs');
const T={D:'sampler2D',Frame:'float',UV:'vec2',ID:'vec2',S:'vec2',Col:'float',N:'vec3',A:'vec3',V:'vec3',T:'vec3',C:'vec4',W:'float',Haze:'float',Fade:'float',Depth:'float',Nrm:'vec3'};
const type=n=>/^(Data|A\d)$/.test(n)?'sampler2D':T[n]||'float';
const tr=(c,ins)=>{let struct='';c=c.replace(/struct FN\{([\s\S]*?)\} N;/,(_,b)=>{struct=b.replace(/\bh\(/g,'Nh(').replace(/\bn\(/g,'Nn(');return ''}).replace(/\bN\.n\(/g,'Nn(');
  const f=s=>s.replace(/\bfloat([234])\b/g,'vec$1').replace(/\bint3\b/g,'ivec3').replace(/\blerp\b/g,'mix').replace(/\bfrac\b/g,'fract').replace(/\bsaturate\(/g,'sat(').replace(/\(int\)floor\(/g,'ifloor(').replace(/\(int\)(\w+)/g,'int($1)')
    .replace(/(\w+)\.Load\(ivec3\(/g,'LOAD($1,ivec3(').replace(/(A\d)\.SampleLevel\(\w+,/g,'textureLod($1,').replace(/\bdot\(c,1\)/g,'dot(c,vec3(1))').replace(/dot\(c,\.333\)/g,'dot(c,vec3(.333))').replace(/float3 c=0/,'vec3 c=vec3(0)').replace(/vec3 c=0;/,'vec3 c=vec3(0);').replace(/max\(c,0\.\)/,'max(c,vec3(0))').replace(/pow\(max\(c,vec3\(0\)\),2\.2\)/,'pow(max(c,vec3(0)),vec3(2.2))')
    .replace(/normalize\(([^;]*?)\+1e-5\)/g,'normalize($1+vec3(1e-5))').replace(/(\d)\.\*/g,'$1.0*');
  // implicit int/float mixing that HLSL allows
  const fix=s=>s.replace(/vec2\(q%(\d+),q\/(\d+)\)/,'vec2(q%$1,q/$2)').replace(/vec2\((\d+),(\d+)\)/g,'vec2($1.,$2.)').replace(/i\*2\.399/,'float(i)*2.399').replace(/i\*\.05/,'float(i)*.05').replace(/T\*C\b/g,'T*C.rgb').replace(/return C\*G/,'return C.rgb*G').replace(/h\*4\.-/g,'h*4.-');
  return [f(struct),fix(f(c))]};
(async()=>{const list=JSON.parse(fs.readFileSync(process.argv[2])),b=await chromium.launch({args:['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist']}),p=await b.newPage();let bad=0;
  for(const q of list){const n=+(/FLOAT(\d)/.exec(q.out)||[0,3])[1],R=n===1?'float':'vec'+n,[st,c]=tr(q.code);
    const src=`#version 300 es
precision highp float;precision highp int;precision highp sampler2D;out vec4 o;
#define LOAD(t,p) texelFetch(t,(p).xy,(p).z)
float sat(float x){return clamp(x,0.,1.);} vec3 sat(vec3 x){return clamp(x,0.,1.);} int ifloor(float x){return int(floor(x));}
${q.inputs.map(i=>`uniform ${type(i)} ${i};`).join('')}
${st}
${R} f_(){${c}
}
void main(){${n===1?'o=vec4(f_());':n===2?'o=vec4(f_(),0,0);':'o=vec4(f_(),1);'}}`;
    const e=await p.evaluate(s=>{const g=document.createElement('canvas').getContext('webgl2'),h=g.createShader(g.FRAGMENT_SHADER);g.shaderSource(h,s);g.compileShader(h);const r=g.getShaderParameter(h,g.COMPILE_STATUS)?'':g.getShaderInfoLog(h);g.getExtension('WEBGL_lose_context')?.loseContext();return r},src);
    if(e){bad++;console.log(q.name,e,'\n',src.split('\n').map((l,i)=>(i+1)+' '+l).slice(4).join('\n'))}}
  console.log('shaders',list.length,'errors',bad);await b.close();process.exit(bad?1:0)})();
