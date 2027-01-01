import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Quaternion } from 'three'
const path='../src/characters/motion-foundation.ts'
const load=async()=>import(path)
const ids=[...Array.from({length:9},(_,i)=>`M0${i+1}`),...['A','H','K'].flatMap(c=>Array.from({length:7},(_,i)=>`${c}0${i+1}`)),...Array.from({length:5},(_,i)=>`G0${i+1}`),...Array.from({length:4},(_,i)=>`S0${i+1}`)]
test('original 39 immutable semantic roles and exact source classification',async()=>{
 const {motionRoles,motionSources}=await load()
 assert.deepEqual(Object.keys(motionRoles).slice(0,39),ids)
 assert.deepEqual(Object.fromEntries(['authored','mirror','shared','procedural'].map(k=>[k,ids.map(id=>motionRoles[id]).filter(r=>r.method===k).length])),{authored:21,mirror:10,shared:2,procedural:6})
 assert.equal(new Set(ids.map(id=>motionRoles[id]).filter(r=>r.method==='authored').map(r=>r.source)).size,21)
 assert.ok(Object.isFrozen(motionRoles)&&Object.isFrozen(motionSources))
 const registry=readFileSync(new URL('../authoring/template/role-registry.csv',import.meta.url),'utf8')
 for(const id of ids)assert.ok(registry.includes(`${id},shared,100,`),id)
})
test('all 33 authored/mirror/shared roles sample finite normalized distinct motion, seamless loops and true holds',async()=>{
 const {motionRoles,sampleMotion}=await load();const distinct=new Set()
 for(const id of ids){const r=motionRoles[id]
  if(r.method==='procedural')continue
  const samples=[0,.125,.25,.5,.75,.875,1].map(t=>sampleMotion(id,t))
  for(const sample of samples)for(const q of Object.values(sample))assert.ok(q.length===4&&q.every(Number.isFinite)&&Math.abs(Math.hypot(...q)-1)<1e-6,id)
  if(r.mode==='L')assert.deepEqual(samples[0],samples[6],id)
  if(r.mode==='H')assert.deepEqual(samples[0],samples[6],id)
  else assert.ok(new Set(samples.map(s=>JSON.stringify(s))).size>1,id)
  if(r.method==='authored'){const key=JSON.stringify(samples);assert.ok(!distinct.has(key),id);distinct.add(key)}
 }
 assert.equal(distinct.size,21)
})
test('mirroring acts on axial rotation with correct anatomical side and no source mutation',async()=>{
 const {sampleMotion}=await load()
 for(const [a,b] of [['M05','M06'],['M07','M08'],['A01','A02'],['A03','A04'],['A06','A07'],['H01','H02'],['H03','H04'],['H06','H07'],['K01','K02'],['K03','K04']]){
  const left=sampleMotion(a,.5),right=sampleMotion(b,.5)
  for(const [name,q] of Object.entries(left)){
   const mirror=name.startsWith('Left')?'Right'+name.slice(4):name.startsWith('Right')?'Left'+name.slice(5):name
   const expected=new Quaternion(q[0],-q[1],-q[2],q[3]);assert.ok(expected.angleTo(new Quaternion(...right[mirror]))<1e-6,`${a}:${name}`)
  }
 }
 assert.throws(()=>sampleMotion('bogus',.5));assert.throws(()=>sampleMotion('M01',NaN));assert.throws(()=>sampleMotion('G01',.5))
})
test('motion role selection prioritizes terminal, accepted attack, hit, transition and movement; no elapsed clock mutation',async()=>{
 const {selectMotion}=await load()
 const base={facing:0,walk:0,moving:false,attacks:[],death:null,time:2,ready:false,win:false}
 assert.equal(selectMotion(base).id,'M01')
 assert.equal(selectMotion({...base,ready:true}).id,'S02')
 assert.equal(selectMotion({...base,win:true}).id,'S03')
 assert.equal(selectMotion({...base,moving:true,direction:'left'}).id,'M05')
 assert.equal(selectMotion({...base,moving:true,direction:'right'}).id,'M06')
 assert.equal(selectMotion({...base,moving:true,direction:'back'}).id,'M04')
 assert.equal(selectMotion({...base,moving:true,direction:'forward'}).id,'M03')
 assert.equal(selectMotion({...base,transition:{kind:'start',phase:.5}}).id,'M02')
 assert.equal(selectMotion({...base,transition:{kind:'stop',phase:.5}}).id,'M09')
 assert.equal(selectMotion({...base,transition:{kind:'turnLeft',phase:.5}}).id,'M07')
 assert.equal(selectMotion({...base,transition:{kind:'turnRight',phase:.5}}).id,'M08')
 assert.equal(selectMotion({...base,transition:{kind:'spawn',phase:.5}}).id,'S01')
 assert.equal(selectMotion({...base,hit:{part:3,stomp:true,phase:.5}}).id,'H07')
 for(const [part,stomp,id] of [[0,false,'A01'],[1,false,'A02'],[2,false,'A03'],[3,false,'A04'],[4,false,'A05'],[2,true,'A06'],[3,true,'A07']]){
  const f={...base,hit:{part:0,stomp:false,phase:.5},attacks:[{part,stomp,windup:.2,elapsed:.2,landed:true}],death:null};const before=JSON.stringify(f)
  assert.deepEqual(selectMotion(f),{id,phase:.5});assert.equal(JSON.stringify(f),before)
 }
 assert.equal(selectMotion({...base,death:{part:4,stomp:false,age:.2,duration:.5}}).id,'K05')
 assert.deepEqual(selectMotion({...base,death:{part:4,stomp:false,age:.5,duration:.5}}),{id:'S04',phase:1,holdSource:'K05'})
})
