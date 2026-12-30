import test from 'node:test'
import assert from 'node:assert/strict'
import {Arena, Fighter} from '../src/game/arena.ts'
import {MotionTimeline} from '../src/characters/motion-timeline.ts'

for (const mode of ['Survival', 'Boss Fight', 'Height Race']) {
  test(`M04 ${mode}: actual backward movement advances gait; a wall must not`, () => {
    const arena = new Arena(mode, 0)
    const t = new MotionTimeline()
    const f = arena.player
    f.x = f.z = 0
    f.facing = 0
    const sentinel = new Fighter(100, 0, -12, -12, 100000)
    sentinel.wait = sentinel.stun = 9999
    arena.enemies = [sentinel]
    const observe = dt => t.update(arena.visualFighters, dt, undefined, {
      wave: arena.wave, mode, session: 'live', combatCt: arena.combatCt,
      motionProfile: 'frank', signatureContext: true,
      combo: arena.combos.snapshot(arena.combatCt, f.kills),
    })
    observe(0)
    let open = 0, blocked = 0, movingPhase = 0, blockedPhase = 0
    let prior
    for (let i = 0; i < 240; i++) {
      const x = f.x, z = f.z
      arena.stepFixed(0, -1, 0, [])
      observe(1 / 60)
      const selection = t.selection(f)
      if (selection.id === 'M04' && prior?.id === 'M04') {
        const phaseDelta = Math.abs(Math.atan2(
          Math.sin((selection.phase - prior.phase) * 2 * Math.PI),
          Math.cos((selection.phase - prior.phase) * 2 * Math.PI),
        ))
        if (Math.hypot(f.x - x, f.z - z) > 1e-7) {
          open++
          movingPhase += phaseDelta
        } else {
          blocked++
          blockedPhase += phaseDelta
        }
      }
      prior = selection
    }
    assert.ok(open >= 60 && blocked >= 60, `insufficient witness: ${open} open / ${blocked} blocked`)
    assert.ok(movingPhase > 0.5, 'backward translation must advance gait')
    assert.ok(blockedPhase < 1e-5, `${blocked} stationary ticks advanced ${blockedPhase} radians`)
    assert.equal(prior.walkAmount,0,'blocked walk must settle instead of freezing the swing foot in midair')
  })
}

test('M04 poses use phase, not stale Fighter.walk; alternate lifted shoes with actual support', async () => {
  const {readFileSync} = await import('node:fs')
  const T = await import('three')
  const {decodeFighter, guessJoints} = await import('../src/characters/import.ts')
  globalThis.self = globalThis
  globalThis.createImageBitmap = async () => ({width: 1024, height: 1024, close() {}})
  const asset = await decodeFighter(Uint8Array.from(readFileSync('assets/fighters/frank.glb')).buffer)
  const costume = asset.create(guessJoints(asset.names))
  const f = new Fighter(0, 0, 0, 0)
  f.facing = 0
  f.moving = true
  const skin = []
  costume.root.traverse(o => {
    if (!o.isSkinnedMesh) return
    const ix = o.geometry.getAttribute('skinIndex'), wt = o.geometry.getAttribute('skinWeight')
    const feet = [[], []]
    for (let i = 0; i < ix.count; i++) for (let k = 0; k < 2; k++) {
      const side = k ? 'Right' : 'Left'
      let influence = 0
      for (let j = 0; j < 4; j++) if ([side+'Foot', side+'Toe'].includes(o.skeleton.bones[ix.getComponent(i,j)]?.name)) influence += wt.getComponent(i,j)
      if (influence > .5) feet[k].push(i)
    }
    skin.push({o, feet})
  })
  const v = new T.Vector3(), b = new T.Box3()
  function sample(phase, rawWalk) {
    f.walk = rawWalk
    costume.poseMotion(f, {id:'M04',phase})
    costume.root.updateMatrixWorld(true)
    const min = [Infinity, Infinity], points = [[], []]
    for (const {o, feet} of skin) for (let k = 0; k < 2; k++) for (const i of feet[k]) {
      const point = o.getVertexPosition(i,v).applyMatrix4(o.matrixWorld)
      min[k] = Math.min(min[k],point.y);points[k].push([point.y,point.z])
    }
    return {min, floor:b.setFromObject(costume.root,true).min.y, soleZ:points.map((ps,k)=>{const low=ps.filter(q=>q[0]<min[k]+.012);return low.reduce((sum,q)=>sum+q[1],0)/low.length})}
  }
  try {
    const rows = Array.from({length:17}, (_,i) => sample(i/16,0))
    for (const row of rows) {
      assert.ok(row.floor >= -.0091, 'ground clipping')
      assert.ok(Math.min(...row.min) <= .03, 'no supporting shoe')
    }
    assert.deepEqual(sample(.25, 0), sample(.25, 100), 'raw cadence still changes phase-locked pose')
    assert.ok(rows.some(r => r.min[0] >= .03 && r.min[1] <= .015), 'left swing never clears ground')
    assert.ok(rows.some(r => r.min[1] >= .03 && r.min[0] <= .015), 'right swing never clears ground')
    for (let i = 0; i < 2; i++) assert.ok(Math.abs(rows[0].min[i] - rows.at(-1).min[i]) < 1e-7, 'loop seam')
    // Stance shoes must be stationary in world space while the game root
    // advances. A moving bounds box or a planted ankle alone cannot prove this.
    const stance=[[],[]]
    for(let i=1;i<16;i++){
      const phase=i/16;f.z=-phase*.72
      const row=sample(phase,0)
      // Resolve actual anatomical side from the measured contact, never an
      // assumed exporter name orientation.
      if(phase<.5)stance[0].push(row.soleZ[row.min[0]<row.min[1]?0:1])
      if(phase>.5)stance[1].push(row.soleZ[row.min[0]<row.min[1]?0:1])
    }
    for(const zs of stance)assert.ok(Math.max(...zs)-Math.min(...zs)<.025,'world-space stance shoe skates: '+zs)
    f.z=0
    const timeline=new MotionTimeline(),context={wave:1,mode:'Survival',session:'live',combatCt:0,motionProfile:'frank',combo:{lastCombo:null,lastComboAt:0,lastAbility:null,comboCount:0,chain:''}}
    f.levels=[0,0,0,0,0];f.moving=false;timeline.update([f],0,undefined,context)
    for(let i=0;i<30;i++){f.moving=true;f.z-=.05;timeline.update([f],1/60,undefined,context)}
    const prior=timeline.selection(f);assert.equal(prior.id,'M04')
    const joints=[];costume.root.traverse(o=>{if(o.isBone&&/Foot$/.test(o.name))joints.push(o)})
    const positions=()=>{costume.root.updateMatrixWorld(true);return joints.map(o=>o.getWorldPosition(new T.Vector3()))}
    costume.poseMotion(f,prior);const old=positions()
    f.moving=false;timeline.update([f],1/60,undefined,context)
    const stop=timeline.selection(f);assert.equal(stop.id,'M09')
    costume.poseMotion(f,stop);const stopped=positions()
    assert.ok(old.every((v,i)=>v.distanceTo(stopped[i])<.015),'M04 to stop pops shoes on first fade frame')
    // Direct reversal is a transition involving M04, not an invitation
    // to change the locked M03 pose. At the first fade frame the previous
    // gait contribution must match exactly, apart from root translation.
    for(let i=0;i<30;i++){f.moving=true;f.z-=.05;timeline.update([f],1/60,undefined,context)}
    const backward=timeline.selection(f);assert.equal(backward.id,'M04')
    costume.poseMotion(f,backward);const backFeet=positions()
    f.z+=.05;timeline.update([f],1/60,undefined,context)
    const forward=timeline.selection(f);assert.equal(forward.id,'M03')
    costume.poseMotion(f,forward);const reversal=positions()
    assert.ok(backFeet.every((v,i)=>v.clone().add(new T.Vector3(0,0,.05)).distanceTo(reversal[i])<.015),'M04 to M03 reversal pops shoes')
    for(let i=0;i<30;i++){f.z+=.05;timeline.update([f],1/60,undefined,context)}
    const forwardStable=timeline.selection(f);assert.equal(forwardStable.id,'M03')
    costume.poseMotion(f,forwardStable);const frontFeet=positions()
    f.z-=.05;timeline.update([f],1/60,undefined,context)
    const reverse=timeline.selection(f);assert.equal(reverse.id,'M04')
    costume.poseMotion(f,reverse);const reverseFeet=positions()
    assert.ok(frontFeet.every((v,i)=>v.clone().add(new T.Vector3(0,0,-.05)).distanceTo(reverseFeet[i])<.015),'M03 to M04 reversal pops shoes')
    f.z=0
    for(const levels of [[12,0,0,0,0],[0,12,0,0,0],[0,0,12,0,0],[0,0,0,12,0],[0,0,0,0,12],[12,4,8,12,4],[0,0,12,12,0],[0,0,1,8,0],[0,0,8,1,0],[6,12,3,8,12],[12,12,12,12,12]]){
      f.levels=levels
      for(let i=0;i<=8;i++){
        const row=sample(i/8,0)
        assert.ok(row.floor>=-.0091,'grown ground clipping '+levels+' '+i)
        assert.ok(Math.min(...row.min)<=.035,'grown unsupported '+levels+' '+i+' '+row.min)
      }
    }

  } finally { costume.dispose(); asset.dispose() }
})
