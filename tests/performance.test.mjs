import assert from 'node:assert/strict'
import test from 'node:test'
import { QualityPolicy, RenderCadence, pixelRatio, changedValue, BoundedPool } from '../src/scene/performance.ts'
import { TouchInput } from '../src/ui/touch-input.ts'
test('automatic graphics lowers only cosmetic load after sustained slow frames and recovers slowly',()=>{
 const q=new QualityPolicy()
 for(let i=0;i<90;i++)q.observe(35)
 assert.equal(q.level,'medium')
 for(let i=0;i<90;i++)q.observe(35)
 assert.equal(q.level,'low')
 for(let i=0;i<120;i++)q.observe(50)
 assert.equal(q.fps,30)
 for(let i=0;i<400;i++)q.observe(33.3)
 assert.equal(q.fps,30)
})
test('transient spikes and invalid timing do not change auto quality; manual override is respected',()=>{
 const q=new QualityPolicy()
 q.observe(150);q.observe(NaN)
 assert.equal(q.level,'high')
 q.setQuality('high')
 for(let i=0;i<500;i++)q.observe(70)
 assert.equal(q.level,'high')
 assert.equal(q.fps,60)
 q.setRate(30);assert.equal(q.fps,30)
 q.setRate('display');assert.equal(q.fps,'display')
})
test('Auto reset clears measurement window without silently overriding manual quality',()=>{
 const q=new QualityPolicy();for(let i=0;i<80;i++)q.observe(35)
 q.resetSamples();for(let i=0;i<20;i++)q.observe(35)
 assert.equal(q.level,'high')
})
test('render cadence throttles without losing accumulated presentation time',()=>{
 const c=new RenderCadence()
 let draws=0,elapsed=0
 for(let i=0;i<120;i++){const dt=c.tick(1/120,60);if(dt!==null){draws++;elapsed+=dt}}
 assert.equal(draws,60);assert.ok(Math.abs(elapsed-1)<1e-8)
 c.reset();draws=0
 for(let i=0;i<120;i++)if(c.tick(1/120,30)!==null)draws++
 assert.equal(draws,30)
})
test('pixel ratio respects DPR, selected quality and total pixel budget',()=>{
 assert.equal(pixelRatio(1,'high',1280,720),1)
 assert.ok(pixelRatio(3,'low',1080,1920)<pixelRatio(3,'high',1080,1920))
 assert.ok((pixelRatio(3,'high',4000,3000)**2)*4000*3000<=2560*1440+1)
 assert.ok(Number.isFinite(pixelRatio(NaN,'low',0,0)))
})
test('unchanged HUD values do not repeat writes',()=>{
 const cache=new Map();let writes=0
 for(const x of ['a','a','b','b'])changedValue(cache,'score',x,()=>writes++)
 assert.equal(writes,2)
})
test('bounded reusable pool reuses released objects and never exceeds capacity',()=>{
 let n=0;const pool=new BoundedPool(2,()=>({id:++n}))
 const a=pool.take(),b=pool.take();assert.equal(pool.take(),undefined)
 pool.release(a);assert.equal(pool.take(),a);pool.release(a);pool.release(a);assert.equal(pool.take(),a);assert.equal(pool.take(),undefined);assert.equal(n,2);pool.release(b)
})
test('touch pointer ownership preserves simultaneous movement and multiple attacks',()=>{
 const t=new TouchInput()
 assert.equal(t.start(1,'move'),true);assert.equal(t.start(2,'aim'),true);assert.equal(t.start(3,0),true);assert.equal(t.start(4,2),true)
 assert.equal(t.start(5,'move'),false);assert.equal(t.start(3,4),false)
 t.move(1,2,0);assert.deepEqual(t.vector,[1,0]);assert.deepEqual([...t.attacks],[0,2])
 t.release(3);assert.deepEqual([...t.attacks],[2]);t.clear();assert.deepEqual(t.vector,[0,0]);assert.equal(t.attacks.size,0)
})
test('duplicate pointers on same attack cannot prematurely release or create duplicate attacks',()=>{
 const t=new TouchInput();assert.equal(t.start(1,0),true);assert.equal(t.start(2,0),true);assert.equal(t.attacks.size,1)
 t.release(1);assert.equal(t.attacks.has(0),true);t.release(2);assert.equal(t.attacks.size,0)
})
import * as T from 'three'
import { batchOpaqueMeshes } from '../src/scene/city.ts'
import { cameraBounds } from '../src/scene/performance.ts'
test('static batching preserves every local transform, material and geometry',()=>{
 const g=new T.Group(), geo=new T.BoxGeometry(), mat=new T.MeshBasicMaterial()
 const a=new T.Mesh(geo,mat), b=new T.Mesh(geo,mat);a.position.set(1,2,3);b.scale.set(2,3,4);g.add(a,b)
 a.updateMatrix();b.updateMatrix();const before=[a.matrix.clone(),b.matrix.clone()]
 assert.equal(batchOpaqueMeshes(g),1);assert.equal(g.children.length,1)
 const batch=g.children[0];assert.ok(batch instanceof T.InstancedMesh);assert.equal(batch.count,2);assert.equal(batch.material,mat);assert.equal(batch.geometry,geo)
 for(let i=0;i<2;i++){const m=new T.Matrix4();batch.getMatrixAt(i,m);assert.ok(m.equals(before[i]))}
})
test('conservative rigid camera bounds enclose full precise mesh bounds after pose transforms',()=>{
 const g=new T.Group(),mesh=new T.Mesh(new T.SphereGeometry(1,16,12),new T.MeshBasicMaterial())
 g.add(mesh);mesh.position.set(4,2,-1);mesh.rotation.set(.8,.3,.4);mesh.scale.set(1,3,2)
 const exact=new T.Box3().setFromObject(g,true);const b=cameraBounds(g,new T.Box3(),false)
 assert.ok(b.containsBox(exact))
})
import { equalBytes } from '../src/characters/assets.ts'
test('fast exact identity checks all words and odd tail bytes without hash collisions',()=>{
 for(let n=0;n<18;n++){
  const a=new Uint8Array(n).fill(10),b=a.slice()
  assert.equal(equalBytes(a.buffer,b.buffer),true)
  for(let i=0;i<n;i++){b[i]=11;assert.equal(equalBytes(a.buffer,b.buffer),false);b[i]=10}
  assert.equal(equalBytes(a.buffer,new ArrayBuffer(n+1)),false)
 }
})
import { AttackInputs } from '../src/ui/touch-input.ts'
test('held attacks preserve activation ordering and independent ownership across keyboard, mouse and touch',()=>{
 const h=new AttackInputs()
 assert.equal(h.press('key:KeyE',3),true)
 assert.equal(h.press('mouse:0',0),true)
 assert.equal(h.press('touch:7',3),false)
 assert.deepEqual([...h.parts()],[3,0])
 h.release('key:KeyE');assert.deepEqual([...h.parts()],[3,0])
 h.release('touch:7');assert.deepEqual([...h.parts()],[0])
 h.press('key:KeyE',3);assert.deepEqual([...h.parts()],[0,3]);h.clear();assert.deepEqual([...h.parts()],[])
})
