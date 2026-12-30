import test from 'node:test'
import assert from 'node:assert/strict'
import {Arena,Fighter} from '../src/game/arena.ts'
import {MotionTimeline} from '../src/characters/motion-timeline.ts'

function setup(mode='Survival',initial=0){
 const arena=new Arena(mode,0),timeline=new MotionTimeline(),f=arena.player
 f.x=f.z=0;f.facing=initial
 const enemy=new Fighter(100,0,12,12,100000);enemy.wait=enemy.stun=9999;arena.enemies=[enemy]
 const ctx=()=>({wave:arena.wave,mode,session:'live',combatCt:arena.combatCt,motionProfile:'frank',signatureContext:true,combo:arena.combos.snapshot(arena.combatCt,f.kills)})
 const step=(yaw,x=0,z=0)=>{arena.stepFixed(x,z,yaw,[]);timeline.update(arena.visualFighters,1/60,undefined,ctx());return timeline.selection(f)}
 for(let i=0;i<40;i++)step(initial)
 return {arena,timeline,f,ctx,step}
}
for(const mode of ['Survival','Boss Fight','Height Race'])test('M07 '+mode+' acknowledges gradual real leftward yaw without changing aim or position',()=>{
 const {f,step}=setup(mode);let observed=0
 for(let i=1;i<=30;i++){
  const angle=-Math.PI/2*i/30,s=step(angle)
  assert.ok(Math.abs(Math.atan2(Math.sin(f.facing-angle),Math.cos(f.facing-angle)))<1e-12)
  assert.equal(f.x,0);assert.equal(f.z,0)
  if(s.id==='M07')observed++
 }
 assert.ok(observed>=2,'gradual 90-degree authoritative left turn produces no M07 witness')
 for(let i=0;i<30;i++)step(-Math.PI/2)
 assert.notEqual(step(-Math.PI/2).id,'M07','stationary turn repeats after movement ceased')
})
test('M07 immediate reverse does not retain stale left turn after authoritative rightward input',()=>{
 const {f,step}=setup()
 assert.equal(step(-Math.PI/2).id,'M07')
 const s=step(Math.PI/2)
 assert.equal(f.facing,Math.PI/2);assert.equal(f.x,0);assert.equal(f.z,0)
 assert.notEqual(s.id,'M07','stale left turn survives opposite input')
})
test('M07 immediate entry from opposite turn recognizes authoritative leftward snap',()=>{
 const {f,step}=setup()
 assert.equal(step(Math.PI/2).id,'M08')
 const s=step(-Math.PI/2)
 assert.equal(f.facing,-Math.PI/2);assert.equal(s.id,'M07')
})
test('M07 stationary snap settles; repeated zero-time renders cannot advance phase',()=>{
 const {f,timeline,ctx,step}=setup()
 const start=step(-Math.PI/2);assert.equal(start.id,'M07')
 for(let i=0;i<12;i++){timeline.update([f],0,undefined,ctx());assert.deepEqual(timeline.selection(f),start)}
 for(let i=0;i<30;i++)step(-Math.PI/2)
 assert.notEqual(step(-Math.PI/2).id,'M07')
})
test('M07 tiny wrapped yaw and alternating jitter do not invent a left turn',()=>{
 const {step}=setup('Survival',Math.PI-.02)
 assert.notEqual(step(-Math.PI+.02).id,'M07')
 for(let i=0;i<60;i++)assert.notEqual(step(i%2===0?Math.PI-.02:-Math.PI+.02).id,'M07')
})
test('M07 accepted attack and real movement take precedence over stationary turning',()=>{
 const {arena,f,step}=setup()
 assert.ok(arena.queueAttack(0,0))
 assert.equal(step(-Math.PI/2).id,'A01')
 const z=setup();const s=z.step(-Math.PI/2,0,1)
 assert.equal(z.f.moving,true);assert.notEqual(s.id,'M07')
 assert.equal(f.x,0);assert.equal(f.z,0)
})
