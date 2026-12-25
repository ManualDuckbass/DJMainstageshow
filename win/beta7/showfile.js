/* ---------- show file (.mainstage) ----------
   One file with the untouched track, the beat grid, the sections and the show plan. It opens on every PC
   without a new analysis of the tempo, so the show looks the same everywhere.
   Layout: first line, length of the description as ten digits and a line break, description (JSON), track. */
const sfHead='MAINSTAGE-SHOW 1\n',sfLimit=16*2**20,sfEnd=/\.mainstage$/i;
const sfTimes=a=>Array.isArray(a)&&a.length>0&&a.every((x,i)=>Number.isFinite(x)&&(!i||x>a[i-1]));
// Returns a clean copy with known fields only, or throws a reason. The file may come from somebody else.
function sfCheck(d,genres,labels){
 const bad=()=>{throw Error('Die Show-Datei ist beschädigt.')};
 if(!d||typeof d!=='object'||d.v!==1)bad();
 if(!sfTimes(d.beats)||d.beats.length<8||d.beats.length>200000||!(d.bpm>30&&d.bpm<400))bad();
 if(!Array.isArray(d.times)||!d.times.length||!sfTimes(d.times.map(s=>s?.t0))||d.times.some(s=>!labels.includes(s.lab)))bad();
 const p=d.plan;if(!p||typeof p!=='object'||!genres.includes(p.genre)||!Number.isFinite(p.seed)||!p.edits||typeof p.edits!=='object'||![[p.color,6],[p.shape,4]].every(([x,n])=>Number.isInteger(x)&&x>=0&&x<n))bad();
 return {v:1,name:String(d.name||'Show').slice(0,200),type:/^audio\/[\w.+-]+$/.test(d.type)?d.type:'',bpm:d.bpm,beats:d.beats,shift:d.shift|0,dub:d.dub===true,
  times:d.times.map(s=>({t0:s.t0,lab:s.lab,...(s.x?{x:1}:{})})),plan:p,cues:Array.isArray(d.cues)?d.cues.filter(c=>c&&Number.isFinite(c.t)):[],verses:d.verses&&typeof d.verses==='object'?d.verses:null}
}
function sfPack(show,track){
 const text=new TextEncoder().encode(JSON.stringify(show));
 return new Blob([sfHead,String(text.length).padStart(10,'0')+'\n',text,track],{type:'application/octet-stream'})
}
async function sfRead(file,genres,labels){
 const n=sfHead.length,start=await file.slice(0,n+11).text(),size=+start.slice(n,n+10);
 if(!start.startsWith(sfHead)||!/^\d{10}\n$/.test(start.slice(n)))throw Error('Das ist keine Mainstage-Show.');
 if(size>sfLimit||file.size<=n+11+size)throw Error('Die Show-Datei ist unvollständig.');
 const text=await file.slice(n+11,n+11+size).text();let raw;
 try{raw=JSON.parse(text)}catch{throw Error('Die Show-Datei ist beschädigt.')}
 const show=sfCheck(raw,genres,labels);let h=2166136261;
 for(let i=0;i<text.length;i++)h=Math.imul(h^text.charCodeAt(i),16777619);
 // Same shape as a rekordbox entry, so the analysis measures everything on this grid.
 return {show:{...show,id:(h>>>0).toString(16).padStart(8,'0')},track:file.slice(n+11+size,file.size,show.type)}
}

/* ---------- loading and saving ---------- */
const sfEntry=s=>({show:true,grid:s.beats,bpm:s.bpm,cues:[]});
const sfCueKey=(id,dur)=>'ms-cues-v1:ms-edit:audio:'+id+':'+Math.round(dur*100);
const sfVerseKey=(id,dur)=>'mainstage-lyrics-1:ms-edit:audio:'+id+':'+Math.round(dur*10);
// Every opened file has a profile of its own. Changes made here stay in it, other shows of the track are not touched.
function sfSeed(s,id,dur){
 if(readLocal('ms-show-v2:'+id,null))return;
 const plan={...clone(s.plan),id,mixAnalysis:false};
 writeLocal('ms-show-v2:'+id,plan);
 writeLocal('ms-show-v2:'+id+':save',{plan,times:s.times,shift:s.shift,cues:s.cues,stamp:Date.now()});
 writeLocal('ms-edit:audio:'+id,{v:2,secT:s.times,gs:s.shift});
 if(s.cues.length)writeLocal(sfCueKey(id,dur),s.cues);
 if(s.verses)writeLocal(sfVerseKey(id,dur),s.verses)
}
async function openTrack(file){
 if(!sfEnd.test(file.name))return loadBlob(file,file.name.replace(/\.[^.]+$/,''));
 try{
  const {show,track}=await sfRead(file,Object.keys(stylesByGenre),Object.keys(SEC_DE)),j=beginJob(false);j.show=show;
  await loadBlob(track,show.name,false,j)
 }catch(e){toast(e.message||'Die Show-Datei konnte nicht gelesen werden.',5000)}
}
function saveShowFile(){
 if(isIdle||!curBlob){toast('Lade zuerst einen Track.');return}
 if(!stash(true))return;
 const b=readLocal(projectKey+':save',null);if(!b)return;
 const {id,date,...plan}=b.plan,show={v:1,name:curName,type:curBlob.type,bpm:A.bpm,beats:Array.from(rawGrid,t=>Math.round(t*1e5)/1e5),shift:b.shift,dub:!!A.dub,times:b.times.map(({t0,lab,x})=>({t0,lab,...(x?{x:1}:{})})),plan,cues:b.cues,verses:readLocal(sfVerseKey(A.id,A.dur),null)};
 const a=document.createElement('a'),url=URL.createObjectURL(sfPack(show,curBlob));
 a.href=url;a.download=(curName||'Show').replace(/[^\p{L}\p{N} ._()-]/gu,'').trim()+'.mainstage';document.body.appendChild(a);a.click();a.remove();
 setTimeout(()=>URL.revokeObjectURL(url),60000);toast('Show mit Track als Datei gespeichert.')
}
function bindShowFile(){$('stFile').onclick=$('saveShow').onclick=saveShowFile}
