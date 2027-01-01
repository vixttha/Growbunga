import test from 'node:test'
import assert from 'node:assert/strict'
import {Arena,Fighter} from '../src/game/arena.ts'
import {MotionTimeline} from '../src/characters/motion-timeline.ts'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {decodeFighter,guessJoints} from '../src/characters/import.ts'

globalThis.self=globalThis;globalThis.createImageBitmap=async()=>({width:1024,height:1024,close(){}})
const directions=[['forward',0,1],['back',0,-1],['left',1,0],['right',-1,0],['forwardLeft',1,1],['forwardRight',-1,1],['backLeft',1,-1],['backRight',-1,-1]]
function setup(mode,levels){
 const arena=new Arena(mode,0),timeline=new MotionTimeline(),f=arena.player
 f.x=f.z=0;f.facing=0;f.levels=[...levels]
 const enemy=new Fighter(100,0,-12,-12,100000);enemy.wait=enemy.stun=9999;arena.enemies=[enemy]
 const ctx=()=>({wave:arena.wave,mode,session:'live',combatCt:arena.combatCt,motionProfile:'frank',signatureContext:true,combo:arena.combos.snapshot(arena.combatCt,f.kills)})
 timeline.update(arena.visualFighters,0,undefined,ctx())
 const step=(x,z)=>{arena.stepFixed(x,z,0,[]);timeline.update(arena.visualFighters,1/60,undefined,ctx());return timeline.selection(f)}
 return {arena,f,timeline,ctx,step}
}
for(const mode of ['Survival','Boss Fight','Height Race'])test('M09 '+mode+' retains real prior direction and does not move simulation on stop',()=>{
 for(const [direction,x,z] of directions)for(const ticks of [4,16,30]){
  const {f,step}=setup(mode,[0,0,0,0,0]);for(let i=0;i<ticks;i++)step(x,z)
  let count=0,prior
  for(let i=0;i<24;i++){
   const pos=[f.x,f.z],s=step(0,0)
   assert.ok(Math.hypot(f.x-pos[0],f.z-pos[1])<1e-7)
   if(s.id==='M09'){assert.equal(s.stopDirection,direction);if(prior!==undefined)assert.ok(s.phase>=prior);prior=s.phase;count++}
  }
  assert.ok(count>0&&count<24,'stop did not settle')
 }
})
test('M09 actual settled forward stop retains a planted shoe instead of sliding both soles',async()=>{
 const asset=await decodeFighter(Uint8Array.from(readFileSync('assets/fighters/frank.glb')).buffer),c=asset.create(guessJoints(asset.names))
 const {f,step}=setup('Survival',[0,0,0,0,0]),meshes=[],v=new T.Vector3()
 c.poseMotion(f,{id:'M01',phase:0});c.root.updateMatrixWorld(true)
 c.root.traverse(o=>{
  if(!o.isSkinnedMesh)return
  const ix=o.geometry.getAttribute('skinIndex'),wt=o.geometry.getAttribute('skinWeight'),all=[[],[]]
  for(let i=0;i<ix.count;i++)for(let k=0;k<2;k++){let w=0;const side=k?'Right':'Left';for(let j=0;j<4;j++)if([side+'Foot',side+'Toe'].includes(o.skeleton.bones[ix.getComponent(i,j)]?.name))w+=wt.getComponent(i,j);if(w>.5)all[k].push([i,o.getVertexPosition(i,v).applyMatrix4(o.matrixWorld).y])}
  const samples=all.map(a=>{const min=Math.min(...a.map(r=>r[1]));return a.filter(r=>r[1]<=min+.015).map(r=>r[0])})
  meshes.push({o,all:all.map(a=>a.map(r=>r[0])),samples})
 })
 function pose(s){const before=JSON.stringify(f);c.poseMotion(f,s);c.root.updateMatrixWorld(true);assert.equal(JSON.stringify(f),before)
  const points=[new T.Vector3(),new T.Vector3()],counts=[0,0],ys=[Infinity,Infinity]
  for(const {o,all,samples} of meshes)for(let k=0;k<2;k++){for(const j of all[k])ys[k]=Math.min(ys[k],o.getVertexPosition(j,v).applyMatrix4(o.matrixWorld).y);for(const j of samples[k]){points[k].add(o.getVertexPosition(j,v).applyMatrix4(o.matrixWorld));counts[k]++}}
  return {points:points.map((p,k)=>p.divideScalar(counts[k])),ys}
 }
 try{
  let s;for(let i=0;i<30;i++)s=step(0,1);let prior=pose(s),witness=0
  for(let i=0;i<20;i++){s=step(0,0);const curr=pose(s);if(s.id==='M09'&&curr.ys.every(y=>y<=.01)&&prior.ys.every(y=>y<=.01)){const dx=curr.points.map((p,k)=>Math.hypot(p.x-prior.points[k].x,p.z-prior.points[k].z));assert.ok(Math.min(...dx)<=.015,'both actual soles slide while planted: '+dx);witness++}prior=curr}
  assert.ok(witness>0,'no paired planted contact witness')
 }finally{c.dispose();asset.dispose()}
})

test('M09 actual stops retain a planted shoe across all directions and asymmetric growth',async()=>{
 const asset=await decodeFighter(Uint8Array.from(readFileSync('assets/fighters/frank.glb')).buffer),c=asset.create(guessJoints(asset.names))
 const v=new T.Vector3();let pairWitnesses=0
 try{for(const levels of [[0,0,0,0,0],[0,0,0,2,0],[12,4,8,12,4]]){
 const {f}=setup('Survival',levels),meshes=[]
 c.poseMotion(f,{id:'M01',phase:0});c.root.updateMatrixWorld(true)
 c.root.traverse(o=>{
  if(!o.isSkinnedMesh)return
  const ix=o.geometry.getAttribute('skinIndex'),wt=o.geometry.getAttribute('skinWeight'),all=[[],[]]
  for(let i=0;i<ix.count;i++)for(let k=0;k<2;k++){let w=0;const side=k?'Right':'Left';for(let j=0;j<4;j++)if([side+'Foot',side+'Toe'].includes(o.skeleton.bones[ix.getComponent(i,j)]?.name))w+=wt.getComponent(i,j);if(w>.5)all[k].push([i,o.getVertexPosition(i,v).applyMatrix4(o.matrixWorld).y])}
  const samples=all.map(a=>{const min=Math.min(...a.map(r=>r[1]));return a.filter(r=>r[1]<=min+.015).map(r=>r[0])})
  meshes.push({o,all:all.map(a=>a.map(r=>r[0])),samples})
 })
 function pose(f,s){const before=JSON.stringify(f);c.poseMotion(f,s);c.root.updateMatrixWorld(true);assert.equal(JSON.stringify(f),before)
  const points=[new T.Vector3(),new T.Vector3()],counts=[0,0],ys=[Infinity,Infinity]
  for(const {o,all,samples} of meshes)for(let k=0;k<2;k++){for(const j of all[k])ys[k]=Math.min(ys[k],o.getVertexPosition(j,v).applyMatrix4(o.matrixWorld).y);for(const j of samples[k]){points[k].add(o.getVertexPosition(j,v).applyMatrix4(o.matrixWorld));counts[k]++}}
  return {points:points.map((p,k)=>p.divideScalar(counts[k])),ys}
 }
 for(const [direction,x,z] of directions)for(const ticks of [9,16,30]){
  const {f,step}=setup('Survival',levels)
  let s;for(let i=0;i<ticks;i++)s=step(x,z);let prior=pose(f,s),stops=0
  for(let i=0;i<20;i++){
   s=step(0,0);const curr=pose(f,s)
   if(s.id==='M09'&&curr.ys.every(y=>y<=.01)&&prior.ys.every(y=>y<=.01)){
    const dx=curr.points.map((p,k)=>Math.hypot(p.x-prior.points[k].x,p.z-prior.points[k].z))
    assert.ok(Math.min(...dx)<=.015,'both actual soles slide while planted: '+direction+' '+levels+' '+ticks+' tick '+i+' '+dx)
    pairWitnesses++
   }
   if(s.id==='M09'){stops++;assert.ok(Math.min(...curr.ys)<=.035,'stop unsupported '+direction+' '+levels+' '+ticks+' '+i)}
   prior=curr
  }
  assert.ok(stops>0,'missing stop witness '+direction+' '+levels+' '+ticks)
 }
 }assert.ok(pairWitnesses>0,'no paired planted contact witnesses across matrix')}finally{c.dispose();asset.dispose()}
})

test('M09 interrupted start-to-gait fade preserves the actual first stop frame',async()=>{
 const asset=await decodeFighter(Uint8Array.from(readFileSync('assets/fighters/frank.glb')).buffer),c=asset.create(guessJoints(asset.names)),feet=[]
 c.root.traverse(o=>{if(o.isBone&&/Foot$/.test(o.name))feet.push(o)});assert.equal(feet.length,2)
 try{
  for(const levels of [[0,0,0,0,0],[0,0,2,0,0],[0,0,0,2,0],[12,4,8,12,4]])for(const [direction,x,z] of directions)for(const length of [4,9,16,30]){
   const {f,step}=setup('Survival',levels);let s
   const pose=motion=>{const before=JSON.stringify(f);c.poseMotion(f,motion);c.root.updateMatrixWorld(true);assert.equal(JSON.stringify(f),before);const r=c.root.getWorldPosition(new T.Vector3());return feet.map(b=>b.getWorldPosition(new T.Vector3()).sub(r))}
   for(let i=0;i<length;i++)s=step(x,z)
   const previous=pose(s);s=step(0,0);assert.equal(s.id,'M09')
   const next=pose(s),distances=next.map((p,k)=>p.distanceTo(previous[k]))
   assert.ok(Math.max(...distances)<.015,'first stop frame pop '+direction+' '+levels+' length '+length+': '+distances)
  }
 }finally{c.dispose();asset.dispose()}
})

test('M09 zero-time does not advance the stop or admit an outgoing layer at accepted impact',async()=>{
 const asset=await decodeFighter(Uint8Array.from(readFileSync('assets/fighters/frank.glb')).buffer),c=asset.create(guessJoints(asset.names))
 try{
  const {arena,f,timeline,ctx,step}=setup('Survival',[0,0,0,0,0])
  for(let i=0;i<30;i++)step(1,-1)
  let s;for(let i=0;i<5;i++)s=step(0,0)
  assert.equal(s.id,'M09');assert.equal(s.stopDirection,'backLeft')
  timeline.update(arena.visualFighters,0,undefined,ctx())
  assert.deepEqual(timeline.selection(f),s)
  assert.ok(arena.queueAttack(0,0));s=step(0,0);assert.notEqual(s.id,'M09')
  assert.equal(s.stopExit?.direction,'backLeft')
  let landed=false
  for(let i=0;i<40;i++){
   const before=JSON.stringify(f);c.poseMotion(f,s);c.root.updateMatrixWorld(true)
   assert.equal(JSON.stringify(f),before);assert.ok(new T.Box3().setFromObject(c.root,true).min.y>=-.0091)
   if(f.attacks.some(a=>a.landed)){landed=true;assert.equal(s.stopExit,undefined)}
   s=step(0,0)
  }
  assert.ok(landed);assert.equal(s.stopExit,undefined)
 }finally{c.dispose();asset.dispose()}
})

test('M09 full release settles into the actual idle with a bounded last-frame handoff',async()=>{
 const asset=await decodeFighter(Uint8Array.from(readFileSync('assets/fighters/frank.glb')).buffer),c=asset.create(guessJoints(asset.names)),feet=[]
 c.root.traverse(o=>{if(o.isBone&&/Foot$/.test(o.name))feet.push(o)})
 try{
  for(const levels of [[0,0,0,0,0],[12,4,8,12,4]])for(const [direction,x,z] of directions){
   const {f,step}=setup('Survival',levels);let s,prev,settled=false
   for(let i=0;i<25;i++)s=step(x,z)
   for(let i=0;i<28;i++){
    const old=s;s=step(0,0);const before=JSON.stringify(f);c.poseMotion(f,s);c.root.updateMatrixWorld(true);assert.equal(JSON.stringify(f),before)
    const r=c.root.getWorldPosition(new T.Vector3()),positions=feet.map(b=>b.getWorldPosition(new T.Vector3()).sub(r))
    if(old.id==='M09'&&s.id!=='M09'){assert.ok(prev);assert.ok(positions.every((p,k)=>p.distanceTo(prev[k])<.015),'stop to idle first frame pops '+direction+' '+levels);settled=true}
    if(s.id==='M09')assert.ok(new T.Box3().setFromObject(c.root,true).min.y>=-.0091)
    prev=positions
   }
   assert.ok(settled);assert.equal(s.stopExit,undefined)
  }
 }finally{c.dispose();asset.dispose()}
})

test('M09 reduced-motion stop remains presentation-only and keeps first-frame continuity',async()=>{
 const asset=await decodeFighter(Uint8Array.from(readFileSync('assets/fighters/frank.glb')).buffer),c=asset.create(guessJoints(asset.names)),feet=[]
 c.root.traverse(o=>{if(o.isBone&&/Foot$/.test(o.name))feet.push(o)})
 const beforeWindow=Object.getOwnPropertyDescriptor(globalThis,'window')
 try{
  Object.defineProperty(globalThis,'window',{configurable:true,value:{matchMedia:()=>({matches:true})}})
  for(const [direction,x,z] of directions){
   const {f,step}=setup('Survival',[12,4,8,12,4]);let s
   const pose=motion=>{const old=JSON.stringify(f);c.poseMotion(f,motion);c.root.updateMatrixWorld(true);assert.equal(JSON.stringify(f),old);const r=c.root.getWorldPosition(new T.Vector3());return feet.map(b=>b.getWorldPosition(new T.Vector3()).sub(r))}
   for(let i=0;i<16;i++)s=step(x,z)
   const previous=pose(s);s=step(0,0);assert.equal(s.id,'M09')
   const first=pose(s);assert.ok(first.every((p,k)=>p.distanceTo(previous[k])<.015),'reduced-motion stop pop '+direction)
   for(let i=0;i<22;i++){s=step(0,0);pose(s);assert.ok(new T.Box3().setFromObject(c.root,true).min.y>=-.0091)}
  }
 }finally{
  if(beforeWindow)Object.defineProperty(globalThis,'window',beforeWindow);else delete globalThis.window
  c.dispose();asset.dispose()
 }
})

test('M09 early reversal hands off to a new real gait without lingering stop authority',async()=>{
 const asset=await decodeFighter(Uint8Array.from(readFileSync('assets/fighters/frank.glb')).buffer),c=asset.create(guessJoints(asset.names)),feet=[]
 c.root.traverse(o=>{if(o.isBone&&/Foot$/.test(o.name))feet.push(o)})
 try{for(const levels of [[0,0,0,0,0],[12,4,8,12,4]])for(const [direction,x,z] of directions){
  const {f,step}=setup('Survival',levels)
  let s;for(let i=0;i<30;i++)s=step(x,z);for(let i=0;i<5;i++)s=step(0,0)
  assert.equal(s.id,'M09')
  const pose=motion=>{const before=JSON.stringify(f);c.poseMotion(f,motion);c.root.updateMatrixWorld(true);assert.equal(JSON.stringify(f),before);const r=c.root.getWorldPosition(new T.Vector3());return feet.map(b=>b.getWorldPosition(new T.Vector3()).sub(r))}
  const prior=pose(s);s=step(-x,-z);assert.equal(s.id,'M02');assert.equal(s.stopExit?.direction,direction)
  const first=pose(s);assert.ok(first.every((p,k)=>p.distanceTo(prior[k])<.015),'M09 reversal pop '+direction+' '+levels)
  for(let i=0;i<25;i++){s=step(-x,-z);pose(s);assert.ok(new T.Box3().setFromObject(c.root,true).min.y>=-.0091)}
  assert.equal(s.stopExit,undefined)
 } }finally{c.dispose();asset.dispose()}
})
