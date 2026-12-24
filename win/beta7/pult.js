/* Pult-Fenster: a second window with scene buttons, live mixer and scene editor. All logic stays in this
   page, the window only shows it. Scenes themselves are described in pultscenes.js. */
const pultAllow={move:Object.keys(moves),laser:Object.keys(lasers),led:Object.keys(LED)};
const pultChannels={floor:'Boden',ring:'Ring',back:'Rückwand',outer:'Außen',laser:'Laser',wall:'LED-Wand',tubes:'Lichtringe',blind:'Blinder',strobe:'Strobe'};
const pult={win:null,doc:null,ui:{},lib:pultLibrary(readLocal('ms-pult-v1',null),pultAllow),active:null,pend:null,back:'auto',out:{},cueOut:{},cue:null,cueSerial:-1,
 clock:0,free:false,frame:0,render:false,quant:'bar',dim:100,speed:100,size:100,color:-1,edit:null,step:0,lamp:'floor',show:null,held:null,saveTimer:0,taps:0,
 mix:Object.fromEntries(Object.keys(pultChannels).map(k=>[k,{level:100,mute:false,solo:false,flash:false}]))};
const pultFind=id=>pult.lib.find(s=>s.id===id);
const pultOpen=()=>!!pult.win&&!pult.win.closed;

/* --- mixer: works on the lamps themselves, so it also covers the automatic show. Never part of a video. --- */
const pultFlash=k=>!renderMode&&pult.mix[k].flash;
function pultGain(k){
 if(renderMode)return 1;const m=pult.mix[k];if(m.flash)return 1;
 return m.mute||!m.solo&&Object.values(pult.mix).some(x=>x.solo)?0:m.level*.01
}
const pultShutter=(h,v)=>pultFlash(h.type)?1:v*pultGain(h.type);
const pultLaser=l=>pultFlash('laser')&&(!l||l==='off')?'fan':l;
const pultWall=v=>pultFlash('wall')?Math.max(v,GAIN):v*pultGain('wall');
const pultTubes=v=>pultFlash('tubes')?1:v*pultGain('tubes');

/* --- playback --- */
function pultTick(dt,t,I){
 const song=isIdle||playing||renderMode,before=pult.clock;let c=before+dt/I.P;pult.frame=performance.now();
 // Follow the song within its four beats. While the music pauses the desk keeps its own beat.
 if(song){let d=(I.b+I.bp-c)%4;if(d>=2)d-=4;if(d<-2)d+=4;c+=d}
 pult.clock=c;pult.free=!song;pult.period=I.P;
 if(renderMode&&!pult.render&&pult.active)Object.assign(pult.active,{pos:0,serial:-1,hold:null});
 pult.render=renderMode;
 if(pult.pend){
  if(pult.pend.at-c>4)pult.pend.at=Math.ceil(c/4)*4;
  if(c>=pult.pend.at-1e-6){const p=pult.pend;pult.pend=null;pultStart(p.id,c-p.at);return}
 }
 if(pult.active)pult.active.pos=Math.max(0,pult.active.pos+(c-before)*pult.speed*.01)
}
function pultStart(id,late=0){
 const s=pultFind(id);if(!s)return;
 if(!pult.active)pult.back=mode;
 if(isHome()){$('intro').classList.add('hidden');document.body.classList.remove('home')}
 pult.pend=null;pult.active={id,pos:Math.max(0,late),serial:-1,hold:null,travel:0,last:pult.clock};
 if(mode!=='live')setMode('live');else updateModes();
 syncQuick();pultTiles()
}
// The desk or the automatic show took over.
function pultDrop(){if(!pult.active&&!pult.pend)return;pult.active=pult.pend=null;pult.held=null;pultTiles()}
function pultStop(to){
 const m=to||pult.back;pultDrop();setMode(m==='list'&&(isIdle||!cues.length)?'auto':m);syncDesk()
}
function pultFire(id){
 if(pult.active?.id===id&&pult.active.hold===null){pultStop();return}
 if(pult.pend?.id===id){pult.pend=null;pultTiles();return}
 const grid=pult.quant==='bar'?4:pult.quant==='beat'?1:0,c=pult.clock;
 if(!grid){pultStart(id);return}
 // A press just behind the beat still counts for it.
 const down=Math.floor(c/grid)*grid;
 if(c-down<.15)pultStart(id,c-down);else{pult.pend={id,at:down+grid};pultTiles()}
}
function pultGo(){
 const a=pult.active,s=a&&pultFind(a.id);if(!s){pultSay('Starte zuerst eine Szene.');return}
 if(a.hold!==null){a.pos=0;for(let k=0;k<a.hold;k++)a.pos+=s.steps[k].beats;a.hold=null;pultTiles();return}
 const p=pultAt(s,a.pos);if(!p.done)a.pos+=s.steps[p.i].beats-p.at
}
function pultHold(i){
 const a=pult.active;if(!a)return;
 a.hold=i??(a.hold===null?pultAt(pultFind(a.id),a.pos).i:null);a.travel=pult.out.beat||0;a.last=pult.clock;pultTiles()
}
/* The look for this frame, or null when the normal desk is in charge. */
function pultLive(){
 const a=pult.active;if(!a)return null;
 let s=pultFind(a.id),p=s&&pultAt(s,a.pos);
 for(let n=0;s&&p.done&&a.hold===null&&!['loop','hold'].includes(s.after)&&n<8;n++){
  if(s.after==='auto'){pultStop('auto');return null}
  const next=pultFind(s.after);if(!next)break;
  a.id=next.id;a.pos=p.over;a.serial=-1;s=next;p=pultAt(s,a.pos);pultTiles()
 }
 if(!s){pultStop();return null}
 const o=pult.out;
 if(a.hold!==null){
  const i=Math.min(a.hold,s.steps.length-1),l=s.steps[i].look;a.travel+=(pult.clock-a.last)*l.tempo*pult.speed*.01;a.last=pult.clock;
  pultRender(o,s,{i,w:1,move:a.travel,progress:(i+.5)/s.steps.length},pult.period);o.fade=0
 }else{
  pultRender(o,s,p,pult.period);
  if(p.serial!==a.serial&&!p.done&&s.steps[p.i].fx)launchEffect(s.steps[p.i].fx,true);
  a.serial=p.serial
 }
 // Live dials. They never change the stored scene.
 const d=pult.dim*.01;
 if(d!==1){for(const k of pultLamps)o.groups[k].level*=d;o.laserLevel*=d;o.ledLevel*=d;o.tubes*=d;o.blinder*=d}
 if(pult.color>=0)[o.a,o.b]=palettes[pult.color];
 o.tempo*=pult.speed*.01;o.size=pult.size*.01;o.clock=pult.clock;o.free=pult.free;return o
}
/* A scene in the track schedule depends on the song position only. */
function pultCue(c,t,planned){
 const beat=x=>{const i=info(A,x);return i.b+i.bp},now=beat(t),pos=Math.max(0,now-beat(c.t)),f=pultFollow(c.show,pos);
 if(!f)return planned;
 pultRender(pult.cueOut,f.scene,f.p,info(A,t).P);pult.cueOut.clock=now;
 const fresh=pult.cue!==c;
 if((fresh?pos<.5:f.serial!==pult.cueSerial)&&!f.p.done&&f.scene.steps[f.p.i].fx)launchEffect(f.scene.steps[f.p.i].fx,true);
 pult.cue=c;pult.cueSerial=f.serial;return pult.cueOut
}
function pultSchedule(s){
 if(isIdle){pultSay('Lade zuerst einen Track. Dann lässt sich die Szene an der aktuellen Stelle einsetzen.');return}
 const snap=$('snapCue').value,at=audio.currentTime;$('snapCue').value='bar';
 try{placeCue({name:s.name,scene:s.steps[0].look,show:pultPack(s,pultFind)})}finally{$('snapCue').value=snap}
 pultSay('„'+s.name+'“ steht bei '+fmtCue(A.beats[nearestBar(A,at)*4]??at)+' im Ablauf. Ändern: Lichtpult › Szenen.')
}

/* --- library --- */
function pultSave(){
 clearTimeout(pult.saveTimer);pult.saveTimer=setTimeout(pultSaveNow,250)
}
function pultSaveNow(){
 clearTimeout(pult.saveTimer);pult.saveTimer=0;
 try{localStorage.setItem('ms-pult-v1',JSON.stringify(pultStore(pult.lib)));if(pult.ui.saved)pult.ui.saved.textContent='Gespeichert'}
 catch{pultSay('Speichern nicht möglich. Der lokale Speicher ist voll oder gesperrt.')}
}
addEventListener('pagehide',()=>{if(pult.saveTimer)pultSaveNow();if(pultOpen())pult.win.close()});
const pultId=()=>'own-'+Date.now().toString(36)+Math.floor(Math.random()*1296).toString(36);
function pultFreeName(n){const used=new Set(pult.lib.map(s=>s.name));if(!used.has(n))return n;let i=2;while(used.has(n+' '+i))i++;return n+' '+i}
function pultNew(group){
 const look=group==='build'?{m:'converge',led:'tunnel',ring:2}:group==='drop'?{m:'crossfire',led:'shock',laser:'jump',ring:3,wall:60}:{m:'breathe',led:'dunes',z:4,wall:32,tubes:26};
 const s={id:pultId(),group,name:pultFreeName('Neue Szene'),key:'',press:'toggle',after:'loop',loops:1,steps:[pultStep(8,look,group==='drop'?0:2)]};
 pult.lib.push(s);pultSave();pultEdit(s.id)
}
function pultEdit(id){
 if(pult.show===null)pult.show=!playing;
 if(pult.held&&pult.held!==id)pultLetGo();
 pult.edit=id;pult.step=0;pultTiles();pultEditor();if(id)pultPreview()
}
// Shows the chosen step on stage while it is being edited.
function pultPreview(){
 if(!pult.show||!pult.edit)return;
 if(pult.active?.id!==pult.edit)pultStart(pult.edit);
 pult.held=pult.edit;pultHold(pult.step)
}
function pultLetGo(){
 const own=pult.held;pult.held=null;if(own&&pult.active?.id===own&&pult.active.hold!==null)pultStop()
}

/* --- window --- */
function pultWindow(){
 if(pultOpen()){pult.win.focus();window.chrome?.webview?.postMessage('pult');return}
 const w=window.open('about:blank','mainstage-pult','popup,width=1360,height=860');
 if(!w){toast('Das Pult-Fenster konnte nicht geöffnet werden.');return}
 pult.win=w;pult.doc=null;pultBuild();
 // The host may swap the empty page once while it creates the window.
 clearInterval(pult.watch);pult.watch=setInterval(()=>{
  if(!pultOpen()){clearInterval(pult.watch);pultClosed();return}
  pultBuild()
 },200)
}
function pultClosed(){
 for(const m of Object.values(pult.mix))m.flash=false;
 // Without the window nobody could see why a channel stays dark.
 const set=Object.values(pult.mix).some(m=>m.mute||m.solo||m.level<100);
 for(const m of Object.values(pult.mix))Object.assign(m,{level:100,mute:false,solo:false});
 Object.assign(pult,{win:null,doc:null,ui:{},edit:null,dim:100,speed:100,size:100,color:-1});if(pult.held)pultLetGo();
 releaseMini();if(set)toast('Pult-Fenster geschlossen. Der Mixer steht wieder auf 100 %.')
}
let pultStatus=0;
function pultSay(text){
 const el=pult.ui.say;if(!pultOpen()||!el){toast(text);return}
 el.textContent=text;clearTimeout(pultStatus);pultStatus=setTimeout(()=>{if(pult.ui.say===el)el.textContent=''},6000)
}
function pultEl(tag,cls,text){const e=pult.doc.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e}
function pultBtn(parent,text,fn,cls,title){const b=pultEl('button',cls,text);b.type='button';if(title)b.title=title;b.onclick=fn;parent.append(b);return b}
function pultSelect(parent,label,options,value,fn){
 const l=pultEl('label','ctl'),s=pultEl('select');l.append(pultEl('span','',label),s);
 for(const [v,t] of options){const o=pultEl('option','',t);o.value=v;s.append(o)}
 s.value=value;s.onchange=()=>fn(s.value);parent.append(l);return s
}
function pultSlider(parent,label,[min,max,step],value,unit,fn){
 const l=pultEl('label','ctl'),i=pultEl('input'),o=pultEl('output');i.type='range';Object.assign(i,{min,max,step:step||1});i.value=value;
 const show=()=>{o.textContent=String(+i.value).replace('.',',')+unit;i.style.setProperty('--fill',100*(i.value-min)/(max-min)+'%')};
 i.oninput=()=>{show();fn(+i.value)};show();l.append(pultEl('span','',label),i,o);parent.append(l);i.show=show;return i
}
function pultArm(b,text,fn){
 b.onclick=()=>{if(b.dataset.sure){fn();return}const old=b.textContent;b.dataset.sure='1';b.textContent=text;setTimeout(()=>{delete b.dataset.sure;b.textContent=old},3000)}
}
function pultBuild(){
 const w=pult.win;let d;try{d=w.document}catch{return}
 if(!d?.body||d===pult.doc&&d.getElementById('pult'))return;
 pult.doc=d;d.documentElement.lang='de';d.title='Mainstage · Pult-Fenster';d.head.replaceChildren();d.body.replaceChildren();
 const css=pultEl('style');css.textContent=[...document.styleSheets].flatMap(s=>{try{return [...s.cssRules]}catch{return []}}).filter(r=>r.type===5).map(r=>r.cssText).join('\n')+pultCss;
 const title=pultEl('title','','Mainstage · Pult-Fenster');d.head.append(title,css);
 const root=pultEl('div');root.id='pult';d.body.append(root);const ui=pult.ui={tiles:new Map(),ch:{}};
 // Head
 const head=pultEl('header');root.append(head);
 head.append(pultEl('h1','','Pult'));
 const beat=pultEl('div','beat');ui.bpm=pultEl('b','','');ui.dots=[0,1,2,3].map(()=>pultEl('i'));beat.append(ui.bpm,...ui.dots);head.append(beat);
 ui.play=pultBtn(head,'',()=>{if(isIdle)pultSay('Noch kein Track geladen. Die Szenen laufen im Demo-Takt.');else $('play').click()},'','Musik abspielen oder anhalten (Leertaste)');
 const q=pultEl('div','seg');q.setAttribute('role','group');q.setAttribute('aria-label','Szenen starten');q.append(pultEl('span','','Start'));
 ui.quant=[['now','Sofort'],['beat','Schlag'],['bar','Takt']].map(([k,t])=>{const b=pultBtn(q,t,()=>{pult.quant=k;pultHead()},'',k==='now'?'Szene startet sofort':'Szene startet auf dem nächsten '+t);b.dataset.q=k;return b});head.append(q);
 ui.hold=pultBtn(head,'Halten',()=>pult.active?pultHold():pultSay('Starte zuerst eine Szene.'),'','Aktuellen Schritt halten');
 pultBtn(head,'Weiter',pultGo,'','Nächster Schritt (Enter)');
 ui.now=pultEl('div','now');ui.now.setAttribute('role','status');ui.nowName=pultEl('b');ui.say=pultEl('span');ui.now.append(ui.nowName,ui.say);head.append(ui.now);
 ui.auto=pultBtn(head,'Automatik',()=>pultStop('auto'),'auto','Szene beenden, das Licht folgt wieder der Musik');
 const m=pultEl('label','master'),mi=pultEl('input');mi.type='range';mi.min=0;mi.max=100;mi.setAttribute('aria-label','Gesamthelligkeit');mi.oninput=()=>{$('master').value=mi.value;$('master').dispatchEvent(new Event('input'))};
 ui.master=mi;ui.masterOut=pultEl('output');m.append(pultEl('span','','Master'),mi,ui.masterOut);head.append(m);
 ui.dark=pultBtn(head,'Alles aus',()=>$('blackout').click(),'dark','Alle Lichter aus oder an (B)');
 // Scenes, editor
 const mid=pultEl('main');root.append(mid);ui.cols=pultEl('section','cols');ui.editor=pultEl('aside','editor');mid.append(ui.cols,ui.editor);
 // Live row
 const foot=pultEl('footer');root.append(foot);
 const live=pultEl('section','live');live.append(pultEl('h2','','Szene live'));foot.append(live);
 ui.dials=[pultSlider(live,'Dimmer',[0,100],pult.dim,' %',v=>pult.dim=v),pultSlider(live,'Tempo',[25,200,25],pult.speed,' %',v=>pult.speed=v),pultSlider(live,'Bewegung',[0,150,5],pult.size,' %',v=>pult.size=v)];
 const pal=pultEl('div','pal');live.append(pal);
 ui.pal=[-1,...palettes.keys()].map(i=>{const b=pultBtn(pal,i<0?'Szene':'',()=>{pult.color=i;pultHead()},'',i<0?'Farben aus der Szene':'Farbpaar '+(i+1));if(i>=0){b.style.background='linear-gradient(115deg,'+palettes[i][0]+' 49%,'+palettes[i][1]+' 51%)';b.setAttribute('aria-label','Farbpaar '+(i+1))}return b});
 pultBtn(live,'Zurücksetzen',()=>{pult.dim=pult.speed=pult.size=100;pult.color=-1;ui.dials.forEach(x=>{x.value=100;x.show()});pultHead()},'quiet');
 const mix=pultEl('section','mix');mix.append(pultEl('h2','','Mixer'));foot.append(mix);const strip=pultEl('div','strip');mix.append(strip);
 for(const [k,name] of Object.entries(pultChannels)){
  const c=pult.mix[k],box=pultEl('div','ch'),f=pultEl('input'),o=pultEl('output'),u=ui.ch[k]={};f.type='range';f.min=0;f.max=100;f.value=c.level;f.setAttribute('aria-label',name);f.setAttribute('orient','vertical');
  f.oninput=()=>{c.level=+f.value;o.textContent=f.value};o.textContent=f.value;f.ondblclick=()=>{f.value=100;f.oninput()};
  box.append(pultEl('span','',name),f,o);const row=pultEl('div');box.append(row);
  u.flash=pultBtn(row,'Flash',null,'flash',name+' voll, solange gedrückt');pultPush(u.flash,()=>{c.flash=true;pultHead()},()=>{c.flash=false;pultHead()});
  u.solo=pultBtn(row,'Solo',()=>{c.solo=!c.solo;pultHead()},'','Nur '+name);u.mute=pultBtn(row,'Aus',()=>{c.mute=!c.mute;pultHead()},'',name+' aus');strip.append(box)
 }
 const fx=pultEl('section','fx');fx.append(pultEl('h2','','Effekte'));foot.append(fx);const pads=pultEl('div','pads');fx.append(pads);
 ui.fx=Object.entries(effectNames).map(([id,name])=>{const b=pultBtn(pads,name,()=>{
   if(dark||!master||blocked(id))pultSay(dark?'Das Licht ist aus.':!master?'Der Master steht auf 0.':'„'+name+'“ ist in den Einstellungen ausgeschaltet.');else launchEffect(id)});b.dataset.id=id;return b});
 d.addEventListener('keydown',pultKey);d.addEventListener('keyup',pultKeyUp);w.addEventListener('blur',pultRelease);
 pultTiles();pultEditor();pultHead();
 const frame=()=>{if(pult.doc!==d||w.closed)return;w.requestAnimationFrame(frame);pultFrame()};w.requestAnimationFrame(frame)
}
// Press and hold with pointer or keyboard.
function pultPush(b,down,up){
 let on=false;const end=()=>{if(on){on=false;up()}};
 b.onpointerdown=e=>{if(e.button)return;try{b.setPointerCapture(e.pointerId)}catch{}on=true;down()};b.onpointerup=b.onpointercancel=b.onlostpointercapture=end;
 b.onkeydown=e=>{if((e.key===' '||e.key==='Enter')&&!e.repeat){on=true;down()}if(e.key===' '||e.key==='Enter'){e.preventDefault();e.stopPropagation()}};b.onkeyup=end;b.onblur=end;b.oncontextmenu=e=>e.preventDefault()
}
let pultHeldKey=null;
const pultRelease=()=>{
 const h=pultHeldKey;pultHeldKey=null;if(h&&(pult.active?.id===h.id||pult.pend?.id===h.id)){if(pult.active)pultStop();else pultDrop()}
 for(const m of Object.values(pult.mix))m.flash=false;pultHead()
};
function pultKey(e){
 if(e.key==='F5'||e.ctrlKey&&e.key.toLowerCase()==='r'){e.preventDefault();return}
 if(renderMode||recMode||e.ctrlKey||e.metaKey||e.altKey||/SELECT|TEXTAREA/.test(e.target.tagName)||e.target.type==='text')return;
 const k=e.key.toLowerCase();
 if(e.repeat){if(k===' ')e.preventDefault();return}
 if((k===' '||k==='enter')&&e.target.tagName==='BUTTON'&&e.target.matches(':focus-visible'))return;
 if(k===' '){e.preventDefault();pult.ui.play.click()}
 else if(k==='enter'){e.preventDefault();pultGo()}
 else if(k==='b')pult.ui.dark.click();
 else{const s=pult.lib.find(s=>s.key===k);if(!s)return;e.preventDefault();if(s.press==='hold'){pultHeldKey={k,id:s.id};pultStart(s.id)}else pultFire(s.id)}
}
function pultKeyUp(e){if(pultHeldKey?.k===e.key.toLowerCase())pultRelease()}

/* --- drawing --- */
const pultPress=(b,on)=>b.setAttribute('aria-pressed',String(!!on));
function pultHead(){
 const u=pult.ui;if(!u.quant)return;
 for(const b of u.quant)pultPress(b,b.dataset.q===pult.quant);
 u.pal.forEach((b,i)=>pultPress(b,i-1===pult.color));
 for(const k in u.ch)for(const n of ['flash','solo','mute'])pultPress(u.ch[k][n],pult.mix[k][n])
}
function pultStrip(s){
 const bar=pultEl('div','steps');
 for(const x of s.steps){const i=pultEl('i'),lit=Math.max(...pultLamps.map(k=>x.look.groups[k].level),x.look.ledLevel);i.style.flexGrow=Math.sqrt(x.beats);i.style.background=lit?'linear-gradient(90deg,'+x.look.a+','+x.look.b+')':'#000';bar.append(i)}
 return bar
}
function pultTiles(){
 const u=pult.ui;if(!u.cols||!pultOpen())return;
 const top=u.cols.scrollTop;u.cols.replaceChildren();u.tiles.clear();
 for(const [g,name,color] of pultGroups){
  const col=pultEl('div','col');col.style.setProperty('--g',color);const h=pultEl('h2','',name);col.append(h);u.cols.append(col);
  for(const s of pult.lib.filter(s=>s.group===g)){
   const t=pultEl('div','tile'),b=pultEl('button','fire'),n=pultEl('span','name',s.name),bar=pultStrip(s),run=pultEl('em');b.type='button';
   t.classList.toggle('on',pult.active?.id===s.id);t.classList.toggle('wait',pult.pend?.id===s.id);t.classList.toggle('sel',pult.edit===s.id);pultPress(b,pult.active?.id===s.id);
   b.append(n);bar.append(run);b.append(bar);if(s.key)b.append(pultEl('kbd','',s.key.toUpperCase()));
   if(s.press==='hold')pultPush(b,()=>pultStart(s.id),()=>{if(pult.active?.id===s.id)pultStop()});else b.onclick=()=>pultFire(s.id);
   b.title=s.press==='hold'?'Läuft, solange du drückst':'Starten oder beenden';t.append(b);
   const e=pultBtn(t,'✎',()=>{if(pult.edit===s.id){pultLetGo();pultEdit(null)}else pultEdit(s.id)},'pen','„'+s.name+'“ bearbeiten');e.setAttribute('aria-label',e.title);
   col.append(t);u.tiles.set(s.id,{run,t})
  }
  pultBtn(col,'+ Szene',()=>pultNew(g),'add','Neue Szene in „'+name+'“')
 }
 u.cols.scrollTop=top
}
function pultFrame(){
 const u=pult.ui;if(!u.bpm)return;
 // The stage window may be covered and stand still. The desk then keeps itself going.
 const now=performance.now();
 if(now-pult.frame>300&&!renderMode){const t=songTime();pultTick(Math.min(1,(now-pult.frame)/1000),t,info(A,t));if(pult.active)pultLive()}
 const bpm=Math.round(60/(pult.period||.5))+' BPM';if(u.bpm.textContent!==bpm)u.bpm.textContent=bpm;
 const q=((Math.floor(pult.clock)%4)+4)%4;u.dots.forEach((d,i)=>d.classList.toggle('on',i===q));
 const play=isIdle?'Demo-Takt':playing?'Pause':'Musik ab';if(u.play.textContent!==play)u.play.textContent=play;
 const a=pult.active,s=a&&pultFind(a.id),p=s&&pultAt(s,a.pos),i=a?.hold??p?.i;
 const label=dark?'Licht aus':s?s.name+' · Schritt '+(i+1)+'/'+s.steps.length+(a.hold!==null?' · gehalten':''):pult.pend?'Startet gleich …':mode==='auto'?'Automatik':mode==='list'?'Ablauf':'Lichtpult';
 if(u.nowName.textContent!==label)u.nowName.textContent=label;
 pultPress(u.auto,mode==='auto');pultPress(u.dark,dark);u.dark.textContent=dark?'Licht an':'Alles aus';pultPress(u.hold,!!a&&a.hold!==null);
 if(u.master.value!==$('master').value||!u.masterOut.textContent){u.master.value=$('master').value;u.masterOut.textContent=u.master.value+' %';u.master.style.setProperty('--fill',u.master.value+'%')}
 for(const b of u.fx)b.classList.toggle('off',blocked(b.dataset.id));
 if(!s)return;
 // Place in the coloured strip: its parts are as wide as the root of their length.
 const run=u.tiles.get(s.id)?.run;if(!run)return;let sum=0,x=0;
 s.steps.forEach((q,k)=>{const n=Math.sqrt(q.beats);sum+=n;if(k<i)x+=n;else if(k===i)x+=n*(a.hold!==null?.5:p.done?1:p.at/q.beats)});run.style.left=100*x/sum+'%';
 if(pult.edit===s.id&&u.stepRow)[...u.stepRow.children].forEach((b,k)=>b.classList.toggle('run',k===i))
}

/* --- editor --- */
const pultLen=b=>b<1?(b===.25?'¼':'½')+' Schlag':b%4===0?b/4+(b===4?' Takt':' Takte'):String(b).replace('.',',')+(b===1?' Schlag':' Schläge');
function pultEditor(){
 const u=pult.ui,box=u.editor;if(!box||!pultOpen())return;
 const top=box.scrollTop,open=new Set([...box.querySelectorAll('details[open]')].map(d=>d.dataset.k));box.replaceChildren();u.stepRow=null;
 const s=pult.edit&&pultFind(pult.edit);box.classList.toggle('empty',!s);
 if(!s){pult.edit=null;box.append(pultEl('h2','','Szene bearbeiten'),pultEl('p','','Mit ✎ öffnest du eine Szene. „+ Szene“ legt eine neue an. Änderungen werden automatisch gespeichert.'));return}
 pult.step=clamp(pult.step,0,s.steps.length-1);const x=s.steps[pult.step],l=x.look,factory=pultFactory.find(f=>f.id===s.id);
 const changed=redraw=>{u.saved.textContent='…';pultSave();if(redraw){pultTiles();pultEditor()}};
 const line=pultEl('div','row');const name=pultEl('input');name.type='text';name.maxLength=28;name.value=s.name;name.setAttribute('aria-label','Name der Szene');
 name.onchange=()=>{s.name=name.value.trim()||s.name;changed(true)};name.onkeydown=e=>{if(e.key==='Enter')name.blur()};
 line.append(name);u.saved=pultEl('small');line.append(u.saved);pultBtn(line,'✕',()=>{pultLetGo();pultEdit(null)},'pen','Bearbeiten schließen').setAttribute('aria-label','Bearbeiten schließen');box.append(line);
 const act=pultEl('div','row wrap');box.append(act);
 pultBtn(act,'+ In den Ablauf',()=>pultSchedule(s),'accent','Szene an der aktuellen Stelle des Tracks einsetzen');
 pultBtn(act,'Kopie',()=>{const c={...pultCopy(s),id:pultId(),name:pultFreeName((s.name+' Kopie').slice(0,25)),key:''};pult.lib.splice(pult.lib.indexOf(s)+1,0,c);pultSave();pultEdit(c.id)});
 const same=factory&&JSON.stringify(factory)===JSON.stringify(s);
 if(factory&&!same)pultArm(pultBtn(act,'Original',null,'','Mitgelieferte Fassung wiederherstellen'),'Zurücksetzen?',()=>{pult.lib[pult.lib.indexOf(s)]=pultCopy(factory);changed();pultEdit(s.id)});
 pultArm(pultBtn(act,'Löschen'),'Wirklich?',()=>{pultLetGo();if(pult.active?.id===s.id||pult.pend?.id===s.id)pultStop();pult.lib.splice(pult.lib.indexOf(s),1);pultSaveNow();pultEdit(null)});
 if(pultFactory.some(f=>!pultFind(f.id)))pultBtn(act,'Gelöschte zurückholen',()=>{for(const f of pultFactory)if(!pultFind(f.id))pult.lib.push(pultCopy(f));changed(true)},'quiet','Alle gelöschten mitgelieferten Szenen wieder anzeigen');
 const part=(key,title,first)=>{const d=pultEl('details'),h=pultEl('summary','',title);d.dataset.k=key;d.open=box.dataset.ready?open.has(key):!!first;d.append(h);box.append(d);return d};
 // Scene
 const set=part('set','Start und Ende');
 pultSelect(set,'Rubrik',pultGroups.map(g=>[g[0],g[1]]),s.group,v=>{s.group=v;changed(true)});
 pultSelect(set,'Taste',[['','Keine'],...'1234567890acdefghijklmnopqrstuvwxyz'.split('').map(k=>[k,k.toUpperCase()])],s.key,v=>{for(const o of pult.lib)if(v&&o.key===v)o.key='';s.key=v;changed(true)});
 pultSelect(set,'Auslösen',[['toggle','Antippen: an und aus'],['hold','Nur solange gedrückt']],s.press,v=>{s.press=v;changed(true)});
 pultSelect(set,'Danach',[['loop','Endlos wiederholen'],['hold','Letzten Schritt halten'],['auto','Automatik übernimmt'],...pult.lib.filter(o=>o!==s).map(o=>[o.id,'→ '+o.name])],['loop','hold','auto'].includes(s.after)||pultFind(s.after)?s.after:'hold',v=>{s.after=v;changed(true)});
 if(s.after!=='loop')pultSlider(set,'Durchläufe',[1,16],s.loops,'×',v=>{s.loops=v;changed()});
 // Steps
 const sec=part('steps','Schritte · '+pultLen(pultLength(s)),true),row=u.stepRow=pultEl('div','stepRow');sec.append(row);
 s.steps.forEach((q,i)=>{const b=pultBtn(row,'',()=>{pult.step=i;pultEditor();pultPreview()},'','Schritt '+(i+1));b.append(pultEl('b','',i+1),pultEl('span','',pultLen(q.beats)));b.style.setProperty('--a',q.look.a);b.style.setProperty('--b',q.look.b);pultPress(b,i===pult.step)});
 const tools=pultEl('div','row wrap');sec.append(tools);
 const add=pultBtn(tools,'+ Schritt',()=>{s.steps.splice(++pult.step,0,pultCopy(x));changed(true);pultPreview()},'','Schritt kopieren und dahinter einfügen');add.disabled=s.steps.length>=32;
 const move=(to,t,label)=>{const b=pultBtn(tools,t,()=>{s.steps.splice(pult.step,1);s.steps.splice(to,0,x);pult.step=to;changed(true);pultPreview()},'',label);b.setAttribute('aria-label',label);b.disabled=to<0||to>=s.steps.length};
 move(pult.step-1,'←','Schritt nach vorn');move(pult.step+1,'→','Schritt nach hinten');
 pultBtn(tools,'Entfernen',()=>{s.steps.splice(pult.step,1);changed(true);pultPreview()}).disabled=s.steps.length<2;
 pultBtn(tools,'Vom Lichtpult',()=>{x.look=pultCheckLook(current,pultAllow);changed(true)},'','Das zuletzt im Lichtpult eingestellte Lichtbild in diesen Schritt übernehmen');
 const pv=pultEl('label','check'),pi=pultEl('input');pi.type='checkbox';pi.checked=!!pult.show;pi.onchange=()=>{pult.show=pi.checked;if(pult.show)pultPreview();else pultLetGo()};pv.append(pi,'Schritt beim Bearbeiten auf der Bühne zeigen');sec.append(pv);
 const lens=[...new Set([...pultBeats,x.beats])].sort((a,b)=>a-b);
 pultSelect(sec,'Länge',lens.map(b=>[b,pultLen(b)]),x.beats,v=>{x.beats=+v;x.fade=Math.min(x.fade,x.beats);changed(true)});
 pultSelect(sec,'Überblenden',[...new Set([0,.5,1,2,4,8,16,32,x.fade])].filter(b=>b<=x.beats).sort((a,b)=>a-b).map(b=>[b,b?pultLen(b):'Harter Wechsel']),x.fade,v=>{x.fade=+v;changed()});
 pultSelect(sec,'Effekt',[['','Keiner'],...Object.entries(effectNames)],x.fx,v=>{x.fx=v;changed()});
 // Look of the chosen step
 const n=' · Schritt '+(pult.step+1),color=part('color','Farben und Tempo'+n,true),two=pultEl('div','row');color.append(two);
 for(const k of ['a','b']){const c=pultEl('label','swatch',k==='a'?'Farbe A':'Farbe B'),i=pultEl('input');i.type='color';i.value=l[k];i.oninput=()=>{l[k]=i.value;changed()};i.onchange=()=>changed(true);c.append(i);two.append(c)}
 const pal=pultEl('div','pal');color.append(pal);palettes.forEach(([a,b],i)=>{const c=pultBtn(pal,'',()=>{l.a=a;l.b=b;changed(true)},'','Farbpaar '+(i+1));c.setAttribute('aria-label',c.title);c.style.background='linear-gradient(115deg,'+a+' 49%,'+b+' 51%)'});
 pultSelect(color,'Tempo',Object.entries({'0.25':'¼ Tempo','0.5':'½ Tempo','1':'Im Takt','2':'Doppelt','4':'Vierfach'}).sort((a,b)=>a[0]-b[0]),l.tempo,v=>{l.tempo=v;changed()});
 pultSlider(color,'Bass-Puls',[0,100],l.pulse,' %',v=>{l.pulse=v;changed()});
 const spots=part('spots','Scheinwerfer'+n,true),tabs=pultEl('div','seg full');spots.append(tabs);
 for(const k of pultLamps)pultPress(pultBtn(tabs,GROUPS[k],()=>{pult.lamp=k;pultEditor()}),k===pult.lamp);
 const g=l.groups[pult.lamp],lamp=(k,label,range,unit)=>pultSlider(spots,label,range,g[k],unit,v=>{g[k]=v;changed()});
 lamp('level','Helligkeit',[0,100],' %');
 pultSelect(spots,'Bewegung',Object.entries(moves),g.move,v=>{g.move=v;changed()});
 pultSelect(spots,'Farbe',Object.entries({a:'Farbe A',b:'Farbe B',ab:'A / B abwechselnd',white:'Warmweiß',chase:'Farbwechsel im Takt'}),g.color,v=>{g.color=v;changed()});
 lamp('zoom','Kegelbreite',[1,8,.1],'°');lamp('gobo','Muster (Gobo)',[0,100],' %');lamp('pan','Links / rechts',[-120,120],'°');lamp('tilt','Hoch / runter',[-75,75],'°');
 pultBtn(spots,'Für alle Gruppen übernehmen',()=>{for(const k of pultLamps)l.groups[k]=pultCopy(g);changed(true)},'quiet');
 const val=(d,k,label,range,unit)=>pultSlider(d,label,range,l[k],unit,v=>{l[k]=v;changed()}),pick=(d,k,label,o)=>pultSelect(d,label,Object.entries(o),l[k],v=>{l[k]=v;changed()});
 const la=part('laser','Laser'+n);pick(la,'laser','Muster',lasers);pick(la,'laserColor','Farbe',{a:'Farbe A',b:'Farbe B',ab:'A und B',white:'Weiß',green:'Grün'});val(la,'laserLevel','Intensität',[0,100],' %');val(la,'spread','Fächerbreite',[10,160],' %');
 const wall=part('wall','LED-Wand und Lichtringe'+n);pick(wall,'led','Motiv',Object.fromEntries(Object.keys(LED).map((k,i)=>[k,wallNames[i]])));val(wall,'ledLevel','LED-Wand',[0,100],' %');pick(wall,'text','Name',{off:'Aus',on:'Ein',beat:'Pulsierend'});pick(wall,'ring','Lichtringe',{0:'Atmen',1:'Lauflicht',2:'Füllstand',3:'Kick / Snare',4:'Segmente'});val(wall,'tubes','Ringlicht',[0,100],' %');
 const air=part('air','Nebel und Blitzlicht'+n);val(air,'haze','Dunst',[0,180],' %');val(air,'mist','Bodennebel',[0,160],' %');val(air,'blinder','Blinder',[0,100],' %');pick(air,'strobe','Stroboskop',{off:'Aus',beat:'Pro Schlag',snare:'Snare',4:'4 Hz',8:'8 Hz',12:'12 Hz'});
 air.append(pultEl('p','','Stroboskop und schnelle Muster können stark flackern.'));
 box.dataset.ready='1';box.scrollTop=top
}
function bindPult(){for(const id of ['pultHome','pultBar','pultDesk'])$(id).onclick=pultWindow}
