import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import { View } from '../src/scene/view.ts'
import { MotionTimeline } from '../src/characters/motion-timeline.ts'
import { Arena, Fighter } from '../src/game/arena.ts'
import { createMascot } from '../src/characters/mascot.ts'
import { importFighter } from '../src/characters/import.ts'
import { makeGlbFixture } from './fixtures/glb-builder.mjs'

// Exercise actual View camera fitting/raycasting, without constructing a WebGL
// renderer in the Node-only unit suite. Browser replay covers the real UI.
function makeView(player, costume = createMascot(player.model, true), skinned = false) {
  const view = Object.create(View.prototype)
  costume.pose(player, 0)
  Object.assign(view, {
    camera: new T.PerspectiveCamera(47, 1.5, 0.05, 180),
    aimCamera: new T.PerspectiveCamera(47, 1.5, 0.05, 180),
    aimOrigin: new T.Vector2(),
    aimFocus: new T.Vector3(),
    cursor: new T.Vector2(.1, 0),
    ray: new T.Raycaster(),
    plane: new T.Plane(new T.Vector3(0,1,0)),
    actors: new Map([[player,{costume,skinned}]]),
    motionTimeline: new MotionTimeline(),
    boundsScratch: new T.Box3(),
    boundsSizeScratch: new T.Vector3(),
    boundsCenterScratch: new T.Vector3(),
    overview: false, zoom: 1, zoomTarget: 1, shake: 0,
    reducedMotion: () => false,
  })
  return view
}

test('R-02: the same logical pointer and fighter pose cannot change hit outcome because of cosmetic camera shake', (t) => {
  // Fix the visual animation phase so the shake has its full positive amplitude.
  t.mock.method(performance, 'now', () => Math.PI / .16)
  const original = new Arena('Survival', 0)
  original.enemies = []
  original.player.z = 0
  const view = makeView(original.player)
  view.fitCamera(original.player)
  view.presentCamera(original.player)
  const aim = view.aim(original.player)
  const stable = view.camera.position.clone()
  // A target just inside the original left boundary of a fist strike.
  const angle = aim - .639
  function result(angleOfAim) {
    const g = new Arena('Survival', 0)
    g.player.z = 0
    const enemy = new Fighter(1,0,Math.sin(angle)*2.7,Math.cos(angle)*2.7,100)
    enemy.wait = 100
    enemy.stun = 100
    g.enemies = [enemy]
    g.strike(g.player,0,angleOfAim)
    for(let i=0;i<18;i++) g.step(1/60)
    return enemy.hp
  }
  assert.equal(result(aim),79)
  for (const reduced of [false,true]) {
    view.reducedMotion = () => reduced
    for (const amplitude of [.055,.19,.32]) {
      view.shake = amplitude
      view.fitCamera(original.player)
      view.presentCamera(original.player)
      assert.ok(view.camera.position.distanceTo(stable) > .0001,
        'visual camera should still shake')
      const actual = view.aim(original.player)
      assert.ok(Math.abs(actual - aim) < 1e-10, 'cosmetic camera moved logical aim')
      assert.equal(result(actual),79)
    }
  }
})

test('R-02: a screen-relative pointer remains stable across rigid player translation between draws', () => {
  const g = new Arena('Survival',0)
  const p = g.player
  const view = makeView(p)
  view.fitCamera(p)
  const before = view.aim(p)
  // Same input on a tick where 30 FPS has not drawn yet, whereas 60 FPS has.
  p.x += .3; p.z += .18
  const between = view.aim(p)
  view.actors.get(p).costume.pose(p, 0)
  view.fitCamera(p)
  const after = view.aim(p)
  assert.ok(Math.abs(after - before) < 1e-10, 'translated camera should preserve screen-relative input')
  assert.ok(Math.abs(between - after) < 1e-10, 'skipped draw changed screen-relative aim')
})

test('P15-01: fixed-tick pose, zoom and growth drive identical boundary hits at 30/60/display presentation rates', () => {
  const results = []
  for (const fps of [30,60,'display']) {
    const g = new Arena('Survival',0)
    g.enemies = []
    const p = g.player
    const view = makeView(p)
    view.cursor.set(.3,.24)
    view.updateCombatCamera(g,0)
    const before = view.aim(p)
    g.step(1/60,1,0,before)
    view.updateCombatCamera(g,1/60)
    if (fps !== 30) view.presentCamera(p)
    const aim = view.aim(p)
    function outcome(angle) {
      const q = new Arena('Survival',0)
      q.player.x = p.x; q.player.z = p.z
      const e = new Fighter(1,0,p.x+2.7*Math.sin(angle),p.z+2.7*Math.cos(angle),100)
      e.wait = 100; e.stun = 100; q.enemies = [e]
      q.strike(q.player,0,aim)
      for(let i=0;i<18;i++)q.step(1/60)
      return e.hp
    }
    // Exact original controlled boundary witness; nearby inside hit still lands.
    const edge = outcome(3.3593329843386788)
    const inside = outcome(aim+.60)
    assert.equal(edge,100)
    assert.equal(inside,79)
    view.zoomBy(1.22)
    p.levels = [30,0,0,5,2]; p.kills = 37
    const trace = []
    for(let i=0;i<6;i++){
      g.step(1/60,0,1,view.aim(p))
      view.updateCombatCamera(g,1/60)
      if(fps!==30||i%2===1)view.presentCamera(p)
      trace.push([view.aim(p),view.zoom,p.x,p.z])
    }
    assert.ok(trace.flat().every(Number.isFinite))
    results.push({aim,edge,inside,trace})
  }
  assert.deepEqual(results[0],results[1])
  assert.deepEqual(results[1],results[2])
})

test('P15-01: imported weighted and rigid rigs keep fixed-tick aim and fitted bounds across presentation rates', async () => {
  for (const variant of ['validWeighted','validRigid']) {
    const fixture = makeGlbFixture(variant)
    const imported = await importFighter(new File([fixture.buffer],fixture.name,{type:fixture.mimeType}))
    try {
      const results=[]
      for (const fps of [30,60,'display']) {
        const g=new Arena('Survival',3), p=g.player
        g.enemies=[]
        const costume=imported.create([1,2,3,4,5])
        try {
          const view=makeView(p,costume,imported.hasSkinnedMesh)
          view.cursor.set(.6,-.25)
          p.levels=[12,0,3,0,4];p.kills=19
          view.updateCombatCamera(g,0)
          const trace=[]
          for(let i=0;i<8;i++){
            if(i===1)g.strike(p,0,view.aim(p))
            if(i===3)view.zoomBy(1.22)
            g.step(1/60,1,0,view.aim(p))
            view.updateCombatCamera(g,1/60)
            if(fps!==30||i%2===1){
              view.presentCamera(p)
              const bounds=view.projectFighterBounds(p)
              assert.ok(bounds.cornersNdc.every(v=>Number.isFinite(v.x)&&Number.isFinite(v.y)&&Math.abs(v.x)<.95&&Math.abs(v.y)<.95))
            }
            trace.push([view.aim(p),view.zoom,p.x,p.z,p.facing])
          }
          results.push(trace)
        } finally { costume.dispose?.() }
      }
      assert.deepEqual(results[0],results[1],variant)
      assert.deepEqual(results[1],results[2],variant)
    } finally { imported.dispose() }
    assert.equal(imported.assetPool.disposed,true)
  }
})

test('P15-01: a skinned camera tick does not rescan every vertex after warmup, and encloses exact posed mesh',()=>{
  const n=10000, position=new Float32Array(n*3), weights=new Float32Array(n*4), indices=new Uint16Array(n*4)
  for(let i=0;i<n;i++){
    position[i*3]=Math.sin(i)*.7; position[i*3+1]=(i%100)/100*1.8;position[i*3+2]=Math.cos(i)*.3
    weights[i*4]=.25+(i%7)*.1;weights[i*4+1]=1-weights[i*4]+(i%3-1)*.001;indices[i*4+1]=1
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.BufferAttribute(position,3))
  geometry.setAttribute('skinWeight',new T.BufferAttribute(weights,4))
  geometry.setAttribute('skinIndex',new T.BufferAttribute(indices,4))
  const b0=new T.Bone(),b1=new T.Bone();b0.add(b1);b1.position.y=1
  const mesh=new T.SkinnedMesh(geometry,new T.MeshBasicMaterial())
  mesh.add(b0);mesh.bind(new T.Skeleton([b0,b1]))
  const root=new T.Group();root.add(mesh)
  const g=new Arena('Survival',3),p=g.player
  g.enemies=[]
  const costume={root,pose(f,t){root.position.set(f.x,0,f.z);root.rotation.y=f.facing;b1.rotation.set(t*3,t*2,-t);b0.rotation.z=t*.5;b1.scale.set(1.7,.7,1.2);root.scale.set(-1,1.2,.85)}}
  const view=makeView(p,costume,true)
  view.updateCombatCamera(g,0) // warm once
  let reads=0, missed=0
  const original=mesh.getVertexPosition.bind(mesh)
  mesh.getVertexPosition=(...args)=>{reads++;return original(...args)}
  for(let i=0;i<8;i++){
    g.step(1/60,1,0,view.aim(p))
    view.updateCombatCamera(g,1/60)
    const fit=view.posedBounds(p,false).clone()
    const before=reads
    root.updateMatrixWorld(true)
    const exact=new T.Box3().setFromObject(root,true)
    if(!fit.containsBox(exact))missed++
    reads=before
  }
  assert.equal(reads,0,'steady camera ticks must not scan all skinned vertices')
  assert.equal(missed,0,'fit fails to enclose true posed weighted vertices')
  geometry.dispose();mesh.material.dispose();mesh.skeleton.dispose()
})

test('P15-01: non-affine inverse bind matrices use exact fallback instead of an invalid affine enclosure',()=>{
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute([.3,.2,.4,-.6,.8,-.3,1,.9,.7],3))
  geo.setAttribute('skinWeight',new T.Float32BufferAttribute([1,0,0,0,1,0,0,0,1,0,0,0],4))
  geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(new Uint16Array(12),4))
  const bone=new T.Bone(),mesh=new T.SkinnedMesh(geo,new T.MeshBasicMaterial())
  mesh.add(bone);mesh.bind(new T.Skeleton([bone]))
  mesh.skeleton.boneInverses[0].elements[3]=.1
  const root=new T.Group();root.add(mesh)
  const g=new Arena('Survival',3);g.enemies=[]
  const costume={root,pose(){root.updateMatrixWorld(true)}}
  const view=makeView(g.player,costume,true)
  view.updateCombatCamera(g,0)
  let reads=0
  const original=mesh.getVertexPosition.bind(mesh)
  mesh.getVertexPosition=(...args)=>{reads++;return original(...args)}
  const fit=view.posedBounds(g.player,false).clone()
  assert.equal(reads,3,'unsupported non-affine transform must fall back to exact bounds')
  const exact=new T.Box3().setFromObject(root,true)
  assert.ok(fit.equals(exact))
  geo.dispose();mesh.material.dispose();mesh.skeleton.dispose()
})
