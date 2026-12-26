// node --test win/beta7/test/lattice.test.js
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm');
const env=vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(__dirname,'..','lattice.js'),'utf8')+';globalThis.S={latticeFor,latticeRay,latticeGlow,latticeConfig}',env);
const {latticeFor,latticeRay,latticeGlow,latticeConfig:c}=env.S,fan=(beat,spread=100,n=0)=>Array.from({length:c.beams},(_,j)=>latticeRay(beat,spread,n,j)).filter(Boolean);
test('the picture repeats every sixteenth and never leaves its outline',()=>{
 for(let b=0;b<4;b+=.013){for(const r of fan(b))assert.ok(Math.abs(r.lean)<=c.reach&&r.on>0&&r.on<=1);
  const a=fan(b),d=fan(b+.25);assert.equal(a.length,d.length);a.forEach((r,i)=>assert.ok(Math.abs(r.lean-d[i].lean)<1e-6))}
});
test('within a sixteenth a beam wanders exactly to the place of its neighbour',()=>{
 const pitch=2*c.reach/c.beams,mid=b=>latticeRay(b,100,0,4).lean;
 assert.ok(Math.abs(mid(.2499999)-mid(0)+pitch)<1e-4);assert.ok(Math.abs(mid(.125)-mid(0)+pitch/2)<1e-9)
});
test('both halves of the row are mirrored',()=>{for(let j=0;j<c.beams;j++)assert.ok(Math.abs((latticeRay(.1,100,2,j)?.lean??0)+(latticeRay(.1,100,7,j)?.lean??0))<1e-9)});
test('the width opens from the centre and clears from the centre',()=>{
 const inner=l=>Math.min(...l.map(r=>Math.abs(r.lean))),outer=l=>Math.max(...l.map(r=>Math.abs(r.lean)));
 assert.ok(outer(fan(.1,40))<outer(fan(.1,100))*.6);assert.ok(inner(fan(.1,130))>c.reach*.45);
 assert.equal(fan(.1,160).length,0);assert.equal(fan(.1,0).length,0);
 assert.equal(latticeGlow(100),1);assert.equal(latticeGlow(160),0)
});
test('only Trap and Dubstep have it',()=>{
 assert.equal(latticeFor('grid','trap'),'grid');for(const g of ['house','edm','techno'])assert.equal(latticeFor('grid',g),'apex');assert.equal(latticeFor('fan','house'),'fan')
});
