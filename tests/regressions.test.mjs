import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { Arena, Fighter } from '../src/game/arena.ts'
import { createMascot, applyKnockout } from '../src/characters/mascot.ts'
import { validateMapping, validateGlb } from '../src/characters/import.ts'
import { makeGlbFixture } from './fixtures/glb-builder.mjs'
import { Sound } from '../src/audio/sound.ts'

test('MR-01: player death age advances over multiple frames during stepVisuals', () => {
  const g = new Arena('Survival', 0)
  g.enemies = []
  g.player.hp = 1
  const killer = new Fighter(1, 0, 0, 1.5, 100)
  killer.wait = 100
  g.enemies.push(killer)
  g.strike(killer, 2, 0)
  g.step(0.35)
  assert.equal(g.result, 'loss')
  assert.ok(g.player.death, 'player.death should be set on defeat')

  const root = createMascot(0, true).root
  const age0 = g.player.death.age
  applyKnockout(root, g.player)
  const y0 = root.position.y
  const rx0 = root.rotation.x

  g.stepVisuals(0.25)
  assert.ok(g.player.death.age > age0, `expected player.death.age > ${age0}, got ${g.player.death.age}`)
  applyKnockout(root, g.player)
  assert.ok(
    root.position.y !== y0 || root.rotation.x !== rx0,
    'expected player root transform to animate as death.age advances',
  )

  g.stepVisuals(1.0)
  assert.equal(g.player.death.age, g.player.death.duration, 'player.death.age should clamp to duration')
})

test('MR-05: arm-only kills do not stretch hip, head, or legs on built-in mascots', () => {
  for (const model of [0, 1, 2]) {
    const c = createMascot(model, true)
    const f = new Fighter(0, model, 0, 0)
    c.pose(f, 0)
    const hipY0 = c.root.children[0].position.y
    const headY0 = c.root.children[1].position.y

    // 10 left-arm-only kills: canonical f.size rises +2.10m, but hip & head must NOT rise!
    f.kills = 10
    f.levels[0] = 10
    c.pose(f, 0)
    assert.equal(f.size, 3.9, 'canonical +21cm progression height must remain 3.90m')
    assert.equal(
      c.root.children[0].position.y,
      hipY0,
      `arm-only kills stretched hip/legs for model=${model}: ${hipY0} -> ${c.root.children[0].position.y}`,
    )
    assert.equal(
      c.root.children[1].position.y,
      headY0,
      `arm-only kills stretched head/neck for model=${model}: ${headY0} -> ${c.root.children[1].position.y}`,
    )
  }
})

test('MR-03: validateMapping rejects namespaced and suffixed torso/root aliases', () => {
  const root = new T.Bone()
  const aliases = [
    'mixamorig:Hips', 'Spine_01', 'mixamorig:Spine1', 'mixamorig:Spine2',
    'Spine3', 'Armature_Root', 'torso-bone', 'pelvis.L',
  ]
  for (const alias of aliases) {
    const b0 = new T.Bone(); b0.name = alias
    const b1 = new T.Bone(); b1.name = 'RightArm'
    const b2 = new T.Bone(); b2.name = 'LeftLeg'
    const b3 = new T.Bone(); b3.name = 'RightLeg'
    const b4 = new T.Bone(); b4.name = 'Neck'
    root.children = [b0, b1, b2, b3, b4]
    const issue = validateMapping([b0, b1, b2, b3, b4], [0, 1, 2, 3, 4])
    assert.ok(issue, `expected alias "${alias}" to be rejected`)
  }
})


test('GLB validation: accepts valid fixtures and rejects malformed chunk boundaries', () => {
  const toArrayBuffer = (buffer) => Uint8Array.from(buffer).buffer
  const weighted = makeGlbFixture('validWeighted').buffer
  const rigid = makeGlbFixture('validRigid').buffer
  assert.equal(validateGlb(toArrayBuffer(weighted)).asset.version, '2.0')
  assert.equal(validateGlb(toArrayBuffer(rigid)).asset.version, '2.0')

  const malformed = (edit) => {
    const copy = Buffer.from(weighted)
    edit(copy)
    return toArrayBuffer(copy)
  }
  assert.throws(() => validateGlb(toArrayBuffer(Buffer.from([0, 1, 2]))), /complete GLB/)
  assert.throws(() => validateGlb(malformed((b) => b.writeUInt32LE(b.length - 4, 8))), /complete GLB/)
  assert.throws(() => validateGlb(malformed((b) => b.writeUInt32LE(0xfffffff0, 12))), /complete GLB/)
  assert.throws(() => validateGlb(malformed((b) => b.writeUInt32LE(0x004e4942, 16))), /complete GLB/)

  const jsonLength = weighted.readUInt32LE(12)
  const binHeader = 20 + jsonLength
  assert.throws(
    () => validateGlb(malformed((b) => b.writeUInt32LE(0xfffffff0, binHeader))),
    /complete GLB/,
  )
  assert.throws(
    () => validateGlb(malformed((b) => b[20] = 0x21)),
    /complete GLB/,
  )
  assert.throws(
    () => validateGlb(toArrayBuffer(makeGlbFixture('externalTexture').buffer)),
    /Embed textures and buffers/,
  )
})


test('audio lifecycle: local narration waits for voices and terminal stop suspends effects', async () => {
  const oldWindow = Object.getOwnPropertyDescriptor(globalThis, 'window')
  const oldUtterance = Object.getOwnPropertyDescriptor(globalThis, 'SpeechSynthesisUtterance')
  const voices = []
  const listeners = new Set()
  const spoken = []
  let suspended = 0
  class FakeUtterance {
    constructor(text) { this.text = text }
  }
  class FakeAudioContext {
    resume() { return Promise.resolve() }
    suspend() { suspended++; return Promise.resolve() }
  }
  const synth = {
    getVoices: () => voices,
    cancel() {},
    speak: (utterance) => spoken.push(utterance.text),
    addEventListener: (_name, listener) => listeners.add(listener),
    removeEventListener: (_name, listener) => listeners.delete(listener),
  }
  const emitVoicesChanged = () => {
    const current = [...listeners]
    listeners.clear()
    current.forEach((listener) => listener())
  }
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: { speechSynthesis: synth, AudioContext: FakeAudioContext },
  })
  Object.defineProperty(globalThis, 'SpeechSynthesisUtterance', {
    configurable: true,
    value: FakeUtterance,
  })
  try {
    const sound = new Sound()
    sound.start()
    sound.speak('The local voice is ready.')
    assert.equal(spoken.length, 0, 'do not speak before local voices are available')
    assert.equal(listeners.size, 1)

    voices.push({ name: 'Cloud Voice', lang: 'en-US', localService: false })
    emitVoicesChanged()
    assert.equal(spoken.length, 0, 'never use a nonlocal/cloud voice')
    assert.equal(listeners.size, 1, 'wait for a subsequent local voice availability event')

    voices.push({ name: 'Local Voice', lang: 'en-US', localService: true })
    emitVoicesChanged()
    assert.deepEqual(spoken, ['The local voice is ready.'])
    assert.equal(listeners.size, 0)

    sound.stop()
    await Promise.resolve()
    assert.equal(suspended, 1, 'stop must suspend the Web Audio context')

    const pending = new Sound()
    voices.length = 0
    pending.speak('This line should be cancelled.')
    assert.equal(listeners.size, 1)
    pending.stop()
    assert.equal(listeners.size, 0, 'stop must remove pending voice listeners')
    emitVoicesChanged()
    assert.equal(spoken.length, 1, 'cancelled pending narration must not be spoken')
  } finally {
    if (oldWindow) Object.defineProperty(globalThis, 'window', oldWindow)
    else delete globalThis.window
    if (oldUtterance) Object.defineProperty(globalThis, 'SpeechSynthesisUtterance', oldUtterance)
    else delete globalThis.SpeechSynthesisUtterance
  }
})

test('simulation clock: hit-stop scales simulation delta but not elapsed race time', () => {
  const g = new Arena('Height Race', 0)
  const startX = g.player.x
  g.step(0.039, 1, 0, Math.PI, 0.1)
  assert.ok(Math.abs(g.time - 0.1) < 1e-9, 'race clock should track real elapsed time')
  assert.ok(Math.abs((g.player.x - startX) - 5.45 * 0.039) < 1e-9,
    'movement should use the slowed simulation delta')
})
