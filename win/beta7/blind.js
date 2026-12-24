let blindRun=null;
function setupBlind(){
 const box=$('blindBox'),labels=['Musikalität','Blickführung','Spannung','Abwechslung','Sehkomfort'];
 const storeKey='mainstage-blind-v1';
 const button=(name,fn,primary=false)=>{
   const el=document.createElement('button');el.textContent=name;el.type='button';el.onclick=fn;
   if(primary)el.className='primary';box.querySelector('.options').append(el);return el
 };
 const restore=()=>{
   const r=blindRun;if(!r)return;
   clearInterval(r.timer);r.running=false;audio.pause();setPlay(false);
   project=r.old;mode=r.mode;showT=r.showT;autoLevel=r.auto;
   chooseCamera(r.cam);prevB=-1;previousScore=null;resetEvents(r.time-.001);audio.currentTime=r.time;
   suggest(A);document.body.classList.remove('blindStage');box.classList.remove('onStage');
 };
 function close(){
   if(!blindRun)return;
   restore();blindRun=null;box.close();fillStudio();wake()
 }
 function exitButton(){button('Beenden',close).id='blindClose'}
 function menu(){
   const r=blindRun;restore();
   box.innerHTML='<h2>Welche Regie passt besser?</h2><p>Beide Varianten spielen denselben Abschnitt frontal ab. Die Reihenfolge bleibt bis zur Abstimmung verdeckt. Schnelle Lichtwechsel sind möglich. Mit Esc jederzeit beenden.</p><div id="blindRange" class="score"></div><div class="options"></div>';
   $('blindRange').textContent=fmtCue(r.start)+' – '+fmtCue(r.end)+' · '+genre.toUpperCase();
   for(let i=0;i<2;i++){
    const b=button((r.done[i]?'✓ ':'')+'Variante '+(i+1),()=>play(i),i===Number(r.done[0])&&!r.done[1]);
    b.disabled=i===1&&!r.done[0]
   }
   button('Bewerten',vote,r.done.every(Boolean)).disabled=!r.done.every(Boolean);
   exitButton()
 }
 async function play(i){
   const r=blindRun;
   if(!r||r.running)return;
   r.running=true;r.index=i;r.dt=[];r.last=0;r.done[i]=false;
   project={...r.old,director:r.first===i};
   mode='auto';stopPreview();chooseCamera('front');suggest(A);
   resetEvents(r.start-.001);prevB=-1;previousScore=null;lastSec=-1;
   S.energy=.4;S.eq.fill(0);S.dropT=99;showT=r.start;confActive=0;
   box.innerHTML='<div class="options"><span class="score">Variante '+(i+1)+'</span><span id="blindLeft"></span></div>';
   box.classList.add('onStage');document.body.classList.add('blindStage');
   button('Stopp',menu);exitButton();
   audio.currentTime=r.start;
   const token=r.token=(r.token||0)+1;
   try{await audio.play()}catch{if(blindRun===r&&r.running)menu();return}
   if(blindRun!==r||!r.running||token!==r.token)return;
   setPlay(true);
   r.timer=setInterval(()=>{
    if(document.hidden||audio.error){menu();return}
    $('blindLeft').textContent=Math.ceil(Math.max(0,r.end-audio.currentTime))+' s';
    if(audio.ended||audio.currentTime>=r.end){
      const samples=r.dt.slice(1).sort((a,b)=>a-b);
      r.perf[i]={frames:samples.length,p95ms:samples.length?Math.round(samples[Math.floor(.95*samples.length)]):null};
      r.done[i]=true;menu()
    }
   },30)
 }
 function vote(){
   const r=blindRun;
   box.innerHTML='<h2>Deine Bewertung</h2><p>1 = sehr schwach · 7 = sehr gut. Welche Fassung würdest du veröffentlichen?</p><div class="metric"><span>Kriterium</span><strong>1</strong><strong>2</strong></div><div id="ratings"></div><div class="options"></div>';
   const pairs=labels.map(label=>{
     const row=document.createElement('div');row.className='metric';$('ratings').append(row);
     const text=document.createElement('span');text.textContent=label;row.append(text);
     return [1,2].map(n=>{
       const sel=document.createElement('select');sel.setAttribute('aria-label',label+' '+n);sel.add(new Option('–',''));
       for(let j=1;j<=7;j++)sel.add(new Option(String(j),String(j)));
       sel.onchange=()=>{for(const b of votes)b.disabled=pairs.flat().some(s=>!s.value)};row.append(sel);return sel
     })
   });
   const votes=['Variante 1','Variante 2','Gleichwertig'].map((name,k)=>{
     const el=button(name,()=>result(k,pairs.map(a=>a.map(x=>+x.value))));el.disabled=true;return el
   });
   button('Zurück',menu);exitButton()
 }
 function result(k,reviews){
   const r=blindRun,old=1-r.first;
   const entry={genre,style:r.old.style,start:r.start,end:r.end,first:r.first,choice:k===2?'tie':k===r.first?'director':'classic',reviews,performance:r.perf};
   let saved=true,history=readLocal(storeKey,[]);
   if(!Array.isArray(history))history=[];
   history=history.slice(-199).concat(entry);
   try{localStorage.setItem(storeKey,JSON.stringify(history))}catch{saved=false}
   box.innerHTML='<h2>Auflösung</h2><p id="reveal"></p><div id="measures"></div><p id="localStats"></p><div class="options"></div>';
   $('reveal').textContent='Variante '+(r.first+1)+' war die neue Lichtregie. '+(k===2?'Beide waren gleichwertig.':'Deine Wahl war Variante '+(k+1)+'.');
   for(let i=0;i<2;i++){
    const line=document.createElement('div'),m=r.perf[i];
    line.textContent=(i===old?'Bisherige':'Neue')+' Regie · Sehkomfort '+reviews[4][i]+'/7 · '+(m.p95ms===null?'Keine Bildzeiten':'95 % der Bildabstände bis '+m.p95ms+' ms');
    $('measures').append(line)
   }
   const group=history.filter(x=>x.genre===genre&&x.style===r.old.style&&Array.isArray(x.reviews)&&x.reviews.length===5);
   const summary=document.createElement('div');
   summary.innerHTML='<div class="metric"><span>Ø dieses Stils</span><b>Alt</b><b>Neu</b></div>';
   labels.forEach((name,i)=>{
    const row=document.createElement('div');row.className='metric';
    for(const text of [name,...[false,true].map(n=>(group.reduce((sum,z)=>sum+z.reviews[i][n?z.first:1-z.first],0)/group.length).toFixed(1).replace('.',','))]){
     const cell=document.createElement('span');cell.textContent=text;row.append(cell)
    }summary.append(row)
   });
   $('measures').append(summary);
   $('localStats').textContent=(saved?'Lokale Stimmen':'Nicht gespeichert')+' · '+genre.toUpperCase()+' · '+r.old.style+' · '+group.length+' Vergleiche, davon '+group.filter(x=>x.choice==='director').length+' für die neue Regie und '+group.filter(x=>x.choice==='tie').length+' gleichwertig.';
   button('Fertig',close,true);
   button('Stimmen löschen',()=>{if(confirm('Alle lokalen Teststimmen löschen?')){localStorage.removeItem(storeKey);close()}})
 }
 $('blindLaunch').onclick=()=>{
   if(!project||isIdle||renderMode||recMode||dark||!chosen()?.direction&&project.director!==false||!['festival','club'].includes(showStyle))return toast('Wähle Festival oder Club und aktiviere die Bühne.');
   if(!A.context)return toast('Für diesen Track fehlen Analysedaten.');
   stopPreview();audio.pause();setPlay(false);
   const length=Math.min(30,A.dur),start=clamp(chosen().t-6,0,Math.max(0,A.dur-length));
   blindRun={old:project,time:audio.currentTime,showT,auto:autoLevel,mode,cam:camMode,start,end:start+length,done:[false,false],perf:[],first:crypto.getRandomValues(new Uint8Array(1))[0]%2};
   menu();box.showModal()
 };
 box.oncancel=e=>{e.preventDefault();close()};
 box.addEventListener('keydown',e=>e.stopPropagation());
 window.addEventListener('drop',e=>{if(blindRun){e.preventDefault();e.stopImmediatePropagation()}},true);
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&blindRun?.running)menu()});
}
