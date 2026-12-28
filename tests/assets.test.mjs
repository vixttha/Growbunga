import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { AssetManager, ASSET_LIMITS } from '../src/characters/assets.ts'
import { createAssetPool, guessJoints, importFighter } from '../src/characters/import.ts'
import { Arena, Fighter } from '../src/game/arena.ts'
import { makeGlbFixture, mutateGlb, texturedGlb } from './fixtures/glb-builder.mjs'

const file = (variant = 'validWeighted', name = variant + '.glb') => {
  const f = makeGlbFixture(variant)
  return new File([f.buffer], name)
}
const unique = n => {
  const f = mutateGlb(g => { g.nodes[0].name = 'Root' + n })
  return new File([f.buffer], 'fighter.glb')
}
const mapping = [0, 1, 2, 3, 4]
const realMap = draft => guessJoints([...draft.names])
async function add(manager, f, name = f.name, replace) {
  const draft = await manager.prepare(f)
  try { return manager.commit(draft, realMap(draft), name, replace) }
  finally { draft.release() }
}
function fake(limits = {}, gate) {
  const counters = { loads: 0, closed: 0, instances: 0 }
  const manager = new AssetManager({ ...ASSET_LIMITS, ...limits }, async () => {
    counters.loads++
    if (gate) await gate(counters.loads)
    let disposed = false
    return {
      names: ['LeftArm', 'RightArm', 'LeftLeg', 'RightLeg', 'Neck'],
      validate: m => m.length === 5 && new Set(m).size === 5 && m.every(i => i >= 0 && i < 5) ? null : 'Invalid mapping.',
      create: () => {
        assert.equal(disposed, false)
        counters.instances++
        return { root: new T.Group(), pose() {}, dispose() { counters.instances-- } }
      },
      dispose() { assert.equal(disposed, false); disposed = true; counters.closed++ },
    }
  }, () => ({ templateBytes: 100, instanceBytes: 10 }))
  return { manager, counters }
}
const deferred = () => { let resolve; const promise = new Promise(r => { resolve = r }); return { promise, resolve } }

test('AM-T01 register existing built-in characters', () => {
  const m = new AssetManager()
  assert.deepEqual(m.models(), [0, 1, 2, 3])
  assert.deepEqual(m.models().map(x => m.name(x)), ['Frank the Tank', 'Bun Diesel', 'Fizz Kid', 'Clackodile'])
  assert.equal(m.remove(0), false)
})
test('AM-T02 four registered characters, reject fifth', async () => {
  const { manager: m } = fake()
  for (let i = 0; i < 4; i++) await add(m, unique(i))
  assert.equal(m.models().length, 8)
  const d = await m.prepare(unique(4))
  assert.throws(() => m.commit(d, mapping, 'fifth'), /roster full/)
  d.release()
  assert.equal(m.snapshot().registered, 4)
})
test('AM-T03 content identity independent of filename, same mapping deduplicated', async () => {
  const { manager: m, counters } = fake()
  const a = await add(m, file('validWeighted', 'A.glb'))
  const b = await add(m, file('validWeighted', 'B.glb'))
  assert.equal(a.model, b.model)
  assert.equal(counters.loads, 1)
  assert.equal(m.snapshot().registered, 1)
})
test('AM-T04 conflicting filenames distinguish bytes', async () => {
  const { manager: m } = fake()
  const a = await add(m, unique(1))
  const b = await add(m, unique(2))
  assert.notEqual(a.source, b.source)
  assert.notEqual(a.model, b.model)
})
test('AM-T05 stable identity, explicit replacement revision, never reuse removed IDs', async () => {
  const { manager: m } = fake()
  const a = await add(m, unique(1))
  const b = await add(m, unique(2), 'replacement', a.model)
  assert.equal(b.model, a.model)
  assert.equal(b.revision, 2)
  m.remove(b.model)
  assert.notEqual((await add(m, unique(3))).model, b.model)
})
test('AM-T06 cached source reuses decode, differing mapping shares source', async () => {
  const { manager: m, counters } = fake()
  const a = await add(m, unique(1))
  const d = await m.prepare(unique(1))
  const b = m.commit(d, [1, 0, 2, 3, 4], 'different mapping')
  assert.equal(a.source, b.source)
  assert.notEqual(a.model, b.model)
  assert.equal(counters.loads, 1)
  assert.ok(m.snapshot().hits)
})
test('AM-T07 deterministic LRU reload under pressure', async () => {
  const { manager: m, counters } = fake({ resourceBytes: 220 })
  const a = await add(m, unique(1))
  await add(m, unique(2))
  await m.select(0)
  await add(m, unique(3))
  assert.equal(m.snapshot().resident, 2)
  assert.equal(counters.closed, 1)
  await m.select(0)
  await m.select(a.model)
  assert.equal(counters.loads, 4)
})
test('AM-T08 active leases protect resources against eviction and removal', async () => {
  const { manager: m, counters } = fake({ resourceBytes: 220 })
  const a = await add(m, unique(1))
  const instance = m.create(a.model)
  await m.select(0)
  await add(m, unique(2))
  await m.select(0)
  await add(m, unique(3))
  assert.equal(counters.closed, 1)
  m.remove(a.model)
  assert.equal(counters.closed, 1)
  instance.dispose()
  assert.equal(counters.closed, 2)
})
test('AM-T09 source and estimated resource limits fail closed', async () => {
  const f = unique(1)
  const { manager: m } = fake({ sourceBytes: f.size + 1 })
  const a = await add(m, f)
  await assert.rejects(m.prepare(unique(2)), /source budget/)
  assert.equal(m.get(a.model).name, f.name)
  const { manager: small } = fake({ resourceBytes: 109 })
  await assert.rejects(small.prepare(f), /resource budget/)
  assert.equal(small.snapshot().resourceBytes, 0)
})
test('AM-T10 exact geometry/material/texture disposal after final lease', () => {
  const geometry = new T.BoxGeometry()
  const texture = new T.Texture()
  const material = new T.MeshBasicMaterial({ map: texture })
  const root = new T.Group()
  root.add(new T.Mesh(geometry, material), new T.Mesh(geometry, material))
  const counts = [0, 0, 0]
  ;[geometry, material, texture].forEach((r, i) => r.addEventListener('dispose', () => counts[i]++))
  const pool = createAssetPool(root)
  const release = pool.lease()
  pool.release()
  assert.deepEqual(counts, [0, 0, 0])
  release(); release()
  assert.deepEqual(counts, [1, 1, 1])
})
test('AM-T11 bitmap shared across textures closes once after last lease', () => {
  const before = Object.getOwnPropertyDescriptor(globalThis, 'ImageBitmap')
  let closed = 0
  class Bitmap { close() { closed++ } }
  Object.defineProperty(globalThis, 'ImageBitmap', { configurable: true, value: Bitmap })
  try {
    const bitmap = new Bitmap()
    const a = new T.Texture(bitmap), b = new T.Texture(bitmap)
    const root = new T.Group()
    root.add(new T.Mesh(new T.BoxGeometry(), new T.MeshBasicMaterial({ map: a })), new T.Mesh(new T.BoxGeometry(), new T.MeshBasicMaterial({ map: b })))
    const pool = createAssetPool(root), lease = pool.lease()
    pool.release()
    assert.equal(closed, 0)
    lease(); lease()
    assert.equal(closed, 1)
  } finally {
    if (before) Object.defineProperty(globalThis, 'ImageBitmap', before)
    else delete globalThis.ImageBitmap
  }
})
test('AM-T12 instance release is idempotent, no reference underflow', async () => {
  const { manager: m, counters } = fake()
  const a = await add(m, unique(1))
  const x = m.create(a.model), y = m.create(a.model)
  x.dispose(); x.dispose()
  assert.equal(m.snapshot().instances, 1)
  y.dispose(); y.dispose()
  assert.equal(counters.instances, 0)
  assert.equal(m.snapshot().instanceBytes, 0)
})
test('AM-T13 one decoder, one pending decode, duplicate in-flight reuse', async () => {
  const gate = deferred(), entered = deferred()
  const { manager: m, counters } = fake({}, async n => { if (n === 1) { entered.resolve(); await gate.promise } })
  const a = m.prepare(unique(1)); await entered.promise
  const b = m.prepare(unique(1))
  await new Promise(r => setImmediate(r))
  assert.equal(m.snapshot().decoding, true)
  assert.equal(m.snapshot().queued, true)
  assert.equal(counters.loads, 1)
  gate.resolve()
  const ds = await Promise.all([a, b])
  ds.forEach(d => d.release())
  assert.equal(counters.loads, 1)
})
test('AM-T14 reject excessive outstanding reads', async () => {
  const gate = deferred(), entered = deferred()
  const { manager: m } = fake({}, async () => { entered.resolve(); await gate.promise })
  const a = m.prepare(unique(1)); await entered.promise
  const b = m.prepare(unique(2))
  await assert.rejects(m.prepare(unique(3)), /queue is full/)
  gate.resolve()
  ;(await Promise.all([a, b])).forEach(d => d.release())
  assert.equal(m.snapshot().reads, 0)
})
test('AM-T15 cancelled decode remains accounted until settled and can be reclaimed', async () => {
  const gate = deferred(), entered = deferred()
  const { manager: m, counters } = fake({}, async () => { entered.resolve(); await gate.promise })
  let current = true
  const p = m.prepare(unique(1), () => current)
  await entered.promise
  current = false
  assert.equal(m.snapshot().decoding, true)
  gate.resolve()
  await assert.rejects(p, /superseded/)
  m.purgeIdle()
  assert.equal(m.snapshot().sourceBytes, 0)
  assert.equal(counters.closed, 1)
})
test('AM-T16 stalled old read cannot activate after newer request', async () => {
  const gate = deferred(), entered = deferred()
  const { manager: m } = fake()
  let current = true
  const f = unique(1)
  const old = { size: f.size, async arrayBuffer() { entered.resolve(); await gate.promise; return f.arrayBuffer() } }
  const p = m.prepare(old, () => current)
  await entered.promise
  current = false
  const newer = await add(m, unique(2))
  gate.resolve()
  await assert.rejects(p, /superseded/)
  assert.equal(m.selectedModel, newer.model)
})
test('AM-T17 invalid replacement preserves old revision and live instance', async () => {
  const { manager: m } = fake()
  const a = await add(m, unique(1))
  const instance = m.create(a.model)
  const d = await m.prepare(unique(2))
  assert.throws(() => m.commit(d, [0, 0, 2, 3, 4], 'bad', a.model), /Invalid mapping/)
  assert.equal(m.get(a.model), a)
  d.release(); instance.dispose()
})
test('AM-T18 real malformed input recovers, failed rig resource disposal', async () => {
  const m = new AssetManager()
  await assert.rejects(m.prepare(new File([new Uint8Array([1])], 'bad.glb')), /complete GLB/)
  const f = mutateGlb(g => { g.nodes = [{ mesh: 0 }]; g.scenes[0].nodes = [0]; delete g.skins }, 'validRigid')
  const dispose = T.BufferGeometry.prototype.dispose
  let disposed = 0
  T.BufferGeometry.prototype.dispose = function() { disposed++; dispose.call(this) }
  try { await assert.rejects(m.prepare(new File([f.buffer], 'bad-rig.glb')), /movable/) }
  finally { T.BufferGeometry.prototype.dispose = dispose }
  assert.ok(disposed > 0)
  assert.equal(m.snapshot().sources, 0)
  assert.ok(await add(m, file()))
})
test('AM-T19 built-in ids survive import and removal', async () => {
  const { manager: m } = fake()
  const a = await add(m, unique(1)); m.remove(a.model)
  assert.deepEqual(m.models(), [0, 1, 2, 3])
})
test('AM-T20 real imported skeleton instances remain independent', async () => {
  const m = new AssetManager()
  const a = await add(m, file())
  const x = m.create(a.model), y = m.create(a.model)
  const f = new Fighter(0, a.model, 0, 0), g = new Fighter(1, a.model, 0, 0)
  const find = root => { let bone; root.traverse(v => { if (v.name === 'LeftArm') bone = v }); return bone }
  const xb = find(x.root), yb = find(y.root)
  assert.ok(xb && yb); assert.notEqual(xb, yb)
  const before = yb.scale.clone()
  f.levels[0] = 8
  x.pose(f, 0); y.pose(g, 0)
  assert.equal(yb.scale.equals(before), true)
  assert.equal(xb.scale.equals(yb.scale), false)
  x.dispose(); y.dispose(); m.remove(a.model)
})
test('AM-T21 select registered asset after eviction', async () => {
  const { manager: m, counters } = fake()
  const a = await add(m, unique(1))
  await m.select(0); m.purgeIdle()
  assert.equal(m.snapshot().resident, 0)
  await m.select(a.model)
  assert.equal(m.selectedModel, a.model)
  assert.equal(counters.loads, 2)
})
test('AM-T22 remove selected character falls back, releases last source', async () => {
  const { manager: m } = fake()
  const a = await add(m, unique(1))
  assert.equal(m.remove(a.model), true)
  assert.equal(m.selectedModel, 0)
  assert.equal(m.snapshot().sourceBytes, 0)
  assert.equal(m.remove(a.model), false)
})
test('AM-T23 all modes accept stable custom model ids', async () => {
  const m = new AssetManager()
  const a = await add(m, file())
  for (const mode of ['Survival', 'Boss Fight', 'Height Race']) {
    const g = new Arena(mode, a.model)
    const c = m.create(g.player.model)
    c.pose(g.player, 0)
    assert.equal(g.player.model, a.model)
    assert.ok(g.enemies.every(e => e.model < 4))
    c.dispose()
  }
})
test('AM-T24 growth behavior preserved on rigid and weighted models', async () => {
  for (const variant of ['validWeighted', 'validRigid']) {
    const m = new AssetManager()
    const a = await add(m, file(variant))
    const c = m.create(a.model)
    const g = new Arena('Survival', a.model)
    g.player.levels[0] = 5
    c.pose(g.player, 0)
    assert.ok(new T.Box3().setFromObject(c.root, true).getSize(new T.Vector3()).toArray().every(Number.isFinite))
    c.dispose()
  }
})
test('AM-T25 100 real import/unload cycles reconcile every owner', async () => {
  const m = new AssetManager()
  for (let i = 0; i < 100; i++) {
    const a = await add(m, file())
    const c = m.create(a.model)
    c.dispose(); m.remove(a.model)
  }
  const s = m.snapshot()
  for (const key of ['registered', 'sources', 'resident', 'instances', 'sourceBytes', 'resourceBytes', 'drafts']) assert.equal(s[key], 0, key)
  assert.equal(s.disposedTemplates, 100)
})
test('AM-T26 100 selection switches maintain stable registrations', async () => {
  const { manager: m } = fake()
  const a = await add(m, unique(1)), b = await add(m, unique(2))
  for (let i = 0; i < 100; i++) {
    await m.select(i % 2 ? a.model : b.model)
    const c = m.create(m.selectedModel); c.dispose()
  }
  assert.equal(m.snapshot().registered, 2)
  assert.equal(m.snapshot().instances, 0)
})
test('AM-T27 100 repeated duplicate imports use one decoded asset', async () => {
  const { manager: m, counters } = fake()
  for (let i = 0; i < 100; i++) await add(m, unique(1), 'duplicate ' + i)
  assert.equal(counters.loads, 1)
  assert.equal(m.snapshot().registered, 1)
})
test('AM-T28 teardown after replacement and active lease reconciles counters', async () => {
  const { manager: m, counters } = fake()
  const a = await add(m, unique(1))
  const old = m.create(a.model)
  await add(m, unique(2), 'replacement', a.model)
  assert.equal(counters.closed, 0)
  old.dispose()
  assert.equal(counters.closed, 1)
  m.remove(a.model)
  m.purgeIdle()
  const s = m.snapshot()
  for (const key of ['sources', 'registered', 'resident', 'instances', 'sourceBytes', 'resourceBytes', 'reservedSourceBytes', 'drafts']) assert.equal(s[key], 0)
})
test('AM-T29 preserve v0.1.3 security checks through actual manager', async () => {
  const m = new AssetManager()
  const f = texturedGlb(true)
  await assert.rejects(m.prepare(new File([f.buffer], 'oversized.glb')), /oversized integer/)
  const bad = makeGlbFixture('externalTexture')
  await assert.rejects(m.prepare(new File([bad.buffer], 'external.glb')), /Embed textures and buffers/)
  assert.equal(m.snapshot().resident, 0)
})
test('AM-T30 real local-only import succeeds without browser networking or persistent storage', async () => {
  const m = new AssetManager()
  const a = await add(m, file())
  assert.equal(m.snapshot().registered, 1)
  assert.equal(m.name(a.model), 'validWeighted.glb')
  // Real browser network isolation is independently exercised in verify.mjs.
  const f = await importFighter(file())
  f.dispose()
})
test('AM-T31 bounded orphan cache count under repeated cancelled imports', async () => {
  const { manager: m } = fake()
  for (let i = 0; i < 25; i++) {
    const d = await m.prepare(unique(i))
    d.release()
    assert.ok(m.snapshot().sources <= ASSET_LIMITS.sources)
  }
  m.purgeIdle()
  assert.equal(m.snapshot().sources, 0)
})
test('AM-T32 published selection reserves one instance before frame creation', async () => {
  const { manager: m } = fake({ resourceBytes: 110 })
  const a = await add(m, unique(1))
  assert.equal(m.snapshot().resourceBytes, 110)
  const c = m.create(a.model)
  assert.equal(m.snapshot().resourceBytes, 110)
  assert.throws(() => m.create(a.model), /budget/)
  c.dispose()
  assert.equal(m.snapshot().resourceBytes, 110)
})
test('AM-T33 queued reload of removed registration cannot publish stale selection', async () => {
  const gate = deferred(), entered = deferred()
  const { manager: m } = fake({}, async n => { if (n === 2) { entered.resolve(); await gate.promise } })
  const a = await add(m, unique(1))
  await m.select(0); m.purgeIdle()
  const p = m.prepare(unique(2)); await entered.promise
  const selection = m.select(a.model)
  m.remove(a.model)
  gate.resolve()
  ;(await p).release()
  await assert.rejects(selection, /superseded/)
  assert.equal(m.selectedModel, 0)
  m.purgeIdle()
  assert.equal(m.snapshot().sources, 0)
})

test('MR-STK-02/03: registry rejects both real importer counterexamples transactionally', async () => {
  const m = new AssetManager()
  const valid = await add(m, file())
  const instance = m.create(valid.model)
  const invalid = [
    [mutateGlb((g, bin) => {
      const offset = g.bufferViews[2].byteOffset
      bin.fill(0, offset + 8 * 16, offset + 16 * 16)
    }), /positive normalized sum/],
    [mutateGlb(g => { g.nodes[0].scale = [1000000, 1, 1] }, 'validRigid'), /normalized width or depth/],
  ]
  for (const [fixture, pattern] of invalid) {
    await assert.rejects(m.prepare(new File([fixture.buffer], fixture.name)), pattern)
    assert.equal(m.selectedModel, valid.model)
    assert.equal(m.snapshot().registered, 1)
    assert.equal(m.snapshot().instances, 1)
    assert.equal(m.snapshot().drafts, 0)
  }
  instance.dispose()
  m.remove(valid.model)
  m.purgeIdle()
  const state = m.snapshot()
  for (const key of ['registered','sources','resident','instances','drafts','sourceBytes','resourceBytes','instanceBytes','reservedSourceBytes','reads'])
    assert.equal(state[key], 0, key)
  assert.equal(state.decoding, false)
  assert.equal(state.queued, false)
  const recovered = await add(m, file('validRigid'))
  assert.ok(m.remove(recovered.model))
  m.purgeIdle()
  assert.equal(m.snapshot().resourceBytes, 0)
})

test('R-04: stalled decoder times out callers without freeing live reservations or publishing late results', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const gate = deferred(), entered = deferred()
  const { manager: m, counters } = fake({}, async n => {
    if (n === 1) { entered.resolve(); await gate.promise }
  })
  const watch = promise => promise.then(d => { d.release(); return 'unexpected success' }, e => e.message)
  const a = watch(m.prepare(unique(1)))
  await entered.promise
  const b = watch(m.prepare(unique(2)))
  await new Promise(r => setImmediate(r))
  assert.equal(m.snapshot().queued, true)
  const before = m.snapshot()
  try {
    t.mock.timers.tick(60_000)
    const observed = p => Promise.race([p, new Promise(r => setImmediate(() => r('still pending')))])
    assert.match(await observed(a), /timed out/)
    assert.match(await observed(b), /timed out/)
    const stalled = m.snapshot()
    assert.equal(stalled.reads, 2)
    assert.equal(stalled.decoding, true)
    assert.equal(stalled.resourceBytes, before.resourceBytes)
    assert.equal(stalled.reservedSourceBytes, before.reservedSourceBytes)
    assert.equal(stalled.stalledRequests, 2)
    await assert.rejects(m.prepare(unique(3)), /reload/)
    await m.select(0)
    assert.equal(m.selectedModel, 0)
    assert.equal(counters.loads, 1)
  } finally {
    gate.resolve()
    await Promise.all([a, b])
    await new Promise(r => setImmediate(r))
  }
  assert.equal(counters.loads, 1, 'timed-out queued work must never start another decode')
  assert.equal(counters.closed, 1, 'late decoded template must be released once')
  const clean = m.snapshot()
  for (const key of ['reads','drafts','sources','sourceBytes','reservedSourceBytes','resourceBytes','stalledRequests'])
    assert.equal(clean[key], 0, key)
  assert.equal(clean.decoding, false)
  assert.equal(clean.queued, false)
  const recovered = await add(m, unique(3))
  assert.equal(m.get(recovered.model), recovered)
})

test('R-04: stalled file read retains budget, a newer valid request can still finish', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const gate = deferred(), entered = deferred()
  const { manager: m, counters } = fake()
  const f = unique(1)
  const old = {size: f.size, async arrayBuffer() { entered.resolve(); await gate.promise; return f.arrayBuffer() }}
  const a = m.prepare(old).then(d => { d.release(); return 'unexpected success' }, e => e.message)
  await entered.promise
  try {
    t.mock.timers.tick(60_000)
    assert.match(await Promise.race([a, new Promise(r => setImmediate(() => r('still pending')))]), /timed out/)
    assert.equal(m.snapshot().reservedSourceBytes, f.size)
    assert.equal(m.snapshot().reads, 1)
    const newer = await add(m, unique(2))
    assert.equal(m.selectedModel, newer.model)
    assert.equal(counters.loads, 1)
  } finally {
    gate.resolve()
    await a
    await new Promise(r => setImmediate(r))
  }
  assert.equal(m.snapshot().reservedSourceBytes, 0)
  assert.equal(m.snapshot().reads, 0)
  assert.equal(m.snapshot().stalledRequests, 0)
  assert.equal(counters.loads, 1)
})

test('R-04: evicted fighter selection times out without changing current selection; late decode can be reused safely', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const gate = deferred(), entered = deferred()
  const { manager: m, counters } = fake({}, async n => { if (n === 2) { entered.resolve(); await gate.promise } })
  const fighter = await add(m, unique(1))
  await m.select(0)
  m.purgeIdle()
  const selection = m.select(fighter.model).then(() => 'unexpected success', e => e.message)
  await entered.promise
  try {
    t.mock.timers.tick(60_000)
    assert.match(await Promise.race([selection, new Promise(r => setImmediate(() => r('still pending')))]), /timed out/)
    assert.equal(m.selectedModel, 0)
    assert.equal(m.snapshot().registered, 1)
    assert.equal(m.snapshot().decoding, true)
    assert.equal(m.snapshot().stalledRequests, 1)
    assert.equal(m.snapshot().resourceBytes, 110)
  } finally {
    gate.resolve()
    await selection
    await new Promise(r => setImmediate(r))
  }
  assert.equal(m.selectedModel, 0)
  assert.equal(m.snapshot().stalledRequests, 0)
  assert.equal(m.snapshot().decoding, false)
  await m.select(fighter.model)
  assert.equal(m.selectedModel, fighter.model)
  assert.equal(counters.loads, 2)
  m.remove(fighter.model)
  assert.equal(counters.closed, 2)
  assert.equal(m.snapshot().resourceBytes, 0)
})

test('R-04: late native rejection after timeout releases every reservation and allows a fresh import', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const entered = deferred()
  let rejectDecode
  const gate = new Promise((_resolve, reject) => { rejectDecode = reject })
  const { manager: m, counters } = fake({}, async n => { if (n === 1) { entered.resolve(); await gate } })
  const request = m.prepare(unique(1)).then(d => { d.release(); return 'unexpected success' }, e => e.message)
  await entered.promise
  try {
    t.mock.timers.tick(60_000)
    assert.match(await Promise.race([request, new Promise(r => setImmediate(() => r('still pending')))]), /timed out/)
    assert.equal(m.snapshot().resourceBytes, 110)
  } finally {
    rejectDecode(new Error('Native decode failed late'))
    await request
    await new Promise(r => setImmediate(r))
  }
  for (const key of ['reads','drafts','sources','sourceBytes','reservedSourceBytes','resourceBytes','stalledRequests'])
    assert.equal(m.snapshot()[key], 0, key)
  assert.equal(m.snapshot().decoding, false)
  assert.equal(counters.closed, 0)
  assert.ok(await add(m, unique(2)))
})
