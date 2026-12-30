import test from 'node:test'
import assert from 'node:assert/strict'
import {Arena,Fighter,boundary} from '../src/game/arena.ts'
import {MotionTimeline} from '../src/characters/motion-timeline.ts'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {decodeFighter,guessJoints} from '../src/characters/import.ts'
globalThis.self=globalThis;globalThis.createImageBitmap=async()=>({width:1024,height:1024,close(){}})
function setup(mode,levels=[0,0,0,0,0],startX=0){
 const arena=new Arena(mode,0),timeline=new MotionTimeline(),f=arena.player
 f.x=startX;f.z=0;f.facing=0;f.levels=[...levels]
 const enemy=new Fighter(100,0,-12,-12,100000);enemy.wait=enemy.stun=9999;arena.enemies=[enemy]
 const ctx=()=>({wave:arena.wave,mode,session:'live',combatCt:arena.combatCt,motionProfile:'frank',signatureContext:true,combo:arena.combos.snapshot(arena.combatCt,f.kills)})
 timeline.update(arena.visualFighters,0,undefined,ctx())
 const step=(x,z)=>{arena.stepFixed(x,z,0,[]);timeline.update(arena.visualFighters,1/60,undefined,ctx());return timeline.selection(f)}
 return {arena,f,timeline,ctx,step}
}
for(const mode of ['Survival','Boss Fight','Height Race'])test('M21 '+mode+' begins only on actual backward-to-right travel and settles',()=>{
 const {f,timeline,ctx,step}=setup(mode)
 for(let i=0;i<30;i++)step(0,-1)
 const prior=timeline.selection(f);assert.equal(prior.id,'M04')
 let s=step(-1,0);assert.equal(s.id,'M21')
 const start=s;for(let i=0;i<20;i++)timeline.update([f],0,undefined,ctx());assert.deepEqual(timeline.selection(f),start)
 let count=0
 for(let i=0;i<35;i++){const x=f.x,z=f.z,old=s;s=step(-1,0);if(s.id==='M21'){assert.ok(Math.hypot(f.x-x,f.z-z)>0);assert.ok(s.phase>=old.phase);count++}}
 assert.ok(count>0);assert.equal(s.id,'M06')
})
test('M21 actual rightward direction change preserves the prior first pose',async()=>{
 const asset=await decodeFighter(Uint8Array.from(readFileSync('assets/fighters/frank.glb')).buffer),c=asset.create(guessJoints(asset.names)),feet=[]
 c.root.traverse(o=>{if(o.isBone&&/Foot$/.test(o.name))feet.push(o)});assert.equal(feet.length,2)
 const pose=(f,s)=>{const before=JSON.stringify(f);c.poseMotion(f,s);c.root.updateMatrixWorld(true);assert.equal(JSON.stringify(f),before);const r=c.root.getWorldPosition(new T.Vector3());return feet.map(b=>b.getWorldPosition(new T.Vector3()).sub(r))}
 try{
  for(const levels of [[0,0,0,0,0],[0,0,0,2,0],[12,4,8,12,4]])for(const ticks of [16,30]){
   const {f,step}=setup('Survival',levels);let s;for(let i=0;i<ticks;i++)s=step(0,-1)
   const before=pose(f,s);s=step(-1,0);assert.equal(s.id,'M21')
   const next=pose(f,s);assert.ok(next.every((p,k)=>p.distanceTo(before[k])<.015),'actual root-relative direction switch pops '+levels+' '+ticks)
  }

 }finally{c.dispose();asset.dispose()}
})


test('M21 fixed-phase pose does not depend on raw Fighter.walk cadence',async()=>{
 const asset=await decodeFighter(Uint8Array.from(readFileSync('assets/fighters/frank.glb')).buffer),c=asset.create(guessJoints(asset.names)),feet=[]
 c.root.traverse(o=>{if(o.isBone&&/Foot$/.test(o.name))feet.push(o)});assert.equal(feet.length,2)
 const f=new Fighter(0,0,0,0);f.moving=true;f.facing=0
 const pose=()=>{c.poseMotion(f,{id:'M21',phase:.5});c.root.updateMatrixWorld(true);return feet.map(b=>b.getWorldPosition(new T.Vector3()))}
 try{f.walk=0;const a=pose();f.walk=2.3;const b=pose();assert.ok(a.every((p,k)=>p.distanceTo(b[k])<1e-8),'raw Fighter.walk changes fixed M21 phase')}finally{c.dispose();asset.dispose()}
})
test('M21 rightward transition cannot advance when the wall blocks real travel',()=>{
 const {f,step}=setup('Survival',[0,0,0,0,0],-boundary+.05)
 for(let i=0;i<30;i++)step(0,-1)
 let s=step(-1,0);assert.equal(s.id,'M21');assert.equal(f.x,-boundary)
 const first=s.phase
 for(let i=0;i<10;i++){
  const x=f.x,z=f.z;s=step(-1,0);assert.equal(f.x,x);assert.equal(f.z,z)
  assert.equal(s.id,'M21');assert.equal(s.phase,first,'stationary M21 advances transition')
 }
})

for(const [label,levels,input] of [['neutral',[0,0,0,0,0],1],['asymmetric growth',[12,4,8,12,4],.25],['mirrored asymmetric growth',[4,12,12,8,4],.25],['mild right growth',[0,0,0,1,0],.25],['moderate right growth',[0,0,4,8,0],.25]])test('M21 actual rightward cross-step keeps a world-space planted shoe '+label,async()=>{
 const asset=await decodeFighter(Uint8Array.from(readFileSync('assets/fighters/frank.glb')).buffer),c=asset.create(guessJoints(asset.names)),meshes=[],v=new T.Vector3()
 const {f,step}=setup('Survival',levels)
 c.poseMotion(f,{id:'M01',phase:0});c.root.updateMatrixWorld(true)
 c.root.traverse(o=>{
  if(!o.isSkinnedMesh)return
  const ix=o.geometry.getAttribute('skinIndex'),wt=o.geometry.getAttribute('skinWeight'),all=[[],[]]
  for(let i=0;i<ix.count;i++)for(let k=0;k<2;k++){let w=0;const side=k?'Right':'Left';for(let j=0;j<4;j++)if([side+'Foot',side+'Toe'].includes(o.skeleton.bones[ix.getComponent(i,j)]?.name))w+=wt.getComponent(i,j);if(w>.5)all[k].push([i,o.getVertexPosition(i,v).applyMatrix4(o.matrixWorld).y])}
  const samples=all.map(a=>{const min=Math.min(...a.map(r=>r[1]));return a.filter(r=>r[1]<=min+.015).map(r=>r[0])})
  meshes.push({o,all:all.map(a=>a.map(r=>r[0])),samples})
 })
 const pose=s=>{c.poseMotion(f,s);c.root.updateMatrixWorld(true);const points=[new T.Vector3(),new T.Vector3()],n=[0,0],ys=[Infinity,Infinity]
  for(const {o,all,samples} of meshes)for(let k=0;k<2;k++){for(const j of all[k])ys[k]=Math.min(ys[k],o.getVertexPosition(j,v).applyMatrix4(o.matrixWorld).y);for(const j of samples[k]){points[k].add(o.getVertexPosition(j,v).applyMatrix4(o.matrixWorld));n[k]++}}
  const r=c.root.getWorldPosition(new T.Vector3())
  return{ys,points:points.map((p,k)=>p.divideScalar(n[k]).sub(r).add(new T.Vector3(f.x,0,f.z)))}
 }
 try{
  let s;for(let i=0;i<30;i++)s=step(0,-1)
  let previous=pose(s),witness=0
  for(let i=0;i<22;i++){
   const old=s;s=step(-input,0);const p=pose(s)
   if(s.id==='M21'){
    assert.ok(Math.min(...p.ys)<=.035,'turn loses both supports')
    if(old.id==='M21'&&s.phase>.08&&s.phase<.93){
     const ds=p.points.map((q,k)=>p.ys[k]<=.035&&previous.ys[k]<=.035?Math.hypot(q.x-previous.points[k].x,q.z-previous.points[k].z):Infinity)
     if(ds.some(Number.isFinite)){assert.ok(Math.min(...ds)<.045,'turn skates every planted shoe '+ds+' phase '+s.phase);witness++}
    }
   }
   previous=p
  }
  assert.ok(witness>=2,'no actual world-space stance witness')
 }finally{c.dispose();asset.dispose()}
})

test('M21 hands off to settled right gait, early stop and accepted attack without a stale transition',async()=>{
 const asset=await decodeFighter(Uint8Array.from(readFileSync('assets/fighters/frank.glb')).buffer),c=asset.create(guessJoints(asset.names)),feet=[]
 c.root.traverse(o=>{if(o.isBone&&/Foot$/.test(o.name))feet.push(o)})
 const pose=(f,s)=>{const old=JSON.stringify(f);c.poseMotion(f,s);c.root.updateMatrixWorld(true);assert.equal(JSON.stringify(f),old);const r=c.root.getWorldPosition(new T.Vector3());return feet.map(b=>b.getWorldPosition(new T.Vector3()).sub(r))}
 try{for(const levels of [[0,0,0,0,0],[12,4,8,12,4]])for(const end of ['gait','stop','attack','reverse']){
  const {arena,f,timeline,ctx,step}=setup('Survival',levels);let s
  for(let i=0;i<30;i++)step(0,-1);s=step(-1,0);assert.equal(s.id,'M21')
  for(let i=0;i<3;i++)s=step(levels[2]===levels[3]?-1:-.25,0)
  const zero=s;timeline.update(arena.visualFighters,0,undefined,ctx());assert.deepEqual(timeline.selection(f),zero)
  let prior=pose(f,s)
  if(end==='gait'){
   for(let i=0;i<30;i++){const o=s;s=step(-1,0);const q=pose(f,s);if(o.id==='M21'&&s.id==='M06'){assert.ok(q.every((p,k)=>p.distanceTo(prior[k])<.015),'M21 to right gait pops');assert.ok(s.turnExit);break}prior=q}
   assert.equal(s.id,'M06')
  }else{
   if(end==='attack')assert.ok(arena.queueAttack(0,0))
   s=end==='reverse'?step(0,1):step(0,0)
   assert.notEqual(s.id,'M21')
   const q=pose(f,s);assert.ok(q.every((p,k)=>p.distanceTo(prior[k])<.015),'M21 interruption pops '+end+' '+levels)
   if(end==='stop'){assert.equal(s.id,'M09');assert.ok(s.stopFrom?.turnFrom)}
   else assert.ok(s.turnExit,'outgoing turn layer missing '+end)
  }
  let landed=false
  for(let i=0;i<40;i++){s=end==='gait'?step(-1,0):step(0,0);pose(f,s);assert.ok(new T.Box3().setFromObject(c.root,true).min.y>=-.0091);if(f.attacks.some(a=>a.landed)){landed=true;assert.equal(s.turnExit,undefined)}}
  if(end==='attack')assert.ok(landed)
  assert.equal(s.turnExit,undefined)
 }}finally{c.dispose();asset.dispose()}
})

test('M21 neutral endpoint is an actual right lateral gait plant, not a generic idle leg angle',async()=>{
 const asset=await decodeFighter(Uint8Array.from(readFileSync('assets/fighters/frank.glb')).buffer),c=asset.create(guessJoints(asset.names)),feet=[]
 c.root.traverse(o=>{if(o.isBone&&/Foot$/.test(o.name))feet.push(o)})
 const f=new Fighter(0,0,0,0);f.moving=true;f.facing=0;f.walk=0
 const pose=s=>{c.poseMotion(f,s);c.root.updateMatrixWorld(true);return feet.map(b=>b.getWorldPosition(new T.Vector3()))}
 try{const a=pose({id:'M21',phase:1}),options=[0,.5].map(p=>pose({id:'M06',phase:p}))
 assert.ok(options.some(b=>a.every((p,k)=>p.distanceTo(b[k])<.015)),'turn endpoint does not match either actual lateral plant')
 }finally{c.dispose();asset.dispose()}
})

test('M21 reduced-motion first-frame and interruptions remain continuous and presentation-only',async()=>{
 const asset=await decodeFighter(Uint8Array.from(readFileSync('assets/fighters/frank.glb')).buffer),c=asset.create(guessJoints(asset.names)),feet=[]
 c.root.traverse(o=>{if(o.isBone&&/Foot$/.test(o.name))feet.push(o)})
 const beforeWindow=Object.getOwnPropertyDescriptor(globalThis,'window')
 try{
  Object.defineProperty(globalThis,'window',{configurable:true,value:{matchMedia:()=>({matches:true})}})
  for(const levels of [[0,0,0,0,0],[12,4,8,12,4]]){
   const {f,step}=setup('Survival',levels);let s
   const pose=motion=>{const old=JSON.stringify(f);c.poseMotion(f,motion);c.root.updateMatrixWorld(true);assert.equal(JSON.stringify(f),old);const r=c.root.getWorldPosition(new T.Vector3());return feet.map(b=>b.getWorldPosition(new T.Vector3()).sub(r))}
   for(let i=0;i<30;i++)s=step(0,-1)
   const previous=pose(s);s=step(-1,0);assert.equal(s.id,'M21')
   const first=pose(s);assert.ok(first.every((p,k)=>p.distanceTo(previous[k])<.015),'reduced-motion turn pop '+levels)
   for(let i=0;i<2;i++)s=step(levels[2]===levels[3]?-1:-.25,0)
   const prior=pose(s);s=step(0,0);assert.equal(s.id,'M09');const settled=pose(s)
   assert.ok(settled.every((p,k)=>p.distanceTo(prior[k])<.015),'reduced-motion turn stop pop '+levels)
   for(let i=0;i<24;i++){s=step(0,0);pose(s);assert.ok(new T.Box3().setFromObject(c.root,true).min.y>=-.0091)}
  }
 }finally{if(beforeWindow)Object.defineProperty(globalThis,'window',beforeWindow);else delete globalThis.window;c.dispose();asset.dispose()}
})

test('M21 all 24 real mode/growth/entry cases retain support and continuous first and last frames',async()=>{
 const asset=await decodeFighter(Uint8Array.from(readFileSync('assets/fighters/frank.glb')).buffer),c=asset.create(guessJoints(asset.names)),feet=[],skins=[],v=new T.Vector3()
 c.root.traverse(o=>{if(o.isBone&&/Foot$/.test(o.name))feet.push(o);if(!o.isSkinnedMesh)return;const ix=o.geometry.getAttribute('skinIndex'),wt=o.geometry.getAttribute('skinWeight'),lists=[[],[]];for(let i=0;i<ix.count;i++)for(let k=0;k<2;k++){let w=0;const side=k?'Right':'Left';for(let j=0;j<4;j++)if([side+'Foot',side+'Toe'].includes(o.skeleton.bones[ix.getComponent(i,j)]?.name))w+=wt.getComponent(i,j);if(w>.5)lists[k].push(i)}skins.push({o,lists})})
 const pose=(f,s)=>{const before=JSON.stringify(f);c.poseMotion(f,s);c.root.updateMatrixWorld(true);assert.equal(JSON.stringify(f),before);const r=c.root.getWorldPosition(new T.Vector3()),ankles=feet.map(b=>b.getWorldPosition(new T.Vector3()).sub(r)),soles=[Infinity,Infinity];for(const {o,lists} of skins)for(let k=0;k<2;k++)for(const j of lists[k])soles[k]=Math.min(soles[k],o.getVertexPosition(j,v).applyMatrix4(o.matrixWorld).y);return {ankles,soles}}
 try{for(const mode of ['Survival','Boss Fight','Height Race'])for(const levels of [[0,0,0,0,0],[0,0,0,2,0],[12,4,8,12,4],[12,12,12,12,12]])for(const ticks of [16,30]){
  const {f,step}=setup(mode,levels);let s
  for(let i=0;i<ticks;i++)s=step(0,-1)
  let prior=pose(f,s),count=0,finished=false
  for(let i=0;i<24;i++){
   const old=s;s=step(-1,0);const next=pose(f,s)
   if(s.id==='M21'){count++;assert.ok(Math.min(...next.soles)<=.035,`${mode} ${levels} ${ticks}: both soles unsupported`);assert.ok(new T.Box3().setFromObject(c.root,true).min.y>=-.0091)}
   if(i===0||old.id==='M21'&&s.id==='M06')assert.ok(next.ankles.every((p,k)=>p.distanceTo(prior.ankles[k])<.015),`${mode} ${levels} ${ticks}: transition boundary popped`)
   if(old.id==='M21'&&s.id==='M06'){finished=true;break}prior=next
  }
  assert.ok(count>0&&finished)
 }}finally{c.dispose();asset.dispose()}
})

test('M21 outsole witness selection and pose are independent of prior model use',async()=>{
 const asset=await decodeFighter(Uint8Array.from(readFileSync('assets/fighters/frank.glb')).buffer),a=asset.create(guessJoints(asset.names)),b=asset.create(guessJoints(asset.names))
 const {f,step}=setup('Survival',[12,4,8,12,4]);for(let i=0;i<30;i++)step(0,-1);step(-.25,0);const motion=step(-.25,0)
 const sample=c=>{c.poseMotion(f,motion);c.root.updateMatrixWorld(true);const values=[];c.root.traverse(o=>{if(o.isBone)values.push(...o.matrixWorld.elements)});return values}
 try{const first=sample(a);const other=new Fighter(0,0,0,0);other.facing=0;other.levels=[0,0,0,0,0];b.poseMotion(other,{id:'M21',phase:.85});assert.deepEqual(sample(b),first);assert.deepEqual(sample(a),first)}finally{a.dispose();b.dispose();asset.dispose()}
})

test('M21 repeated reentry remains continuous and bounded, then recovers after a settled gait',async()=>{
 const asset=await decodeFighter(Uint8Array.from(readFileSync('assets/fighters/frank.glb')).buffer),c=asset.create(guessJoints(asset.names)),feet=[]
 c.root.traverse(o=>{if(o.isBone&&/Foot$/.test(o.name))feet.push(o)})
 try{for(const levels of [[0,0,0,0,0],[12,4,8,12,4],[4,12,12,8,4]]){
  const {f,step}=setup('Survival',levels)
  const pose=s=>{const before=JSON.stringify(f);c.poseMotion(f,s);c.root.updateMatrixWorld(true);assert.equal(JSON.stringify(f),before);const r=c.root.getWorldPosition(new T.Vector3());return feet.map(b=>b.getWorldPosition(new T.Vector3()).sub(r))}
  for(let i=0;i<30;i++)step(0,-1)
  let safelySettled=false
  for(let i=0;i<20;i++){
   step(-1,0);step(-1,0);const prior=pose(step(0,-1)),s=step(-1,0),next=pose(s)
   assert.ok(s.id==='M21'||s.id==='M06');assert.ok(next.every((p,k)=>p.distanceTo(prior[k])<.015),`rapid reentry popped ${levels} ${i}`)
   let depth=0,edge=s.turnFrom?.priorTurnExit;while(edge){assert.ok(++depth<=4);edge=edge.from?.priorTurnExit}
   if(s.id==='M06')safelySettled=true
  }
  assert.ok(safelySettled,'bounded source must fall back safely under sustained rapid input')
  for(let i=0;i<20;i++)step(0,-1)
  assert.equal(step(-1,0).id,'M21','right turn failed to recover after settled gait')
 }}finally{c.dispose();asset.dispose()}
})


test('M21 preserves prior active M20 left-turn exit when arriving from backward motion',async()=>{
 const asset=await decodeFighter(Uint8Array.from(readFileSync('assets/fighters/frank.glb')).buffer),c=asset.create(guessJoints(asset.names)),feet=[]
 c.root.traverse(o=>{if(o.isBone&&/Foot$/.test(o.name))feet.push(o)})
 const {f,step}=setup('Survival')
 const pose=s=>{const original=JSON.stringify(f);c.poseMotion(f,s);c.root.updateMatrixWorld(true);assert.equal(JSON.stringify(f),original);const r=c.root.getWorldPosition(new T.Vector3());return feet.map(b=>b.getWorldPosition(new T.Vector3()).sub(r))}
 try{for(let i=0;i<30;i++)step(0,-1);assert.equal(step(1,0).id,'M20');assert.equal(step(1,0).id,'M20');const source=step(0,-1);assert.equal(source.id,'M04');assert.ok(source.turnExit?.back&&!source.turnExit.right);const old=pose(source),s=step(-1,0);assert.equal(s.id,'M21');const next=pose(s);assert.ok(next.every((v,k)=>v.distanceTo(old[k])<.015),'backward-to-right turn discarded existing M20 exit')}
 finally{c.dispose();asset.dispose()}
})

test('M21 outgoing right turn remains visible when immediately entering a forward turn',async()=>{
 const asset=await decodeFighter(Uint8Array.from(readFileSync('assets/fighters/frank.glb')).buffer),c=asset.create(guessJoints(asset.names)),feet=[]
 c.root.traverse(o=>{if(o.isBone&&/Foot$/.test(o.name))feet.push(o)})
 const pose=(f,s)=>{const before=JSON.stringify(f);c.poseMotion(f,s);c.root.updateMatrixWorld(true);assert.equal(JSON.stringify(f),before);const r=c.root.getWorldPosition(new T.Vector3());return feet.map(b=>b.getWorldPosition(new T.Vector3()).sub(r))}
 try{for(const levels of [[0,0,0,0,0],[12,4,8,12,4]])for(const input of [1,-1]){
  const {f,step}=setup('Survival',levels);for(let i=0;i<30;i++)step(0,-1);assert.equal(step(-1,0).id,'M21');assert.equal(step(-1,0).id,'M21')
  const source=step(0,1);assert.equal(source.id,'M03');assert.ok(source.turnExit?.back&&source.turnExit.right)
  const previous=pose(f,source),s=step(input,0);assert.equal(s.id,input===1?'M18':'M19')
  const next=pose(f,s);assert.ok(next.every((p,k)=>p.distanceTo(previous[k])<.015),'M21 outgoing support dropped by next forward turn '+levels+' '+input)
 }}finally{c.dispose();asset.dispose()}
})
