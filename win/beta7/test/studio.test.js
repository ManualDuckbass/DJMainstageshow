const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const store=o=>({getItem:k=>o[k]??null,setItem:(k,v)=>{o[k]=v},removeItem:k=>{delete o[k]}});
const stage=(local,session)=>vm.runInNewContext(read('stages.js')+';({stageId,STUDIO,stageNow})',{localStorage:store(local),sessionStorage:store(session)});
const S=vm.runInNewContext('const TAU=Math.PI*2,V=(x,y,z)=>({x,y,z}),EMIT=[],heads=[],shade=()=>{},BACK_Y=8.6,BACK_Z=-12,RING_Y=9.7,addHead=(type,x,y,z)=>heads.push({type,x,z});'+read('studio.js')+
 ';studioHeads();studioLasers();({EMIT,heads,conf:studioConf,jets:[studioFlame(),studioCo2(),studioGerb()]})',{});

test('the Mainstage is the default, a choice survives the reload and the next start',()=>{
 assert.equal(stage({},{}).stageId,'mainstage');assert.equal(stage({'ms-stage-v1':'weg'},{}).stageId,'mainstage');
 assert.equal(stage({'ms-stage-v1':'studio'},{}).STUDIO,true);
 const session={'ms-stage-now':'studio'},x=stage({'ms-stage-v1':'mainstage'},session);
 assert.equal(x.stageId,'studio');assert.equal(session['ms-stage-now'],undefined)
});
test('the Studio has the lamps, lasers and jets of the Mainstage, mirrored left and right',()=>{
 const n={};for(const h of S.heads)n[h.type]=(n[h.type]||0)+1;
 assert.deepEqual({...n},{floor:10,ring:14,back:8,outer:6});assert.equal(S.EMIT.length,12);
 assert.deepEqual([...S.jets].map(j=>j.length),[8,6,6]);
 const mirrored=l=>l.forEach((p,i)=>{const q=l[l.length-1-i];assert.ok(Math.abs(p.x+q.x)<1e-9&&Math.abs(p.z-q.z)<1e-9)});
 for(const t of Object.keys(n))mirrored(S.heads.filter(h=>h.type===t));S.jets.forEach(mirrored)
});
test('nothing stands in another thing or outside of the set',()=>{
 const things=[...S.heads.filter(h=>h.type==='floor'||h.type==='outer'),...S.jets.flat()];
 things.forEach((a,i)=>{assert.ok(Math.abs(a.x)<S.conf.setX&&a.z>S.conf.setZ);things.slice(i+1).forEach(b=>assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>.6,JSON.stringify([a,b])))})
});
