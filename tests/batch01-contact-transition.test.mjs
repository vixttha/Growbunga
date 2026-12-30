import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {decodeFighter,guessJoints} from '../src/characters/import.ts'
import {Fighter} from '../src/game/arena.ts'
globalThis.self=globalThis;globalThis.createImageBitmap=async()=>({width:1024,height:1024,close(){}})

test('E04, FRK07 and FRK19 contact exit blends into movement and accepted attack without post-impact override',async()=>{
 const {Arena}=await import('../src/game/arena.ts')
 const {MotionTimeline}=await import('../src/characters/motion-timeline.ts')
 const asset=await decodeFighter(Uint8Array.from(readFileSync('assets/fighters/frank.glb')).buffer)
 const c=asset.create(guessJoints(asset.names))
 try{
  const hands=[];c.root.traverse(o=>{if(o.isBone&&/Hand$/.test(o.name))hands.push(o)})
  const positions=()=>hands.map(o=>o.getWorldPosition(new T.Vector3()))
  for(const role of ['E04','FRK07','FRK19'])for(const reason of ['move','attack']){
   const a=new Arena('Survival',0,()=>{},{kind:'practice',drill:'duel'}),f=a.player,t=new MotionTimeline()
   const ctx=()=>({wave:a.wave,session:'practice',mode:'Survival',combatCt:a.combatCt,playerReady:a.playerReady,emoteAllowed:a.playerReady,motionProfile:'frank',signatureContext:true,practiceTarget:a.enemies[0]?.id,combo:a.combos.snapshot(a.combatCt,f.kills)})
   const step=(move=0)=>{a.stepFixed(move,0,0,[]);t.update(a.visualFighters,1/60,undefined,ctx())}
   for(let i=0;i<60;i++)step()
   assert.ok(t.requestEmote(f,role,ctx()))
   let old
   for(let i=0;i<240;i++){step();old=t.selection(f);if(old.id===role&&old.phase>=(role==='E04'?.48:role==='FRK07'?.46:.53))break}
   assert.equal(old.id,role);assert.ok(old.phase<(role==='E04'?.52:role==='FRK07'?.50:.57))
   c.poseMotion(f,old);c.root.updateMatrixWorld(true)
   const before=positions(),x=f.x,z=f.z
   if(reason==='attack')assert.ok(a.queueAttack(0,0))
   step(reason==='move'?1:0)
   const next=t.selection(f);assert.notEqual(next.id,role);assert.equal(next.gestureExit?.id,role,'outgoing contact layer lost')
   c.poseMotion(f,next);c.root.updateMatrixWorld(true)
   const after=positions()
   if(reason==='move')assert.ok(before.every((v,i)=>v.clone().add(new T.Vector3(f.x-x,0,f.z-z)).distanceTo(after[i])<.045),'contact exit pops on first movement frame')
   for(let i=0;i<30;i++){
    step(reason==='move'?1:0)
    const now=t.selection(f);if(f.attacks.some(x=>x.landed))assert.equal(now.gestureExit,undefined,'contact masks attack impact')
   }
   assert.equal(t.selection(f).gestureExit,undefined,'contact transition never settled')
  }
 }finally{c.dispose();asset.dispose()}
})
