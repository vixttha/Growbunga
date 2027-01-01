import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {decodeFighter,guessJoints} from '../src/characters/import.ts'
import {Arena,Fighter} from '../src/game/arena.ts'
import {MotionTimeline} from '../src/characters/motion-timeline.ts'
globalThis.self=globalThis; globalThis.createImageBitmap=async()=>({width:1024,height:1024,close(){}})
test('M08 real weighted soles alternate visible clearance with one supported foot across growth',async()=>{
const a=await decodeFighter(Uint8Array.from(readFileSync('assets/fighters/frank.glb')).buffer),c=a.create(guessJoints(a.names)),f=new Fighter(0,0,0,0),meshes=[],tmp=new T.Vector3()
c.root.traverse(o=>{if(!o.isSkinnedMesh)return;const ix=o.geometry.getAttribute('skinIndex'),wt=o.geometry.getAttribute('skinWeight'),feet=[[],[]];for(let i=0;i<ix.count;i++)for(let k=0;k<2;k++){let w=0;const side=k?'Right':'Left';for(let j=0;j<4;j++)if([side+'Foot',side+'Toe'].includes(o.skeleton.bones[ix.getComponent(i,j)]?.name))w+=wt.getComponent(i,j);if(w>.5)feet[k].push(i)}meshes.push({o,feet})})
function snap(id,phase){
 c.poseMotion(f,{id,phase});c.root.updateMatrixWorld(true)
 const soles=[Infinity,Infinity],ranges=[[Infinity,-Infinity],[Infinity,-Infinity]]
 for(const {o,feet} of meshes)for(let k=0;k<2;k++)for(const j of feet[k]){const p=o.getVertexPosition(j,tmp).applyMatrix4(o.matrixWorld);soles[k]=Math.min(soles[k],p.y);ranges[k][0]=Math.min(ranges[k][0],p.x);ranges[k][1]=Math.max(ranges[k][1],p.x)}
 ranges.sort((x,y)=>x[0]-y[0]);return {soles,gap:ranges[1][0]-ranges[0][1],ground:new T.Box3().setFromObject(c.root,true).min.y}
}
try{
 for(const levels of [[0,0,0,0,0],[0,0,1,0,0],[0,0,0,1,0],[0,0,4,8,0],[12,4,8,12,4],[4,12,12,8,4],[12,12,12,12,12]]){
  f.levels=levels;f.moving=false;f.facing=0
  const rest=snap('M01',0),rows=[]
  for(let i=0;i<=16;i++){
   const phase=i/16,p=snap('M08',phase);rows.push(p)
   assert.ok(Math.min(...p.soles)<=.03&&p.ground>=-.0091&&p.gap>=Math.min(.005,rest.gap)-.001,JSON.stringify({levels,phase,p,rest}))
  }
  const minimum=levels.some(Boolean)?.005:.015
  for(let k=0;k<2;k++){
   const maximum=Math.max(...rows.map(r=>r.soles[k]-rest.soles[k]))
   assert.ok(maximum>=minimum,JSON.stringify({levels,shoe:k,maximum,minimum}))
   assert.ok(Math.abs(rows[0].soles[k]-rest.soles[k])<=.01&&Math.abs(rows.at(-1).soles[k]-rest.soles[k])<=.01,'turn endpoints must settle to the original shoe floor')
  }
  const peaks=[0,1].map(k=>rows.findIndex((r,i)=>r.soles[k]===Math.max(...rows.map(q=>q.soles[k]))))
  assert.ok(Math.abs(peaks[0]-peaks[1])>=2,'shoe lifts must alternate, not hop together')
 }
}finally{c.dispose();a.dispose()}
})

test('M08 actual Arena snap lifts sequential shoes, settles, and never alters authoritative movement',async()=>{
const a=await decodeFighter(Uint8Array.from(readFileSync('assets/fighters/frank.glb')).buffer),c=a.create(guessJoints(a.names)),meshes=[],tmp=new T.Vector3()
c.root.traverse(o=>{if(!o.isSkinnedMesh)return;const ix=o.geometry.getAttribute('skinIndex'),wt=o.geometry.getAttribute('skinWeight'),feet=[[],[]];for(let i=0;i<ix.count;i++)for(let k=0;k<2;k++){let w=0;const side=k?'Right':'Left';for(let j=0;j<4;j++)if([side+'Foot',side+'Toe'].includes(o.skeleton.bones[ix.getComponent(i,j)]?.name))w+=wt.getComponent(i,j);if(w>.5)feet[k].push(i)}meshes.push({o,feet})})
function snap(f,motion){
 const before=JSON.stringify(f);c.poseMotion(f,motion);assert.equal(JSON.stringify(f),before);c.root.updateMatrixWorld(true)
 const soles=[Infinity,Infinity],ranges=[[Infinity,-Infinity],[Infinity,-Infinity]]
 for(const {o,feet} of meshes)for(let k=0;k<2;k++)for(const j of feet[k]){const p=o.getVertexPosition(j,tmp).applyMatrix4(o.matrixWorld);soles[k]=Math.min(soles[k],p.y);ranges[k][0]=Math.min(ranges[k][0],p.x);ranges[k][1]=Math.max(ranges[k][1],p.x)}
 ranges.sort((x,y)=>x[0]-y[0]);return {soles,gap:ranges[1][0]-ranges[0][1],ground:new T.Box3().setFromObject(c.root,true).min.y}
}
try{
 for(const levels of [[0,0,0,0,0],[0,0,0,1,0],[12,4,8,12,4],[4,12,12,8,4],[12,12,12,12,12]]){
  const arena=new Arena('Survival',0),timeline=new MotionTimeline(),f=arena.player
  f.x=f.z=0;f.facing=0;f.levels=[...levels]
  const enemy=new Fighter(100,0,12,12,100000);enemy.wait=enemy.stun=9999;arena.enemies=[enemy]
  const ctx=()=>({wave:arena.wave,mode:'Survival',session:'live',combatCt:arena.combatCt,motionProfile:'frank',signatureContext:true,combo:arena.combos.snapshot(arena.combatCt,f.kills)})
  const step=yaw=>{arena.stepFixed(0,0,yaw,[]);timeline.update(arena.visualFighters,1/60,undefined,ctx());return timeline.selection(f)}
  let s;for(let i=0;i<100;i++)s=step(0)
  const before=snap(f,s),rows=[]
  for(let i=0;i<30;i++){
   s=step(Math.PI/2);const p=snap(f,s)
   assert.ok(Math.abs(f.facing-Math.PI/2)<1e-12&&f.x===0&&f.z===0)
   if(s.id==='M08'){
    rows.push(p)
    assert.ok(Math.min(...p.soles)<=.035&&p.ground>=-.0091,JSON.stringify({levels,p}))
   }
  }
  assert.ok(rows.length>=3&&s.id!=='M08','real snap never settled')
  const limit=levels.some(Boolean)?.005:.012
  for(let k=0;k<2;k++)assert.ok(Math.max(...rows.map(r=>r.soles[k]-before.soles[k]))>=limit,JSON.stringify({levels,shoe:k,lift:Math.max(...rows.map(r=>r.soles[k]-before.soles[k]))}))
 }
}finally{c.dispose();a.dispose()}
})

test('M08 first and interrupted stationary turn maintain continuous root-relative shoe placement',async()=>{
 const asset=await decodeFighter(Uint8Array.from(readFileSync('assets/fighters/frank.glb')).buffer),c=asset.create(guessJoints(asset.names)),feet=[]
 c.root.traverse(o=>{if(o.isBone&&/Foot$/.test(o.name))feet.push(o)});assert.equal(feet.length,2)
 const pose=(f,s)=>{
  const before=JSON.stringify(f);c.poseMotion(f,s);assert.equal(JSON.stringify(f),before);c.root.updateMatrixWorld(true)
  return feet.map(b=>c.root.worldToLocal(b.getWorldPosition(new T.Vector3())))
 }
 try{
  for(const levels of [[0,0,0,0,0],[0,0,0,1,0],[12,4,8,12,4]])for(const interrupt of ['attack','move','reverse']){
   const a=new Arena('Survival',0),t=new MotionTimeline(),f=a.player
   f.x=f.z=0;f.facing=0;f.levels=[...levels]
   const enemy=new Fighter(100,0,12,12,100000);enemy.wait=enemy.stun=9999;a.enemies=[enemy]
   const ctx=()=>({wave:a.wave,mode:'Survival',session:'live',combatCt:a.combatCt,motionProfile:'frank',signatureContext:true,combo:a.combos.snapshot(a.combatCt,f.kills)})
   const step=(yaw,x=0,z=0)=>{a.stepFixed(x,z,yaw,[]);t.update(a.visualFighters,1/60,undefined,ctx());return t.selection(f)}
   let s;for(let i=0;i<100;i++)s=step(0)
   let prior=pose(f,s);s=step(Math.PI/2);assert.equal(s.id,'M08');let p=pose(f,s)
   assert.ok(p.every((v,k)=>v.distanceTo(prior[k])<.025),'stationary first pose pops relative to authoritative root '+levels)
   for(let i=0;i<3;i++){s=step(Math.PI/2);p=pose(f,s)}
   assert.equal(s.id,'M08');prior=p
   if(interrupt==='attack'){assert.ok(a.queueAttack(0,0));s=step(Math.PI/2);assert.equal(s.id,'A01')}
   else if(interrupt==='move'){s=step(Math.PI/2,0,1);assert.ok(f.moving)}
   else{s=step(-Math.PI/2)}
   // Reverse baseline has a separate stale-direction RED in the timeline
   // suite. This witness checks the visible pose conditional on that state.
   p=pose(f,s);assert.ok(p.every((v,k)=>v.distanceTo(prior[k])<.035),`stationary ${interrupt} popped a shoe relative to root ${levels}`)
   for(let i=0;i<20;i++){s=step(f.facing);pose(f,s);assert.ok(new T.Box3().setFromObject(c.root,true).min.y>=-.0091)}
  }
 }finally{c.dispose();asset.dispose()}
})

test('M08 reduced motion dampens the stationary shoe lift without losing support or changing the actor',async()=>{
 const a=await decodeFighter(Uint8Array.from(readFileSync('assets/fighters/frank.glb')).buffer),c=a.create(guessJoints(a.names)),f=new Fighter(0,0,0,0),feet=[]
 c.root.traverse(o=>{if(o.isBone&&/Foot$/.test(o.name))feet.push(o)})
 const beforeWindow=Object.getOwnPropertyDescriptor(globalThis,'window')
 let reduced=false
 Object.defineProperty(globalThis,'window',{configurable:true,value:{matchMedia:()=>({matches:reduced})}})
 try{
  const pose=(id,phase)=>{const before=JSON.stringify(f);c.poseMotion(f,{id,phase});assert.equal(JSON.stringify(f),before);c.root.updateMatrixWorld(true);assert.ok(new T.Box3().setFromObject(c.root,true).min.y>=-.0091);return feet.map(b=>c.root.worldToLocal(b.getWorldPosition(new T.Vector3())))}
  for(const levels of [[0,0,0,0,0],[12,4,8,12,4]]){
   f.levels=levels;f.facing=0;f.moving=false;reduced=false
   const rest=pose('M01',0)
   for(const phase of [.22,.78]){
    reduced=false;const normal=pose('M08',phase)
    reduced=true;const comfort=pose('M08',phase)
    const k=phase<.5?1:0
    assert.ok(comfort[k].distanceTo(rest[k])<normal[k].distanceTo(rest[k])+.001,'comfort motion exceeds standard foot excursion')
   }
  }
 }finally{if(beforeWindow)Object.defineProperty(globalThis,'window',beforeWindow);else delete globalThis.window;c.dispose();a.dispose()}
})

test('M08 rapid alternating yaw reentry preserves a bounded visible handoff and settles',async()=>{
 const asset=await decodeFighter(Uint8Array.from(readFileSync('assets/fighters/frank.glb')).buffer),c=asset.create(guessJoints(asset.names)),feet=[]
 c.root.traverse(o=>{if(o.isBone&&/Foot$/.test(o.name))feet.push(o)})
 try{
  for(const levels of [[0,0,0,0,0],[12,4,8,12,4]]){
   const a=new Arena('Survival',0),t=new MotionTimeline(),f=a.player;f.x=f.z=0;f.facing=0;f.levels=[...levels]
   const enemy=new Fighter(100,0,12,12,100000);enemy.stun=enemy.wait=9999;a.enemies=[enemy]
   const ctx=()=>({wave:a.wave,mode:'Survival',session:'live',combatCt:a.combatCt,motionProfile:'frank',signatureContext:true,combo:a.combos.snapshot(a.combatCt,f.kills)})
   const step=yaw=>{a.stepFixed(0,0,yaw,[]);t.update(a.visualFighters,1/60,undefined,ctx());return t.selection(f)}
   const pose=s=>{const b=JSON.stringify(f);c.poseMotion(f,s);assert.equal(JSON.stringify(f),b);c.root.updateMatrixWorld(true);const p=feet.map(b=>c.root.worldToLocal(b.getWorldPosition(new T.Vector3())));assert.ok(new T.Box3().setFromObject(c.root,true).min.y>=-.0091);return p}
   for(let i=0;i<100;i++)step(0)
   for(let i=0;i<16;i++){
    let s=step(Math.PI/2);assert.equal(s.id,'M08')
    step(Math.PI/2);s=step(Math.PI/2);const prior=pose(s)
    s=step(-Math.PI/2);assert.notEqual(s.id,'M08');if(i===0)assert.equal(s.stationaryExit?.right,true,'right-supported exit must retain its direction')
    const opposite=pose(s);assert.ok(opposite.every((p,k)=>p.distanceTo(prior[k])<.035),'left reversal dropped active stationary support')
    s=step(Math.PI/2);assert.equal(s.id,'M08');const active=pose(s);assert.ok(active.every((p,k)=>p.distanceTo(opposite[k])<.035),'rapid M08 reentry popped shoe support')
    if(s.stationaryExit)assert.ok(s.stationaryExit.phase>=0&&s.stationaryExit.phase<=1&&s.stationaryExit.weight>=0&&s.stationaryExit.weight<=1)
   }
   let last;for(let i=0;i<50;i++){last=step(Math.PI/2);pose(last)}
   assert.notEqual(last.id,'M08');assert.equal(last.stationaryExit,undefined);assert.equal(f.x,0);assert.equal(f.z,0)
  }
 }finally{c.dispose();asset.dispose()}
})
