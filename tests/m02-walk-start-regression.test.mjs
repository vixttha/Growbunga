import test from 'node:test'
import assert from 'node:assert/strict'
import {Arena,Fighter} from '../src/game/arena.ts'
import {MotionTimeline} from '../src/characters/motion-timeline.ts'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {decodeFighter,guessJoints} from '../src/characters/import.ts'

function setup(mode) {
 const arena=new Arena(mode,0),timeline=new MotionTimeline(),f=arena.player
 f.x=f.z=0;f.facing=0
 const enemy=new Fighter(100,0,-12,-12,100000);enemy.wait=enemy.stun=9999;arena.enemies=[enemy]
 const context=()=>({wave:arena.wave,mode,session:'live',combatCt:arena.combatCt,motionProfile:'frank',signatureContext:true,combo:arena.combos.snapshot(arena.combatCt,f.kills)})
 timeline.update(arena.visualFighters,0,undefined,context())
 const step=(x,z)=>{arena.stepFixed(x,z,0,[]);timeline.update(arena.visualFighters,1/60,undefined,context());return timeline.selection(f)}
 return {arena,f,timeline,step}
}
const directions=[['forward',0,1,'M03'],['back',0,-1,'M04'],['left',1,0,'M05'],['right',-1,0,'M06'],['forwardLeft',1,1,'M10'],['forwardRight',-1,1,'M11'],['backLeft',1,-1,'M12'],['backRight',-1,-1,'M13']]
for(const mode of ['Survival','Boss Fight','Height Race'])test('M02 '+mode+' start is driven by real displacement and retains direction',()=>{
 for(const [direction,x,z,next] of directions){
  const {f,step}=setup(mode)
  let started=0,settled=false
  for(let i=0;i<32;i++){
   const before=[f.x,f.z],s=step(x,z)
   if(s.id==='M02'){
    assert.ok(Math.hypot(f.x-before[0],f.z-before[1])>1e-7,'M02 advanced without translation')
    assert.equal(s.startDirection,direction)
    started++
   }
   if(s.id===next)settled=true
  }
  assert.ok(started>0&&settled,direction+' must start and hand off to '+next)
 }
})
test('M02 cannot pretend to take a step against a wall from rest',()=>{
 const {f,step}=setup('Survival')
 for(let i=0;i<360;i++)step(0,1)
 for(let i=0;i<30;i++)step(0,0)
 let prior
 for(let i=0;i<12;i++){
  const old=[f.x,f.z],s=step(0,1)
  assert.ok(Math.hypot(f.x-old[0],f.z-old[1])<1e-7,'wall witness not blocked')
  if(s.id==='M02'&&prior?.id==='M02')assert.equal(s.phase,prior.phase,'blocked start advanced phase')
  prior=s
 }
})
globalThis.self=globalThis;globalThis.createImageBitmap=async()=>({width:1024,height:1024,close(){}})
for(const kind of ['raw cadence','directional handoff'])test('M02 actual shoe pose '+kind,async()=>{
 const a=await decodeFighter(Uint8Array.from(readFileSync('assets/fighters/frank.glb')).buffer),c=a.create(guessJoints(a.names)),f=new Fighter(0,0,0,0);f.facing=0;f.moving=true
 const feet=[];c.root.traverse(o=>{if(o.isBone&&/Foot$/.test(o.name))feet.push(o)});assert.equal(feet.length,2)
 function pose(id,phase,direction,rawWalk){f.walk=rawWalk;const before=JSON.stringify(f);c.poseMotion(f,{id,phase,...(direction?{startDirection:direction}:{})});c.root.updateMatrixWorld(true);assert.equal(JSON.stringify(f),before);assert.ok(new T.Box3().setFromObject(c.root,true).min.y>=-.0091);return feet.map(o=>o.getWorldPosition(new T.Vector3()))}
 try{
  if(kind==='raw cadence'){const a0=pose('M02',.5,'forward',0),b0=pose('M02',.5,'forward',100);assert.ok(a0.every((p,i)=>p.distanceTo(b0[i])<1e-7),'raw walk changes fixed start phase');return}
  for(const levels of [[0,0,0,0,0],[12,4,8,12,4],[0,0,12,0,0],[0,0,0,12,0]]){
   f.levels=levels
   for(const [direction,x,z,next] of directions){
    const start=pose('M02',1,direction,0),nextPose=pose(next,0,undefined,0)
    // At neutral the endpoints coincide; grown ankle rotations must remain
    // deformation-safe rather than reproduce an unsafe inherited gait pose.
    // The next test verifies the actual blended transfer, not an instant swap.
    if(!levels.some(Boolean))assert.ok(start.every((p,i)=>p.distanceTo(nextPose[i])<.015),'neutral start to '+next+' foot discontinuity')
    else{
     const initial=pose('M02',0,direction,0),axis=new T.Vector3(x,0,z).normalize()
     const transfer=start.map((p,i)=>p.clone().sub(initial[i]).dot(axis))
     assert.ok(Math.abs(transfer[0]-transfer[1])>.06,'grown start lacks a real directional step: '+levels+' '+direction+' '+transfer)
    }
   }
  }
 }finally{c.dispose();a.dispose()}
})

test('M02 actual first settled directional gait frame does not pop the shoes',async()=>{
 const a=await decodeFighter(Uint8Array.from(readFileSync('assets/fighters/frank.glb')).buffer),c=a.create(guessJoints(a.names))
 const feet=[];c.root.traverse(o=>{if(o.isBone&&/Foot$/.test(o.name))feet.push(o)});assert.equal(feet.length,2)
 try{for(const levels of [[0,0,0,0,0],[12,4,8,12,4],[0,0,2,0,0],[0,0,0,2,0],[0,0,12,0,0],[0,0,0,12,0]])for(const [direction,x,z,next] of directions){
  const {f,step}=setup('Survival');f.levels=levels;let last,seen=false,frames=0,previousGait
  for(let i=0;i<40;i++){
   const old=[f.x,f.z],s=step(x,z);const travelled=Math.hypot(f.x-old[0],f.z-old[1]);c.poseMotion(f,s);c.root.updateMatrixWorld(true);const rootPos=c.root.getWorldPosition(new T.Vector3()),pos=feet.map(o=>o.getWorldPosition(new T.Vector3()).sub(rootPos))
   if(s.id===next&&last?.id==='M02'){
    assert.ok(pos.every((p,i)=>p.distanceTo(last.pos[i])<.015),'start handoff pops shoe: '+direction+' '+pos.map((p,i)=>p.distanceTo(last.pos[i])))
    seen=true
   }
   if(seen&&last){
    // Compare with the existing settled gait at the same phase and travel:
    // a fast swing is not a transition pop. Bound added velocity by 30 mm
    // per tick above the larger of actual gait velocity and stance travel.
    const reference={...s,startExit:undefined,blend:undefined}
    c.poseMotion(f,reference);c.root.updateMatrixWorld(true)
    const baseRoot=c.root.getWorldPosition(new T.Vector3()),gait=feet.map(o=>o.getWorldPosition(new T.Vector3()).sub(baseRoot))
    if(previousGait)assert.ok(pos.every((p,i)=>p.distanceTo(last.pos[i])<=Math.max(1.6*travelled,gait[i].distanceTo(previousGait[i]))+.03),'excess transfer motion '+direction+' '+levels+' '+frames)
    if(!s.startExit)assert.ok(pos.every((p,i)=>p.distanceTo(gait[i])<1e-6),'outgoing layer survived the completed fade')
    previousGait=gait
    if(++frames===12)break
   }
   last={id:s.id,pos}
  }
  assert.ok(seen&&frames===12,'missing full actual handoff '+direction)
 }}finally{c.dispose();a.dispose()}
})

test('M02 outgoing start layer yields to real accepted attack impact, and zero time holds phase',async()=>{
 const asset=await decodeFighter(Uint8Array.from(readFileSync('assets/fighters/frank.glb')).buffer),c=asset.create(guessJoints(asset.names))
 try{
  const {arena,f,timeline,step}=setup('Survival')
  for(let i=0;i<4;i++)step(0,1)
  const prior=timeline.selection(f);assert.equal(prior.id,'M02')
  const ctx={wave:arena.wave,mode:'Survival',session:'live',combatCt:arena.combatCt,motionProfile:'frank',signatureContext:true,combo:arena.combos.snapshot(arena.combatCt,f.kills)}
  timeline.update(arena.visualFighters,0,undefined,ctx)
  assert.deepEqual(timeline.selection(f),prior)
  assert.ok(arena.queueAttack(0,0))
  let s=step(0,0)
  assert.notEqual(s.id,'M02');assert.equal(s.startExit?.direction,'forward')
  let landed=false
  for(let i=0;i<40;i++){
   const before=JSON.stringify(f);c.poseMotion(f,s);c.root.updateMatrixWorld(true)
   assert.equal(JSON.stringify(f),before)
   assert.ok(new T.Box3().setFromObject(c.root,true).min.y>=-.0091)
   if(f.attacks.some(a=>a.landed)){landed=true;assert.equal(s.startExit,undefined)}
   s=step(0,0)
  }
  assert.ok(landed);assert.equal(s.startExit,undefined)
 }finally{c.dispose();asset.dispose()}
})
