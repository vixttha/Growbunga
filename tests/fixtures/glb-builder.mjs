/**
 * Pure Node.js GLB 2.0 fixture generator (zero Python dependency, cross-platform).
 * Supports weighted skinned rigs, rigid hierarchical rigs, zero-weight limbs,
 * namespaced/suffixed torso aliases, missing labels, nested bones, and invalid files.
 */
function buildGlb(data, binaryBuffer) {
  const jsonText = JSON.stringify(data)
  const jsonRaw = Buffer.from(jsonText, 'utf8')
  const jsonPad = (4 - (jsonRaw.length % 4)) % 4
  const jsonChunk = jsonPad ? Buffer.concat([jsonRaw, Buffer.alloc(jsonPad, 0x20)]) : jsonRaw

  const binPad = (4 - (binaryBuffer.length % 4)) % 4
  const binChunk = binPad ? Buffer.concat([binaryBuffer, Buffer.alloc(binPad, 0)]) : binaryBuffer

  const totalLength = 12 + 8 + jsonChunk.length + 8 + binChunk.length
  const out = Buffer.alloc(totalLength)
  let offset = 0
  // GLB header
  out.writeUInt32LE(0x46546c67, offset); offset += 4 // 'glTF'
  out.writeUInt32LE(2, offset); offset += 4          // version 2
  out.writeUInt32LE(totalLength, offset); offset += 4
  // JSON chunk
  out.writeUInt32LE(jsonChunk.length, offset); offset += 4
  out.writeUInt32LE(0x4e4f534a, offset); offset += 4 // 'JSON'
  jsonChunk.copy(out, offset); offset += jsonChunk.length
  // BIN chunk
  out.writeUInt32LE(binChunk.length, offset); offset += 4
  out.writeUInt32LE(0x004e4942, offset); offset += 4 // 'BIN\0'
  binChunk.copy(out, offset)
  return out
}

const CORNERS = [
  [-1, 0, -1], [1, 0, -1], [1, 1, -1], [-1, 1, -1],
  [-1, 0, 1], [1, 0, 1], [1, 1, 1], [-1, 1, 1],
]
const TRIANGLES = [
  0, 3, 2, 0, 2, 1, 4, 5, 6, 4, 6, 7, 0, 4, 7, 0, 7, 3,
  1, 2, 6, 1, 6, 5, 0, 1, 5, 0, 5, 4, 3, 7, 6, 3, 6, 2,
]

function createBinaryBuilder() {
  const chunks = []
  const views = []
  const accessors = []
  let byteOffset = 0

  function add(typedArray, type, componentType, count, min, max) {
    const buf = Buffer.from(typedArray.buffer, typedArray.byteOffset, typedArray.byteLength)
    const pad = (4 - (buf.length % 4)) % 4
    chunks.push(buf)
    if (pad) chunks.push(Buffer.alloc(pad, 0))
    views.push({ buffer: 0, byteOffset, byteLength: buf.length })
    byteOffset += buf.length + pad
    const acc = { bufferView: views.length - 1, componentType, count, type }
    if (min) acc.min = min
    if (max) acc.max = max
    accessors.push(acc)
    return accessors.length - 1
  }

  return { add, views, accessors, finish: () => Buffer.concat(chunks) }
}

const DEFAULT_PARTS = [
  ['Body', 0, 0.6, 0.64, 0.72],
  ['LeftArm', 0.44, 1.13, 0.2, 0.56],
  ['RightArm', -0.44, 1.13, 0.2, 0.56],
  ['LeftLeg', 0.18, 0.6, 0.22, 0.6],
  ['RightLeg', -0.18, 0.6, 0.22, 0.6],
  ['Neck', 0, 1.32, 0.56, 0.52],
]

export function makeGlbFixture(variant = 'validWeighted') {
  if (variant === 'truncated') {
    return { name: 'Truncated.glb', mimeType: 'model/gltf-binary', buffer: Buffer.from([0]) }
  }

  const bin = createBinaryBuilder()
  const parts = DEFAULT_PARTS.map((p) => [...p])

  if (variant === 'missingLabel') {
    parts[5][0] = 'Unknown'
  } else if (variant === 'namespacedTorso') {
    parts[0][0] = 'mixamorig:Hips'
  }

  if (variant === 'validRigid') {
    // Non-skinned rigid hierarchical rig: meshes are children of joint nodes (no SkinnedMesh).
    const meshes = []
    const nodes = [{ name: 'RigRoot', children: [1, 2, 3, 4, 5, 6] }]
    for (let k = 0; k < parts.length; k++) {
      const [name, x, y, w, h] = parts[k]
      const pos = []
      const idx = []
      const dir = k === 0 || k === 5 ? 1 : -1
      for (const [a, c, d] of CORNERS) {
        pos.push((a * w) / 2, c * h * dir, d * 0.15)
      }
      idx.push(...TRIANGLES)
      const pAcc = bin.add(new Float32Array(pos), 'VEC3', 5126, 8, [-w / 2, Math.min(0, h * dir), -0.15], [w / 2, Math.max(0, h * dir), 0.15])
      const iAcc = bin.add(new Uint16Array(idx), 'SCALAR', 5123, idx.length)
      meshes.push({ primitives: [{ attributes: { POSITION: pAcc }, indices: iAcc, material: 0 }] })
      nodes.push({ name, translation: [x, y, 0], mesh: k })
    }
    const binary = bin.finish()
    const data = {
      asset: { version: '2.0' },
      scene: 0,
      scenes: [{ nodes: [0] }],
      nodes,
      meshes,
      materials: [{ doubleSided: true, pbrMetallicRoughness: { baseColorFactor: [0.3, 0.8, 1, 1], metallicFactor: 0 } }],
      buffers: [{ byteLength: binary.length }],
      bufferViews: bin.views,
      accessors: bin.accessors,
    }
    return { name: 'ValidRigid.glb', mimeType: 'model/gltf-binary', buffer: buildGlb(data, binary) }
  }

  // Skinned rig variants (validWeighted, zeroWeightLimb, namespacedTorso, missingLabel, nestedBone, externalTexture)
  const positions = []
  const joints = []
  const weights = []
  const indices = []
  const matrices = []

  const nodes = [{ name: variant === 'namespacedTorso' ? 'Armature_Root' : 'Root', children: [1, 2, 3, 4, 5, 6, 7] }, { mesh: 0, skin: 0 }]
  if (variant === 'nestedBone') {
    // Make RightArm (3) a child of LeftArm (2) instead of Root (0).
    nodes[0].children = [1, 2, 4, 5, 6, 7]
  }

  for (let k = 0; k < parts.length; k++) {
    const [name, x, y, width, height] = parts[k]
    const childIds = [8 + k]
    if (variant === 'nestedBone' && k === 1) childIds.push(3)
    nodes.push({ name, translation: [x, y, 0], children: childIds })
    matrices.push(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -x, -y, 0, 1)
    const dir = k === 0 || k === 5 ? 1 : -1
    for (const [a, c, d] of CORNERS) {
      positions.push(x + (a * width) / 2, y + c * height * dir, d * 0.15)
      if (variant === 'zeroWeightLimb' && k === 1) {
        // Assign LeftArm vertices to Body (joint 0) so LeftArm has zero real vertex influence.
        joints.push(0, 0, 0, 0)
        weights.push(1, 0, 0, 0)
      } else {
        joints.push(k, 0, 0, 0)
        weights.push(1, 0, 0, 0)
      }
    }
    for (const t of TRIANGLES) indices.push(t + 8 * k)
  }
  for (let k = 0; k < 6; k++) {
    nodes.push({ translation: [0, k === 0 || k === 5 ? 0.5 : -0.5, 0] })
  }

  const p = bin.add(new Float32Array(positions), 'VEC3', 5126, positions.length / 3, [-0.54, 0, -0.15], [0.54, 1.84, 0.15])
  const j = bin.add(new Uint8Array(joints), 'VEC4', 5121, joints.length / 4)
  const w = bin.add(new Float32Array(weights), 'VEC4', 5126, weights.length / 4)
  const i = bin.add(new Uint16Array(indices), 'SCALAR', 5123, indices.length)
  const m = bin.add(new Float32Array(matrices), 'MAT4', 5126, 6)
  const binary = bin.finish()

  const data = {
    asset: { version: '2.0' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes,
    meshes: [{ primitives: [{ attributes: { POSITION: p, JOINTS_0: j, WEIGHTS_0: w }, indices: i, material: 0 }] }],
    skins: [{ joints: [2, 3, 4, 5, 6, 7], inverseBindMatrices: m }],
    materials: [{ doubleSided: true, pbrMetallicRoughness: { baseColorFactor: [0.2, 1, 0.35, 1], metallicFactor: 0 } }],
    buffers: [{ byteLength: binary.length }],
    bufferViews: bin.views,
    accessors: bin.accessors,
  }
  if (variant === 'externalTexture') {
    data.images = [{ uri: 'missing.png' }]
  }
  return { name: `Fixture_${variant}.glb`, mimeType: 'model/gltf-binary', buffer: buildGlb(data, binary) }
}

// Mutate a deterministic, originally valid fixture without relying on external assets.
export function mutateGlb(edit, variant = 'validWeighted') {
  const f = makeGlbFixture(variant)
  const length = f.buffer.readUInt32LE(12)
  const json = JSON.parse(f.buffer.subarray(20, 20 + length).toString())
  const bin = Buffer.from(f.buffer.subarray(28 + length))
  const updated = edit(json, bin) ?? bin
  json.buffers[0].byteLength = updated.length
  return { ...f, buffer: buildGlb(json, updated) }
}

export function texturedGlb(oversized = false) {
  // A single original 1x1 PNG pixel; oversized fixture changes only its declared dimension.
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgWPD/PwAE4gKf9X2tZQAAAABJRU5ErkJggg==', 'base64')
  if (oversized) png.writeUInt32BE(8192, 16)
  return mutateGlb((g, bin) => {
    const start = bin.length
    g.bufferViews.push({ buffer: 0, byteOffset: start, byteLength: png.length })
    g.images = [{ mimeType: 'image/png', bufferView: g.bufferViews.length - 1 }]
    g.textures = [{ source: 0 }]
    g.materials[0].pbrMetallicRoughness.baseColorTexture = { index: 0 }
    // Provide the required UV data so the browser can use the texture.
    const padded = Buffer.concat([bin, png, Buffer.alloc((4 - png.length % 4) % 4)])
    const n = g.accessors[0].count
    g.bufferViews.push({ buffer: 0, byteOffset: padded.length, byteLength: n * 8 })
    g.accessors.push({ bufferView: g.bufferViews.length - 1, componentType: 5126, count: n, type: 'VEC2' })
    g.meshes[0].primitives[0].attributes.TEXCOORD_0 = g.accessors.length - 1
    return Buffer.concat([padded, Buffer.alloc(n * 8)])
  })
}
