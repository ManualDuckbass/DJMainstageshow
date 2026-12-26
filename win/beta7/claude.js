/* ---------- show planned by Claude ----------
   The app listens to the track itself and sends what it heard as text (title, tempo, parts, loudness per bar, never the
   music). Claude answers with a plan: for every part of the show plan colours, leading lamps, figure, riff and wall, for
   every drop the camera ride and the system of the laser row. The plan lies in project.ai, on the times of the parts, and
   takes the place of the drawn suggestion. Everything the program does by itself stays: hits on the measured kicks,
   entrance of the drops, limits for flashes, build-ups, stage. Own changes (project.edits, project.spots) lie on top.
   Without project.ai nothing changes. */
const clConfig={
 model:'claude-opus-5-6',effort:'medium',tokens:64000,
 price:[4,20],      // dollars per million tokens, in and out (platform.claude.com, 2026-12-26)
 parts:400,         // more parts than this do not fit into one answer
 light:.3,          // darkest colour that still reads as a beam
 level:{drop:[78,100],other:[40,96]}
};
const clAir=['off','slow','ribbon','sheet','fan','sweep'];
const clFx={none:'nothing',fire:'flame jets, the strongest hit',spark:'fountains of cold sparks, festive',co2:'white CO2 jets, short and dry',conf:'confetti, once per song at most',chase:'flames running along the edge of the stage'};
const clWalls={silk:'flowing silk',aurora:'northern lights',bars:'bars',tunnel:'tunnel',kaleido:'kaleidoscope',shock:'shock waves',chevron:'arrows',horizon:'horizon',beams:'beams',strikes:'lightning strokes',warp:'star warp',moire:'moire lines',hexa:'hexagons',blobs:'soft blobs',spiral:'spiral',rays:'rays',dunes:'dunes'};
const clKeep='keep';
const clHex=x=>typeof x==='string'&&/^#[0-9a-f]{6}$/i.test(x)?x.toLowerCase():null;
const clText=(x,n)=>typeof x==='string'?x.replace(/\s+/g,' ').trim().slice(0,n):'';
// A beam in black or dark brown cannot be seen. The hue stays.
function clColour(x){
 const hex=clHex(x);if(!hex)return null;
 const [h,s,l]=liHsl(hex);return l<clConfig.light?liHex(h,s,clConfig.light):hex
}

/* ---------- what is sent ---------- */
const clDigits=(list,top=1)=>list.map(v=>Math.max(0,Math.min(9,Math.round(9*v/top)))).join('');
const clClock=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
// Which riffs this part can play. Null = no beat, no riff.
function clRiffs(c){
 const sys=c.direction?.sys;if(!sys)return null;
 const drop=c.s.lab==='drop',m=sys.hits,table=m.half?dpHalf:dpRiffs;
 return Object.keys(table).filter(id=>dpCan(id,table[id],m,drop))
}
function clSong(a,genre,name,wish){
 const bars=a.context.bars,used=new Map(),lines=[];
 const drops=a.phrases.filter(c=>c.s.lab==='drop'&&!c.step);
 for(const c of a.phrases){
  const b=bars.slice(c.i,c.end),d=c.direction,ear=d?.sys?.ear,riffs=clRiffs(c),from=c.i-c.s.b0,n=drops.findIndex(x=>x.s===c.s);
  const key=riffs?.join(' ');if(key&&!used.has(key))used.set(key,'R'+(used.size+1));
  const heard=ear?[...new Set(ear.news.slice(from,from+c.end-c.i).filter(Boolean))]:[],notes=[];
  if(c.s.lab==='drop')notes.push('drop '+n+(c.step?'':' starts here'));
  if(d?.sys?.hits.half)notes.push(d.sys.hits.straight?'straight beat':'half-time');
  if(d?.motif)notes.push('motif '+d.motif);
  if(heard.length)notes.push('new: '+heard.join(', '));
  if(ear?.fills.slice(from,from+c.end-c.i).some(x=>x>=0))notes.push('kick fill');
  if(c.stage?.carry)notes.push('blend of two songs');
  lines.push(['#'+c.idx,'bars '+(c.i+1)+'-'+c.end,clClock(c.t),c.s.lab,'low '+clDigits(b.map(x=>x.lo)),'mid '+clDigits(b.map(x=>x.mid)),'high '+clDigits(b.map(x=>x.hi)),
   'kicks '+clDigits(b.map(x=>x.kick),9),'tension '+clDigits(b.map(x=>x.tension)),'riffs '+(key?used.get(key):'none'),...notes].join(' | '))
 }
 return ['Title of the file: '+clText(name,200),'Genre chosen by the user: '+(genre==='trap'?'Trap/Dubstep':genre),
  'Tempo: '+a.bpm.toFixed(1)+' BPM, key '+keyName(a.key)+', length '+clClock(a.dur)+', '+a.nbar+' bars',
  wish?'Wish of the user: '+clText(wish,500):'','',
  'Riffs that fit the instruments of a part:',...[...used].map(([list,id])=>id+': '+list),'',
  'Parts:',...lines,'',
  'Drops: '+drops.map((c,n)=>n+' at '+clClock(c.t)+(a.drops.find(x=>x.bar===c.i)?.bridge?.up?.calm!=null?' (short breath before the first kick)':'')).join(', ')].join('\n')
}
// The vocabulary comes from the tables of the engine, so a new figure or ride is known here at once.
function clSystem(genre){
 const list=(o,name=x=>x.name)=>Object.entries(o).map(([id,x])=>'- '+id+': '+name(x)).join('\n'),dub=genre==='trap';
 return `You are the lighting designer of Mainstage, a program that plays a light show on a virtual festival stage to a DJ track. The program has listened to the track and hands you its analysis. You design the show: which picture each part gets and how the parts build on one another. You cannot hear the track. If you know the song from its title, use what you know about its mood, otherwise rely on the numbers.

What a great show looks like
- It has one idea that fits this song, a small set of colours and a line from the first bar to the last. Quiet parts are dark and simple, so the drops can be big. The strongest drop gets the strongest picture.
- Every drop has its own face: another figure, another riff, another wall. Parts of the same motif resemble one another.
- Inside a drop a picture stands for 8 bars or longer and then changes in one thing, on the bar where the music brings something new. Constant change looks random and tires the eye.
- One strong colour plus white or a neighbouring hue reads better than two loud colours. The build-up already wears the colours of its drop. Changing the main colour is a big step, so it belongs to the start of a drop or of a new song part.
- Contrast carries the show: many lamps after few, wide after narrow, moving after still.

What the program does by itself, so you do not plan it
- Every flash sits on the measured kicks, snares and claps, and the number of flashes per second is limited.
- Build-ups have their own choreography (walls fill up, beams meet, a calm breath, one strong hit on the first kick). In parts of the type build only your colours and the wall image are used.
- Lasers of the drops follow the figure.${dub?' In this genre all lasers stay dark outside the drops.':''}

The analysis
- One line per part. low, mid, high, kicks and tension have one digit per bar, 0 = nothing, 9 = maximum.
- Types: intro, groove, vocal, break, build, drop, outro.

Fields for each part
- n: number of the part. Answer every part once, in order.
- a, b: the two colours as #rrggbb, bright enough for a beam of light. a leads. White is #ffffff.
- level: brightness of the lamps in percent, 40 to 100. Drops use 78 to 100.
- lead: the group of lamps in front of the others. back = rear wall, floor = floor, ring = the big ring, outer = the outer towers, all = the whole rig (only for the one or two biggest moments).
- move: how the lamps move outside of the riffs.
${list(liFamilies)}
- timing: how their light runs outside of the riffs.
${list(liTimings)}
- wall: image on the LED walls.
${list(clWalls,x=>x)}
- air: lasers in the air outside of the drops: off, slow, ribbon, sheet, fan, sweep. Drops ignore it.
- fig: the figure that heads and lasers build in parts with a beat, or keep = the picture of the part before goes on.
${list(dpFigures)}
- riff: which instrument lights which lamps, or keep. Use only riffs that the part offers. Parts with "riffs none" get keep.
${list({...dpRiffs,...dpHalf})}
- fx: effect on the first beat of a drop part, otherwise none. Rare effects are strong, at least four parts apart.
${list(clFx,x=>x)}
- why: one short sentence in German for the user, what is seen here and why it fits the music. Speak of light, not of field names.

Fields for each drop
- n: number of the drop.
- ride: the camera ride into the drop. Use another one for every drop and change between the groups.
${list(entryRides,x=>x.name+' ('+x.group+(x.calm?', suits a breath before the drop':'')+')')}
- side: left or right, the side the ride comes from.
${dub?`- motion: the one movement of the laser row behind the desk for the whole drop.
${list(dpMoves)}
- gate: how its beams go on and off.
${list(dpGates)}
- cut: the rhythm of light and dark of the row. schnitt exists only in half-time drops.
${list(dpShows.half)}
Every drop gets another combination.`:'- motion, gate, cut: none in this genre.'}

idea: the concept of the show in two or three German sentences, written for the user, without field names and ids.`
}
function clSchema(genre){
 const one=list=>({type:'string',enum:list}),int={type:'integer'},text={type:'string'},hex={type:'string',pattern:'^#[0-9a-fA-F]{6}$'},ids=Object.keys;
 const object=properties=>({type:'object',properties,required:ids(properties),additionalProperties:false});
 const row=o=>one(genre==='trap'?ids(o):['none']);
 return object({
  idea:text,
  drops:{type:'array',items:object({n:int,ride:one(ids(entryRides)),side:one(['left','right']),motion:row(dpMoves),gate:row(dpGates),cut:row(dpShows.half)})},
  parts:{type:'array',items:object({n:int,a:hex,b:hex,level:int,lead:one(ids(liLeads)),move:one(ids(liFamilies)),timing:one(ids(liTimings)),wall:one(ids(clWalls)),air:one(clAir),
   fig:one([clKeep,...ids(dpFigures)]),riff:one([clKeep,...ids(dpRiffs),...ids(dpHalf)]),fx:one(ids(clFx)),why:text})}
 })
}
const clRequest=(a,genre,name,wish)=>({
 model:clConfig.model,max_tokens:clConfig.tokens,betas:['server-side-fallback-2026-07-01'],fallbacks:'default',
 output_config:{effort:clConfig.effort,format:{type:'json_schema',schema:clSchema(genre)}},
 system:clSystem(genre),messages:[{role:'user',content:clSong(a,genre,name,wish)}]
});

/* ---------- what comes back ---------- */
// Only known values pass, whether they come from the answer or from a show file of somebody else.
const clHas=(o,id)=>typeof id==='string'&&Object.hasOwn(o,id);
function clCleanPart(p){
 const out={},pick=(k,ok)=>{if(ok)out[k]=p[k]};
 const a=clColour(p.a),b=clColour(p.b);if(a&&b){out.a=a;out.b=b}
 if(Number.isFinite(p.level))out.level=Math.round(clamp(p.level,40,100));
 pick('lead',clHas(liLeads,p.lead));pick('move',clHas(liFamilies,p.move));pick('timing',clHas(liTimings,p.timing));pick('wall',clHas(clWalls,p.wall));
 pick('air',clAir.includes(p.air));pick('fig',clHas(dpFigures,p.fig));pick('riff',clHas(dpAll,p.riff));
 if(clHas(clFx,p.fx))out.fx=p.fx;
 const why=clText(p.why,240);if(why)out.why=why;return out
}
function clCleanDrop(d){
 const out={};if(clHas(entryRides,d.ride))out.ride=d.ride;
 out.side=d.side==='left'?-1:d.side==='right'?1:d.side===-1||d.side===1?d.side:1;
 if(clHas(dpMoves,d.motion))out.motion=d.motion;if(clHas(dpGates,d.gate))out.gate=d.gate;if(clHas(dpShows.half,d.cut))out.cut=d.cut;return out
}
function clClean(ai,genres){
 if(!ai||typeof ai!=='object'||ai.v!==1||!genres.includes(ai.genre)||!ai.parts||typeof ai.parts!=='object')return null;
 const each=(o,f)=>Object.fromEntries(Object.entries(o&&typeof o==='object'?o:{}).filter(([k,x])=>/^\d{1,9}$/.test(k)&&x&&typeof x==='object').map(([k,x])=>[k,f(x)]));
 return {v:1,genre:ai.genre,idea:clText(ai.idea,900),wish:clText(ai.wish,500),cost:Number.isFinite(ai.cost)?ai.cost:0,date:Number.isFinite(ai.date)?ai.date:0,off:ai.off===true,
  parts:each(ai.parts,clCleanPart),drops:each(ai.drops,clCleanDrop)}
}
// The answer counts parts, the stored plan hangs on their times like the changes by hand.
function clRead(raw,a,genre,wish){
 const parts={},drops={},openings=a.phrases.filter(c=>c.s.lab==='drop'&&!c.step);
 for(const p of Array.isArray(raw?.parts)?raw.parts:[]){const c=a.phrases[p?.n];if(c&&!parts[c.mark])parts[c.mark]=p}
 // Two drops of a song never share their ride. A ride that comes back is left to the program.
 const rides=new Set();
 for(const d of Array.isArray(raw?.drops)?raw.drops:[]){
  const c=openings[d?.n];if(!c||drops[c.mark])continue;
  drops[c.mark]=rides.has(d.ride)?{...d,ride:null}:d;rides.add(d.ride)
 }
 if(Object.keys(parts).length<.8*a.phrases.length)throw Error('Der Showplan von Claude war unvollständig. Bitte noch einmal versuchen.');
 return clClean({v:1,genre,idea:raw.idea,wish,date:Date.now(),parts,drops},[genre])
}
const clCost=u=>((u.input_tokens||0)+(u.cache_creation_input_tokens||0)*1.25+(u.cache_read_input_tokens||0)*.05)*clConfig.price[0]/1e6+(u.output_tokens||0)*clConfig.price[1]/1e6;

/* ---------- into the plan ---------- */
const clActive=(p,genre)=>!!p?.ai&&!p.ai.off&&p.ai.genre===genre;
// Drops without a ride from Claude take one that no other drop of the song uses.
function clRides(drops,seed){
 if(!drops.some(d=>d.ask))return;
 const used=new Set(drops.map(d=>d.ask?.id));
 drops.forEach((d,n)=>{
  if(d.ask)return;const own=entryPick(seed,n),free=used.has(own.id)?Object.keys(entryRides).find(id=>!used.has(id)):own.id;
  d.ask={id:free??own.id,side:own.side};used.add(d.ask.id)
 })
}
// Marks every planned part with the wish for it. A part drawn again by hand belongs to the program again.
function clLook(a,plans,p,genre,o){
 for(const d of a.drops||[])d.ask=null;
 for(const plan of plans)plan.ask=null;
 if(!clActive(p,genre))return;
 const studio=liComposer(p.seed,genre,o);let drop=null,s=null;
 for(const plan of plans){
  const c=plan.c;if(c.s!==s){s=c.s;drop=p.ai.drops[c.mark]||null;const d=a.drops?.find(x=>x.bar===c.i);if(d&&drop?.ride)d.ask={id:drop.ride,side:drop.side}}
  const q=p.ai.parts[c.mark];if(!q||p.dirVariations?.[c.mark]>0)continue;
  plan.ask={...q,drop};
  if(plan.role==='build')continue;
  const l=plan.look={...plan.look,duty:{...plan.look.duty}},redo=[];
  if(q.move&&q.move!==l.fam&&!(liFamilies[q.move].wild&&plan.s.tidy)){l.fam=q.move;redo.push('motion')}
  if(q.lead&&q.lead!==l.lead){l.lead=q.lead;redo.push('duty')}
  if(q.timing)l.timing=q.timing;if(q.air&&plan.role!=='vocal')l.air=q.air;
  if(redo.length)plan.look=studio.change(l,liRandom(p.seed,'ask',c.i),plan.s,redo)
 }
 clRides(a.drops||[],entrySeed(p))
}
// Colours, brightness, wall and effect of one part. A colour pair chosen in the settings stays.
function clScore(c,z,fixed){
 const d=c.direction,q=d?.plan.ask;if(!q)return;
 if(q.a&&!fixed){z.a=q.a;z.b=q.b;d.palette=[q.a,q.b]}
 if(q.wall)z.led=q.wall;
 z.fade=directFade(c,d,A.phrases[c.idx-1]?.direction,genre==='house');
 if(d.rising)return;
 if(q.level)z.level=clamp(q.level,...clConfig.level[d.main?'drop':'other']);
 if(d.main&&q.fx){z.fx=q.fx==='none'?'':q.fx;if(z.fx)z.mini=false}
}
const clWhy=c=>{const q=c.direction?.plan.ask;return q?.why?'Claude: '+q.why:''};

/* ---------- the key ----------
   Windows keeps it encrypted for the user's account (bridge.inc). The browser version forgets it when the tab closes.
   It never goes into the show, a show file or localStorage. */
const clDesk=()=>window.chrome?.webview;
let clKey=null,clJob=null;
const clKeyLooks=k=>/^sk-ant-[A-Za-z0-9_-]{20,300}$/.test(k);
function clStore(message){
 const bridge=clDesk();if(!bridge)return Promise.resolve(null);
 return new Promise(ok=>{
  const done=x=>{clearTimeout(timer);bridge.removeEventListener('message',hear);ok(x)},hear=({data})=>{if(data?.kind==='key')done(data)},timer=setTimeout(()=>done(null),4000);
  bridge.addEventListener('message',hear);bridge.postMessage(message)
 })
}

/* ---------- the call ---------- */
const clClient=key=>new Anthropic({apiKey:key,dangerouslyAllowBrowser:true,maxRetries:2});
function clProblem(e){
 const S=Anthropic,type=e?.type||'';
 if(e instanceof S.APIUserAbortError)return 'Abgebrochen.';
 if(e instanceof S.AuthenticationError)return 'Der Schlüssel wird nicht angenommen. Bitte in der Claude Console prüfen oder neu anlegen.';
 if(e instanceof S.PaymentRequiredError||type==='billing_error'||/credit balance/i.test(e?.message||''))return 'Das Guthaben in der Claude Console reicht nicht. Bitte dort aufladen.';
 if(e instanceof S.PermissionDeniedError||e instanceof S.NotFoundError)return 'Dieses Konto darf das Modell '+clConfig.model+' nicht nutzen.';
 if(e instanceof S.RateLimitError)return 'Das Limit deines Claude-Kontos ist gerade erreicht. In ein paar Minuten noch einmal versuchen.';
 if(e instanceof S.APIConnectionError)return 'Keine Verbindung zu Claude. Bitte Internet prüfen.';
 if(e instanceof S.InternalServerError)return 'Claude ist gerade überlastet. In ein paar Minuten noch einmal versuchen.';
 if(e instanceof S.APIError)return 'Claude hat die Anfrage abgelehnt ('+(e.status||type||'Fehler')+').';
 return e?.message||'Unbekannter Fehler.'
}
// The text of an answer. When another model had to take over in the middle, its part follows a "fallback" block.
function clParse(content){
 const text=list=>list.filter(b=>b.type==='text').map(b=>b.text).join(''),last=content.map(b=>b.type).lastIndexOf('fallback');
 for(const list of [content,content.slice(last+1)])try{return JSON.parse(text(list))}catch{}
 return null
}
async function clAsk(client,request,signal,onStep){
 let cost=0;
 for(let turn=0;turn<2;turn++){
  const stream=client.beta.messages.stream(request,{signal});let parts=0;
  stream.on('text',(delta,all)=>{const n=all.split('"why"').length-1;if(n!==parts)onStep(parts=n)});
  const answer=await stream.finalMessage();cost+=clCost(answer.usage);
  if(answer.stop_reason==='refusal')throw Error('Claude hat diese Anfrage abgelehnt.');
  if(answer.stop_reason==='max_tokens')throw Error('Der Track ist für einen einzelnen Showplan zu lang.');
  const raw=answer.stop_reason==='schema_enforcement_failed'?null:clParse(answer.content);
  if(raw)return {raw,cost}
 }
 throw Error('Die Antwort von Claude war nicht lesbar. Bitte noch einmal versuchen.')
}
// Plans the loaded track. Returns true when the new plan is in place, throws a message for the user otherwise.
async function clPlan(wish,onStep){
 clStop();
 const a=A,p=project,style=genre,job=clJob=new AbortController(),frozen={phrases:a.phrases.slice()},count=frozen.phrases.length,start=Date.now();let clock=0,done=0;
 const show=()=>{
  const s=Math.floor((Date.now()-start)/1000);
  onStep(done?.12+.86*Math.min(1,done/count):.04+.08*Math.min(1,s/90),(done?'Claude schreibt den Showplan · Teil '+Math.min(done+1,count)+' von '+count:'Claude plant die Lichtshow')+' · '+s+' s')
 };
 // The user stopped it, or another track or plan is open by now.
 const gone=()=>job.signal.aborted||A!==a||project!==p;
 try{
  show();clock=setInterval(show,1000);
  const {raw,cost}=await clAsk(clClient(clKey),clRequest(a,style,curName,wish),job.signal,n=>{done=n;show()});
  if(gone())return false;
  p.ai={...clRead(raw,frozen,style,wish),cost};p.dirVariations={};
  refreshScore();stash();return true
 }catch(e){
  if(gone())return false;
  console.warn(e);throw Error(clProblem(e))
 }finally{clearInterval(clock);if(clJob===job)clJob=null}
}
function clStop(){clJob?.abort();clJob=null}
const clBlock=()=>!A?.phrases?.length||!A.context?'Dieser Track hat keine Analyse.':A.phrases.length>clConfig.parts?'Für Claude ist dieser Track zu lang. Lade die Songs einzeln.':
 project.director===false||showStyle==='original'?'Schalte zuerst die Lichtregie ein und wähle den Stil Festival oder Club.':'';
const clMoney=x=>x>=.005?'etwa '+x.toLocaleString('de-DE',{minimumFractionDigits:2,maximumFractionDigits:2})+' $':'unter 1 Cent';

/* ---------- surface ---------- */
// While a new track loads. A track with a plan, own changes or another version drawn by hand keeps its show and costs nothing.
async function clOnLoad(){
 if(!clKey||!$('clAuto').checked||project.ai||project.take||Object.keys(project.edits).length||project.spots?.length||clBlock())return;
 const skip=$('clSkip');skip.classList.remove('hidden');skip.onclick=clStop;
 try{if(await clPlan('',setProg))toast('Lichtshow von Claude geplant · '+clMoney(project.ai.cost),4500)}
 catch(e){toast(e.message+' Die eigene Lichtregie läuft.',7000)}
 finally{skip.classList.add('hidden')}
}
function clState(){
 const on=!!clKey;$('clAuto').disabled=!on;$('clConnect').textContent=on?'Verbindung':'Mit Claude verbinden';
 $('clHint').textContent=on?'Nur Titel und Messwerte gehen an Claude, nicht die Musik. Jeder neue Song kostet Guthaben, gespeicherte Shows nicht.':'Braucht ein eigenes Konto mit Guthaben in der Claude Console.'
}
function clPanel(){
 if(!project)return;
 const ai=project.ai,own=ai&&ai.genre===genre,busy=!!clJob;
 $('clIdea').textContent=!ai?'Claude kann diesen Song planen. Eigene Änderungen bleiben erhalten.':!own?'Die Show von Claude gehört zu einem anderen Genre ('+(ai.genre==='trap'?'Trap/Dubstep':ai.genre)+').':ai.idea;
 $('clOnRow').classList.toggle('hidden',!own);$('clOn').checked=!!own&&!ai.off;
 $('clCost').textContent=own&&ai.cost?clMoney(ai.cost):'';
 $('clGo').textContent=busy?'Abbrechen':!clKey?'Mit Claude verbinden':own?'Neu planen lassen':'Von Claude planen lassen';
 if(!busy)$('clStep').textContent=''
}
async function clGo(){
 if(clJob){clStop();clPanel();return}
 if(!clKey){clOpen();return}
 const why=project?clBlock():'Lade zuerst einen Track.';if(why){toast(why);return}
 const work=clPlan($('clWish').value,(x,text)=>$('clStep').textContent=text);clPanel();
 try{if(await work){fillStudio();toast('Lichtshow von Claude geplant · '+clMoney(project.ai.cost),4500)}}catch(e){toast(e.message,7000)}finally{clPanel()}
}
function clOpen(){
 $('clDialog').classList.remove('hidden');$('clKeyField').value='';$('clNote').textContent=clKey?'Verbunden. Ein neuer Schlüssel ersetzt den alten.':'';
 $('clForget').classList.toggle('hidden',!clKey);$('clKeyField').focus()
}
const clClose=()=>{$('clKeyField').value='';$('clDialog').classList.add('hidden')};
async function clSave(){
 const key=$('clKeyField').value.trim(),note=$('clNote'),button=$('clKeySave');
 if(button.disabled)return;
 if(!clKeyLooks(key)){note.textContent='Das ist kein Schlüssel aus der Claude Console. Er beginnt mit sk-ant-.';return}
 button.disabled=true;note.textContent='Verbindung wird geprüft …';
 try{
  await clClient(key).models.retrieve(clConfig.model); // costs nothing
  clKey=key;const kept=clDesk()?!!(await clStore('key:save:'+key))?.ok:null;
  $('clAuto').checked=true;writeLocal('ms-claude-auto',true);clState();clPanel();clClose();
  toast(kept?'Mit Claude verbunden. Der Schlüssel liegt verschlüsselt auf diesem PC.':kept===null?'Mit Claude verbunden, bis du dieses Fenster schließt.':'Mit Claude verbunden. Der Schlüssel ließ sich nicht speichern und gilt nur bis zum Beenden.',6000)
 }catch(e){note.textContent=clProblem(e)}
 finally{button.disabled=false}
}
async function clForget(){
 clStop();clKey=null;const gone=!clDesk()||(await clStore('key:clear'))?.ok;
 $('clAuto').checked=false;clState();clPanel();clClose();toast(gone?'Verbindung zu Claude entfernt.':'Der gespeicherte Schlüssel ließ sich nicht löschen. Bitte %LOCALAPPDATA%\\Mainstage\\Claude.key von Hand entfernen.',6000)
}
// "Neuer Vorschlag" and the arrows belong to the program, so its own show takes over.
function clOff(){if(!clActive(project,genre))return false;project.ai.off=true;return true}
async function bindClaude(){
 $('clConnect').onclick=clOpen;$('clKeySave').onclick=clSave;$('clForget').onclick=clForget;$('clClose').onclick=clClose;$('clGo').onclick=clGo;
 $('clAuto').onchange=e=>writeLocal('ms-claude-auto',e.target.checked);
 $('clOn').onchange=e=>{if(!project?.ai)return;project.ai.off=!e.target.checked;refreshScore();stash();fillStudio()};
 for(const [id,go] of [['clKeyField',clSave],['clWish',clGo]])$(id).addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Enter')go();if(e.key==='Escape')id==='clKeyField'?clClose():e.target.blur()});
 clState();
 const k=(await clStore('key:load'))?.key;
 if(k&&clKeyLooks(k)&&!clKey){clKey=k;$('clAuto').checked=readLocal('ms-claude-auto',true)!==false;clState();clPanel()}
}
