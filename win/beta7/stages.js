/* ---------- choice of the stage ----------
   The scene is built once when the page loads, so another stage means loading the page again.
   Without a choice the Mainstage is built, exactly as before. */
const STAGES={mainstage:'Mainstage',studio:'Studio'};
// A choice made a moment ago travels through the reload on its own, the stored one is for the next start.
const stageNow=(()=>{try{const v=sessionStorage.getItem('ms-stage-now');sessionStorage.removeItem('ms-stage-now');return Object.hasOwn(STAGES,v)?v:null}catch{return null}})();
const stageId=stageNow??(()=>{try{const v=localStorage.getItem('ms-stage-v1');return Object.hasOwn(STAGES,v)?v:'mainstage'}catch{return 'mainstage'}})();
const STUDIO=stageId==='studio';
function stagePicked(id){
 if(id===stageId){document.body.classList.remove('pickStage');$('stageChange').focus();return}
 try{sessionStorage.setItem('ms-stage-now',id);localStorage.setItem('ms-stage-v1',id)}
 catch{toast('Die Stage lässt sich nicht wechseln, weil der Speicher gesperrt ist.',4200);return}
 $('stageWait').textContent=STAGES[id]+' wird aufgebaut …';for(const b of document.querySelectorAll('#stages button'))b.disabled=true;
 // One frame for the message, then the other scene.
 requestAnimationFrame(()=>setTimeout(()=>location.reload(),60))
}
function bindStages(){
 $('stageName').textContent=STAGES[stageId];
 for(const b of document.querySelectorAll('#stages [data-stage]')){b.setAttribute('aria-pressed',b.dataset.stage===stageId);b.onclick=()=>stagePicked(b.dataset.stage)}
 $('stageChange').onclick=()=>{document.body.classList.add('pickStage');document.querySelector('#stages [aria-pressed=true]').focus()};
 if(!stageNow)document.body.classList.add('pickStage');
 if(STUDIO)studioWords()
}
