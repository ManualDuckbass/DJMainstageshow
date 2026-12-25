/* ---------- choice of the stage ----------
   The scene is built once when the page loads, so another stage means loading the page again.
   Without a choice the Mainstage is built, exactly as before. */
const STAGES={mainstage:'Mainstage',kathedrale:'Kathedrale'};
// A choice made a moment ago travels through the reload on its own, the stored one is for the next start.
const stageNow=(()=>{try{const v=sessionStorage.getItem('ms-stage-now');sessionStorage.removeItem('ms-stage-now');return Object.hasOwn(STAGES,v)?v:null}catch{return null}})();
const stageId=stageNow??(()=>{try{const v=localStorage.getItem('ms-stage-v1');return Object.hasOwn(STAGES,v)?v:'mainstage'}catch{return 'mainstage'}})();
const NAVE=stageId==='kathedrale';
/* An open track travels to the other stage: file, genre and position wait in the browser database for the reload.
   The show plan itself is kept per track anyway and does not know the stage. */
let stageFile=null,stageDemo=false; // file of a loaded show, demo track
const stageStore=(mode,run)=>new Promise((res,rej)=>{
 const o=indexedDB.open('ms-stage',1);o.onupgradeneeded=()=>o.result.createObjectStore('open');o.onerror=()=>rej(o.error);
 o.onsuccess=()=>{const t=o.result.transaction('open',mode),q=run(t.objectStore('open'));t.oncomplete=()=>{o.result.close();res(q.result)};t.onabort=t.onerror=()=>{o.result.close();rej(t.error)}}
});
const stageClose=()=>document.body.classList.remove('pickStage','pickNow');
async function stagePicked(id){
 if(id===stageId){stageClose();return}
 const buttons=document.querySelectorAll('#stages button'),lock=on=>{for(const b of buttons)b.disabled=on};
 lock(true);$('stageWait').textContent=STAGES[id]+' wird aufgebaut …';
 try{
  if(!isIdle&&curBlob){
   stash();const blob=stageFile||curBlob;
   await stageStore('readwrite',o=>o.put({blob,name:stageFile?.name||curName,show:!!stageFile,demo:stageDemo,genre,ai:$('autoAI').checked,at:audio.currentTime},'track'))
  }
  sessionStorage.setItem('ms-stage-now',id);localStorage.setItem('ms-stage-v1',id)
 }catch{lock(false);$('stageWait').textContent=stageHint;toast('Der Wechsel hat nicht geklappt, der Speicher ist voll oder gesperrt. Speichere die Show als Datei und lade sie auf der anderen Stage.',6500);return}
 requestAnimationFrame(()=>setTimeout(()=>location.reload(),60))
}
let stageHint='';
async function stageArrive(){
 let c=null;try{c=await stageStore('readwrite',o=>{const q=o.get('track');o.delete('track');return q})}catch{}
 if(!c?.blob||!stageNow||!isIdle)return;
 if(c.genre!==genre)document.querySelector('[data-genre="'+c.genre+'"]')?.click();
 $('autoAI').checked=c.ai;
 if(c.show)await openTrack(new File([c.blob],c.name));else await loadBlob(c.blob,c.name,c.demo);
 if(!isIdle&&c.at>0&&c.at<audio.duration)audio.currentTime=c.at
}
function bindStages(){
 stageHint=$('stageWait').textContent;$('stageName').textContent=STAGES[stageId];
 for(const b of document.querySelectorAll('#stages [data-stage]')){b.setAttribute('aria-pressed',b.dataset.stage===stageId);b.onclick=()=>stagePicked(b.dataset.stage)}
 const open=c=>{document.body.classList.add(c);document.querySelector('#stages [aria-pressed=true]').focus()};
 $('stageChange').onclick=()=>open('pickStage');
 $('stageSwitch').onclick=()=>{if(renderMode||recMode)return;audio.pause();setPlay(false);open('pickNow')};
 $('stageBack').onclick=stageClose;
 if(!stageNow)document.body.classList.add('pickStage');
 if(NAVE)naveWords();
 stageArrive()
}
