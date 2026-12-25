// node --test win/beta7/test/rise.test.js
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm');
const env=vm.createContext({console});
vm.runInContext('const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),lerp=(a,b,t)=>a+(b-a)*t,ease=x=>x*x*(3-2*x);'+fs.readFileSync(path.join(__dirname,'..','rise.js'),'utf8')+';globalThis.R={riseConfig,riseAt,riseFill,riseJoined,riseWall,riseAim}',env);
const {R}=env,p=60/128,plan=(bars,calm=1,rest)=>({p,at:100,up:{from:100-4*bars*p,dark:100-calm*p,rest,bars}});
test('the walls fill step by step and are full exactly when the rhythm stops',()=>{
 for(const bars of [1,2,4,8,16])for(const x of [plan(bars),plan(bars,2),plan(bars,1,100-3*p)]){
  const end=x.up.rest??x.up.dark;let last=0;
  for(let t=x.up.from;t<end;t+=.01){const v=R.riseFill(x,t);assert.ok(v>=last-1e-9&&v<=1);last=v}
  assert.ok(last>.9);assert.equal(R.riseFill(x,end),1);assert.equal(R.riseFill(x,99.99),1);assert.ok(R.riseFill(x,x.up.from+.01)<.6)
 }
});
test('lamps join group by group on the bar and none leaves',()=>{
 const x=plan(8);let seen=0;
 for(let t=x.up.from;t<100;t+=p/4){const c=R.riseAt(x,t),n=['back','ring','floor','outer'].filter(type=>R.riseJoined({type},{climb:c})).length;assert.ok(n>=seen);seen=n}
 assert.equal(seen,4);assert.equal(R.riseAt(x,x.up.from).u,0);assert.equal(R.riseAt(x,x.up.dark).u,1);
 assert.equal(R.riseAt(x,100),null);assert.equal(R.riseAt(x,x.up.from-.01),null);assert.equal(R.riseAt({p,at:100},99),null)
});
test('beams are mirrored, never jump and come together towards the drop',()=>{
 for(const type of ['floor','ring','outer']){let last=null;
  for(let u=0;u<=1;u+=.01){const c={climb:{u}},[a,b]=R.riseAim({type,o:{x:-3},x:-.5},c),[d,e]=R.riseAim({type,o:{x:3},x:.5},c);assert.ok(Math.abs(a+d)<1e-9&&b===e);if(last!==null)assert.ok(Math.abs(d-last)<.03);last=d}
  assert.ok(last<0)
 }
});
