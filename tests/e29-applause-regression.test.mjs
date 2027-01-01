import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {decodeFighter,guessJoints} from '../src/characters/import.ts'
import {Fighter} from '../src/game/arena.ts'
globalThis.self=globalThis;globalThis.createImageBitmap=async()=>({width:1024,height:1024,close(){}})

test('E29 polite applause has three real near-contact beats, separation and safe growth',async()=>{
 const asset=await decodeFighter(Uint8Array.from(readFileSync('assets/fighters/frank.glb')).buffer)
 const c=asset.create(guessJoints(asset.names)),f=new Fighter(0,0,0,0);f.facing=0
 const maps=[];c.root.traverse(o=>{
  if(!o.isSkinnedMesh)return
  const ix=o.geometry.getAttribute('skinIndex'),wt=o.geometry.getAttribute('skinWeight'),hands=[[],[]]
  for(let i=0;i<ix.count;i++)for(let k=0;k<2;k++){
   const name=k?'RightHand':'LeftHand';let w=0
   for(let j=0;j<4;j++)if(o.skeleton.bones[ix.getComponent(i,j)]?.name===name)w+=wt.getComponent(i,j)
   if(w>.5)hands[k].push(i)
  }
  maps.push({o,hands})
 })
 function sample(phase){
  const before=JSON.stringify(f);c.poseMotion(f,{id:'E29',phase});c.root.updateMatrixWorld(true);assert.equal(JSON.stringify(f),before,'cosmetic motion mutated simulation')
  const pts=[[],[]];for(const {o,hands} of maps)for(let k=0;k<2;k++)for(const j of hands[k])pts[k].push(o.getVertexPosition(j,new T.Vector3()).applyMatrix4(o.matrixWorld))
  assert.ok(pts.every(p=>p.length>100),'no actual hand skin witness')
  // Positive x separation is a global separating plane for hand-dominant vertices.
  // A minimum distance alone would also pass on deeply intersecting geometry.
  const gap=Math.min(...pts[0].map(v=>v.x))-Math.max(...pts[1].map(v=>v.x))
  let nearest=Infinity
  for(const a of pts[0])for(const b of pts[1])nearest=Math.min(nearest,a.distanceToSquared(b))
  const floor=new T.Box3().setFromObject(c.root,true).min.y
  return{gap,nearest:Math.sqrt(nearest),floor}
 }
 try{
  const profiles=[[0,0,0,0,0],[12,0,0,0,0],[0,12,0,0,0],[12,12,0,0,0],[0,0,12,0,0],[0,0,0,12,0],[0,0,0,0,12],[12,4,8,12,4],[0,0,12,12,0],[6,12,3,8,12],[12,12,12,12,12]]
  for(const levels of profiles){
   f.levels=levels
   for(const phase of [.29,.51,.73]){
    const m=sample(phase)
    assert.ok(m.nearest<=.025,`E29 missed clap at ${phase} growth ${levels}: ${m.nearest}m`)
    assert.ok(m.gap>=-.003,`E29 glove plane overlap at ${phase} growth ${levels}: ${m.gap}m`)
    assert.ok(m.floor>=-.0091,`E29 floor clip ${levels}: ${m.floor}`)
   }
   for(const phase of [.18,.4,.62]){
    const m=sample(phase)
    assert.ok(m.nearest>=.08,`E29 open beat lost ${levels}:${m.nearest}`)
   }
  }
  f.levels=[0,0,0,0,0]
  for(const phase of [0,.1,.18,.23,.29,.34,.4,.45,.51,.56,.62,.67,.73,.8,.9,1]){
   const m=sample(phase);assert.ok(m.floor>=-.0091,`E29 floor at ${phase}`);assert.ok(m.gap>=-.003,`E29 hand overlap at ${phase}: ${m.gap}`)
  }
  const first=sample(0),last=sample(1);assert.ok(Math.abs(first.gap-last.gap)<1e-6,'E29 loop/exit seam')
 }finally{c.dispose();asset.dispose()}
})

test('E29 contact exit blends into movement and accepted attack without post-impact override',async()=>{
 const {Arena}=await import('../src/game/arena.ts')
 const {MotionTimeline}=await import('../src/characters/motion-timeline.ts')
 const asset=await decodeFighter(Uint8Array.from(readFileSync('assets/fighters/frank.glb')).buffer)
 const c=asset.create(guessJoints(asset.names))
 try{
  const hands=[];c.root.traverse(o=>{if(o.isBone&&/Hand$/.test(o.name))hands.push(o)})
  const positions=()=>hands.map(o=>o.getWorldPosition(new T.Vector3()))
  for(const reason of ['move','attack']){
   const a=new Arena('Survival',0,()=>{},{kind:'practice',drill:'duel'}),f=a.player,t=new MotionTimeline()
   const ctx=()=>({wave:a.wave,session:'practice',mode:'Survival',combatCt:a.combatCt,playerReady:a.playerReady,emoteAllowed:a.playerReady,motionProfile:'frank',practiceTarget:a.enemies[0]?.id,combo:a.combos.snapshot(a.combatCt,f.kills)})
   const step=(move=0)=>{a.stepFixed(move,0,0,[]);t.update(a.visualFighters,1/60,undefined,ctx())}
   for(let i=0;i<60;i++)step()
   assert.ok(t.requestEmote(f,'E29',ctx()))
   let old
   for(let i=0;i<240;i++){step();old=t.selection(f);if(old.id==='E29'&&old.phase>=.29)break}
   assert.equal(old.id,'E29');assert.ok(old.phase<.33)
   c.poseMotion(f,old);c.root.updateMatrixWorld(true)
   const before=positions(),x=f.x,z=f.z
   if(reason==='attack')assert.ok(a.queueAttack(0,0))
   step(reason==='move'?1:0)
   const next=t.selection(f);assert.notEqual(next.id,'E29');assert.ok(next.applauseExit,'outgoing contact layer lost')
   c.poseMotion(f,next);c.root.updateMatrixWorld(true)
   const after=positions()
   if(reason==='move')assert.ok(before.every((v,i)=>v.clone().add(new T.Vector3(f.x-x,0,f.z-z)).distanceTo(after[i])<.045),'clap exit pops on first movement frame')
   for(let i=0;i<30;i++){
    step(reason==='move'?1:0)
    const now=t.selection(f);if(f.attacks.some(x=>x.landed))assert.equal(now.applauseExit,undefined,'clap masks attack impact')
   }
   assert.equal(t.selection(f).applauseExit,undefined,'clap transition never settled')
  }
 }finally{c.dispose();asset.dispose()}
})

test('E29 applause and E08 slow clap retain distinct rhythm and independent caches',async()=>{
 const asset=await decodeFighter(Uint8Array.from(readFileSync('assets/fighters/frank.glb')).buffer)
 const a=asset.create(guessJoints(asset.names)),b=asset.create(guessJoints(asset.names)),f=new Fighter(0,0,0,0);f.facing=0
 const matrices=c=>{c.root.updateMatrixWorld(true);const bones=[];c.root.traverse(o=>{if(o.isBone)bones.push(o.matrixWorld.elements.slice())});return bones}
 try{
  for(const levels of [[0,0,0,0,0],[12,4,8,12,4]]){
   f.levels=levels
   a.poseMotion(f,{id:'E29',phase:.29})
   a.poseMotion(f,{id:'E08',phase:.35});b.poseMotion(f,{id:'E08',phase:.35})
   assert.deepEqual(matrices(a),matrices(b),'applause contaminated slow clap cache')
   a.poseMotion(f,{id:'E29',phase:.4});b.poseMotion(f,{id:'E08',phase:.4})
   assert.notDeepEqual(matrices(a),matrices(b),'distinct authored open pose and rhythm lost')
  }
 }finally{a.dispose();b.dispose();asset.dispose()}
})
