/* Runs the installed Windows app and watches it play, as a person would see it.
   node windows.mjs <song.wav> <collection.xml> <bpm> <bars of the drops> [ai]
   Needs a test build (MAINSTAGE_TEST=1) that was started with an open debugging port 9222. */
import {chromium} from 'playwright-core';
import fs from 'fs';
const [,,song,xml,bpm,bars,ai]=process.argv,P=60/bpm,want=bars.split(',').map(b=>b*4*P),wait=ms=>new Promise(r=>setTimeout(r,ms));
let browser;for(let i=0;i<60&&!browser;i++){try{browser=await chromium.connectOverCDP('http://127.0.0.1:9222')}catch{await wait(1000)}}
if(!browser)throw Error('Das Programm hat sich nicht gemeldet.');
let page;for(let i=0;i<60&&!page;i++){page=browser.contexts().flatMap(c=>c.pages()).find(p=>p.url().startsWith('https://mainstage.invalid'));if(!page)await wait(1000)}
const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>m.type()==='error'&&errors.push(m.text()));
await page.waitForFunction(()=>window.__e,null,{timeout:120000});
const run=x=>page.evaluate(x=>__e(x),x),say=(...x)=>console.log('ERGEBNIS',...x);
say('Programm läuft',await page.evaluate(()=>navigator.userAgent.match(/Edg\/[\d.]+/)?.[0]),'Grafik',await run(`(()=>{const g=renderer.getContext(),x=g.getExtension('WEBGL_debug_renderer_info');return x?g.getParameter(x.UNMASKED_RENDERER_WEBGL):'?'})()`));
// Without a graphics card one picture takes a second. Only the first one after loading (warmUp) and the measured ones are drawn.
page.setDefaultTimeout(240000);
const quiet=async()=>{await run(`(()=>{const real=composer.render.bind(composer);window.__draw=false;composer.render=dt=>{if(window.__draw||dt===0)real(dt)}})()`);await run(`$('autoAI').checked=${!!ai}`)};let keyOk=false;
await quiet();
{ // The key for Claude: encrypted on the disk, back after a restart of the page, gone after removing. The real API refuses this made-up one.
 const key='sk-ant-api03-'+'Test_0-'.repeat(12),file=process.env.LOCALAPPDATA+'\\Mainstage\\Claude.key',ask=m=>page.evaluate(m=>__e(`clStore(${JSON.stringify(m)})`),m);
 const saved=await ask('key:save:'+key),raw=fs.existsSync(file)?fs.readFileSync(file):Buffer.alloc(0),back=await ask('key:load'),foul=await ask('key:save:'+key+'"');
 await page.reload();await page.waitForFunction(()=>window.__e&&!document.getElementById('clAuto').disabled,null,{timeout:120000}).catch(()=>{});
 const again=await run(`clKey`),hidden=raw.length>0&&!raw.includes(key)&&!raw.includes(Buffer.from(key,'utf16le'));
 await run(`(()=>{clOpen();$('clKeyField').value='${key}';clSave()})()`);await page.waitForFunction(()=>__e(`!$('clKeySave').disabled&&$('clNote').textContent!=='Verbindung wird geprüft …'`),null,{timeout:60000});
 const note=await run(`$('clNote').textContent`);await run('clForget()');const empty=await ask('key:load');
 keyOk=!!saved?.ok&&hidden&&back?.key===key&&!foul?.ok&&again===key&&/nicht angenommen/.test(note)&&!empty?.ok&&!fs.existsSync(file);
 say('Schlüssel für Claude: gespeichert',saved?.ok,'verschlüsselt',hidden,'gelesen',back?.key===key,'falsche Zeichen abgelehnt',!foul?.ok,'nach Neustart da',again===key,'gelöscht',!fs.existsSync(file),'· Antwort von Claude auf einen erfundenen Schlüssel:',note);
 errors.length=0;await quiet()
}
if(xml!=='-'){await page.setInputFiles('#rbFile',xml);await page.waitForFunction(()=>__e('!!rbLibrary'),null,{timeout:120000});say('XML',await run(`rbLibrary.tracks?.length??rbLibrary.length`),'Eintrag')}
const from=Date.now();console.log('Song laden');await page.setInputFiles('.fi',song);
const shot=async n=>{try{const b=await page.screenshot({type:'jpeg',quality:45,scale:'css',timeout:60000});fs.writeFileSync(n+'.jpg',b)}catch(e){say('kein Bild',n,e.message.slice(0,80))}};
let last='';for(;;){
 const s=await run(`(()=>({ready:!isIdle&&!!A&&!A.idle&&!!A.bridges&&!loadingScore&&$('prog').classList.contains('hidden'),text:$('progTxt').textContent}))()`);
 if(s.ready)break;if(Date.now()-from>45*60000)throw Error('Laden dauert zu lange: '+s.text);
 const t=s.text.replace(/\d+ s$/,'');if(t!==last)console.log(((Date.now()-from)/1000).toFixed(0)+' s',last=t);await wait(1000)
}
say('geladen nach',((Date.now()-from)/1000).toFixed(0)+' s','Quelle',await run(`$('track').textContent`),'Hinweis',await page.evaluate(()=>document.getElementById('toast')?.textContent||''));
const a=await run(`({beats:Array.from(A.beats),drops:A.drops.map(d=>({at:d.bridge?.at??null,bars:d.bridge?.up?.bars??0})),box:A.box&&{ok:A.box.beats,why:A.box.why},ai:!!A.ai,prog:renderer.info.programs.length})`);
const off=a.beats.map(t=>Math.abs(t/P-Math.round(t/P))*P*1000).sort((x,y)=>x-y);
say('Raster von rekordbox',a.box?.ok??a.box?.why??'keine XML','KI',a.ai,'Abstand der Beats zum echten Takt: höchstens',off.at(-1).toFixed(1),'ms');
say('Drops',a.drops.map(d=>d.at?.toFixed(2)+' s (Aufbau '+d.bars+' Takte)').join(', '),'erwartet',want.map(t=>t.toFixed(2)).join(', '));
let bad=0;if(!keyOk){bad++;say('SCHLÜSSEL FALSCH')}const near=t=>Math.min(...a.drops.map(d=>Math.abs((d.at??-99)-t)));
for(const t of want)if(near(t)>.05){bad++;say('FEHLT Drop bei',t.toFixed(2))}
if(off.at(-1)>25&&xml!=='-'){bad++;say('RASTER FALSCH')}
/* Plays over a drop and notes for every frame the time that is heard and the light that leaves the lamps. */
const play=async(at,draw)=>run(`new Promise(ok=>{
 window.__draw=${draw};
 const rows=[],n0=renderer.info.programs.length;audio.currentTime=${at}-6;audio.play();
 const f=()=>{const now=performance.now();rows.push([now,audio.currentTime-soundLag(),heads.reduce((s,h)=>s+(h.stageLevel||0),0),autoLevel]);
  if(audio.currentTime<${at}+3&&rows.length<6000)requestAnimationFrame(f);else{window.__draw=false;ok({rows,links:renderer.info.programs.length-n0,lag:soundLag()})}};
 requestAnimationFrame(f)})`);
for(const t of want){
 const r=await play(t,false),w=r.rows.filter(x=>Math.abs(x[1]-t)<.6);
 // The hit is the first frame above the middle between the calm light before the drop and the brightest light after it.
 // The largest step would not do: the second kick of a drop can jump just as far.
 const half=(w[0][2]+Math.max(...w.map(x=>x[2])))/2,hit=w.find(x=>x[2]>half),best=[0,hit?hit[1]-t:99];
 const dt=r.rows.slice(1).map((x,i)=>x[0]-r.rows[i][0]).sort((x,y)=>x-y);
 say('Drop',t.toFixed(2),'· Lichtschlag',(1000*best[1]).toFixed(0),'ms neben dem gehörten Kick · Licht vorher/nachher',w.filter(x=>x[1]<t-.02).at(-1)?.[2].toFixed(1),w.find(x=>x[1]>t+.03)?.[2].toFixed(1),'· Rechenzeit je Bild ohne Grafik: Mitte',dt[dt.length>>1].toFixed(1),'höchstens',dt.at(-1).toFixed(0),'ms · Tonverzögerung',(1000*r.lag).toFixed(0),'ms');
 if(Math.abs(best[1])>.05){bad++;say('LICHTSCHLAG FALSCH')}
}
{ // With graphics. A cloud computer has no graphics card, so only the stutter against the usual frame counts here.
 const t=want.at(-1),r=await play(t,true),dt=r.rows.slice(1).map((x,i)=>[x[0]-r.rows[i][0],x[1]-t]),m=dt.map(x=>x[0]).sort((x,y)=>x-y)[dt.length>>1],top=dt.reduce((a,b)=>b[0]>a[0]?b:a);
 say('Mit Grafik: übliches Bild',m.toFixed(0),'ms, längstes',top[0].toFixed(0),'ms bei',top[1].toFixed(2),'s zum Drop · neue Lichtprogramme beim Abspielen',r.links,'· Qualitätsstufen',[...new Set(r.rows.map(x=>x[3]))].join('>'));
 if(r.links){bad++;say('NEUE LICHTPROGRAMME IM DROP')}
}
await run(`audio.pause();window.__draw=true`);for(const [n,d] of [['aufbau',-2.5],['ruhe',-.2],['drop',.15]]){await run(`audio.currentTime=${want.at(-1)+d}`);await wait(6000);await shot((ai?'ki-':'')+n)}
say('Fehlermeldungen',errors.length,errors.slice(0,3).join(' | '));
say(bad?'NICHT BESTANDEN '+bad:'BESTANDEN');await browser.close();process.exit(bad?1:0)
