/* Pult-Fenster, scene model. A scene is a list of steps, each step is one complete look plus its
   length and crossfade in beats. Everything here is a pure function of the position in beats, so the
   same scene plays live, in the track schedule and in the video export. Knows neither stage nor window. */
const pultGroups=[['intro','Intro','#8f8fa8'],['build','Build-Up','#ffb000'],['drop','Drop','#ff2a6d'],['break','Break','#2f8fe0'],['outro','Outro','#19c2a0'],['own','Eigene','#b4adff']];
const pultLamps=['floor','ring','back','outer'];
const pultBeats=[.25,.5,1,2,4,8,16,32,64];
const pultFx=['','mini','flame','co2','spark','conf','flash','burst'];
const pultStrobes=['off','beat','snare','4','8','12'];
const pultFades=['ledLevel','tubes','laserLevel','spread','haze','mist','blinder','pulse'];
const pultLampFades=['level','zoom','pan','tilt','gobo'];
// Limits of all numbers in a look. Also used to repair stored scenes.
const pultRange={ledLevel:[0,100],tubes:[0,100],laserLevel:[0,100],spread:[10,160],haze:[0,180],mist:[0,160],blinder:[0,100],pulse:[0,100],fade:[0,4]};
const pultLampRange={level:[0,100],zoom:[1,8],pan:[-120,120],tilt:[-75,75],gobo:[0,100]};

/* Short form for looks. m: movement of all lamps, or one per group. lv, z, c likewise. */
function pultLook(o={}){
 const pick=(v,k,d)=>v===undefined?d:typeof v==='object'?v[k]??d:v,groups={};
 for(const k of pultLamps)groups[k]={move:pick(o.m,k,'fan'),level:pick(o.lv,k,75),color:pick(o.c,k,k==='back'||k==='outer'?'b':'a'),
  zoom:pick(o.z,k,2.6),pan:pick(o.pan,k,0),tilt:pick(o.tilt,k,0),gobo:pick(o.g,k,0)};
 return {a:o.a||'#486bff',b:o.b||'#ff872d',groups,led:o.led||'silk',laser:o.laser||'off',ring:String(o.ring??0),ledLevel:o.wall??50,tubes:o.tubes??60,
  text:'off',laserLevel:o.beam??70,laserColor:o.lc||'a',spread:o.spread??100,haze:o.haze??100,mist:o.mist??70,strobe:String(o.strobe??'off'),
  blinder:o.blind??0,tempo:String(o.t??1),pulse:o.pulse??0,fade:.5}
}
const pultStep=(beats,look,fade=0,fx='')=>({beats,fade,fx,look:pultLook(look)});

/* Ready-made scenes. Calm parts move slowly and leave lamps dark, build-ups narrow and speed up,
   drops open on white and then change their picture, so blinder and strobe stay special. */
const pultFactory=(()=>{
 const out=[],add=(id,group,name,key,steps,after='loop')=>out.push({id,group,name,key,press:'toggle',after,loops:1,steps});
 const dark={lv:0,wall:0,tubes:0,laser:'off',mist:40};
 const ice={a:'#439dff',b:'#e1efff'},sun={a:'#ff872d',b:'#ffd27a'},neon={a:'#1eddea',b:'#9852ff'},fire={a:'#ff2424',b:'#ff981e'},pink={a:'#ff228f',b:'#0bd6c9'},deep={a:'#3240ff',b:'#7a1cff'},lime={a:'#04ec99',b:'#268aff'};
 // Intro
 add('intro-nebel','intro','Nebelmorgen','1',[
  pultStep(16,{...deep,m:'breathe',lv:{floor:45,ring:20,back:60,outer:0},z:5,led:'dunes',wall:28,tubes:18,mist:130,haze:120},8),
  pultStep(16,{...ice,m:'breathe',lv:{floor:30,ring:35,back:75,outer:20},z:4.5,led:'aurora',wall:36,tubes:26,mist:140,haze:120},8)]);
 add('intro-leuchtturm','intro','Leuchtturm','',[
  pultStep(32,{...ice,m:'lighthouse',lv:80,z:4,led:'silk',wall:22,tubes:14,mist:110,haze:125},4),
  pultStep(32,{...deep,m:'lighthouse',lv:80,z:4,led:'horizon',wall:30,tubes:20,mist:110,haze:125,laser:'slow',beam:35},4)]);
 add('intro-puls','intro','Erster Puls','2',[
  pultStep(16,{...neon,m:{floor:'pillars',ring:'breathe',back:'cathedral',outer:'static'},lv:{floor:70,ring:25,back:50,outer:0},led:'horizon',wall:34,tubes:30,ring:3},2),
  pultStep(16,{...neon,m:{floor:'pillars',ring:'pillars',back:'cathedral',outer:'pillars'},lv:{floor:85,ring:55,back:65,outer:40},led:'rays',wall:46,tubes:46,ring:3,laser:'ribbon',beam:40},2)]);
 // Build-up
 add('build-16','build','Anlauf · 4 Takte','3',[
  pultStep(8,{...neon,m:'converge',lv:60,led:'tunnel',wall:38,tubes:35,ring:2,t:1},2),
  pultStep(4,{...neon,m:'converge',lv:78,led:'tunnel',wall:52,tubes:55,ring:2,t:2,laser:'apex',beam:55},1),
  pultStep(2,{...neon,m:'converge',lv:92,z:1.8,led:'warp',wall:64,tubes:75,ring:2,t:4,laser:'apex',beam:80,strobe:4},0),
  pultStep(1,{a:'#e1efff',b:'#ffffff',m:'converge',c:'white',lv:100,z:1.4,led:'warp',wall:75,tubes:90,ring:2,t:4,strobe:8},0),
  pultStep(1,dark,0)],'drop-einschlag');
 add('build-32','build','Anlauf · 8 Takte','4',[
  pultStep(16,{...fire,m:'squeeze',lv:55,z:4,led:'spiral',wall:32,tubes:30,ring:2,t:1},4),
  pultStep(8,{...fire,m:'squeeze',lv:70,z:3,led:'spiral',wall:46,tubes:50,ring:2,t:2,laser:'scan',beam:50},2),
  pultStep(4,{...fire,m:'squeeze',lv:85,z:2.2,led:'warp',wall:60,tubes:70,ring:2,t:4,laser:'scan',beam:70},1),
  pultStep(2,{a:'#ff981e',b:'#fff1d2',m:'squeeze',lv:95,z:1.8,led:'warp',wall:70,tubes:85,ring:2,t:4,strobe:4},0),
  pultStep(1,{a:'#fff1d2',b:'#ffffff',m:'squeeze',c:'white',lv:100,z:1.4,led:'warp',wall:80,tubes:95,ring:2,t:4,strobe:8},0),
  pultStep(1,dark,0)],'drop-sprung');
 add('build-treppe','build','Laser-Treppe','',[
  pultStep(8,{...lime,m:'ladder',lv:55,led:'hexa',wall:30,tubes:35,ring:2,laser:'lift',beam:55,t:1},2),
  pultStep(4,{...lime,m:'ladder',lv:75,led:'hexa',wall:44,tubes:55,ring:2,laser:'lift',beam:75,t:2},0),
  pultStep(3,{...lime,m:'ladder',lv:95,led:'chevron',wall:60,tubes:80,ring:2,laser:'lift',beam:95,lc:'white',t:4,strobe:'beat'},0),
  pultStep(1,dark,0)],'drop-kaefig');
 add('build-spannung','build','Spannung halten','',[
  pultStep(16,{...deep,m:'rise',lv:70,led:'blobs',wall:26,tubes:22,ring:2,mist:110},8),
  pultStep(16,{...pink,m:'rise',lv:90,led:'tunnel',wall:42,tubes:42,ring:2,mist:120,laser:'sheet',beam:45},8)]);
 // Drop
 add('drop-einschlag','drop','Einschlag','5',[
  pultStep(1,{a:'#ffffff',b:'#e1efff',m:'blast',c:'white',lv:100,z:5,led:'shock',wall:85,tubes:100,ring:3,blind:90,strobe:8},0,'flame'),
  pultStep(7,{...fire,m:'crossfire',lv:95,z:2.2,led:'shock',wall:62,tubes:85,ring:3,laser:'jump',beam:90,pulse:45},0),
  pultStep(8,{...fire,m:'slam',lv:95,z:2.6,led:'strikes',wall:62,tubes:85,ring:3,laser:'pingpong',beam:90,lc:'ab',pulse:30},0,'mini'),
  pultStep(8,{...fire,m:'crossfire',lv:95,z:2.2,led:'shock',wall:62,tubes:85,ring:3,laser:'sides',beam:95,pulse:45},0),
  pultStep(8,{...fire,m:'halves',lv:100,z:2.4,led:'strikes',wall:58,tubes:90,ring:3,laser:'sides',beam:95,lc:'ab'},0,'flame')]);
 add('drop-kaefig','drop','Laserkäfig','6',[
  pultStep(1,{a:'#ffffff',b:'#ffffff',m:'cage',c:'white',lv:100,led:'beams',wall:75,tubes:100,ring:4,blind:70},0,'co2'),
  pultStep(15,{...lime,m:'cage',lv:{floor:90,ring:80,back:70,outer:60},z:1.6,led:'beams',wall:34,tubes:60,ring:4,laser:'hold',beam:100,lc:'green',pulse:35},0),
  pultStep(16,{...lime,m:'cage',lv:{floor:90,ring:80,back:70,outer:60},z:1.6,led:'beams',wall:34,tubes:60,ring:4,laser:'hop',beam:100,lc:'ab',pulse:35},0)]);
 add('drop-sprung','drop','Sprungfächer','7',[
  pultStep(.5,{a:'#fff1d2',b:'#ffffff',m:'blast',c:'white',lv:100,z:5,led:'rays',wall:80,tubes:100,ring:1,blind:90},0,'spark'),
  pultStep(15.5,{...pink,m:'snapfan',lv:95,z:2.4,led:'kaleido',wall:58,tubes:80,ring:1,laser:'fan',beam:75,lc:'b'},0),
  pultStep(16,{...pink,m:'flyout',lv:100,z:2.8,led:'chevron',wall:58,tubes:80,ring:1,laser:'sweep',beam:95,lc:'ab'},0,'co2')]);
 add('drop-links-rechts','drop','Links gegen rechts','',[
  pultStep(8,{...neon,m:'halves',lv:100,z:2.4,led:'chevron',wall:52,tubes:75,ring:3,laser:'sides',beam:95},0,'mini'),
  pultStep(8,{...neon,m:'halves',lv:100,z:2.4,led:'hexa',wall:52,tubes:75,ring:3,laser:'pingpong',beam:95,lc:'b'},0)]);
 add('drop-vollgas','drop','Vollgas','8',[
  pultStep(14,{...sun,a:'#ff385e',m:'ballyhoo',lv:95,z:2.6,led:'warp',wall:66,tubes:85,ring:1,laser:'cone',beam:90,pulse:25},0,'spark'),
  pultStep(2,{...sun,a:'#ff385e',m:'bars16',lv:100,z:2,led:'strikes',wall:60,tubes:95,ring:4,strobe:'beat',blind:25},0)]);
 // Break
 add('break-atmen','break','Durchatmen','9',[
  pultStep(16,{...ice,m:'cathedral',lv:55,z:3.6,led:'blobs',wall:28,tubes:20,mist:140},8),
  pultStep(16,{...neon,m:'cathedral',lv:55,z:3.6,led:'aurora',wall:34,tubes:26,mist:140,laser:'sheet',beam:35},8)]);
 add('break-dj','break','DJ-Spot','',[pultStep(32,{...deep,m:'spotDJ',lv:80,z:3.4,led:'silk',wall:24,tubes:22,mist:110},4)]);
 // Outro
 add('outro-ausklang','outro','Ausklang','0',[
  pultStep(32,{...sun,m:'wave',lv:60,z:3.8,led:'dunes',wall:36,tubes:34,mist:100},8),
  pultStep(32,{...deep,m:'breathe',lv:{floor:30,ring:15,back:45,outer:0},z:5,led:'dunes',wall:22,tubes:14,mist:120},32),
  pultStep(8,{...deep,m:'breathe',lv:0,z:5,led:'dunes',wall:0,tubes:0,mist:60},8)],'hold');
 add('outro-sonne','outro','Sonnenuntergang','',[
  pultStep(32,{...sun,m:'crown',lv:75,z:3.4,led:'horizon',wall:44,tubes:36,mist:110},8),
  pultStep(32,{a:'#ff385e',b:'#ff872d',m:'pendulum',lv:55,z:3.6,led:'horizon',wall:34,tubes:28,mist:120},8)]);
 add('outro-letzte','outro','Letzte Strahlen','',[
  pultStep(16,{...ice,m:'skyfall',lv:75,z:3,led:'rays',wall:34,tubes:34,laser:'slow',beam:45},4),
  pultStep(16,{...ice,m:'curtain',lv:70,z:3.4,led:'silk',wall:24,tubes:20},8)]);
 return out
})();

const pultCopy=v=>JSON.parse(JSON.stringify(v));
const pultLength=s=>s.steps.reduce((n,x)=>n+x.beats,0);
/* Where a scene stands. Travel counts beats times step tempo without a jump, it drives all movement. */
function pultAt(scene,pos){
 pos=Math.max(0,pos);const steps=scene.steps,total=pultLength(scene),ends=scene.after!=='loop',runs=ends?Math.max(1,scene.loops|0):Infinity;
 let lap=Math.floor(pos/total+1e-9),at=Math.max(0,pos-lap*total);const done=lap>=runs;
 const travel=steps.reduce((n,x)=>n+x.beats*+x.look.tempo,0);
 if(done){
  // Past the end: stay in the last step and keep moving.
  const last=steps.length-1;
  return {i:last,w:1,done:true,over:pos-runs*total,lap:runs-1,serial:runs*steps.length-1,move:runs*travel+(pos-runs*total)*+steps[last].look.tempo,progress:1}
 }
 let i=0,move=lap*travel;while(i<steps.length-1&&at>=steps[i].beats-1e-9){at-=steps[i].beats;move+=steps[i].beats*+steps[i].look.tempo;i++}
 at=Math.max(0,at);const s=steps[i],first=!lap&&!i;
 return {i,w:first||!s.fade?1:Math.min(1,at/Math.min(s.fade,s.beats)),done:false,over:0,lap,serial:lap*steps.length+i,move:move+at*+s.look.tempo,at,
  progress:Math.min(1,Math.max(0,ends?pos/(total*runs):pos/total-lap))}
}
/* Writes the look between two steps into out. The object stays the same, so the stage sees one steady source. */
function pultMix(out,from,to,w){
 const g=out.groups??={};
 for(const k in to)if(k!=='groups')out[k]=to[k];
 for(const k of pultLamps){const x=g[k]??={};Object.assign(x,to.groups[k]);if(from&&w<1)for(const n of pultLampFades)x[n]=from.groups[k][n]+(to.groups[k][n]-from.groups[k][n])*w}
 if(from&&w<1)for(const n of pultFades)out[n]=from[n]+(to[n]-from[n])*w;
 return out
}
function pultRender(out,scene,p,period){
 const s=scene.steps[p.i],prev=p.w<1?scene.steps[(p.i||scene.steps.length)-1].look:null;
 pultMix(out,prev,s.look,p.w);out.fade=Math.min(s.fade,s.beats)*period;out.tempo=+s.look.tempo;out.beat=p.move;out.progress=p.progress;return out
}

/* Library: factory scenes, overlaid with what the user saved. Only changes are stored. */
const pultNum=(v,[a,b],d)=>Number.isFinite(+v)&&v!==null&&v!==''?Math.min(b,Math.max(a,+v)):d;
function pultCheckLook(x,allow){
 const base=pultLook(),y=x&&typeof x==='object'?x:{},out=pultLook(),one=(v,list,d)=>list.includes(v)?v:d,hex=(v,d)=>/^#[0-9a-f]{6}$/i.test(v)?v:d;
 for(const k in pultRange)out[k]=pultNum(y[k],pultRange[k],base[k]);
 out.a=hex(y.a,base.a);out.b=hex(y.b,base.b);
 out.led=one(y.led,allow.led,'silk');out.laser=one(y.laser,allow.laser,'off');out.ring=one(String(y.ring),['0','1','2','3','4'],'0');
 out.text=one(y.text,['off','on','beat'],'off');out.laserColor=one(y.laserColor,['a','b','ab','white','green'],'a');
 out.strobe=one(String(y.strobe),pultStrobes,'off');out.tempo=one(String(y.tempo),['0.25','0.5','1','2','4'],'1');
 for(const k of pultLamps){
  const g=y.groups?.[k]||{},o=out.groups[k];for(const n in pultLampRange)o[n]=pultNum(g[n],pultLampRange[n],o[n]);
  o.move=one(g.move,allow.move,'fan');o.color=one(g.color,['a','b','ab','white','chase'],o.color)
 }
 return out
}
function pultCheck(s,allow){
 if(!s||typeof s!=='object'||typeof s.id!=='string'||!Array.isArray(s.steps)||!s.steps.length)return null;
 return {id:s.id,name:String(s.name||'Szene').slice(0,28),group:pultGroups.some(g=>g[0]===s.group)?s.group:'own',key:/^[0-9a-z]$/.test(s.key)?s.key:'',
  press:s.press==='hold'?'hold':'toggle',after:typeof s.after==='string'?s.after:'loop',loops:Math.round(pultNum(s.loops,[1,32],1)),
  steps:s.steps.slice(0,32).map(x=>({beats:pultNum(x?.beats,[.25,64],4),fade:pultNum(x?.fade,[0,64],0),fx:pultFx.includes(x?.fx)?x.fx:'',look:pultCheckLook(x?.look,allow)}))}
}
function pultLibrary(stored,allow){
 const own=(Array.isArray(stored?.scenes)?stored.scenes:[]).map(s=>pultCheck(s,allow)).filter(Boolean),hidden=new Set(Array.isArray(stored?.hidden)?stored.hidden:[]);
 const mine=new Map(own.map(s=>[s.id,s])),list=pultFactory.filter(s=>!hidden.has(s.id)).map(s=>{const m=mine.get(s.id);mine.delete(s.id);return m||pultCopy(s)});
 return [...list,...mine.values()]
}
function pultStore(list){
 const base=new Map(pultFactory.map(s=>[s.id,JSON.stringify(s)])),ids=new Set(list.map(s=>s.id));
 return {v:1,scenes:list.filter(s=>base.get(s.id)!==JSON.stringify(s)),hidden:pultFactory.filter(s=>!ids.has(s.id)).map(s=>s.id)}
}
/* A scene for the track schedule carries its follow-ups along. Later changes in the library leave the track alone. */
function pultPack(scene,find,seen=[]){
 const s=pultCopy(scene),n=!['loop','hold','auto'].includes(s.after)&&find(s.after);
 if(!['loop','hold','auto'].includes(s.after)){if(n&&!seen.includes(n.id)&&seen.length<6)s.then=pultPack(n,find,[...seen,s.id]);else s.after='hold'}
 return s
}
/* Resolves follow-ups. Returns null once the automatic show takes over. */
function pultFollow(show,pos){
 let s=show,p=pultAt(s,pos),depth=0;
 while(p.done&&s.then){pos=p.over;s=s.then;p=pultAt(s,pos);depth++}
 return p.done&&s.after==='auto'?null:{scene:s,p,serial:depth*1e6+p.serial}
}
