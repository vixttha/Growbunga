import test from 'node:test'
import assert from 'node:assert/strict'
import { validateGlb, importFighter } from '../src/characters/import.ts'
import { GLB_LIMITS } from '../src/characters/glb-policy.ts'
import { makeGlbFixture, mutateGlb, texturedGlb } from './fixtures/glb-builder.mjs'

const ab = f => Uint8Array.from(f.buffer).buffer
const reject = (edit, pattern, variant) => assert.throws(() => validateGlb(ab(mutateGlb(edit, variant))), pattern)
const asFile = f => new File([f.buffer], f.name, { type: f.mimeType })

test('A-01: accepts original weighted/rigid rigs and embedded PNG preflight', () => {
  for (const f of [makeGlbFixture('validWeighted'), makeGlbFixture('validRigid'), texturedGlb()])
    assert.equal(validateGlb(ab(f)).asset.version, '2.0')
})
test('A-02: file byte cap enforced even when bypassing File entry point', () => {
  assert.throws(() => validateGlb(new ArrayBuffer(GLB_LIMITS.fileBytes + 1)), /32 MB/)
})
test('A-03: oversized accessor count, range, stride, and implicit allocation rejected', () => {
  reject(g => { g.accessors[0].count = 1e7 }, /oversized integer/)
  reject(g => { g.accessors[0].byteOffset = 4 }, /accessor exceeds/)
  reject(g => { g.bufferViews[0].byteStride = 16 }, /accessor exceeds/)
  reject(g => { delete g.accessors[0].bufferView }, /invalid or oversized integer/)
  reject(g => { g.accessors[0].sparse = { count: 1 } }, /sparse/)
})
test('A-04: repeated buffer-view copies and accessor count cannot amplify unlimited memory', () => {
  reject(g => { g.bufferViews = Array(1025).fill(g.bufferViews[0]) }, /collection/)
  reject(g => {
    g.bufferViews.push(...Array.from({ length: 5 }, () => ({ buffer: 0, byteLength: 16 * 1024 * 1024 })))
    return Buffer.alloc(16 * 1024 * 1024)
  }, /copy budget/)
})
test('A-05: nonfinite geometry, indices and mismatched attributes rejected', () => {
  reject((g, bin) => { bin.writeFloatLE(Infinity, 0) }, /non-finite/)
  reject((g, bin) => { bin.writeUInt16LE(999, g.bufferViews[3].byteOffset) }, /index out/)
  reject(g => { g.meshes[0].primitives[0].attributes.NORMAL = 0; g.accessors[0].count = 47 }, /attribute vertex count/)
})
test('A-06: decoded geometry budget counts repeated meshes', () => {
  reject(g => {
    const p = g.meshes[0].primitives[0]
    g.meshes[0].primitives = Array(512).fill(p)
    g.nodes.push({ mesh: 0, skin: 0 })
    g.nodes[0].children.push(g.nodes.length - 1)
  }, /instanced geometry budget/)
})
test('A-07: cycles, duplicate parents, unreachable nodes and deep trees rejected', () => {
  reject(g => { g.nodes[2].children.push(0) }, /scene root/)
  reject(g => { g.nodes[2].children.push(3) }, /multiple node parents/)
  reject(g => { g.nodes.push({}) }, /unreachable nodes/)
  reject(g => {
    let parent = 8
    for (let i = 0; i < 64; i++) {
      g.nodes[parent].children = [g.nodes.length]
      parent = g.nodes.push({}) - 1
    }
  }, /hierarchy/)
})
test('A-08: unsupported extensions and all URI schemes rejected before loading', () => {
  reject(g => { g.extensionsUsed = ['EXT_meshopt_compression'] }, /extension/)
  reject(g => { g.nodes[0].extensions = { EXT_mesh_gpu_instancing: {} } }, /extension/)
  for (const uri of ['https://example.invalid/test.png', 'blob:test', 'data:image/png;base64,AA==', '', '../test.png']) {
    reject(g => { g.images = [{ uri }] }, /Embed textures and buffers/)
  }
})
test('A-09: texture dimension and aggregate decoded pixel budgets rejected', () => {
  assert.throws(() => validateGlb(ab(texturedGlb(true))), /oversized integer/)
  const f = texturedGlb()
  const len = f.buffer.readUInt32LE(12)
  const g = JSON.parse(f.buffer.subarray(20, 20 + len).toString())
  const bin = Buffer.from(f.buffer.subarray(28 + len))
  const img = g.bufferViews[g.images[0].bufferView]
  bin.writeUInt32BE(4096, img.byteOffset + 16)
  bin.writeUInt32BE(4096, img.byteOffset + 20)
  reject(j => {
    Object.assign(j, g)
    j.images.push({ ...g.images[0] })
    return bin
  }, /texture pixel budget/)
})
test('A-10: invalid skin references and influences rejected', () => {
  reject(g => { g.skins[0].joints[0] = 999 }, /oversized integer/)
  reject((g, bin) => { bin[g.bufferViews[1].byteOffset] = 255 }, /skin vertex influence/)
  reject((g, bin) => { bin.writeFloatLE(-1, g.bufferViews[2].byteOffset) }, /skin vertex influence/)
})
test('A-11: unsupported animation/morph and multi-scene inputs explicitly rejected', () => {
  reject(g => { g.animations = [{}] }, /collection/)
  reject(g => { g.meshes[0].primitives[0].targets = [{}] }, /morph/)
  reject(g => { g.scenes.push({ nodes: [0] }) }, /collection/)
})
test('A-12: rejected asset does not prevent a valid subsequent import', async () => {
  await assert.rejects(importFighter(asFile(texturedGlb(true))), /oversized integer/)
  const invalidRig = mutateGlb(g => { g.nodes = [{ mesh: 0 }]; g.scenes[0].nodes = [0]; delete g.skins }, 'validRigid')
  await assert.rejects(importFighter(asFile(invalidRig)), /movable/)
  const valid = await importFighter(asFile(makeGlbFixture('validWeighted')))
  assert.ok(valid.names.length >= 5)
  valid.dispose()
  assert.equal(valid.assetPool.disposed, true)
})
