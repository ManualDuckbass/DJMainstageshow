let pendingAnalysis=null;
function stopAnalysis(){
 const j=pendingAnalysis;
 if(!j)return;
 pendingAnalysis=null;j.controller.abort();
 if(j.native)window.chrome.webview.postMessage('stop:'+j.id);
 if(j.reject)j.reject(new Error('Abbruch'));
}
function beginJob(native){
 stopAnalysis();
 const id=Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
 const j={id,native,controller:new AbortController()};
 pendingAnalysis=j;
 $('cancelAnalysis').classList.remove('hidden');
 return j
}
function checkJob(j){if(j!==pendingAnalysis)throw new Error('Abgebrochen')}
$('cancelAnalysis').onclick=()=>{
 if(!pendingAnalysis)return;
 stopAnalysis();audio?.pause();$('prog').classList.add('hidden');
 $('intro').classList.remove('hidden');document.body.classList.add('home');
 toast('Analyse abgebrochen')
};
async function storageJob(key,value){
 let db;
 try{
 db=await new Promise((ok,no)=>{
  const req=indexedDB.open('ms-phase2-analysis',1);
  req.onupgradeneeded=()=>req.result.createObjectStore('raw');
  req.onsuccess=()=>ok(req.result);req.onerror=req.onblocked=no
 });
 return await new Promise((ok,no)=>{
  const tx=db.transaction('raw',value?'readwrite':'readonly'),s=tx.objectStore('raw');
  const op=value?s.put(value,key):s.get(key);
  if(value){const keys=s.getAllKeys();keys.onsuccess=()=>{const old=keys.result.filter(k=>k!==key);while(old.length>7)s.delete(old.shift())}}
  tx.oncomplete=()=>ok(op.result);tx.onabort=tx.onerror=no
 });
 }catch{return null}finally{db?.close()}
}
function validRaw(r,dur){
 return r&&Number.isFinite(r.bpm)&&r.bpm>0&&Math.abs(r.dur-dur)<1&&r.beats instanceof Float64Array&&r.beats.length>=4&&r.beats.every((t,i)=>Number.isFinite(t)&&(!i||t>r.beats[i-1]))&&r.secT?.length&&r.hits?.sync?.t?.length>=0&&r.env?.low?.length&&r.cbT?.length&&r.cb?.length
}
async function rawAnalysis(bytes,dur,j){
 const progress=(x,t)=>{checkJob(j);setProg(x,t)};
 let key;
 try{
  const sum=j.digest||Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
  key='analysis.v1:classic131:'+sum;
 }catch{}
 checkJob(j);
 if(key){
  const old=await storageJob(key);checkJob(j);
  if(validRaw(old,dur)){j.cached=true;return old}
 }
 const result=await analyze(bytes,dur,progress);checkJob(j);
 if(key&&validRaw(result,dur))await storageJob(key,result);
 checkJob(j);return result
}
if(window.chrome?.webview){
 $('localOpen').classList.remove('hidden');
 $('localOpen').onclick=()=>{
  const j=beginJob(true);
  $('intro').classList.add('hidden');$('prog').classList.remove('hidden');setProg(.01,'Lokale Dateiprüfung …');
  window.chrome.webview.postMessage('open:'+j.id)
 };
 window.chrome.webview.addEventListener('message',async({data:d})=>{
  const j=pendingAnalysis;
  if(j?.upload||!j?.native||d?.v!==1||d.job!==j.id||j.received)return;
  j.received=true;
  if(!['ready','fallback'].includes(d.state))return $('cancelAnalysis').click();
  try{
   const response=await fetch('/audio/'+j.id,{signal:j.controller.signal});
   if(!response.ok)throw Error();
   const file=await response.blob();checkJob(j);
   if(d.state==='ready'&&/^[a-f0-9]{64}$/.test(d.result?.sha)){
    j.digest=d.result.sha;j.grid=d.result.grid;j.invalid=d.result.status==='invalid'
   }else j.failed=true;
   window.chrome.webview.postMessage('stop:'+j.id);
   await loadBlob(file,d.name.replace(/\.[^.]+$/,''),false,j)
  }catch{if(pendingAnalysis===j){$('cancelAnalysis').click();toast('Bitte über „Track laden“ öffnen.')}}
 })
}

// Only align reliable matching downbeats. Preserve leads, bar count and real transient times.
function applyGrid(raw,g){
 if(!g||!['A','B'].includes(g.source)||!/^([a-f0-9]{64})$/.test(g.revision)||Math.abs(g.duration-raw.dur)>.25)return false;
 const ordered=a=>Array.isArray(a)&&a.every((t,i)=>Number.isFinite(t)&&t>=0&&t<=raw.dur+.35&&(!i||a[i-1]<t));
 if(!ordered(g.beats)||!ordered(g.down)||!ordered(g.bounds)||g.beats.length<8||g.down.length<2)return false;
 const beats=Float64Array.from(raw.beats),bars=Math.floor(beats.length/4);
 let matches=0;
 function near(a,t,limit){
   const i=lowerHit(a,t);
   const v=i>0&&(i===a.length||t-a[i-1]<a[i]-t)?a[i-1]:a[i];
   return Math.abs(v-t)<=limit?v:null
 }
 for(let k=0;k<bars;k++){
   const start=k*4,down=near(g.down,beats[start],.085);
   if(down===null)continue;
   const candidate=[];
   for(let i=0;i<4;i++)candidate.push(near(g.beats,beats[start+i],.085));
   if(candidate.includes(null)||Math.abs(candidate[0]-down)>.03)continue;
   beats.set(candidate,start);matches++
 }
 if(matches<Math.max(2,bars*.65)||!beats.every((v,i)=>!i||v-beats[i-1]>.10))return false;
 const sections=raw.secT.map((s,i)=>{
   if(!i||s.lab==='drop')return {...s};
   const edge=near(g.bounds,s.t0,Math.min(.4,raw.period));
   const aligned=edge===null?null:near(g.down,edge,.10);
   return {...s,t0:aligned===null?s.t0:aligned}
 });
 if(sections.some((s,i)=>i&&s.t0<=sections[i-1].t0))return false;
 raw.beats=beats;raw.secT=sections;
 raw.gridSource=g.source;raw.alignedBars=matches;
 return true
}
async function inferJob(blob,j){
 const bridge=window.chrome.webview;
 j.native=j.upload=true;
 let finish,timer,clock;
 const receive=({data})=>{if(data?.job===j.id&&data.v===1)finish?.(data)};
 const abort=()=>finish?.({});
 const send=(cmd,ms=30000)=>new Promise(resolve=>{
   finish=d=>{clearTimeout(timer);finish=null;resolve(d)};
   timer=setTimeout(abort,ms);bridge.postMessage(cmd)
 });
 bridge.addEventListener('message',receive);
 j.controller.signal.addEventListener('abort',abort);
 try{
  if((await send('begin:'+j.id)).state!=='ack')throw Error();
  for(let i=0;i<blob.size;i+=524288){
   checkJob(j);setProg(.01+.08*i/blob.size,'Track lokal vorbereiten …');
   const data=await new Promise((ok,no)=>{const reader=new FileReader();reader.onload=()=>ok(reader.result.split(',')[1]);reader.onerror=no;reader.readAsDataURL(blob.slice(i,i+524288))});
   checkJob(j);
   if((await send('chunk:'+j.id+':'+data)).state!=='ack')throw Error()
  }
  checkJob(j);
  const start=Date.now(),tick=()=>setProg(.1,'KI · Einrichtung und Analyse auf dem PC · '+Math.floor((Date.now()-start)/1000)+' s');
  tick();clock=setInterval(tick,1000);
  const d=await send('infer:'+j.id,14410000);
  checkJob(j);
  if(d.state!=='ready'||!d.result?.grid?.ai)throw Error();
  j.grid=d.result.grid;j.digest=d.result.sha
 }catch{j.failed=true}
 finally{
  clearInterval(clock);clearTimeout(timer);
  bridge.removeEventListener('message',receive);
  j.controller.signal.removeEventListener('abort',abort);
  bridge.postMessage('stop:'+j.id)
 }
}
