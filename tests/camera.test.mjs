import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { Fighter, height } from '../src/game/arena.ts'
import { visualHeight, applyKnockout } from '../src/characters/mascot.ts'
import { validateMapping } from '../src/characters/import.ts'

function fitTestCamera(p, aspect, overview = false) {
  const cam = new T.PerspectiveCamera(47, aspect, 0.05, 180)
  const vH = visualHeight(p)
  const fovRad = T.MathUtils.degToRad(cam.fov)
  const tanHalfV = Math.tan(fovRad / 2)
  const tanHalfH = tanHalfV * Math.max(0.4, aspect)
  const pitch = overview ? 0.94 : 0.52
  const padV = overview ? 1.38 : 1.28
  const halfH = vH * 0.5 * padV
  const focusY = vH * (overview ? 0.36 : 0.47)
  const leadZ = overview ? 0.4 : 1.1
  const distV = halfH / tanHalfV + halfH * Math.cos(pitch) * 0.55
  const combatHalfW = overview ? Math.max(15, vH * 0.65) : Math.max(4.5, vH * 0.48)
  const distH = combatHalfW / tanHalfH
  const dist = Math.max(8.2, distV, distH)
  cam.near = Math.max(0.05, Math.min(2.5, dist * 0.012))
  cam.far = Math.max(200, dist + vH * 2.5 + 100)
  cam.updateProjectionMatrix()
  cam.position.set(p.x, focusY + Math.sin(pitch) * dist, p.z + Math.cos(pitch) * dist)
  cam.lookAt(p.x, focusY, p.z - leadZ)
  cam.updateMatrixWorld()

  let scale = 1
  for (const sampleY of [0, vH]) {
    const pr = new T.Vector3(p.x, sampleY, p.z).project(cam)
    if (Math.abs(pr.y) > 0.84) scale = Math.max(scale, Math.abs(pr.y) / 0.8)
  }
  if (scale > 1.001) {
    const adj = dist * scale
    cam.far = Math.max(cam.far, adj + vH * 2.5 + 100)
    cam.updateProjectionMatrix()
    cam.position.set(p.x, focusY + Math.sin(pitch) * adj, p.z + Math.cos(pitch) * adj)
    cam.lookAt(p.x, focusY, p.z - leadZ)
    cam.updateMatrixWorld()
  }
  return cam
}

test('GB-06/Phase D: head and feet stay inside frustum from 0 to 1000 kills across aspects', () => {
  const killCounts = [0, 10, 20, 30, 100, 200, 400, 1000]
  const aspects = [16 / 9, 4 / 3, 1, 9 / 16]
  for (const model of [0, 1, 2, 3]) {
    for (const kills of killCounts) {
      const f = new Fighter(0, model, 0, 0)
      f.kills = kills
      f.levels[4] = kills // vertical neck growth exercises extreme camera height framing
      const vH = visualHeight(f)
      assert.ok(vH >= height(kills))
      for (const aspect of aspects) {
        for (const overview of [false, true]) {
          const cam = fitTestCamera(f, aspect, overview)
          const feet = new T.Vector3(f.x, 0, f.z).project(cam)
          const head = new T.Vector3(f.x, vH, f.z).project(cam)
          assert.ok(
            Math.abs(feet.y) <= 0.9,
            `feet clipped model=${model} kills=${kills} aspect=${aspect} overview=${overview} y=${feet.y}`,
          )
          assert.ok(
            Math.abs(head.y) <= 0.9,
            `head clipped model=${model} kills=${kills} aspect=${aspect} overview=${overview} y=${head.y}`,
          )
          assert.ok(feet.z >= -1 && feet.z <= 1, `feet depth out of clip at ${kills} kills`)
          assert.ok(head.z >= -1 && head.z <= 1, `head depth out of clip at ${kills} kills`)
        }
      }
    }
  }
})

test('GB-08: visualHeight includes Fizz Kid straw while nominal size matches +21cm rule', () => {
  const frank = new Fighter(0, 0, 0, 0)
  const fizz = new Fighter(0, 2, 0, 0)
  frank.kills = 30
  fizz.kills = 30
  assert.equal(frank.size, height(30))
  assert.equal(fizz.size, height(30))
  assert.ok(visualHeight(fizz) > visualHeight(frank))
})

test('Phase C: applyKnockout produces distinct finite transforms for all finishing moves', () => {
  const cases = [
    { part: 0, stomp: false },
    { part: 1, stomp: false },
    { part: 2, stomp: false },
    { part: 3, stomp: false },
    { part: 4, stomp: false },
    { part: 2, stomp: true },
  ]
  const results = cases.map((c) => {
    const f = new Fighter(1, 0, 0, 0)
    f.hp = 0
    f.death = { part: c.part, angle: 0.4, stomp: c.stomp, age: 0.25, duration: 0.5, startX: 0, startZ: 0 }
    const root = new T.Group()
    applyKnockout(root, f)
    return { pos: root.position.toArray(), rot: [root.rotation.x, root.rotation.y, root.rotation.z], scale: root.scale.toArray() }
  })
  // Left vs right fist spin mirrored
  assert.notEqual(results[0].rot[1], results[1].rot[1])
  // Stomp squashes Y and widens X/Z
  assert.ok(results[5].scale[1] < 0.7)
  assert.ok(results[5].scale[0] > 1.1)
  // Headbutt tilts backward
  assert.ok(results[4].rot[0] < -0.5)
  // All finite
  for (const r of results) {
    for (const v of [...r.pos, ...r.rot, ...r.scale]) assert.ok(Number.isFinite(v))
  }
})

test('GB-14/MR-03: validateMapping rejects missing, duplicate, nested, and zero-weight bones', () => {
  const root = new T.Bone()
  const armL = new T.Bone(); armL.name = 'LeftArm'
  const forearmL = new T.Bone(); forearmL.name = 'LeftForearm'
  const armR = new T.Bone(); armR.name = 'RightArm'
  const legL = new T.Bone(); legL.name = 'LeftLeg'
  const legR = new T.Bone(); legR.name = 'RightLeg'
  const neck = new T.Bone(); neck.name = 'Neck'
  root.add(armL, armR, legL, legR, neck)
  armL.add(forearmL)
  const bones = [armL, forearmL, armR, legL, legR, neck]
  const weights = new Map(bones.map((b) => [b, 1]))
  assert.equal(validateMapping(bones, [0, 2, 3, 4, 5], weights, true), null)
  assert.ok(validateMapping(bones, [0, 1, 3, 4, 5], weights, true)?.includes('nested'))
  assert.ok(validateMapping(bones, [0, 0, 3, 4, 5], weights, true)?.includes('different'))
  assert.ok(validateMapping(bones, [-1, 2, 3, 4, 5], weights, true)?.includes('missing'))
  weights.set(armL, 0)
  weights.set(forearmL, 0)
  assert.ok(validateMapping(bones, [0, 2, 3, 4, 5], weights, true)?.includes('no positive skin weight'))
})
