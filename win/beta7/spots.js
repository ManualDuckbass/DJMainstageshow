/* ---------- free selection on the timeline ----------
   Clicking picks an exact spot, dragging picks an exact range. Nothing snaps unless asked to.
   project.spots holds own ranges with light settings: [{t0,t1,edit}], sorted, never overlapping. They lie on top
   of the parts of the plan and switch on the exact time. Sections set by hand carry x:1 and keep their time as well:
   the planner still counts in whole bars (nearest bar), a.exact and a.cuts put the switch where it was set. */
const spMin=.01;
const spTime=t=>{const ms=Math.round(Math.max(0,t)*1000);return Math.floor(ms/60000)+':'+String(Math.floor(ms/1000)%60).padStart(2,'0')+','+String(ms%1000).padStart(3,'0')};
// "1:02,345", "1:02.3" or plain seconds. Null for anything else.
function spParse(text){
 const m=/^\s*(?:(\d+):)?(\d+)(?:[.,](\d{1,6}))?\s*$/.exec(text);
 return m&&(!m[1]||+m[2]<60)?60*(m[1]||0)+ +m[2]+ +('0.'+(m[3]||0)):null
}
// Removes a range. What sticks out on either side stays, an effect never fires a second time in the rest.
function spCarve(list,t0,t1){
 const out=[];
 for(const s of list){
  if(s.t1<=t0||s.t0>=t1){out.push(s);continue}
  if(t0-s.t0>=spMin)out.push({...s,t1:t0});
  if(s.t1-t1>=spMin){const {fx,...edit}=s.edit;if(Object.keys(edit).length)out.push({t0:t1,t1:s.t1,edit})}
 }
 return out.sort((a,b)=>a.t0-b.t0)
}
// Plans can come from a file of somebody else.
function spClean(list){
 let out=[];
 for(const s of Array.isArray(list)?list:[])
  if(s&&Number.isFinite(s.t0)&&Number.isFinite(s.t1)&&s.t0>=0&&s.t1-s.t0>=spMin-1e-6&&s.edit&&typeof s.edit==='object'&&!Array.isArray(s.edit)&&Object.keys(s.edit).length)
   out=[...spCarve(out,s.t0,s.t1),{t0:s.t0,t1:s.t1,edit:s.edit}];
 return out.sort((a,b)=>a.t0-b.t0)
}
// The range becomes a section of its own type. Everything around it keeps its type and its times.
function spRetype(secT,t0,t1,lab,end){
 const after=secT.findLast(s=>s.t0<=t1+.001)||secT[0],out=secT.filter(s=>s.t0<t0-.001||s.t0>t1+.001);
 out.push(t0<.001?{t0:0,lab}:{t0,lab,x:1});
 if(t1<end-spMin)out.push(Math.abs(after.t0-t1)<=.001?after:{t0:t1,lab:after.lab,x:1});
 return out.sort((a,b)=>a.t0-b.t0).filter((s,i,a)=>!i||s.lab!==a[i-1].lab)
}
// First bar of every section. Own sections take the nearest bar, all of them at least one bar.
function spBars(secT,nbar,time){
 const list=secT.filter((s,i)=>!i||s.lab!==secT[i-1].lab).slice(0,nbar),from=[];
 list.forEach((s,i)=>{
  let k=0;if(i){while(k<nbar&&time(k)+.02<s.t0)k++;if(s.x&&k&&s.t0-time(k-1)<time(k)-s.t0)k--;k=Math.max(k,from[i-1]+1)}
  from.push(k)
 });
 for(let i=list.length-1,top=nbar-1;i>=0;i--,top--)from[i]=Math.min(from[i],top);
 return list.map((s,i)=>({t0:i?s.t0:0,lab:s.lab,bar:from[i]}))
}
function cutTime(a,k){return a.cuts?.get(k)??barTime(a,k)}
function spSections(a,lab){
 a.exact=a.cuts=null;
 if(!a.secT.some(s=>s.x)||!a.nbar)return;
 const list=spBars(a.secT,a.nbar,k=>barTime(a,k));
 a.exact=list.map(s=>s.t0);a.cuts=new Map();
 list.forEach((s,i)=>{
  lab.fill(s.lab,s.bar,list[i+1]?.bar??a.nbar);
  if(i&&Math.abs(barTime(a,s.bar)-s.t0)>.003)a.cuts.set(s.bar,s.t0)
 })
}
// The exact time decides the section, the beat stays where the music has it.
function spInfo(a,t,i){
 i.t=t;if(!a.exact)return i;
 let n=0;while(n+1<a.exact.length&&a.exact[n+1]<=t+1e-6)n++;
 const s=a.secs[n];if(!s||i.bar>=s.b0&&i.bar<s.b1)return i;
 const late=i.bar>=s.b1;
 i.bar=late?s.b1-1:s.b0;i.barF=late?.99999:0;i.lab=s.lab;i.s=s;i.secP=clamp((i.bar-s.b0+i.barF)/(s.b1-s.b0));
 const next=a.nextDrop[i.bar];i.toDrop=next>=0?Math.max(0,next-i.bar-i.barF):1e9;
 // Close to a drop set by hand, the remaining bars are counted to its own time.
 if(late&&next===i.bar+1)i.toDrop=Math.max(0,(a.exact[n+1]-t)/(4*i.P));
 return i
}
// Light edits hang on the start time of a part. When a border moves a little, they move along.
function spKeepEdits(old,a){
 if(!old||!project||a.id!==project.id)return;
 for(const c of a.phrases){
  const was=old.find(o=>o.i===c.i)?.mark,now=String(Math.round(c.t*1000));
  if(was&&was!==now&&project.edits[was]&&!project.edits[now]){project.edits[now]=project.edits[was];delete project.edits[was]}
 }
}

/* ---------- playback ---------- */
let liveSpot=null;
const spAt=t=>isIdle?null:project?.spots?.find(s=>s.t0<=t+1e-6&&t<s.t1-1e-6)||null;
function spPart(c,s){
 const edited={...c.edited,...s.edit},program={...c.suggestion,...edited},own='fx' in s.edit;
 return {...c,edited,program,spot:s,key:program.section,fx:program.fx,velocity:c.velocity*program.rate/(c.program.rate||100),
  fxT:own?s.t0:undefined,fxEnd:own?s.t1:undefined}
}
// The part of the plan that counts at this moment, with an own range on top.
function partAt(I){
 const c=A.bars[I.bar],s=c?.program?spAt(I.t):null;if(!s)return c;
 A.spotParts??=new Map();const key=s.t0+'|'+c.idx;
 if(!A.spotParts.has(key))A.spotParts.set(key,spPart(c,s));
 return A.spotParts.get(key)
}
// An effect at the start of a short range still burns out after its end.
function spTail(t){
 const s=isIdle?null:project?.spots?.find(s=>s.edit.fx&&t>=s.t1&&t<s.t0+3);
 return s?partAt(info(A,s.t0)):null
}

/* ---------- selection ---------- */
let pick=null,spMode='',spOver=null,spEdge=0,spSnap=false,spSeen=false; // pick: {mode,t0,t1,spot,edit}, t1 null = only a spot
const editMode=()=>isIdle||renderMode?'':editing()?'ed':studioVisible()?'studio':'';
const spPicked=()=>pick&&pick.mode===editMode()?pick:null;
const spRange=()=>{const p=spPicked();return p&&p.t1!==null?p:null};
function spBeat(t){
 if(!spSnap)return t;
 const i=lowerHit(A.beats,t),a=A.beats[i-1],b=A.beats[i];
 return clamp(a===undefined?b:b===undefined||t-a<b-t?a:b,0,dur())
}
const spSeek=t=>{audio.currentTime=clamp(t,0,Math.max(0,dur()-.01));prevB=-1;resetEvents(audio.currentTime-.001)};
function spSelect(t0,t1=null,spot=null){
 stopPreview();
 if(t1!==null){t0=clamp(t0,0,dur()-spMin);t1=clamp(t1,t0+spMin,dur())}
 const under=!spot&&t1!==null&&project?.spots?.find(s=>s.t0<=t0+1e-6&&s.t1>=t1-1e-6);
 let edit={};if(spot)edit=spot.edit;else if(under){const {fx,...rest}=under.edit;edit=clone(rest)}
 pick={mode:editMode(),t0,t1,spot,edit};
 if(pick.mode==='studio'){draftIndex=A.bars[info(A,t0).bar].idx;updateCard()}
 spShow()
}
function spClear(){pick=null;spShow()}
function spClick(t){
 if(editMode()==='ed'){selSec=secIndexAt(t);spSeek(t);spSelect(t);spEdge=0;drawTLBase();markType();return}
 const own=spAt(t);spSeek(t);spEdge=0;
 if(own)return spSelect(own.t0,own.t1,own);
 // From here to the end of the part, or to the next own range.
 const c=A.bars[info(A,t).bar],next=project.spots?.find(s=>s.t0>t);
 let end=Math.min(cutTime(A,c.end),next?.t0??Infinity,dur());if(end-t<spMin)end=Math.min(dur(),t+1);
 spSelect(t,end)
}
// New borders for the selection. An own range takes its settings along.
function spMove(t0,t1,done=true){
 const p=spPicked();if(!p)return;
 if(t1===null){p.t0=clamp(t0,0,dur()-spMin);if(done)spSeek(p.t0);spShow();return}
 t0=clamp(t0,0,dur()-spMin);t1=clamp(t1,t0+spMin,dur());
 if(!done||!p.spot){if(done)spSelect(t0,t1);else{p.t0=t0;p.t1=t1;spShow()}return}
 project.spots=spCarve(project.spots.filter(s=>s!==p.spot),t0,t1);
 const s={t0,t1,edit:p.spot.edit};project.spots.push(s);project.spots.sort((a,b)=>a.t0-b.t0);
 spApply();spSelect(t0,t1,s)
}
function spApply(){A.spotParts=null;lastSec=-1;planBeat=-1;if(!playing)previousScore=null;stash()}
function spPickPart(){
 const c=A.bars[info(A,pick.t0).bar],m=spPart(c,{t0:pick.t0,t1:pick.t1,edit:pick.edit});
 return {...m,edited:pick.edit,t:pick.t0,until:pick.t1,pick:true}
}
// Shows the start of the part on stage, but never jumps past the end of a short range.
const spInside=c=>Math.min(A.dur-.01,c.t+(c.pick?Math.min(.08,(c.until-c.t)/2):.08));
function spDraft(patch,replace){
 if(showStyle==='original')showStyle='festival';
 if(mode!=='auto')setMode('auto');
 const {t0,t1}=pick,edit=replace?patch?clone(patch):{}:{...pick.edit,...patch};
 project.spots=spCarve((project.spots||[]).filter(s=>s!==pick.spot),t0,t1);
 let s=null;
 if(Object.keys(edit).length){s={t0,t1,edit};project.spots.push(s);project.spots.sort((a,b)=>a.t0-b.t0)}
 pick.spot=s;pick.edit=edit;spApply();
 const t=songTime();if(t<t0||t>=t1)goToMark(spInside(chosen()));
 updateCard();spShow()
}
function spDelete(s){
 project.spots=project.spots.filter(x=>x!==s);spApply();
 if(pick?.spot===s)spSelect(s.t0,s.t1);
 updateCard();spShow()
}
function spZoom(){
 const p=spPicked();if(!p)return;
 const len=p.t1===null?2:p.t1-p.t0,span=clamp(Math.max(1,len*1.5)/dur(),0,1);
 view0=clamp((p.t0+(p.t1??p.t0))/2/dur()-span/2,0,1-span);view1=view0+span;drawTLBase()
}

/* ---------- fields above the timeline and list in the plan ---------- */
function spShow(){
 const m=editMode(),p=spPicked();
 $('pickBar').classList.toggle('hidden',!m);if(!m)return;
 if(document.activeElement!==$('pkA'))$('pkA').value=p?spTime(p.t0):'';
 if(document.activeElement!==$('pkB'))$('pkB').value=p&&p.t1!==null?spTime(p.t1):'';
 $('pkLen').textContent=p&&p.t1!==null?'Länge '+((p.t1-p.t0).toFixed(3).replace('.',','))+' s':'';
 $('pkZoom').disabled=$('pkOff').disabled=!p;
 $('pkHint').textContent=m==='ed'
  ?p&&p.t1!==null?'Wähle oben den Typ. Er gilt genau für diesen Bereich.':'Klicken wählt eine Stelle, Ziehen einen eigenen Bereich. Weiße Grenzen lassen sich frei verschieben.'
  :p?'Änderungen im Showplan gelten genau für diesen Bereich.':'Klicken wählt eine Stelle, Ziehen einen eigenen Bereich.';
 if(m==='studio')spRows()
}
function spRows(){
 const box=$('stSpots'),list=project?.spots||[];box.replaceChildren();box.classList.toggle('hidden',!list.length);if(!list.length)return;
 const title=document.createElement('b');title.textContent='Eigene Bereiche';box.append(title);
 for(const s of list){
  const row=document.createElement('div'),e=s.edit;row.className='stFlex';
  const b=makeButton(row,spTime(s.t0)+' – '+spTime(s.t1),()=>{spSeek(s.t0);spSelect(s.t0,s.t1,s)});
  b.setAttribute('aria-current',String(pick?.spot===s));if(e.a)b.style.boxShadow='inset 4px 0 '+e.a;
  const x=makeButton(row,'✕',()=>spDelete(s));x.title='Diesen Bereich entfernen';x.setAttribute('aria-label','Bereich ab '+spTime(s.t0)+' entfernen');
  box.append(row)
 }
}
function spDraw(g,w,h,d){
 const m=editMode();if(m!==spMode){spMode=m;spShow();spRoom();drawTLBase()}
 if(!m)return;
 if(m==='studio')for(const s of project?.spots||[]){
  const x=t2x(s.t0,w),to=t2x(s.t1,w);if(to<0||x>w)continue;
  g.fillStyle=s.edit.a||s.edit.scene?.a||'#fff';g.fillRect(x,h-8*d,Math.max(2*d,to-x),8*d);
  g.strokeStyle='#0b0b13';g.lineWidth=d;g.strokeRect(x,h-8*d,Math.max(2*d,to-x),8*d)
 }
 const p=spPicked(),yellow='#ffe14a';
 if(p){
  const x=t2x(p.t0,w);
  if(p.t1!==null){
   const to=t2x(p.t1,w);g.fillStyle='rgba(255,225,74,.24)';g.fillRect(x,0,to-x,h);
   g.fillStyle=yellow;g.fillRect(x,0,to-x,2*d);g.fillRect(x,h-2*d,to-x,2*d);
   for(const e of [x,to]){g.fillRect(e-d,0,2*d,h);g.fillRect(e-3.5*d,h*.3,7*d,h*.4)}
  }else{g.fillStyle=yellow;g.fillRect(x-d,0,2*d,h);g.beginPath();g.moveTo(x-6*d,0);g.lineTo(x+6*d,0);g.lineTo(x,8*d);g.fill()}
 }
 if(spOver!==null){
  const x=clamp(spOver,0,w),text=spTime(spBeat(clamp(x2t(x,w),0,dur())));
  g.font=`600 ${11*d}px Inter`;g.textBaseline='bottom';const n=g.measureText(text).width+8*d,at=x+n+6*d>w?x-n-5*d:x+5*d;
  g.fillStyle='rgba(255,255,255,.6)';g.fillRect(x,0,d,h);
  g.fillStyle='rgba(8,8,14,.85)';g.fillRect(at,h-17*d,n,16*d);g.fillStyle='#fff';g.fillText(text,at+4*d,h-3*d)
 }
}
// Loudness inside the bars, as soon as the view is close enough to aim at single hits.
function spWave(g,w,h){
 const e=A.env,span=(view1-view0)*dur();if(!e||span>45)return;
 const n=e.low.length;A.spPeak??=pct(Float32Array.from(e.low,(v,i)=>v+e.mid[i]),.995)||1;
 g.fillStyle='rgba(255,255,255,.3)';const step=Math.max(1,w/(span*e.fps));
 for(let x=0;x<w;x+=step){
  const i=Math.floor(x2t(x,w)*e.fps),to=Math.max(i+1,Math.floor(x2t(x+step,w)*e.fps));let v=0;
  for(let k=Math.max(0,i);k<to&&k<n;k++)v=Math.max(v,e.low[k]+e.mid[k]);
  v=Math.min(1,v/A.spPeak)*h*.8;g.fillRect(x,h-v,Math.max(1,step*.85),v)
 }
}

// While editing, the timeline gets a row of its own over the full width. Panels and messages end above it.
function spRoom(){
 document.body.classList.toggle('picking',!!spMode);
 const top=spMode&&$(spMode==='ed'?'ed':'pickBar').getBoundingClientRect().top,root=document.documentElement.style;
 if(spMode)root.setProperty('--foot',Math.round(innerHeight-top+8)+'px');else root.removeProperty('--foot')
}

/* ---------- mouse, pen and touch ---------- */
function hitBoundary(px,w){const d=devicePixelRatio||1;for(let i=1;i<A.secT.length;i++)if(Math.abs(t2x(A.secT[i].t0,w)-px)<7*d)return i;return -1}
function spHandle(px,w){ // 0 = start, 1 = end, -1 = none
 const p=spRange();if(!p)return -1;
 const d=devicePixelRatio||1,a=Math.abs(t2x(p.t0,w)-px),b=Math.abs(t2x(p.t1,w)-px);
 return Math.min(a,b)>7*d?-1:a<b?0:1
}
const spX=e=>(e.clientX-tl.getBoundingClientRect().left)*(devicePixelRatio||1);
tl.addEventListener('pointerdown',e=>{
 if(isIdle||renderMode||e.button)return;
 const px=spX(e),w=tl.width,m=editMode(),t=clamp(x2t(px,w),0,dur());
 if(!m){selSec=secIndexAt(t);spSeek(t);drawTLBase();markType();return}
 document.activeElement?.blur?.();
 tl.setPointerCapture(e.pointerId);
 const edge=spHandle(px,w),border=edge<0&&m==='ed'?hitBoundary(px,w):-1;
 if(edge>=0){spEdge=edge;drag={edge,off:(edge?pick.t1:pick.t0)-t,px}}
 else if(border>0)drag={i:border,off:A.secT[border].t0-t,px,was:A.secT[border].t0};
 else drag={from:spBeat(t),px}
});
tl.addEventListener('pointermove',e=>{
 if(isIdle)return;
 const px=spX(e),w=tl.width,m=editMode();spOver=m?px:null;
 if(!drag){tl.style.cursor=m&&(spHandle(px,w)>=0||m==='ed'&&hitBoundary(px,w)>0)?'ew-resize':m?'crosshair':'pointer';return}
 if(!drag.moved&&Math.abs(px-drag.px)<4*(devicePixelRatio||1))return;
 drag.moved=true;
 const t=spBeat(clamp(x2t(px,w)+(drag.off||0),0,dur()));
 if(drag.edge===0)spMove(Math.min(t,pick.t1-spMin),pick.t1,false);
 else if(drag.edge===1)spMove(pick.t0,Math.max(t,pick.t0+spMin),false);
 else if(drag.i){
  const s=A.secT[drag.i];s.t0=clamp(t,A.secT[drag.i-1].t0+spMin,(A.secT[drag.i+1]?.t0??dur())-spMin);s.x=1;drawTLBase()
 }else{pick={mode:m,t0:Math.min(drag.from,t),t1:Math.max(drag.from,t),spot:null,edit:{}};spShow()}
});
function spDrop(){
 const g=drag;if(!g)return;drag=null;
 if(g.edge!==undefined){if(g.moved)spMove(pick.t0,pick.t1);return}
 if(g.i){
  if(!g.moved){spClick(A.secT[g.i].t0);return}
  rebuild(A);afterEdit();if(pick)spClear();
  toast('Grenze liegt jetzt genau bei '+spTime(A.secT[g.i].t0)+'.',1800);return
 }
 if(!g.moved||pick.t1-pick.t0<spMin){spClick(g.from);return}
 const {t0,t1}=pick;spSeek(t0);spSelect(t0,t1);
 if(pick.mode==='ed'){selSec=secIndexAt(t0);drawTLBase();markType()}
}
tl.addEventListener('pointerup',spDrop);tl.addEventListener('pointercancel',spDrop);
tl.addEventListener('pointerleave',()=>{if(!drag)spOver=null});
tl.addEventListener('dblclick',e=>{if(!isIdle&&editing()&&hitBoundary(spX(e),tl.width)<0)splitAt(spBeat(x2t(spX(e),tl.width)))});
addEventListener('keydown',e=>{
 if(!editMode()||e.metaKey||e.ctrlKey||e.altKey||deskOpen()||/SELECT|TEXTAREA|INPUT/.test(e.target.tagName)||blindRun)return;
 const p=spPicked();if(!p)return;
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
  e.preventDefault();const by=(e.key==='ArrowLeft'?-1:1)*(e.shiftKey?.1:.01);
  if(p.t1!==null&&spEdge)spMove(p.t0,p.t1+by);else spMove(Math.min(p.t0+by,(p.t1??Infinity)-spMin),p.t1)
 }else if((e.key==='Delete'||e.key==='Backspace')&&p.mode==='studio'&&p.spot)spDelete(p.spot)
});
function bindSpots(){
 new ResizeObserver(spRoom).observe($('bar'));addEventListener('resize',spRoom);
 const field=(id,edge)=>{
  const el=$(id);el.onfocus=()=>{spEdge=edge;el.select()};
  el.onkeydown=e=>{e.stopPropagation();if(e.key==='Enter')el.blur();if(e.key==='Escape'){el.value='';el.blur()}};
  el.onchange=()=>{
   const v=spParse(el.value),p=spPicked();if(v===null||v>dur()){if(el.value)toast('Zeit bitte so eingeben: 1:02,345');el.blur();spShow();return}
   el.blur();
   // A time beyond the other end starts a new selection of the same length.
   const len=p?.t1!=null?p.t1-p.t0:1;
   if(edge){const from=p?p.t0:0;if(v<=from){const t0=Math.max(0,v-len);spSeek(t0);spSelect(t0,v)}else if(p?.t1!=null)spMove(from,v);else spSelect(from,v)}
   else if(!p)spClick(v);
   else if(p.t1!==null&&v>=p.t1){spSeek(v);spSelect(v,v+len)}
   else{spMove(v,p.t1);spSeek(v)}
  };
  el.addEventListener('blur',()=>setTimeout(spShow))
 };
 field('pkA',0);field('pkB',1);
 const here=edge=>()=>{
  const t=spBeat(audio.currentTime),p=spPicked();spEdge=edge;
  if(!p)return edge?spSelect(0,t):spClick(t);
  if(edge){if(t<=p.t0)return toast('Das Ende muss nach dem Anfang liegen.');if(p.t1===null)spSelect(p.t0,t);else spMove(p.t0,t)}
  else if(p.t1!==null&&t>=p.t1)spClick(t);
  else spMove(t,p.t1)
 };
 $('pkAHere').onclick=here(0);$('pkBHere').onclick=here(1);
 $('pkSnap').onchange=e=>{spSnap=e.target.checked};
 $('pkZoom').onclick=spZoom;$('pkOff').onclick=()=>{spClear();if(editMode()==='studio')updateCard()};
 $('pkOut').onclick=()=>$('zOut').onclick();$('pkIn').onclick=()=>$('zIn').onclick()
}
