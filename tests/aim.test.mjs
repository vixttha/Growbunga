import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import { View } from '../src/scene/view.ts'
import { Arena, Fighter } from '../src/game/arena.ts'
import { createMascot } from '../src/characters/mascot.ts'

// Exercise actual View camera fitting/raycasting, without constructing a WebGL
// renderer in the Node-only unit suite. Browser replay covers the real UI.
function makeView(player) {
  const view = Object.create(View.prototype)
  const costume = createMascot(player.model, true)
  costume.pose(player, 0)
  Object.assign(view, {
    camera: new T.PerspectiveCamera(47, 1.5, 0.05, 180),
    aimCamera: new T.PerspectiveCamera(47, 1.5, 0.05, 180),
    aimOrigin: new T.Vector2(),
    cursor: new T.Vector2(.1, 0),
    ray: new T.Raycaster(),
    plane: new T.Plane(new T.Vector3(0,1,0)),
    actors: new Map([[player,{costume,skinned:false}]]),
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
  assert.equal(result(aim),75)
  for (const reduced of [false,true]) {
    view.reducedMotion = () => reduced
    for (const amplitude of [.055,.19,.32]) {
      view.shake = amplitude
      view.fitCamera(original.player)
      assert.ok(view.camera.position.distanceTo(stable) > .0001,
        'visual camera should still shake')
      const actual = view.aim(original.player)
      assert.ok(Math.abs(actual - aim) < 1e-10, 'cosmetic camera moved logical aim')
      assert.equal(result(actual),75)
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
