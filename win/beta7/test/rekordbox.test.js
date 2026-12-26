// node --test win/beta7/test/rekordbox.test.js
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm');
const stub=()=>({textContent:'',checked:false,disabled:false});
const env=vm.createContext({console,indexedDB:{open(){throw Error()}},$:stub,readLocal:(k,d)=>d,writeLocal(){},toast(){},isIdle:true,URL,decodeURIComponent});
vm.runInContext('const buFirst=(a,t)=>{let i=0;while(i<a.length&&a[i]<t)i++;return i};'+['tempo.js','rekordbox.js'].map(f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8')).join('\n')+';globalThis.R={rbParse,rbFind,rbBeats,rbFit,rbSections,rbSign,rbKind}',env);
const {R}=env,plain=x=>JSON.parse(JSON.stringify(x));
const xml=`<?xml version="1.0" encoding="UTF-8"?>
<DJ_PLAYLISTS Version="1.0.0"><PRODUCT Name="rekordbox"/><COLLECTION Entries="4">
<TRACK TrackID="1" Name="A &gt; B &amp; C" Artist="X" Size="1000" TotalTime="200" AverageBpm="120.00" Location="file://localhost/C:/Users/Geheim/Musik/A%20B%20%C3%9C.mp3">
<TEMPO Inizio="0.054" Bpm="120.00" Metro="4/4" Battito="1"/><POSITION_MARK Name="Drop" Type="0" Start="64.054" Num="0"/></TRACK>
<TRACK TrackID="2" Name="A > B" Size="999" TotalTime="200" Location="file://localhost/C:/A%20B%20%C3%9C.wav"/>
<TRACK TrackID="3" Name="Lang" Size="1000" TotalTime="320" Location="file://localhost/C:/lang.mp3"/>
<TRACK TrackID="4" Name="Walzer" Size="5" TotalTime="100" Location="x"><TEMPO Inizio="1" Bpm="120" Metro="3/4" Battito="1"/></TRACK>
</COLLECTION><PLAYLISTS><NODE Name="ROOT"><TRACK Key="1"/></NODE></PLAYLISTS></DJ_PLAYLISTS>`;
test('parser: entities, grid, cues, no folders, playlists ignored',()=>{
 const t=R.rbParse(xml);assert.equal(t.length,4);assert.equal(t[0].name,'A > B & C');assert.equal(t[1].name,'A > B');
 assert.equal(t[0].file,'A B Ü.mp3');assert.ok(!JSON.stringify(t).includes('Geheim'));
 assert.deepEqual(plain(t[0].grid),[[.054,120,1]]);assert.deepEqual(plain(t[0].cues),[[64.054,'Drop',0]]);assert.equal(t[3].grid.length,0);
 assert.throws(()=>R.rbParse('<html></html>'),/keine rekordbox/)
});
test('match: grid first, then same size, never another length',()=>{
 const t=R.rbParse(xml);
 assert.equal(R.rbFind(t,{file:'umbenannt.mp3',size:1000,dur:200.4})[0],t[0]);
 assert.equal(R.rbFind(t,{file:'a b ü.flac',size:7,dur:200.4}).length,2);
 assert.equal(R.rbFind(t,{file:'fremd.mp3',size:7,dur:200}).length,0)
});
const P=.5,kicks=(n,shift=0,f=i=>true)=>Array.from({length:n},(_,i)=>i).filter(f).map(i=>i*P+shift);
// What the analysis hears: kicks on the beat, a snare-less off-beat bass that is louder in the onsets but has no punch
const ears=(k,dur,own=k,bass=1.2)=>{const fps=22050/256,n=Math.ceil(dur*fps)+2,on=new Float32Array(n).fill(.05),punch=new Float32Array(n);
 const put=(e,t,v)=>{const x=t*fps,i=Math.floor(x);if(i>=0&&i+1<n){e[i]+=v*(1-x+i);e[i+1]+=v*(x-i)}};
 k.forEach((t,i)=>{put(on,t,1);const j=Math.round(t*fps);for(let d=-1;d<2;d++)if(j+d>=0&&j+d<n)punch[j+d]=1;const next=k[i+1];if(next&&next-t<1)put(on,(t+next)/2,bass)});
 return {on,punch,fps,own,kicks:()=>k.map(t=>t+.005)}};
test('fit: offset of the MP3 is measured and removed, also with a break',()=>{
 for(const late of [-.03,0,.054]){
  const e={grid:[[late+.5,120,2]],cues:[]},f=R.rbFit(e,100,ears(kicks(200,0,i=>i<60||i>120),100,kicks(200)));
  assert.ok(Math.abs(f.offset+late)<.004,late+': '+f.offset);assert.equal(f.bpm,120);
  assert.ok(f.beats.every((t,i)=>Math.abs(t/P-Math.round(t/P))<.01));
  const down=f.beats.filter((_,i)=>(i-f.first+4)%4===0);assert.ok(down.every(t=>Math.round(t/P)%4===0))
 }
});
test('fit: changing tempo',()=>{
 const grid=[],k=[];let t=0;for(let b=0;b<60;b++){const bpm=120+b/4;grid.push([t+.05,bpm,1]);for(let i=0;i<4;i++){k.push(t);t+=60/bpm}}
 const f=R.rbFit({grid},t,ears(k,t));assert.ok(Math.abs(f.offset+.05)<.004);k.forEach(x=>assert.ok(f.beats.some(y=>Math.abs(x-y)<.014)))
});
test('fit: wrong tempo, wrong track and missing data are refused with a reason',()=>{
 assert.match(R.rbFit({grid:[[0,123,1]]},100,ears(kicks(200),100)).why,/passt nicht|läuft/);
 assert.match(R.rbFit({grid:[[.25,120,1]]},100,ears(kicks(200),100)).why,/passt nicht/);
 assert.match(R.rbFit({grid:[[0,120.1,1]]},100,ears(kicks(200),100)).why,/läuft|passt nicht/);
 assert.match(R.rbFit({grid:[]},100,ears(kicks(200),100)).why,/fehlt/);assert.match(R.rbFit({grid:[[0,120,1]]},6,ears(kicks(12),6)).why,/zu kurz/)
});
test('cues: named sets, unnamed pulls an edge, drops need kicks',()=>{
 const bars=Array.from({length:60},(_,i)=>i*2),sec=[{t0:0,lab:'intro'},{t0:40,lab:'build'},{t0:60,lab:'drop'}],k=kicks(240,0,i=>i>=120);
 const cue=(t,name='')=>[{t,name}];
 assert.deepEqual(plain(R.rbSections(sec,cue(44.02),bars,k)).map(s=>s.t0),[0,44,60]);
 assert.deepEqual(plain(R.rbSections(sec,cue(64),bars,k)),sec,'unbenannt verschiebt keinen Drop');
 assert.equal(R.rbSections(sec,cue(64,'Drop'),bars,k)[2].t0,64);
 assert.deepEqual(plain(R.rbSections(sec,cue(20,'Drop'),bars,k)),sec,'ohne Kick kein Drop');
 assert.deepEqual(plain(R.rbSections(sec,cue(24,'Break'),bars,k)[1]),{t0:24,lab:'break'});
 assert.deepEqual(plain(R.rbSections(sec,cue(30.9),bars,k)),sec);assert.equal(sec[1].t0,40)
});
test('fit: our own grid on the off-beat bass does not refuse a right rekordbox grid, a shifted one stays out',()=>{
 const k=kicks(200),wrong=k.map(t=>t+P/2),grid=[[0,120,1]];
 assert.ok(R.rbFit({grid},100,ears(k,100,wrong)).beats);
 for(const d of [.25,.5,.75])assert.match(R.rbFit({grid:[[P*d,120,1]]},100,ears(k,100)).why,/passt nicht/,'Versatz '+d)
});
test('fit: at the same tempo a loud off-beat does not outvote the DJ, at another tempo it does',()=>{
 const k=kicks(200),e=(own,x)=>{const a=ears(k,100,own);a.punch=a.punch.slice();for(const t of k){const j=Math.round((t+P/2)*a.fps);for(let d=-1;d<2;d++)if(j+d<a.punch.length)a.punch[j+d]=x}return a};
 assert.ok(R.rbFit({grid:[[0,120,1]]},100,e(k.map(t=>t+P/2),3)).beats);
 assert.ok(R.rbFit({grid:[[0,120,1]]},100,e(k.map(t=>t*1.05),3)).why);
 assert.ok(R.rbFit({grid:[[0,120,1]]},100,e(k,5)).why)
});
