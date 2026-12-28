import * as T from 'three'
import { Fighter } from '../src/game/arena.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import { validateGlb, importFighter, guessJoints } from '../src/characters/import.ts'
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

test('MR-STK-02: zero-sum limb source vertices rejected before loader normalization', async () => {
  const f = mutateGlb((g, bin) => {
    const start = g.bufferViews[2].byteOffset
    bin.fill(0, start + 8 * 16, start + 16 * 16)
  })
  assert.throws(() => validateGlb(ab(f)), /positive normalized sum/)
  await assert.rejects(importFighter(asFile(f)), /positive normalized sum/)
  reject((g, bin) => { bin.writeFloatLE(0.5, g.bufferViews[2].byteOffset) }, /positive normalized sum/)
  reject((g, bin) => {
    const offset = g.bufferViews[2].byteOffset
    bin.writeFloatLE(0.5, offset); bin.writeFloatLE(0.5, offset + 4)
  }, /duplicate positive/)
  reject(g => { g.accessors[2].normalized = true }, /invalid skin attributes/)
})

test('MR-STK-02: normalized integer and float weights preserve real influence', async () => {
  for (const ct of [5121, 5123, 5126]) {
    const max = ct === 5121 ? 255 : ct === 5123 ? 65535 : 1
    const f = mutateGlb((g, bin) => {
      const offset = g.bufferViews[2].byteOffset
      const width = ct === 5121 ? 1 : ct === 5123 ? 2 : 4
      g.accessors[2].componentType = ct
      if (ct !== 5126) g.accessors[2].normalized = true
      bin.fill(0, offset, offset + g.bufferViews[2].byteLength)
      for (let i = 0; i < g.accessors[2].count; i++) {
        const pos = offset + i * width * 4
        if (ct === 5121) bin.writeUInt8(max, pos)
        else if (ct === 5123) bin.writeUInt16LE(max, pos)
        else bin.writeFloatLE(0.99999, pos)
      }
    })
    assert.doesNotThrow(() => validateGlb(ab(f)))
    const model = await importFighter(asFile(f))
    const mapping = guessJoints(model.names)
    assert.equal(model.validate(mapping), null)
    model.dispose()
    assert.equal(model.assetPool.disposed, true)
    if (ct !== 5126) {
      const bad = mutateGlb((g, bin) => {
        const len = f.buffer.readUInt32LE(12)
        Object.assign(g, JSON.parse(f.buffer.subarray(20, 20 + len).toString()))
        const bytes = Buffer.from(f.buffer.subarray(28 + len))
        const offset = g.bufferViews[2].byteOffset
        if (ct === 5121) bytes.writeUInt8(max - 1, offset)
        else bytes.writeUInt16LE(max - 1, offset)
        return bytes
      })
      assert.throws(() => validateGlb(ab(bad)), /positive normalized sum/)
    }
  }
  const noInfluence = await importFighter(asFile(makeGlbFixture('zeroWeightLimb')))
  assert.match(noInfluence.validate(guessJoints(noInfluence.names)), /no positive skin weight/)
  noInfluence.dispose()
})

test('MR-STK-03: reject extreme resting width/depth but preserve stylized rigs and recovery', async () => {
  for (const scale of [[1000000, 1, 1], [1, 1, 1000000], [1, 0.0001, 1]]) {
    const f = mutateGlb(g => { g.nodes[0].scale = scale }, 'validRigid')
    assert.doesNotThrow(() => validateGlb(ab(f)))
    await assert.rejects(importFighter(asFile(f)), /normalized width or depth/)
  }
  for (const scale of [[1, 1, 1], [5, 1, 3], [0.01, 0.01, 0.01]]) {
    const f = mutateGlb(g => { g.nodes[0].scale = scale }, 'validRigid')
    const model = await importFighter(asFile(f))
    const mapping = guessJoints(model.names)
    assert.equal(model.validate(mapping), null)
    const instance = model.create(mapping)
    instance.pose(new Fighter(0, 3, 0, 0), 0)
    const size = new T.Box3().setFromObject(instance.root, true).getSize(new T.Vector3())
    assert.ok(Math.abs(size.y - GLB_LIMITS.restHeight) < 1e-5)
    assert.ok(size.x <= GLB_LIMITS.restHorizontalExtent && size.z <= GLB_LIMITS.restHorizontalExtent)
    instance.dispose(); model.dispose()
    assert.equal(model.assetPool.disposed, true)
  }
})

test('MR-STK-02: movable parent with real descendant influence remains admissible', async () => {
  const f = mutateGlb((g, bin) => {
    const parent = g.nodes.length
    g.nodes[0].children = g.nodes[0].children.map(i => i === 3 ? parent : i)
    g.nodes[3].name = 'ArmDeform'
    g.nodes.push({ name: 'LeftArm', children: [3] })
    g.skins[0].joints.push(parent)
    const accessor = g.accessors[g.skins[0].inverseBindMatrices]
    const view = g.bufferViews[accessor.bufferView]
    assert.equal(view.byteOffset + view.byteLength, bin.length)
    const matrix = Buffer.alloc(64)
    for (const i of [0, 5, 10, 15]) matrix.writeFloatLE(1, i * 4)
    accessor.count++
    view.byteLength += matrix.length
    return Buffer.concat([bin, matrix])
  })
  const template = await importFighter(asFile(f))
  assert.equal(template.validate(guessJoints(template.names)), null)
  template.dispose()
})

test('R-01: imported rigid camera bounds and sphere use decoded positions, not accessor extrema', async () => {
  const fixture = mutateGlb(g => {
    for (const a of g.accessors) if (a.type === 'VEC3' && a.min) {
      a.min = [0, 0, 0]; a.max = [0, 0, 0]
    }
  }, 'validRigid')
  const template = await importFighter(asFile(fixture))
  const model = template.create(guessJoints(template.names))
  const fighter = new Fighter(0, 3, 0, 0)
  try {
    for (const levels of [[0,0,0,0,0], [5,1,3,4,2], [12,12,12,12,12]]) {
      fighter.levels = levels
      model.pose(fighter, 0)
      const exact = new T.Box3().setFromObject(model.root, true)
      const cached = new T.Box3().setFromObject(model.root, false)
      assert.ok(cached.clone().expandByScalar(1e-6).containsBox(exact),
        'cached GLB bounds must enclose decoded posed geometry')
      model.root.traverse(obj => {
        if (!(obj instanceof T.Mesh)) return
        const sphere = obj.geometry.boundingSphere
        const pos = obj.geometry.getAttribute('position')
        assert.ok(sphere)
        const point = new T.Vector3()
        for (let i=0; i<pos.count; i++) {
          point.fromBufferAttribute(pos,i)
          assert.ok(sphere.center.distanceTo(point) <= sphere.radius + 1e-6,
            'cached GLB sphere must enclose decoded local vertices')
        }
      })
    }
  } finally {
    model.dispose(); template.dispose()
  }
})

test('R-03: malformed and singular node transforms are rejected before decoding', async () => {
  const edits = [
    g => {g.nodes.find(n => n.name === 'LeftArm').scale = [0, 1, 1]},
    g => {g.nodes.find(n => n.name === 'LeftArm').rotation = [0, 0, 0, 0]},
    g => {g.nodes.find(n => n.name === 'LeftArm').rotation = [0, 0, 0, 2]},
    g => {g.nodes.find(n => n.name === 'LeftArm').matrix = [1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]},
    g => {delete g.nodes.find(n => n.name === 'LeftArm').translation; g.nodes.find(n => n.name === 'LeftArm').matrix = [1,0,0,0.1,0,1,0,0,0,0,1,0,0,0,0,1]},
    g => {delete g.nodes.find(n => n.name === 'LeftArm').translation; g.nodes.find(n => n.name === 'LeftArm').matrix = [1,0,0,0,0,0,0,0,0,0,1,0,0,0,0,1]},
    g => {delete g.nodes.find(n => n.name === 'LeftArm').translation; g.nodes.find(n => n.name === 'LeftArm').matrix = [1,0,0,0,0.5,1,0,0,0,0,1,0,0,0,0,1]},
  ]
  for (const variant of ['validRigid', 'validWeighted']) {
    for (const edit of edits) {
      const f = mutateGlb(edit, variant)
      assert.throws(() => validateGlb(ab(f)), /node transform|node rotation|node matrix|node scale/)
      await assert.rejects(importFighter(asFile(f)), /node transform|node rotation|node matrix|node scale/)
    }
  }
})

test('R-03: legitimate mirrored, rotated and nonuniform matrices/TRS remain admissible', async () => {
  for (const variant of ['validRigid', 'validWeighted']) {
    for (const edit of [
      g => {g.nodes[0].scale = [-1, 1.2, 0.8]; g.nodes[0].rotation = [0, Math.SQRT1_2, 0, Math.SQRT1_2]},
      g => {g.nodes[0].matrix = [0,0,1,0,0,1.2,0,0,0.8,0,0,0,0,0,0,1]},
      g => {g.nodes[0].scale = [0.01,0.01,0.01]},
    ]) {
      const f = mutateGlb(edit, variant)
      assert.doesNotThrow(() => validateGlb(ab(f)))
      const template = await importFighter(asFile(f))
      try { assert.equal(template.validate(guessJoints(template.names)), null) }
      finally { template.dispose() }
      assert.equal(template.assetPool.disposed, true)
    }
  }
})

test('R-03: a fully transparent fighter is rejected; opaque and mixed materials remain valid', async () => {
  for (const variant of ['validRigid', 'validWeighted']) {
    for (const alphaMode of ['BLEND', 'MASK']) {
      const f = mutateGlb(g => {
        g.materials[0].alphaMode = alphaMode
        g.materials[0].pbrMetallicRoughness.baseColorFactor[3] = 0
      }, variant)
      await assert.rejects(importFighter(asFile(f)), /visible material/)
    }
    const opaque = mutateGlb(g => {
      g.materials[0].pbrMetallicRoughness.baseColorFactor[3] = 0
    }, variant)
    const t = await importFighter(asFile(opaque))
    t.dispose()
    assert.equal(t.assetPool.disposed, true)
  }
  const mixed = mutateGlb(g => {
    g.materials.push({alphaMode: 'BLEND', pbrMetallicRoughness: {baseColorFactor:[1,1,1,0]}})
    g.meshes[0].primitives[0].material = 1
  }, 'validRigid')
  const t = await importFighter(asFile(mixed))
  t.dispose()
  assert.equal(t.assetPool.disposed, true)
})

test('R-07: non-affine and singular inverse bind matrices fail before decoding', async () => {
  // LeftArm has positive skin weights in the original valid fixture.
  const edits = [
    (b, o) => b.writeFloatLE(0.125, o + 3 * 4),
    (b, o) => b.writeFloatLE(0.125, o + 7 * 4),
    (b, o) => b.writeFloatLE(0.125, o + 11 * 4),
    (b, o) => b.writeFloatLE(2, o + 15 * 4),
    (b, o) => b.writeFloatLE(0, o),
    (b, o) => { b.writeFloatLE(1, o + 4 * 4); b.writeFloatLE(0, o + 5 * 4) },
    (b, o) => { b.writeFloatLE(1, o + 4 * 4); b.writeFloatLE(1e-14, o + 5 * 4) },
  ]
  for (const edit of edits) {
    const f = mutateGlb((g, bin) => {
      const a = g.accessors[g.skins[0].inverseBindMatrices]
      edit(bin, g.bufferViews[a.bufferView].byteOffset + 64)
    })
    assert.throws(() => validateGlb(ab(f)), /inverse bind matrix/)
    await assert.rejects(importFighter(asFile(f)), /inverse bind matrix/)
  }
})

test('R-07: nonsingular affine inverse bind matrices preserve valid imports', async () => {
  for (const edit of [
    () => {},
    (b, o) => { b.writeFloatLE(-1, o); b.writeFloatLE(0.75, o + 5 * 4) },
    (b, o) => b.writeFloatLE(0.2, o + 4 * 4),
    (b, o) => b.writeFloatLE(1e-8, o),
  ]) {
    const f = mutateGlb((g, bin) => {
      const a = g.accessors[g.skins[0].inverseBindMatrices]
      edit(bin, g.bufferViews[a.bufferView].byteOffset + 64)
    })
    assert.doesNotThrow(() => validateGlb(ab(f)))
    const template = await importFighter(asFile(f))
    try { assert.equal(template.validate(guessJoints(template.names)), null) }
    finally { template.dispose() }
  }
})

test('R-08: a MASK cutoff above every possible material alpha cannot admit an invisible fighter', async () => {
  for (const variant of ['validRigid', 'validWeighted']) {
    for (const [alpha, cutoff] of [[0.25, 0.75], [1, 1.1], [0.25, undefined]]) {
      const f = mutateGlb(g => {
        g.materials[0].alphaMode = 'MASK'
        if (cutoff !== undefined) g.materials[0].alphaCutoff = cutoff
        g.materials[0].pbrMetallicRoughness.baseColorFactor[3] = alpha
      }, variant)
      await assert.rejects(importFighter(asFile(f)), /visible material/)
    }
  }
})

test('R-08: cutoff equality, above-cutoff alpha, BLEND and mixed materials remain admissible', async () => {
  for (const variant of ['validRigid', 'validWeighted']) {
    for (const [mode, alpha, cutoff] of [['MASK', 0.75, 0.75], ['MASK', 1, 0.75], ['MASK', 0.5, undefined], ['MASK', 0, 0], ['BLEND', 0.25, undefined], ['OPAQUE', 0, undefined]]) {
      const f = mutateGlb(g => {
        g.materials[0].alphaMode = mode
        if (cutoff !== undefined) g.materials[0].alphaCutoff = cutoff
        g.materials[0].pbrMetallicRoughness.baseColorFactor[3] = alpha
      }, variant)
      const template = await importFighter(asFile(f))
      try { assert.equal(template.validate(guessJoints(template.names)), null) }
      finally { template.dispose() }
    }
  }
  const mixed = mutateGlb(g => {
    g.materials.push({alphaMode:'MASK', alphaCutoff:0.75, pbrMetallicRoughness:{baseColorFactor:[1,1,1,0.25]}})
    g.meshes[0].primitives[0].material = 1
  }, 'validRigid')
  const template = await importFighter(asFile(mixed))
  template.dispose()
  assert.equal(template.assetPool.disposed, true)
})

test('R-08: a valid RGBA vertex color does not bypass MASK rejection or break cutoff equality', async () => {
  for (const [alpha, visible] of [[0.25, false], [0.75, true]]) {
    const f = mutateGlb((g, bin) => {
      g.materials[0].alphaMode = 'MASK'
      g.materials[0].alphaCutoff = 0.75
      g.materials[0].pbrMetallicRoughness.baseColorFactor[3] = alpha
      const primitive = g.meshes[0].primitives[0]
      const count = g.accessors[primitive.attributes.POSITION].count
      const bytes = Buffer.alloc(count * 4, 255)
      const view = g.bufferViews.push({buffer: 0, byteOffset: bin.length, byteLength: bytes.length}) - 1
      const accessor = g.accessors.push({bufferView: view, componentType: 5121, normalized: true, count, type: 'VEC4'}) - 1
      primitive.attributes.COLOR_0 = accessor
      return Buffer.concat([bin, bytes])
    })
    if (!visible) await assert.rejects(importFighter(asFile(f)), /visible material/)
    else {
      const template = await importFighter(asFile(f))
      template.dispose()
      assert.equal(template.assetPool.disposed, true)
    }
  }
})

// Every triplet has a repeated index: regardless of skeletal pose, its
// vertices cannot enclose rasterizable area. Keep legal mixed topology.
function repeatedIndexFixture(variant, keepOne = false) {
  return mutateGlb((g, bin) => {
    for (const [m, mesh] of g.meshes.entries()) for (const p of mesh.primitives) {
      const a = g.accessors[p.indices], v = g.bufferViews[a.bufferView]
      for (let i = 0; i < a.count; i += 3) {
        if (keepOne && m === 0 && i === 0) continue
        const off = v.byteOffset + (a.byteOffset ?? 0) + i * 2
        bin.writeUInt16LE(bin.readUInt16LE(off), off + 2)
      }
    }
  }, variant)
}
test('R-09: rejects a rigid fighter containing only repeated-index triangles', async () => {
  const f = repeatedIndexFixture('validRigid')
  await assert.rejects(importFighter(asFile(f)), /distinct vertex indices/)
})
test('R-09: rejects a weighted fighter containing only repeated-index triangles', async () => {
  const f = repeatedIndexFixture('validWeighted')
  await assert.rejects(importFighter(asFile(f)), /distinct vertex indices/)
})
test('R-09: accepts mixed topology with at least one candidate triangle', async () => {
  for (const variant of ['validRigid', 'validWeighted']) {
    const model = await importFighter(asFile(repeatedIndexFixture(variant, true)))
    assert.equal(model.validate(guessJoints(model.names)), null)
    model.dispose()
  }
})
test('R-09: uninstantiated valid topology cannot rescue an all-degenerate fighter', async () => {
  const f = repeatedIndexFixture('validRigid')
  const base = makeGlbFixture('validRigid')
  const fLength = f.buffer.readUInt32LE(12)
  const g = JSON.parse(f.buffer.subarray(20, 20 + fLength).toString())
  const bin = Buffer.from(f.buffer.subarray(28 + fLength))
  const baseLength = base.buffer.readUInt32LE(12)
  const original = base.buffer.subarray(28 + baseLength)
  // Append a valid unused mesh's original indices, leaving all instantiated ones degenerate.
  const a = g.accessors[g.meshes[0].primitives[0].indices]
  const v = g.bufferViews[a.bufferView]
  const off = bin.length
  g.bufferViews.push({buffer: 0, byteOffset: off, byteLength: v.byteLength})
  g.accessors.push({...a, bufferView: g.bufferViews.length - 1})
  const unused = {...g.meshes[0].primitives[0], indices:g.accessors.length - 1}
  g.meshes.push({primitives:[unused]})
  const actual = mutateGlb((dest) => {
    Object.assign(dest, g)
    return Buffer.concat([bin, original.subarray(v.byteOffset,v.byteOffset+v.byteLength)])
  }, 'validRigid')
  await assert.rejects(importFighter(asFile(actual)), /distinct vertex indices/)
})
test('R-09: nonindexed triangle lists remain accepted', async () => {
  const f = mutateGlb(g => {
    for (const mesh of g.meshes) for (const p of mesh.primitives) {
      delete p.indices
      g.accessors[p.attributes.POSITION].count = 6
    }
  }, 'validRigid')
  const model = await importFighter(asFile(f))
  assert.equal(model.validate(guessJoints(model.names)), null)
  model.dispose()
})

// R-10: topology and material witnesses must belong to the same draw.
function splitVisibilityFixture(variant, keepVisibleTriangle = false) {
  return mutateGlb((g, bin) => {
    g.materials.push({...g.materials[0], alphaMode:'BLEND',
      pbrMetallicRoughness:{...g.materials[0].pbrMetallicRoughness,baseColorFactor:[1,1,1,0]}})
    const extra = []
    let offset = bin.length
    for (const mesh of g.meshes) {
      const p = mesh.primitives[0], a = g.accessors[p.indices], v = g.bufferViews[a.bufferView]
      const original = Buffer.from(bin.subarray(v.byteOffset, v.byteOffset+v.byteLength))
      const value = g.accessors.push({...a,bufferView:g.bufferViews.push({buffer:0,byteOffset:offset,byteLength:original.length})-1})-1
      mesh.primitives.push({...p,indices:value,material:1})
      extra.push(original); offset += original.length
      for (let i=0;i<a.count;i+=3) {
        if (keepVisibleTriangle && i===0) continue
        const off=v.byteOffset+i*2
        bin.writeUInt16LE(bin.readUInt16LE(off),off+2)
      }
    }
    return Buffer.concat([bin,...extra])
  },variant)
}
for (const variant of ['validRigid','validWeighted']) {
  test('R-10: rejects split material/topology witness '+variant, async () => {
    await assert.rejects(importFighter(asFile(splitVisibilityFixture(variant))), /visible material/)
  })
  test('R-10: accepts mixed invisible/visible usable geometry '+variant, async () => {
    const model=await importFighter(asFile(splitVisibilityFixture(variant,true)))
    try { assert.equal(model.validate(guessJoints(model.names)),null) }
    finally { model.dispose() }
  })
}
