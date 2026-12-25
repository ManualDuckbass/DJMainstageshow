// node --test win/beta7/test/spots.test.js
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm');
const src=fs.readFileSync(path.join(__dirname,'..','spots.js'),'utf8').split('/* ---------- playback')[0];
const env=vm.createContext({clamp:(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),barTime:(a,k)=>2*k,project:null});
vm.runInContext(src+';globalThis.S={spTime,spParse,spCarve,spClean,spRetype,spBars,spSections,spInfo}',env);
const {S}=env,plain=x=>JSON.parse(JSON.stringify(x));
test('times are shown and read to the millisecond',()=>{
 assert.equal(S.spTime(62.3454),'1:02,345');assert.equal(S.spTime(59.9996),'1:00,000');
 for(const t of [0,.001,7.03,62.345,3599.999])assert.ok(Math.abs(S.spParse(S.spTime(t))-t)<1e-9);
 assert.equal(S.spParse('1:02.3'),62.3);assert.equal(S.spParse('75,25'),75.25);
 for(const x of ['','abc','1:75','-3','1:2:3'])assert.equal(S.spParse(x),null)
});
test('a new range cuts older ones and keeps what sticks out',()=>{
 const list=[{t0:1,t1:5,edit:{a:'#f00',fx:'fire'}},{t0:6,t1:7,edit:{a:'#0f0'}}];
 assert.deepEqual(plain(S.spCarve(list,2.123,3.456)),[{t0:1,t1:2.123,edit:{a:'#f00',fx:'fire'}},{t0:3.456,t1:5,edit:{a:'#f00'}},{t0:6,t1:7,edit:{a:'#0f0'}}]);
 assert.deepEqual(plain(S.spCarve(list,0,9)),[])
});
test('ranges from a file are checked and never overlap',()=>{
 assert.deepEqual(plain(S.spClean(undefined)),[]);
 assert.deepEqual(plain(S.spClean([null,{t0:3,t1:2,edit:{a:1}},{t0:0,t1:'x',edit:{a:1}},{t0:0,t1:1,edit:{}},{t0:0,t1:4,edit:{a:1}},{t0:2,t1:3,edit:{b:1}}])),
  [{t0:0,t1:2,edit:{a:1}},{t0:2,t1:3,edit:{b:1}},{t0:3,t1:4,edit:{a:1}}])
});
test('a range becomes a section on its exact times',()=>{
 const secs=[{t0:0,lab:'intro'},{t0:8,lab:'build'},{t0:16,lab:'drop'}];
 assert.deepEqual(plain(S.spRetype(secs,3.217,5.001,'vocal',30)),[{t0:0,lab:'intro'},{t0:3.217,lab:'vocal',x:1},{t0:5.001,lab:'intro',x:1},{t0:8,lab:'build'},{t0:16,lab:'drop'}]);
 assert.deepEqual(plain(S.spRetype(secs,7.5,16,'groove',30)),[{t0:0,lab:'intro'},{t0:7.5,lab:'groove',x:1},{t0:16,lab:'drop'}]);
 assert.deepEqual(plain(S.spRetype(secs,0,30,'drop',30)),[{t0:0,lab:'drop'}])
});
test('every section gets a bar, also when several are shorter than one',()=>{
 const secs=[{t0:0,lab:'intro'},{t0:4.1,lab:'drop',x:1},{t0:4.4,lab:'break',x:1},{t0:4.7,lab:'intro',x:1},{t0:9.9,lab:'drop',x:1}];
 assert.deepEqual(plain(S.spBars(secs,6,k=>2*k)).map(s=>s.bar),[0,2,3,4,5]);
 assert.deepEqual(plain(S.spBars([{t0:0,lab:'intro'},{t0:8.01,lab:'drop'}],6,k=>2*k)).map(s=>s.bar),[0,4])
});
test('the exact time decides the section, tracks without own sections stay as they are',()=>{
 const a={nbar:8,secT:[{t0:0,lab:'intro'},{t0:6.7,lab:'drop',x:1},{t0:12.4,lab:'intro',x:1}]},lab=Array(8).fill('');
 S.spSections(a,lab);assert.deepEqual(lab.join(),'intro,intro,intro,drop,drop,drop,intro,intro');
 a.secs=[{lab:'intro',b0:0,b1:3},{lab:'drop',b0:3,b1:6},{lab:'intro',b0:6,b1:8}];a.nextDrop=[3,3,3,-1,-1,-1,-1,-1];
 const at=t=>S.spInfo(a,t,{bar:Math.min(7,Math.floor(t/2)),barF:t/2%1,P:.5,s:a.secs.find(s=>Math.floor(t/2)<s.b1)}).s;
 assert.equal(at(6.699).lab,'intro');assert.equal(at(6.7).lab,'drop');assert.equal(at(12.399).lab,'drop');assert.equal(at(12.4).lab,'intro');
 const b={nbar:8,secT:[{t0:0,lab:'intro'},{t0:6.7,lab:'drop'}]};S.spSections(b,lab);assert.equal(b.exact,null);assert.equal(b.cuts,null)
});
