import test from 'node:test'
import assert from 'node:assert/strict'
import {Arena, Fighter} from '../src/game/arena.ts'
import {MotionTimeline} from '../src/characters/motion-timeline.ts'

for (const mode of ['Survival', 'Boss Fight', 'Height Race']) {
  test(`M13 ${mode}: actual backward-right diagonal movement advances gait; a wall must not`, () => {
    const arena = new Arena(mode, 0)
    const t = new MotionTimeline()
    const f = arena.player
    f.x = f.z = 0
    f.facing = 0
    const sentinel = new Fighter(100, 0, 12, 12, 100000)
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
    for (let i = 0; i < 360; i++) {
      const x = f.x, z = f.z
      arena.stepFixed(-1, -1, 0, [])
      observe(1 / 60)
      const selection = t.selection(f)
      if (selection.id === 'M13' && prior?.id === 'M13') {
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
    assert.ok(movingPhase > 0.5, 'diagonal translation must advance gait')
    assert.ok(blockedPhase < 1e-5, `${blocked} stationary ticks advanced ${blockedPhase} radians`)
    assert.equal(prior.walkAmount,0,'blocked walk must settle instead of freezing the swing foot in midair')
  })
}

test('M13 poses use phase, not stale Fighter.walk; alternate lifted shoes with actual support', async () => {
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
    costume.poseMotion(f, {id:'M13',phase})
    costume.root.updateMatrixWorld(true)
    const min = [Infinity, Infinity], points = [[], []]
    for (const {o, feet} of skin) for (let k = 0; k < 2; k++) for (const i of feet[k]) {
      const point = o.getVertexPosition(i,v).applyMatrix4(o.matrixWorld)
      min[k] = Math.min(min[k],point.y);points[k].push([point.y,point.x,point.z])
    }
    const intervals=points.map(ps=>[Math.min(...ps.map(q=>q[1])),Math.max(...ps.map(q=>q[1]))]).sort((a,b)=>a[0]-b[0])
    const gap=intervals[1][0]-intervals[0][1]
    return {min, gap, floor:b.setFromObject(costume.root,true).min.y, soleXZ:points.map((ps,k)=>{const low=ps.filter(q=>q[0]<min[k]+.012);return [1,2].map(j=>low.reduce((sum,q)=>sum+q[j],0)/low.length)})}
  }
  try {
    const rows = Array.from({length:17}, (_,i) => sample(i/16,0))
    for (const row of rows) {
      assert.ok(row.floor >= -.0091, 'ground clipping')
      assert.ok(Math.min(...row.min) <= .03, 'no supporting shoe')
      assert.ok(row.gap>=.005,'lateral shoe overlap '+row.gap)
    }
    assert.deepEqual(sample(.25, 0), sample(.25, 100), 'raw cadence still changes phase-locked pose')
    assert.ok(rows.some(r => r.min[0] >= .03 && r.min[1] <= .015), 'left swing never clears ground')
    assert.ok(rows.some(r => r.min[1] >= .03 && r.min[0] <= .015), 'right swing never clears ground')
    for (let i = 0; i < 2; i++) assert.ok(Math.abs(rows[0].min[i] - rows.at(-1).min[i]) < 1e-7, 'loop seam')
    // Stance shoes must be stationary in world space while the game root
    // advances. A moving bounds box or a planted ankle alone cannot prove this.
    const stance=[[],[]]
    for(let i=1;i<16;i++){
      const phase=i/16;f.x=-phase*.64/Math.SQRT2;f.z=-phase*.64/Math.SQRT2
      const row=sample(phase,0)
      // Resolve actual anatomical side from the measured contact, never an
      // assumed exporter name orientation.
      if(phase<.5)stance[0].push(row.soleXZ[row.min[0]<row.min[1]?0:1])
      if(phase>.5)stance[1].push(row.soleXZ[row.min[0]<row.min[1]?0:1])
    }
    for(const ps of stance)for(const a of ps)for(const b of ps)assert.ok(Math.hypot(a[0]-b[0],a[1]-b[1])<.025,'world-space diagonal stance shoe skates: '+ps)
    f.x=f.z=0
    const timeline=new MotionTimeline(),context={wave:1,mode:'Survival',session:'live',combatCt:0,motionProfile:'frank',combo:{lastCombo:null,lastComboAt:0,lastAbility:null,comboCount:0,chain:''}}
    f.levels=[0,0,0,0,0];f.moving=false;timeline.update([f],0,undefined,context)
    for(let i=0;i<30;i++){f.moving=true;f.x-=.05/Math.SQRT2;f.z-=.05/Math.SQRT2;timeline.update([f],1/60,undefined,context)}
    const prior=timeline.selection(f);assert.equal(prior.id,'M13')
    const joints=[];costume.root.traverse(o=>{if(o.isBone&&/Foot$/.test(o.name))joints.push(o)})
    const positions=()=>{costume.root.updateMatrixWorld(true);return joints.map(o=>o.getWorldPosition(new T.Vector3()))}
    costume.poseMotion(f,prior);const old=positions()
    f.moving=false;timeline.update([f],1/60,undefined,context)
    const stop=timeline.selection(f);assert.equal(stop.id,'M09')
    costume.poseMotion(f,stop);const stopped=positions()
    assert.ok(old.every((v,i)=>v.distanceTo(stopped[i])<.015),'M13 to stop pops shoes on first fade frame')
    f.x=f.z=0
    for(const levels of [[12,0,0,0,0],[0,12,0,0,0],[0,0,12,0,0],[0,0,0,12,0],[0,0,0,0,12],[12,4,8,12,4],[0,0,12,12,0],[0,0,1,8,0],[0,0,8,1,0],[6,12,3,8,12],[12,12,12,12,12]]){
      f.levels=levels
      for(let i=0;i<=8;i++){
        const row=sample(i/8,0)
        assert.ok(row.floor>=-.0091,'grown ground clipping '+levels+' '+i)
        assert.ok(Math.min(...row.min)<=.035,'grown unsupported '+levels+' '+i+' '+row.min)
        assert.ok(row.gap>=.005,'grown lateral shoe overlap '+levels+' '+i+' '+row.gap)
      }
    }

  } finally { costume.dispose(); asset.dispose() }
})


test('M13 outgoing foot layer is bounded and never overrides accepted attack impact',async()=>{
 const {readFileSync}=await import('node:fs')
 const {decodeFighter,guessJoints}=await import('../src/characters/import.ts')
 const T=await import('three')
 globalThis.self=globalThis
 globalThis.createImageBitmap=async()=>({width:1024,height:1024,close(){}})
 const asset=await decodeFighter(Uint8Array.from(readFileSync('assets/fighters/frank.glb')).buffer)
 const c=asset.create(guessJoints(asset.names))
 try{
  const a=new Arena('Survival',0),f=a.player,t=new MotionTimeline()
  f.x=f.z=0;f.facing=0
  const enemy=new Fighter(100,0,12,12,100000);enemy.wait=enemy.stun=9999;a.enemies=[enemy]
  const ctx=()=>({wave:a.wave,mode:'Survival',session:'live',combatCt:a.combatCt,motionProfile:'frank',combo:a.combos.snapshot(a.combatCt,f.kills)})
  const step=(x,z)=>{a.stepFixed(x,z,0,[]);t.update(a.visualFighters,1/60,undefined,ctx())}
  t.update(a.visualFighters,0,undefined,ctx())
  for(let i=0;i<30;i++)step(-1,-1)
  const prior=t.selection(f);assert.equal(prior.id,'M13');assert.ok(prior.walkAmount>0)
  assert.ok(a.queueAttack(0,0));step(0,0)
  const first=t.selection(f);assert.notEqual(first.id,'M13');assert.equal(first.walkExit?.diagonalBackRight,true)
  let landed=false
  for(let i=0;i<40;i++){
   const selection=t.selection(f),state=JSON.stringify(f)
   c.poseMotion(f,selection);c.root.updateMatrixWorld(true)
   assert.equal(JSON.stringify(f),state,'animation changed authoritative fighter')
   assert.ok(new T.Box3().setFromObject(c.root,true).min.y>=-.0091)
   if(f.attacks.some(x=>x.landed)){landed=true;assert.equal(selection.walkExit,undefined,'diagonal gait overrides impact')}
   step(0,0)
  }
  assert.ok(landed,'no real impact observed');assert.equal(t.selection(f).walkExit,undefined)
 }finally{c.dispose();asset.dispose()}
})
