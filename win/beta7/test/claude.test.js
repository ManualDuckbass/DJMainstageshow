// node --test win/beta7/test/claude.test.js
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm');
const dir=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(dir,f),'utf8');
const env=vm.createContext({console,AbortController,setTimeout,clearTimeout,setInterval,clearInterval,
 // What the SDK checks for in a browser
 URL,Headers,Request,Response,ReadableStream,TextEncoder,TextDecoder,fetch:()=>{throw Error('no network in tests')}});
vm.runInContext('let genre="edm",A=null,project=null;const window={},keyName=()=>"A-Moll";const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),lerp=(a,b,t)=>a+(b-a)*t,ease=x=>x*x*(3-2*x),TAU=Math.PI*2;'+
 ['engine.js','buildup.js','tempo.js','drops.js','entry.js','claude.js'].map(read).join('\n')+
 ';globalThis.C={clConfig,clClean,clRead,clColour,clSchema,clSystem,clSong,clRequest,clRides,clAsk,clParse,clProblem,clKeyLooks,clCost,entryRides,entryPick,dpRiffs,dpHalf,dpFigures,dpMoves,dpGates,dpShows,liLeads,liFamilies,liTimings,liHsl}',env);
vm.runInContext(read('sdk/anthropic.js'),env);
const {C}=env,plain=x=>JSON.parse(JSON.stringify(x)),genres=['house','edm','techno','trap'];
const bar=v=>({lo:v,mid:v,hi:v,kick:4*v,tension:v});
// intro, build, drop of two parts
const song=()=>{const s={lab:'drop',b0:8,b1:16},part=(idx,i,end,lab,step=0)=>({idx,i,end,t:2*i,mark:String(2000*i),step,s:lab==='drop'?s:{lab,b0:i,b1:end}});
 return {bpm:120,dur:32,nbar:16,key:0,drops:[{bar:8}],context:{bars:Array.from({length:16},(_,i)=>bar(i<8?.2:1))},phrases:[part(0,0,4,'intro'),part(1,4,8,'build'),part(2,8,12,'drop'),part(3,12,16,'drop',1)]}};
const good=n=>({n,a:'#ff0000',b:'#FFFFFF',level:90,lead:'back',move:'fan',timing:'unison',wall:'silk',air:'off',fig:'tent',riff:'call',fx:'none',why:'Rot.'});
const answer=()=>({idea:'Idee',drops:[{n:0,ride:'crane',side:'left',motion:'none',gate:'none',cut:'none'}],parts:[0,1,2,3].map(good)});

test('an answer becomes a plan on the times of the parts',()=>{
 const p=plain(C.clRead(answer(),song(),'edm','mehr Rot'));
 assert.deepEqual(Object.keys(p.parts),['0','8000','16000','24000']);assert.deepEqual(p.drops,{16000:{ride:'crane',side:-1}});
 assert.equal(p.parts['16000'].fig,'tent');assert.equal(p.parts['16000'].b,'#ffffff');assert.equal(p.wish,'mehr Rot');assert.equal(p.genre,'edm');
 // The stored plan stays the same when it is read again.
 assert.deepEqual(plain(C.clClean(p,genres)),p)
});
test('"keep" and unknown values are left to the program, a short answer is refused',()=>{
 const x=answer();Object.assign(x.parts[3],{fig:'keep',riff:'keep',lead:'toString',wall:'__proto__',a:'red',level:9999,why:7});
 const p=plain(C.clRead(x,song(),'edm','')).parts['24000'];
 assert.deepEqual(p,{level:100,move:'fan',timing:'unison',air:'off',fx:'none'});
 x.parts.length=2;assert.throws(()=>C.clRead(x,song(),'edm',''),/unvollständig/);
 assert.throws(()=>C.clRead({},song(),'edm',''),/unvollständig/);assert.throws(()=>C.clRead(null,song(),'edm',''),/unvollständig/)
});
test('plans from foreign files keep only known fields',()=>{
 for(const x of [null,5,'x',[],{v:2},{v:1,genre:'polka',parts:{}},{v:1,genre:'edm'}])assert.equal(C.clClean(x,genres),null);
 const p=plain(C.clClean({v:1,genre:'edm',idea:'x'.repeat(5000),extra:1,cost:'1',off:'yes',parts:{foo:good(0),'0':{...good(0),evil:1},'5':null},drops:{'8':{ride:'constructor',side:4}}},genres));
 assert.deepEqual(Object.keys(p.parts),['0']);assert.ok(!('evil' in p.parts['0'])&&!('extra' in p));assert.equal(p.idea.length,900);assert.equal(p.cost,0);assert.equal(p.off,false);assert.deepEqual(p.drops,{8:{side:1}})
});
test('dark colours are lifted until a beam is visible, the hue stays',()=>{
 assert.equal(C.clColour('#ff2a8a'),'#ff2a8a');const [h,,l]=C.liHsl(C.clColour('#200800'));assert.ok(l>=.29&&Math.abs(h-C.liHsl('#200800')[0])<.02);assert.equal(C.clColour('#fff'),null)
});
test('every drop of a song gets another ride, also where the answer repeats one or is missing',()=>{
 const a={phrases:[0,1,2].map(n=>({idx:n,mark:String(n),step:0,s:{lab:'drop'}}))},raw={idea:'',parts:[0,1,2].map(good),drops:[{n:0,ride:'low',side:'left'},{n:1,ride:'low',side:'right'}]};
 const p=plain(C.clRead(raw,a,'edm',''));assert.equal(p.drops[0].ride,'low');assert.ok(!p.drops[1].ride);
 for(let seed=0;seed<200;seed++){
  const drops=[{ask:{id:'low',side:1}},{ask:null},{ask:null},{ask:{id:'top',side:1}}];C.clRides(drops,seed);
  assert.equal(new Set(drops.map(d=>d.ask.id)).size,4);assert.ok(drops.every(d=>C.entryRides[d.ask.id]))
 }
 const none=[{ask:null},{ask:null}];C.clRides(none,1);assert.ok(none.every(d=>!d.ask))
});
test('the request names every figure, riff and ride of the engine and keeps to the rules for schemas',()=>{
 for(const genre of genres){
  const r=plain(C.clRequest(song(),genre,'Lied "x"\nZeile','')),schema=r.output_config.format.schema,part=schema.properties.parts.items.properties,drop=schema.properties.drops.items.properties;
  const lists=[[part.fig,C.dpFigures],[part.riff,{...C.dpRiffs,...C.dpHalf}],[part.move,C.liFamilies],[part.timing,C.liTimings],[part.lead,C.liLeads],[drop.ride,C.entryRides]];
  if(genre==='trap')lists.push([drop.motion,C.dpMoves],[drop.gate,C.dpGates],[drop.cut,C.dpShows.half]);else assert.deepEqual(drop.motion.enum,['none']);
  for(const [x,table] of lists)for(const id in table){assert.ok(x.enum.includes(id),id);assert.ok(r.system.includes(id),id)}
  const walk=x=>{if(x.type==='object'){assert.equal(x.additionalProperties,false);assert.deepEqual(x.required,Object.keys(x.properties));Object.values(x.properties).forEach(walk)}if(x.items)walk(x.items);for(const k of ['minimum','maximum','minItems','nullable'])assert.ok(!(k in x))};walk(schema);
  const text=r.messages[0].content;assert.equal(text.split('\n').filter(l=>/^#\d+ \| bars/.test(l)).length,4);assert.match(text,/Title of the file: Lied "x" Zeile\n/);assert.match(text,/low 9999/);assert.ok(!text.includes('undefined')&&!text.includes('NaN'))
 }
});
const client=(...answers)=>({beta:{messages:{stream:()=>({on:()=>{},finalMessage:async()=>answers.shift()})}}});
const message=(stop_reason,text,usage={input_tokens:5000,output_tokens:10000})=>({stop_reason,usage,content:[{type:'thinking'},{type:'text',text}]});
test('an unreadable answer is asked for once more, both are counted',async()=>{
 const r=await C.clAsk(client(message('schema_enforcement_failed','{"a"'),message('end_turn','{"a":1}')),{},null,()=>{});
 assert.equal(r.raw.a,1);assert.ok(Math.abs(r.cost-.44)<1e-9);
 await assert.rejects(C.clAsk(client(message('end_turn','x'),message('end_turn','x')),{},null,()=>{}),/nicht lesbar/);
 await assert.rejects(C.clAsk(client(message('refusal','')),{},null,()=>{}),/abgelehnt/);await assert.rejects(C.clAsk(client(message('max_tokens','{')),{},null,()=>{}),/zu lang/)
});
test('the text of an answer is found also when another model took over',()=>{
 const t=text=>({type:'text',text}),f={type:'fallback'};
 assert.equal(C.clParse([t('{"a":'),f,t('1}')]).a,1);assert.equal(C.clParse([t('{"b'),f,t('{"a":1}')]).a,1);assert.equal(C.clParse([]),null)
});
test('errors of the API are explained in German',()=>{
 const S=vm.runInContext('Anthropic',env),make=(status,type,message='')=>S.APIError.generate(status,{type:'error',error:{type,message}},message,new Headers());
 for(const [e,want] of [[make(401,'authentication_error'),/Schlüssel/],[make(402,'billing_error'),/Guthaben/],[make(400,'invalid_request_error','Your credit balance is too low'),/Guthaben/],[make(403,'permission_error'),/Modell/],[make(429,'rate_limit_error'),/Limit/],[make(529,'overloaded_error'),/überlastet/],[make(400,'invalid_request_error'),/400/],[new S.APIConnectionError({message:'x'}),/Internet/]])assert.match(C.clProblem(e),want)
});
test('only keys of the Claude Console pass',()=>{
 assert.ok(C.clKeyLooks('sk-ant-api03-'+'aB3_-'.repeat(18)));for(const k of ['','sk-ant-','sk-'+'a'.repeat(50),'sk-ant-api03-'+'a'.repeat(40)+'"','sk-ant-'+'a'.repeat(400)])assert.ok(!C.clKeyLooks(k))
});
