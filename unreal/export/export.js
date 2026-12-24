// node export.js <app.html> <track.wav> <out dir> <start s> <length s>
// Writes everything Unreal needs: Stage/*.glb, Textures/*, show.json, music.wav
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),{execFileSync}=require('child_process');
const glb=require('./glb.js'),cameras=require('./cameras.js');
const FPS=60,LED=2,COLS=8,ROWS=36;
(async()=>{
  const [,,app,wav,out,a='83',l='40']=process.argv,from=+a,len=+l,frames=Math.round(len*FPS);
  for(const d of ['Stage','Textures'])fs.mkdirSync(path.join(out,d),{recursive:true});
  const html=fs.readFileSync(app,'utf8').replace('window.__ok = true;\nrequestAnimationFrame(loop);','window.__ok=true;window.__ev=c=>eval(c);requestAnimationFrame(loop);');
  const page0=path.join(require('os').tmpdir(),'mainstage-export.html');fs.writeFileSync(page0,html);
  const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required']});
  const p=await b.newPage({viewport:{width:640,height:360}});p.on('pageerror',e=>console.log('PAGE',e.message));p.on('console',m=>m.type()==='error'&&console.log('PAGE',m.text().slice(0,400)));
  const ev=c=>p.evaluate(c=>window.__ev(c),c);
  await p.goto('file://'+page0);await p.waitForFunction('window.__ok&&window.__ev',{timeout:120000});
  await p.setInputFiles('#intro .fi',wav);await p.waitForFunction("!window.__ev('isIdle')&&!window.__ev('loadingScore')",{timeout:120000});
  await ev('audio.pause();requestAnimationFrame=()=>0;0');console.log(await ev(fs.readFileSync(path.join(__dirname,'page.js'),'utf8')));
  const info=await ev('window.__ue.info()');console.log('BPM',info.bpm.toFixed(2),info.secs.map(s=>s[0]+'@'+s[1].toFixed(1)).join(' '));
  const st=await ev('window.__ue.stage()'),mats={};
  for(const [k,g] of Object.entries(st.parts)){fs.writeFileSync(path.join(out,'Stage',k+'.glb'),glb(k,g));const {p:_,n,u,i,...m}=g;mats[k]=m}
  for(const [k,d] of Object.entries(st.maps))fs.writeFileSync(path.join(out,'Textures',k+'.png'),Buffer.from(d.split(',')[1],'base64'));
  for(const [k,g] of Object.entries(await ev('window.__ue.parts()')))fs.writeFileSync(path.join(out,'Stage','fx_'+k+'.glb'),glb('fx_'+k,g));
  for(const [k,g] of Object.entries(helpers(info)))fs.writeFileSync(path.join(out,'Stage','fx_'+k+'.glb'),glb('fx_'+k,g));
  // the show
  const T=info.tile,data=[],conf=[],atlas=[];let w=0,n=0;
  for(let k=0;k<frames;k+=60){const r=await ev(`window.__ue.run(${from+k/FPS},${Math.min(60,frames-k)},${FPS},${LED})`);w=r.w;data.push(Buffer.from(r.rows,'base64'));conf.push(Buffer.from(r.conf,'base64'));
    const L=Buffer.from(r.led,'base64'),s=T.w*T.h*3;for(let f=0;f<L.length/s;f++,n++){const A=atlas[Math.floor(n/COLS/ROWS)]??=Buffer.alloc(T.w*COLS*T.h*ROWS*3),q=n%(COLS*ROWS),cx=q%COLS,cy=Math.floor(q/COLS);
      for(let y=0;y<T.h;y++)L.copy(A,((cy*T.h+y)*T.w*COLS+cx*T.w)*3,f*s+y*T.w*3,f*s+(y+1)*T.w*3)}
    process.stdout.write('.')}
  console.log('\nframes',frames,'width',w,'led',n,'atlases',atlas.length);await b.close();
  const ff=(args,input)=>execFileSync('ffmpeg',['-v','error','-y',...args],{input,maxBuffer:1<<30});
  atlas.forEach((A,i)=>ff(['-f','rawvideo','-pix_fmt','rgb24','-s',`${T.w*COLS}x${T.h*ROWS}`,'-i','-','-q:v','2','-pix_fmt','yuvj444p',path.join(out,'Textures','led'+i+'.jpg')],A));
  const D=Buffer.concat(data),f=new Float32Array(D.buffer.slice(D.byteOffset,D.byteOffset+D.length));
  exr(ff,f,w,frames,path.join(out,'Textures','show.exr'));
  const C=Buffer.concat(conf),c=new Float32Array(C.buffer.slice(C.byteOffset,C.byteOffset+C.length));let used=false;for(let k=1;k<c.length;k+=4)if(c[k]>0){used=true;break}
  if(used)exr(ff,c,info.confetti,n,path.join(out,'Textures','confetti.exr'));
  ff(['-ss',String(from),'-t',String(len),'-i',wav,'-af',`afade=t=in:d=0.02,afade=t=out:st=${Math.max(0,len-1.2)}:d=1.2`,'-ar','48000','-c:a','pcm_s16le',path.join(out,'music.wav')]);
  // curves for the real lights, thinned out
  const at=(r,x,ch)=>f[(r*w+x)*4+ch],H=info.heads.length,curve=(get,tol)=>thin(Array.from({length:frames},(_,r)=>get(r)),tol);
  const x1=4/4,x2=x1+H,x3=x2+H,x4=x3+6,x5=x4+8,x6=x5+info.jets.length;
  if(x6+info.laserCount*3!==w)throw Error('column count');
  info.heads.forEach((h,i)=>{h.col=x1+i;h.pan=curve(r=>at(r,x2+i,0),.004);h.tilt=curve(r=>at(r,x2+i,1),.004);h.level=curve(r=>at(r,x2+i,2),.02);h.zoom=curve(r=>at(r,x1+i,3),.0015);
    // colour changes only while the lamp is lit, otherwise it is held
    let last=[1,1,1];const cols=Array.from({length:frames},(_,r)=>{const q=at(r,x2+i,2);if(q>.02)last=[0,1,2].map(k=>at(r,x1+i,k)/q);return last});h.color=[0,1,2].map(k=>thin(cols.map(c=>c[k]),.03))});
  info.blinders.forEach((q,i)=>{q.col=x3+i;q.level=curve(r=>Math.max(at(r,x3+i,0),at(r,x3+i,1),at(r,x3+i,2)),.05)});
  info.strobes.forEach((q,i)=>{q.col=x4+i;q.level=curve(r=>at(r,x4+i,0),.05)});
  info.jets.forEach((q,i)=>{q.col=x5+i;q.level=curve(r=>at(r,x5+i,0),.03)});
  info.fire=curve(r=>at(r,0,2),.02);
  const drop=info.secs.filter(s=>s[0]==='drop'&&s[1]>from).map(s=>s[1])[0]??from+len/2;
  const show={version:1,fps:FPS,frames,from,length:len,bpm:info.bpm,beats:info.beats.filter(t=>t>=from&&t<=from+len).map(t=>+(t-from).toFixed(4)),drop:+(drop-from).toFixed(4),
    data:{width:w,height:frames,laser:x6,lasers:info.laserCount},led:{fps:FPS/LED,frames:n,cols:COLS,rows:ROWS,atlases:atlas.length,range:info.range},confetti:used?{count:info.confetti,frames:n}:null,
    materials:mats,heads:info.heads,blinders:info.blinders,strobes:info.strobes,jets:info.jets,fire:info.fire,cameras:cameras(info.beats,from,len,drop,30)};
  fs.writeFileSync(path.join(out,'show.json'),JSON.stringify(show));
  const keys=info.heads.reduce((s,h)=>s+h.pan.length+h.tilt.length+h.level.length+h.zoom.length+h.color.reduce((a,c)=>a+c.length,0),0);
  console.log('keys',keys,'confetti',used,'drop',show.drop,'shots',show.cameras.map(c=>c.name+'@'+c.start.toFixed(1)).join(' '));
})().catch(e=>{console.error(e);process.exit(1)});

function exr(ff,f,w,h,file){const n=w*h,o=new Float32Array(n*4);for(let i=0;i<n;i++){o[i]=f[i*4+1];o[n+i]=f[i*4+2];o[2*n+i]=f[i*4];o[3*n+i]=f[i*4+3]}
  ff(['-f','rawvideo','-pix_fmt','gbrapf32le','-s',`${w}x${h}`,'-i','-','-frames:v','1','-compression','zip1',file],Buffer.from(o.buffer))}
// keeps only the keys a straight line cannot replace: [[frame,value],…]
function thin(v,tol){const keep=new Set([0,v.length-1]),st=[[0,v.length-1]];while(st.length){const [a,b]=st.pop();let m=0,k=-1;for(let i=a+1;i<b;i++){const d=Math.abs(v[i]-(v[a]+(v[b]-v[a])*(i-a)/(b-a)));if(d>m){m=d;k=i}}if(m>tol){keep.add(k);st.push([a,k],[k,b])}}
  return [...keep].sort((a,b)=>a-b).map(i=>[i,+v[i].toFixed(4)])}
// helper meshes: beam tube, laser ribbons, jet, confetti, calibration box
function helpers(info){
  const b64=a=>Buffer.from(Float32Array.from(a).buffer).toString('base64'),pack=(p,n,u,i,u1)=>({...(u1?{u1:b64(u1)}:{}),p:Buffer.from(Float32Array.from(p).buffer).toString('base64'),n:Buffer.from(Float32Array.from(n).buffer).toString('base64'),u:Buffer.from(Float32Array.from(u).buffer).toString('base64'),i:Buffer.from(Uint32Array.from(i).buffer).toString('base64')}),out={};
  const tube=(L,R,seg,sides)=>{const p=[],n=[],u=[],i=[];for(let a=0;a<=seg;a++)for(let s=0;s<=sides;s++){const q=s/sides*Math.PI*2,c=Math.cos(q),d=Math.sin(q);p.push(a/seg*L,c*R,d*R);n.push(0,c,d);u.push(a/seg,s/sides)}
    for(let a=0;a<seg;a++)for(let s=0;s<sides;s++){const k=a*(sides+1)+s;i.push(k,k+1,k+sides+1,k+1,k+sides+2,k+sides+1)}return pack(p,n,u,i)};
  out.beam=tube(32,.169,24,32);out.jet=tube(8,.1,24,24);
  // lasers: three crossed ribbons per beam. Rest position encodes the ids, the material moves them into place.
  // rest = (t, beam*0.1, side*0.1 + ribbon) metres; uv0 = (beam, t), uv1 = (side, ribbon)
  {const p=[],n=[],u=[],u1=[],i=[];for(let b=0;b<info.laserCount;b++)for(let r=0;r<3;r++)for(let a=0;a<8;a++){const k=p.length/3;for(const [t,s] of [[a/8,0],[(a+1)/8,0],[(a+1)/8,1],[a/8,1]]){p.push(t,b*.1,s*.1+r);n.push(0,0,1);u.push(b,t);u1.push(s,r)}i.push(k,k+1,k+2,k,k+2,k+3)}
   out.laser=pack(p,n,u,i,u1)}
  // rest = (x*0.05, piece*0.05, y*0.03) metres; uv0 = (piece, x), uv1 = (y, 0)
  {const p=[],n=[],u=[],u1=[],i=[];for(let c=0;c<info.confetti;c++){const k=p.length/3;for(const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,1]]){p.push(x*.05,c*.05,y*.03);n.push(0,0,1);u.push(c,x);u1.push(y,0)}i.push(k,k+1,k+2,k,k+2,k+3)}out.confetti=pack(p,n,u,i,u1)}
  {const X=1,Y=2,Z=3,p=[],i=[];for(let k=0;k<8;k++)p.push(k&1?X:0,k&2?Y:0,k&4?Z:0);for(const q of [[0,2,3,1],[4,5,7,6],[0,1,5,4],[2,6,7,3],[0,4,6,2],[1,3,7,5]])i.push(q[0],q[1],q[2],q[0],q[2],q[3]);out.calib=pack(p,p.map((_,k)=>k%3?0:1),p.filter((_,k)=>k%3<2),i)}
  return out;
}
