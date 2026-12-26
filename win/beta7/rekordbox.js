/* ---------- rekordbox collection (XML) ----------
   Reads beat grid and cues of the exported collection. The XML holds no kicks and no phrases:
   those still come from the audio. Only file names are kept, never folders.
   The grid times of an MP3 start at another sample than ours, so the offset is measured. */
const rbConfig={
 length:1.5,             // largest difference in track length for a match (seconds)
 offset:.1,real:.065,    // offsets that are tried, largest one that a decoder can cause (seconds)
 window:12,clear:1.25,   // seconds that are judged at once, how much stronger the hits on the beat must be than beside it
 share:.65,half:2,own:.7, // share of these windows, punch on the off-beat against the beat that proves a wrong grid, punch against our own grid
 tempo:.006,trust:4,     // two grids of the same tempo (share), there it takes this much more punch on the off-beat to doubt the DJ
 near:.02,kicks:8,       // a kick near the grid (seconds), fewest of them that set the offset exactly
 late:.005,same:.012,    // our kick times lie this much behind a grid set by hand, smaller offsets are not real
 cueBars:2               // a cue moves a section edge at most two bars
};
const rbText=s=>s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi,(m,c)=>{
 if(c[0]!=='#')return {amp:'&',lt:'<',gt:'>',quot:'"',apos:"'"}[c.toLowerCase()];
 const n=/^#x/i.test(c)?parseInt(c.slice(2),16):+c.slice(1);return n>0&&n<=0x10ffff?String.fromCodePoint(n):''
});
function rbParse(text){
 if(!/<DJ_PLAYLISTS\b/.test(text.slice(0,4000)))throw Error('Das ist keine rekordbox-XML.');
 const tag=/<(\/?)(COLLECTION|TRACK|TEMPO|POSITION_MARK)\b((?:\s+[\w:.-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*\/?>/g,tracks=[];let m,track=null,inside=false;
 while(m=tag.exec(text)){
  const [,close,name,raw]=m;
  if(name==='COLLECTION'){if(close)break;inside=true;continue}
  if(!inside||close)continue;
  const a={};for(const x of raw.matchAll(/([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g))a[x[1]]=rbText(x[2]??x[3]);
  if(name==='TRACK'){
   let file=(a.Location||'').split('/').at(-1);try{file=decodeURIComponent(file)}catch{}
   track={name:a.Name||'',artist:a.Artist||'',file,size:+a.Size||0,dur:+a.TotalTime||0,bpm:+a.AverageBpm||0,grid:[],cues:[]};tracks.push(track)
  }else if(!track)continue;
  else if(name==='TEMPO'){
   const t=+a.Inizio,bpm=+a.Bpm,beat=+a.Battito||1;
   if(Number.isFinite(t)&&bpm>30&&bpm<400&&(!a.Metro||a.Metro==='4/4')&&beat>=1&&beat<=4)track.grid.push([t,bpm,beat])
  }else if(Number.isFinite(+a.Start))track.cues.push([+a.Start,a.Name||'',+(a.Num??-1)])
 }
 for(const t of tracks){t.grid.sort((a,b)=>a[0]-b[0]);t.cues.sort((a,b)=>a[0]-b[0])}
 return tracks
}
const rbPlain=s=>s.toLowerCase().replace(/\.[a-z0-9]{2,5}$/,'').normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu,'');
/* All entries of the same recording, best first. Same file size is proof, then file name, then title. */
function rbFind(tracks,{file,size,dur}){
 const want=rbPlain(file||''),out=[];
 for(const t of tracks){
  if(Math.abs(t.dur-dur)>rbConfig.length)continue; // whole seconds in the XML
  const own=t.size>0&&t.size===size,name=want&&(rbPlain(t.file)===want||rbPlain(t.name)===want||rbPlain(t.artist+t.name)===want);
  if(own||name)out.push({t,rank:(own?4:0)+(name?2:0)+(t.grid.length?8:0)+(t.cues.length?1:0)})
 }
 return out.sort((a,b)=>b.rank-a.rank).map(x=>x.t)
}
// Every beat of the grid from 0 to dur, with the number inside the bar (0..3)
function rbBeats(grid,dur,shift=0){
 const t=[],n=[],g=grid.map(([s,bpm,beat])=>[s+shift,60/bpm,beat-1]);if(!g.length)return {t,n};
 const [s,p,b]=g[0],back=Math.floor(s/p);for(let j=back;j>0;j--){t.push(s-j*p);n.push(((b-j)%4+4)%4)}
 g.forEach(([s,p,b],i)=>{
  const end=g[i+1]?.[0]??dur+p;
  for(let j=0;s+j*p<end-(g[i+1]?.5*p:0);j++){t.push(s+j*p);n.push((b+j)%4)}
 });
 return {t,n}
}
/* Lays the grid onto our time axis. The DJ has seen and heard this grid, so it stays unless the music clearly
   contradicts it. Kicks alone are no judge: half-time drops, off-beat basses and breaks have few of them on the beat.
   ears = {on,punch,fps,own,kicks(beats)}: onsets and punch per frame, our own beats, exact kick times measured with a grid.
   Returns the reason when the grid does not fit. */
function rbFit(entry,dur,ears){
 const q=rbConfig,{on,punch,fps}=ears;if(!entry.grid.length)return {why:'In der XML fehlt das Beatgrid.'};
 const g=rbBeats(entry.grid,dur);if(g.t.length<16)return {why:'Das Beatgrid in der XML ist zu kurz.'};
 const mid=x=>{const s=Array.from(x).sort((a,b)=>a-b);return s.length?s[s.length>>1]:0},t=tpSmooth(g.t);
 const at=x=>{const i=Math.floor(x*fps),f=x*fps-i;return i<0?0:(on[i]||0)*(1-f)+(on[i+1]||0)*f};
 let shift=0,top=-1;for(let o=-q.offset;o<=q.offset+1e-9;o+=.004){let s=0;for(const x of t)s+=at(x+o);s*=1-Math.abs(o);if(s>top){top=s;shift=o}}
 // Hits on the beat against hits at the other eighths of the beat, window by window
 const peak=x=>{const i=Math.round(x*fps);return Math.max(on[i-1]||0,on[i]||0,on[i+1]||0)},rows=[];
 for(let a=0;a<dur;a+=q.window){
  const i=buFirst(t,a),z=Math.min(t.length-1,buFirst(t,a+q.window));if(z-i<8)continue;
  rows.push(Array.from({length:8},(_,k)=>{let s=0;for(let b=i;b<z;b++)s+=peak(t[b]+shift+(t[b+1]-t[b])*k/8);return s/(z-i)}))
 }
 const usual=mid(rows.map(r=>r[0]+r[4])),loud=rows.filter(r=>r[0]+r[4]>.2*usual),fine=loud.filter(r=>r[0]>q.clear*mid([r[1],r[2],r[3],r[5],r[6],r[7]])),share=loud.length?fine.length/loud.length:0;
 let beat=0,half=0;for(let b=0;b+1<t.length;b++){beat+=punch[Math.round((t[b]+shift)*fps)]||0;half+=punch[Math.round((t[b]+shift+(t[b+1]-t[b])/2)*fps)]||0}
 const held=x=>x.reduce((s,t)=>s+(punch[Math.round(t*fps)]||0),0)/x.length;
 // At the same tempo the two grids can only disagree about the place in the beat. There the DJ is right: with a loud
 // off-beat bass or in drum and bass our own ears are wrong far more often than a grid that somebody mixes with.
 const beatOf=x=>mid(x.slice(1).map((v,i)=>v-x[i])),ratio=beatOf(t)/beatOf(Array.from(ears.own)),same=[.5,1,2].some(r=>Math.abs(ratio/r-1)<q.tempo);
 if(share<q.share||half>(same?q.trust:q.half)*beat||Math.abs(shift)>q.real||!same&&held(t.map(x=>x+shift))<q.own*held(ears.own))return {why:'Das Raster passt nicht zum Song.',share};
 // The attack of the kicks is known to a millisecond, the onsets only to a frame.
 const near=[];let i=0;for(const k of ears.kicks(t.map(x=>x+shift))){while(i+1<t.length&&Math.abs(t[i+1]+shift-k)<=Math.abs(t[i]+shift-k))i++;const d=k-t[i];if(Math.abs(d-shift)<.03)near.push(d)}
 let offset=shift;if(near.length>=q.kicks){const m=mid(near),close=near.filter(d=>Math.abs(d-m)<q.near);if(close.length>=q.kicks)offset=mid(close)-q.late}
 if(Math.abs(offset)<q.same)offset=0; // the same decoder result, as with every WAV
 const grid=rbBeats(entry.grid,dur,offset),beats=tpSmooth(grid.t),votes=[0,0,0,0];
 grid.n.forEach((x,i)=>votes[((i-x)%4+4)%4]++);
 return {beats,first:votes.indexOf(Math.max(...votes)),offset,share,bpm:Math.round(6000/mid(beats.slice(1).map((x,i)=>x-beats[i])))/100}
}
const rbKinds=[['build',/build|aufbau|riser|\bup\b/i],['drop',/drop|chorus|refrain/i],['break',/break|down|pause/i],['vocal',/vocal|voc\b|vers|gesang/i],['intro',/intro/i],['outro',/outro|ende\b/i],['groove',/groove|beat\b/i]];
const rbKind=name=>rbKinds.find(([,r])=>r.test(name))?.[0]||'';
/* Cues on the bar grid. A named cue sets the section, an unnamed one only pulls a near edge.
   A drop still needs real kicks. Returns new sections, never changes the old ones. */
function rbSections(secT,cues,bars,kicks){
 let out=secT.map(s=>({...s}));const p=bars.length>1?bars[1]-bars[0]:2,reach=rbConfig.cueBars*p+.01;
 const snap=t=>bars.reduce((a,b)=>Math.abs(b-t)<Math.abs(a-t)?b:a,bars[0]);
 const named=cues.map(c=>({...c,at:snap(c.t),kind:rbKind(c.name)})).filter(c=>Math.abs(c.at-c.t)<.3*p&&c.at>p);
 for(const c of named){
  if(c.kind==='drop'&&kicks.filter(k=>k>c.at-.06&&k<c.at+p).length<2)continue;
  const i=out.reduce((a,s,j)=>j&&(!a||Math.abs(s.t0-c.at)<Math.abs(out[a].t0-c.at))?j:a,0),edge=i&&Math.abs(out[i].t0-c.at)<=reach?out[i]:null;
  if(c.kind){
   if(edge&&edge.lab===c.kind)edge.t0=c.at;
   else{const same=out.find(s=>Math.abs(s.t0-c.at)<.1*p);if(same)same.lab=c.kind;else out.push({t0:c.at,lab:c.kind})}
  }else if(edge&&edge.lab!=='drop')edge.t0=c.at;
  out.sort((a,b)=>a.t0-b.t0);out=out.filter((s,i)=>!i||s.t0>out[i-1].t0+.01&&s.lab!==out[i-1].lab)
 }
 return out
}
const rbSign=e=>{let h=2166136261;for(const c of JSON.stringify([e.grid,e.cues]))h=Math.imul(h^c.charCodeAt(0),16777619);return (h>>>0).toString(16).padStart(8,'0')};

/* ---------- storage and controls ---------- */
let rbLibrary=null;
async function rbStore(value){
 let db;
 try{
  db=await new Promise((ok,no)=>{const r=indexedDB.open('ms-rekordbox',1);r.onupgradeneeded=()=>r.result.createObjectStore('lib');r.onsuccess=()=>ok(r.result);r.onerror=r.onblocked=no});
  return await new Promise((ok,no)=>{const tx=db.transaction('lib',value?'readwrite':'readonly'),s=tx.objectStore('lib'),q=value?s.put(value,'collection'):s.get('collection');tx.oncomplete=()=>ok(value?true:q.result);tx.onabort=tx.onerror=no})
 }catch{return null}finally{db?.close()}
}
const rbReady=rbStore().then(x=>{if(x?.tracks?.length)rbLibrary??=x;rbShow()});
function rbShow(){
 const n=rbLibrary?.tracks.length||0,g=rbLibrary?.tracks.filter(t=>t.grid.length).length||0;
 $('rbUse').disabled=!n;$('rbUse').checked=!!n&&readLocal('ms-rekordbox-use',true)!==false;
 $('rbState').textContent=!n?'rekordbox: noch keine Sammlung geladen':g?'rekordbox nutzen · '+n+' Tracks, '+g+' mit Beatgrid':'rekordbox · '+n+' Tracks ohne Beatgrid'
}
async function rbLoad(file){
 try{
  const tracks=rbParse(await file.text());if(!tracks.length)throw Error('Die XML enthält keine Tracks.');
  const g=tracks.filter(t=>t.grid.length).length;
  rbLibrary={v:1,tracks};writeLocal('ms-rekordbox-use',true);const kept=await rbStore(rbLibrary);rbShow();
  toast(!g?'Kein Beatgrid in der XML. In rekordbox unter Einstellungen > Erweitert > rekordbox xml den Beatgrid-Export einschalten und neu exportieren.':
   tracks.length+' Tracks geladen, '+g+' mit Beatgrid.'+(isIdle?'':' Lade den Track neu, um sie zu nutzen.')+(kept?'':' Speichern nicht möglich, gilt nur bis zum Schließen.'),g?4200:9000)
 }catch(e){toast(e.message||'XML konnte nicht gelesen werden.',5000)}
}
function bindRekordbox(){
 $('rbFile').onchange=e=>{const f=e.target.files?.[0];e.target.value='';if(f)rbLoad(f)};
 $('rbUse').onchange=e=>writeLocal('ms-rekordbox-use',e.target.checked);rbShow()
}
// Entry for this file, or null. An entry with a grid comes first.
async function rbPick(blob,name,dur){
 await rbReady;if(!rbLibrary||readLocal('ms-rekordbox-use',true)===false)return null;
 return rbFind(rbLibrary.tracks,{file:blob.name||name,size:blob.size,dur})[0]||null
}
// After the analysis: cues in our time, sections and marks
function rbFinish(raw,entry){
 const f=raw.box;if(!f?.beats||!entry)return false;
 raw.boxCues=entry.cues.map(([t,name,num])=>({t:t+f.offset,name,num})).filter(c=>c.t>=0&&c.t<raw.dur);
 if(raw.boxCues.length){
  const bars=[];for(let i=0;i+3<raw.beats.length;i+=4)bars.push(raw.beats[i]);
  raw.secT=rbSections(raw.secT,raw.boxCues,bars,raw.hits.sync.t)
 }
 return true
}
