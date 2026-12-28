import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3, Quaternion, Box3 } from 'three'
import { Arena, Fighter, moveStats, height, boundary } from '../src/game/arena.ts'
import { createMascot } from '../src/characters/mascot.ts'
import { importFighter } from '../src/characters/import.ts'
import { makeGlbFixture, mutateGlb } from './fixtures/glb-builder.mjs'

const dt=1/60
const empty=()=>{const g=new Arena('Survival',0);g.enemies=[];return g}
const close=(a,b,tol=1e-8)=>assert.ok(Math.abs(a-b)<=tol,`${a} != ${b}`)
const makeAttack=(part,angle=0)=>{const s=moveStats(part,0);return {...s,part,angle,elapsed:s.windup,landed:true}}
const place=(g,id,x,z,hp=100)=>{const e=new Fighter(id,1,x,z,hp);e.wait=999;e.stun=999;g.enemies.push(e);return e}

test('D-F01 analog magnitude is proportional; diagonal and mixed sources cannot exceed full speed',()=>{
 const full=empty();full.step(dt,1,0);const speed=full.player.x
 for(const mag of [0,.15,.5,1]){
   const g=empty();g.step(dt,mag,0);close(g.player.x,speed*mag)
 }
 for(const [x,z] of [[1,1],[1.5,1],[2,0]]){
   const g=empty();const before=g.player.z;g.step(dt,x,z);close(Math.hypot(g.player.x,g.player.z-before),speed)
 }
})
test('D-F02 arm/neck growth does not enlarge the body footprint; leg growth capped',()=>{
 for(const boss of [false,true]){
  const f=new Fighter(1,0,0,0,100,boss);const base=f.radius
  f.kills=30;f.levels[0]=30;close(f.radius,base);assert.ok(f.size>height(0))
  f.kills=60;f.levels[4]=30;close(f.radius,base)
  f.kills=90;f.levels[2]=30;assert.ok(f.radius>base&&f.radius<=1.2)
  f.kills=190;f.levels[3]=100;assert.ok(f.radius<=1.2)
 }
})
test('D-F03 invalid attack part, angle, foreign actor and invalid stats leave arena state unchanged',()=>{
 const g=empty(),f=g.player
 const check=(actor,part,angle)=>{const before=JSON.stringify(actor);g.strike(actor,part,angle);assert.equal(JSON.stringify(actor),before)}
 for(const part of [-1,5,99,1.5,NaN,Infinity])check(f,part,0)
 for(const angle of [NaN,Infinity,-Infinity])check(f,0,angle)
 check(new Fighter(42,0,0,0),0,0)
 f.levels[0]=NaN;check(f,0,0)
 f.levels[0]=0;g.strike(f,0,Math.PI*7);g.stepFixed();assert.equal(f.attacks.length,1)
 assert.ok(Math.abs(f.attacks[0].angle)<=Math.PI)
})
const partIndex=[7,15,3,11,1]
test('D-F04 built-in attack displacements follow each saved angle despite another attack changing root facing',()=>{
 for(const model of [0,1,2])for(let part=0;part<5;part++){
   const c=createMascot(model,true),f=new Fighter(0,model,0,0)
   const sample=facing=>{
    f.facing=facing;f.attacks=[];c.pose(f,0);const idle=c.root.children[partIndex[part]].getWorldPosition(new Vector3())
    f.attacks=[makeAttack(part,0),makeAttack((part+1)%5,Math.PI)];c.pose(f,0)
    return c.root.children[partIndex[part]].getWorldPosition(new Vector3()).sub(idle)
   }
   const front=sample(0),opposite=sample(Math.PI)
   assert.ok(front.length()>0.1,`model ${model} part ${part} should have motion`)
   assert.ok(front.distanceTo(opposite)<1e-7,`model ${model} part ${part}: ${front.toArray()} != ${opposite.toArray()}`)
 }
})
test('D-F04 imported weighted and rigid attacks steer the rotation delta in attack direction without changing rest',async()=>{
 for(const [variant,fixture] of [
  ['validWeighted',makeGlbFixture('validWeighted')],
  ['validRigid',makeGlbFixture('validRigid')],
  ['rotated rigid parent',mutateGlb(json=>{json.nodes[0].rotation=[Math.sin(.2),0,0,Math.cos(.2)]},'validRigid')],
 ]){
  const template=await importFighter(new File([fixture.buffer],fixture.name,{type:fixture.mimeType}));const c=template.create([1,2,3,4,5])
  try{
   const f=new Fighter(0,3,0,0)
   for(const [part,name] of ['LeftArm','RightArm','LeftLeg','RightLeg','Neck'].entries()){
    const bone=c.root.getObjectByName(name);assert.ok(bone)
    const sample=facing=>{
     f.facing=facing;f.attacks=[];c.pose(f,0);const rest=bone.getWorldQuaternion(new Quaternion())
     f.attacks=[makeAttack(part,0),makeAttack((part+1)%5,Math.PI)];c.pose(f,0)
     const delta=bone.getWorldQuaternion(new Quaternion()).multiply(rest.invert())
     const box=new Box3().setFromObject(c.root,true);assert.ok([...box.min.toArray(),...box.max.toArray()].every(Number.isFinite))
     return delta
    }
    const first=sample(0),second=sample(Math.PI)
    assert.ok(first.angleTo(second)<1e-6,`${variant} ${name} delta mismatch: ${first.angleTo(second)}`)
   }
  }finally{c.dispose();template.dispose()}
 }
})
test('D-F05 coincident fighters in every arena corner separate without crossing bounds',()=>{
 for(const x of [-boundary,boundary])for(const z of [-boundary,boundary]){
  const g=empty();g.player.x=x;g.player.z=z;const e=place(g,1,x,z)
  g.step(dt)
  assert.ok(Math.hypot(g.player.x-e.x,g.player.z-e.z)>=g.player.radius+e.radius-1e-6,`corner ${x},${z} overlap`)
  for(const f of g.fighters)assert.ok(Math.abs(f.x)<=boundary&&Math.abs(f.z)<=boundary)
 }
})
test('D-F06 forward sectors have no near-behind bypass; stomp still reaches around',()=>{
 const g=empty();g.player.x=0;g.player.z=0
 const behind=place(g,1,0,.1),front=place(g,2,0,-.1),same=place(g,3,0,0)
 const jab=makeAttack(0,Math.PI)
 g.land(g.player,jab) // exact hit predicate, before movement separation
 assert.equal(behind.hp,100);assert.ok(front.hp<100);assert.equal(same.hp,100)
 const stomp={...moveStats(2,4),part:2,angle:Math.PI,elapsed:1,landed:true};g.land(g.player,stomp)
 assert.ok(behind.hp<100)
})

test('D-F03 malformed movement/clock or aim cannot create nonfinite arena state',()=>{
 const g=empty(),before=JSON.stringify(g.player)
 g.step(NaN,1,0,0);assert.equal(JSON.stringify(g.player),before)
 g.step(dt,0,0,0,Infinity);assert.equal(JSON.stringify(g.player),before)
 g.step(dt,Infinity,NaN,NaN)
 assert.ok([g.player.x,g.player.z,g.player.facing,g.time].every(Number.isFinite))
})
test('D-F05 crowded edge packing is bounded, deterministic and converges over ticks',()=>{
 const simulate=()=>{
  const g=empty();g.player.x=14;g.player.z=14
  for(let i=1;i<=9;i++)place(g,i,14,14)
  for(let t=0;t<60;t++)g.step(dt)
  const fighters=g.fighters
  let maxOverlap=0
  for(let i=0;i<fighters.length;i++)for(let j=i+1;j<fighters.length;j++){
   const a=fighters[i],b=fighters[j]
   maxOverlap=Math.max(maxOverlap,a.radius+b.radius-Math.hypot(a.x-b.x,a.z-b.z))
  }
  for(const f of fighters)assert.ok(Number.isFinite(f.x)&&Number.isFinite(f.z)&&Math.abs(f.x)<=boundary&&Math.abs(f.z)<=boundary)
  assert.ok(maxOverlap<.03,`residual overlap ${maxOverlap}`)
  return fighters.map(f=>[f.id,f.x,f.z])
 }
 assert.deepEqual(simulate(),simulate())
})
test('D-F06 sector boundary direction, range, angular wrap and close behind remain exact',()=>{
 for(const [d,angle,hit] of [[2.85,0,true],[2.85001,0,false],[1,.64-1e-6,true],[1,.64+1e-6,false],[.1,Math.PI,false]]){
  const g=empty();g.player.x=0;g.player.z=0
  const target=place(g,1,Math.sin(angle)*d,Math.cos(angle)*d)
  g.land(g.player,makeAttack(0,2*Math.PI));assert.equal(target.hp<100,hit,`d=${d}, angle=${angle}`)
 }
})

test('D-F04 nonuniform or reflected parent uses safe telegraph fallback for a mismatched attack, without changing admission',async()=>{
 for(const scale of [[1.3,.8,.7],[-1,1,1]]){
  const f=mutateGlb(json=>{json.nodes[0].scale=scale;json.nodes[0].rotation=[Math.sin(.2),0,0,Math.cos(.2)]},'validRigid')
  const imported=await importFighter(new File([f.buffer],f.name,{type:f.mimeType}))
  const costume=imported.create([1,2,3,4,5])
  try{
   const fighter=new Fighter(0,3,0,0),bone=costume.root.getObjectByName('LeftArm')
   fighter.facing=Math.PI;costume.pose(fighter,0);const rest=bone.quaternion.clone()
   fighter.attacks=[makeAttack(0,0),makeAttack(1,Math.PI)];costume.pose(fighter,0)
   assert.ok(bone.quaternion.angleTo(rest)<1e-7,'do not animate a misleading attack direction on an incompatible parent')
   const right=costume.root.getObjectByName('RightArm');const active=right.quaternion.clone()
   fighter.attacks=[];costume.pose(fighter,0);assert.ok(active.angleTo(right.quaternion)>0.1,'root-aligned attack still poses normally')
  }finally{costume.dispose();imported.dispose()}
 }
})

test('D-F04 steering does not worsen the existing living pose ground envelope across 720 poses',()=>{
 let count=0
 for(let model=0;model<3;model++){
  const c=createMascot(model,true)
  for(const level of [0,4,12,30])for(let part=0;part<5;part++)for(const phase of [.5,1,1.1]){
   const f=new Fighter(0,model,0,0);f.facing=0;f.levels[part]=level;f.kills=level
   const s=moveStats(part,level)
   const sample=angle=>{
    f.attacks=[{...s,part,angle,elapsed:phase*s.windup,landed:phase>=1}]
    c.pose(f,0);const b=new Box3().setFromObject(c.root,true)
    assert.ok([...b.min.toArray(),...b.max.toArray()].every(Number.isFinite))
    return b.min.y
   }
   const aligned=sample(0);count++
   for(const angle of [Math.PI/2,Math.PI,-Math.PI/2]){
    assert.ok(sample(angle)>=aligned-1e-6,`model ${model}, part ${part}, level ${level}, angle ${angle}`)
    count++
   }
  }
 }
 assert.equal(count,720)
})
