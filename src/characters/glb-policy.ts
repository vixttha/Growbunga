/** Growbunga's deliberately restricted, offline GLB acceptance profile. */
export const GLB_LIMITS = Object.freeze({
  fileBytes: 32 * 1024 * 1024, jsonBytes: 2 * 1024 * 1024,
  nodes: 1024, depth: 64, accessors: 1024, bufferViews: 1024,
  meshes: 256, primitives: 512, materials: 128, textures: 32, images: 32,
  skins: 32, joints: 256, vertices: 250_000, triangles: 500_000,
  accessorBytes: 64 * 1024 * 1024, textureSide: 4096,
  texturePixels: 16 * 1024 * 1024,
  // Rest-only proportions: a 1.8 m fighter can be up to four times as wide/deep.
  restHeight: 1.8, restHorizontalExtent: 7.2,
})

type Obj = Record<string, unknown>
const fail = (reason: string): never => { throw new Error('GLB: ' + reason) }
const obj = (v: unknown): Obj => {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return fail('invalid object.')
  return v as Obj
}
const arr = (v: unknown, max: number): unknown[] => {
  if (!Array.isArray(v) || v.length > max) return fail('invalid or oversized collection.')
  return v
}
const nat = (v: unknown, max: number, min = 0): number => {
  if (typeof v !== 'number' || !Number.isSafeInteger(v) || v < min || v > max)
    return fail('invalid or oversized integer.')
  return v
}
const list = (o: Obj, key: string, max: number) => arr(o[key] ?? [], max).map(obj)
const ref = <T>(a: T[], v: unknown): T => a[nat(v, a.length - 1)]
const finite = (v: unknown, max = 1e8): number => {
  if (typeof v !== 'number' || !Number.isFinite(v) || Math.abs(v) > max)
    return fail('non-finite or excessive numeric value.')
  return v
}
const vector = (v: unknown, n: number) => {
  const values = arr(v, n)
  if (values.length !== n) fail('invalid vector.')
  values.forEach(x => finite(x))
}
const allowedExtensions = new Set(['KHR_materials_unlit', 'KHR_texture_transform'])
const widths = new Map([[5120, 1], [5121, 1], [5122, 2], [5123, 2], [5125, 4], [5126, 4]])
const components = new Map([['SCALAR', 1], ['VEC2', 2], ['VEC3', 3], ['VEC4', 4], ['MAT4', 16]])

/** Parse dimensions before any browser image decoding. Only static PNG and JPEG are supported. */
function imagePixels(bytes: Uint8Array, mime: unknown): number {
  const d = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  let w = 0, h = 0
  if (mime === 'image/png' && bytes.length >= 33 &&
      d.getUint32(0) === 0x89504e47 && d.getUint32(4) === 0x0d0a1a0a &&
      d.getUint32(8) === 13 && d.getUint32(12) === 0x49484452) {
    w = d.getUint32(16); h = d.getUint32(20)
    let p = 8, ended = false, idat = false, chunks = 0
    while (p + 12 <= bytes.length) {
      if (++chunks > 4096) fail('PNG chunk limit exceeded.')
      const n = d.getUint32(p), kind = d.getUint32(p + 4)
      if (n > bytes.length - p - 12) fail('truncated PNG.')
      if (kind === 0x6163544c || kind === 0x6663544c || kind === 0x66644154) fail('animated PNG is unsupported.')
      if (kind === 0x49484452 && p !== 8) fail('duplicate PNG header.')
      if (kind === 0x49444154) idat = true
      p += n + 12
      if (kind === 0x49454e44) { ended = n === 0 && p === bytes.length; break }
    }
    if (!ended || !idat) fail('incomplete PNG.')
  } else if (mime === 'image/jpeg' && bytes.length >= 4 && d.getUint16(0) === 0xffd8 &&
             d.getUint16(bytes.length - 2) === 0xffd9) {
    let p = 2, segments = 0, scan = false
    while (p < bytes.length - 2) {
      if (++segments > 4096) fail('JPEG segment limit exceeded.')
      if (bytes[p++] !== 0xff) fail('invalid JPEG marker.')
      while (bytes[p] === 0xff) p++
      const marker = bytes[p++]
      if (marker === 0xda) { scan = true; break }
      if (p + 2 > bytes.length) fail('truncated JPEG.')
      const len = d.getUint16(p)
      if (len < 2 || p + len > bytes.length) fail('truncated JPEG segment.')
      if ([0xc0, 0xc1, 0xc2].includes(marker)) {
        if (len < 8 || w || h || bytes[p + 2] !== 8) fail('unsupported JPEG frame.')
        h = d.getUint16(p + 3); w = d.getUint16(p + 5)
      } else if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
        fail('unsupported JPEG frame.')
      }
      p += len
    }
    if (!scan) fail('incomplete JPEG.')
  } else fail('only embedded PNG or JPEG textures are supported.')
  nat(w, GLB_LIMITS.textureSide, 1); nat(h, GLB_LIMITS.textureSide, 1)
  return w * h
}

export function checkGlbProfile(value: unknown, bin: Uint8Array | undefined) {
  const g = obj(value), L = GLB_LIMITS
  // Bound JSON traversal, including extras and extensions, before the loader sees it.
  const stack: { v: unknown; depth: number }[] = [{ v: g, depth: 0 }]
  let visited = 0
  const extras: unknown[] = []
  while (stack.length) {
    const { v, depth } = stack.pop()!
    if (++visited > 200_000 || depth > L.depth) fail('JSON complexity limit exceeded.')
    if (typeof v === 'number') finite(v)
    if (typeof v === 'string' && v.length > 4096) fail('oversized string.')
    if (!v || typeof v !== 'object') continue
    if (Array.isArray(v)) {
      for (const child of v) stack.push({ v: child, depth: depth + 1 })
    } else {
      for (const [key, child] of Object.entries(v)) {
        if (key === 'name' && (typeof child !== 'string' || child.length > 128)) fail('invalid or oversized name.')
        if (key === 'extras') extras.push(child)
        if (key === 'uri') fail('Embed textures and buffers in the GLB BIN chunk.')
        if (['__proto__', 'constructor', 'prototype'].includes(key)) fail('unsafe property name.')
        if (key === 'extensions') for (const ext of Object.keys(obj(child))) {
          if (!allowedExtensions.has(ext)) fail('unsupported extension.')
        }
        stack.push({ v: child, depth: depth + 1 })
      }
    }
  }
  for (const extra of extras) if (JSON.stringify(extra).length > 4096) fail('oversized extras.')
  for (const k of ['extensionsUsed', 'extensionsRequired']) {
    for (const e of arr(g[k] ?? [], 16)) {
      if (typeof e !== 'string' || !allowedExtensions.has(e)) fail('unsupported extension.')
    }
  }
  const buffers = list(g, 'buffers', 1)
  const byteLength = nat(buffers[0]?.byteLength, L.fileBytes, 1)
  if (!bin || bin.byteLength < byteLength || bin.byteLength > byteLength + 3) return fail('invalid BIN chunk.')
  const binary = new DataView(bin.buffer, bin.byteOffset, byteLength)
  let viewBytes = 0
  const views = list(g, 'bufferViews', L.bufferViews).map(v => {
    ref(buffers, v.buffer)
    const start = nat(v.byteOffset ?? 0, byteLength)
    const length = nat(v.byteLength, byteLength, 1)
    if (start + length > byteLength) fail('buffer view exceeds BIN range.')
    viewBytes += length
    if (viewBytes > L.accessorBytes) fail('buffer view copy budget exceeded.')
    const stride = v.byteStride === undefined ? 0 : nat(v.byteStride, 252, 4)
    if (stride % 4) fail('invalid buffer stride.')
    return { start, length, stride }
  })
  let accessorBytes = 0, scanComponents = 0
  const accessors = list(g, 'accessors', L.accessors).map(a => {
    if (a.sparse !== undefined) fail('sparse accessors are unsupported.')
    const view = ref(views, a.bufferView)
    if (a.normalized !== undefined && typeof a.normalized !== 'boolean') fail('invalid normalized flag.')
    const ct = nat(a.componentType, 5126), width = widths.get(ct)
    const n = typeof a.type === 'string' ? components.get(a.type) : undefined
    if (!width || !n || (a.type === 'MAT4' && ct !== 5126)) return fail('unsupported accessor format.')
    const count = nat(a.count, L.vertices * 6, 1)
    const offset = nat(a.byteOffset ?? 0, view.length)
    const element = width * n, stride = view.stride || element
    const start = view.start + offset
    if (stride < element || stride % width || offset % width || start % width ||
        (view.stride && (offset % stride + element > stride || Math.floor(offset / stride) * stride + count * stride > view.length)) ||
        offset + (count - 1) * stride + element > view.length) fail('accessor exceeds buffer view.')
    accessorBytes += Math.max(element, stride) * count
    scanComponents += count * n
    if (accessorBytes > L.accessorBytes || scanComponents > 8_000_000) fail('decoded accessor budget exceeded.')
    if (a.min !== undefined) vector(a.min, n)
    if (a.max !== undefined) vector(a.max, n)
    const read = (i: number, k: number) => {
      const p = start + i * stride + k * width
      switch (ct) {
        case 5120: return binary.getInt8(p)
        case 5121: return binary.getUint8(p)
        case 5122: return binary.getInt16(p, true)
        case 5123: return binary.getUint16(p, true)
        case 5125: return binary.getUint32(p, true)
        default: return binary.getFloat32(p, true)
      }
    }
    if (ct === 5126) for (let i = 0; i < count; i++) for (let k = 0; k < n; k++) finite(read(i, k))
    return { count, ct, n, type: a.type, normalized: a.normalized, read }
  })
  let pixels = 0
  const images = list(g, 'images', L.images).map(i => {
    const v = ref(views, i.bufferView)
    if (v.stride) fail('invalid image buffer view.')
    const p = imagePixels(bin.subarray(v.start, v.start + v.length), i.mimeType)
    pixels += p
    if (pixels > L.texturePixels) fail('decoded texture pixel budget exceeded.')
    return p
  })
  const samplers = list(g, 'samplers', L.textures)
  const textures = list(g, 'textures', L.textures)
  let texturePixels = 0
  for (const t of textures) {
    texturePixels += ref(images, t.source)
    if (t.sampler !== undefined) ref(samplers, t.sampler)
    if (texturePixels > L.texturePixels) fail('decoded texture pixel budget exceeded.')
  }
  const materials = list(g, 'materials', L.materials)
  let materialPixels = 0
  for (const m of materials) {
    const pbr = obj(m.pbrMetallicRoughness ?? {})
    for (const info of [pbr.baseColorTexture, pbr.metallicRoughnessTexture, m.normalTexture, m.occlusionTexture, m.emissiveTexture]) {
      if (info === undefined) continue
      const t = ref(textures, obj(info).index)
      materialPixels += ref(images, t.source)
      if (materialPixels > L.texturePixels) fail('material texture pixel budget exceeded.')
    }
  }
  const meshes = list(g, 'meshes', L.meshes)
  let primitiveCount = 0, vertices = 0, triangles = 0
  const meshCosts = meshes.map(m => {
    let v = 0, t = 0, hasCandidateTriangle = false
    if (m.weights !== undefined) fail('morph targets are unsupported.')
    const primitives = list(m, 'primitives', L.primitives)
    if (!primitives.length) fail('empty mesh.')
    const skinAttributes: { joints?: (typeof accessors)[number]; weights?: (typeof accessors)[number] }[] = []
    for (const p of primitives) {
      if (++primitiveCount > L.primitives || p.targets !== undefined || (p.mode ?? 4) !== 4)
        fail('only bounded triangle meshes without morph targets are supported.')
      const attrs = obj(p.attributes)
      const pos = ref(accessors, attrs.POSITION)
      if (pos.type !== 'VEC3' || pos.ct !== 5126) fail('invalid position accessor.')
      v += pos.count
      for (const [name, index] of Object.entries(attrs)) {
        if (!/^(POSITION|NORMAL|TANGENT|TEXCOORD_[01]|COLOR_0|JOINTS_0|WEIGHTS_0)$/.test(name)) fail('unsupported vertex attribute.')
        const a = ref(accessors, index)
        if (a.count !== pos.count) fail('attribute vertex count mismatch.')
        const validFloatOrNormalized = a.ct === 5126 || ([5121, 5123].includes(a.ct) && a.normalized === true)
        if ((name === 'NORMAL' && (a.n !== 3 || a.ct !== 5126)) ||
            (name === 'TANGENT' && (a.n !== 4 || a.ct !== 5126)) ||
            (name.startsWith('TEXCOORD') && (a.n !== 2 || !validFloatOrNormalized)) ||
            (name === 'COLOR_0' && ((a.n !== 3 && a.n !== 4) || !validFloatOrNormalized))) fail('invalid attribute format.')
      }
      const joints = attrs.JOINTS_0 === undefined ? undefined : ref(accessors, attrs.JOINTS_0)
      const weights = attrs.WEIGHTS_0 === undefined ? undefined : ref(accessors, attrs.WEIGHTS_0)
      if (Boolean(joints) !== Boolean(weights) ||
          (joints && (joints.n !== 4 || ![5121, 5123].includes(joints.ct) || joints.normalized === true)) ||
          (weights && (weights.n !== 4 || !((weights.ct === 5126 && weights.normalized !== true) || ([5121, 5123].includes(weights.ct) && weights.normalized === true)))))
        fail('invalid skin attributes.')
      skinAttributes.push({ joints, weights })
      let count = pos.count
      if (p.indices !== undefined) {
        const idx = ref(accessors, p.indices)
        if (idx.n !== 1 || ![5121, 5123, 5125].includes(idx.ct) || idx.normalized === true) fail('invalid index accessor.')
        count = idx.count
        if (t + count / 3 > L.triangles) fail('triangle budget exceeded.')
        if (count % 3) fail('incomplete triangle.')
        for (let i = 0; i < count; i += 3) {
          const a = idx.read(i, 0), b = idx.read(i + 1, 0), c = idx.read(i + 2, 0)
          if (a >= pos.count || b >= pos.count || c >= pos.count) fail('index out of vertex range.')
          // A repeated vertex index is degenerate in every pose, even for
          // skinned meshes. Do not reject a valid mesh for isolated degenerates.
          if (a !== b && a !== c && b !== c) hasCandidateTriangle = true
        }
      } else {
        // Nonindexed triangle lists have distinct vertex slots by construction.
        hasCandidateTriangle = true
      }
      if (count % 3) fail('incomplete triangle.')
      t += count / 3
      if (p.material !== undefined) ref(materials, p.material)
      if (v > L.vertices || t > L.triangles) fail('geometry budget exceeded.')
    }
    vertices += v; triangles += t
    if (vertices > L.vertices || triangles > L.triangles) fail('geometry budget exceeded.')
    return { v, t, primitives: primitives.length, skinAttributes, hasCandidateTriangle }
  })
  const nodes = list(g, 'nodes', L.nodes)
  const skins = list(g, 'skins', L.skins).map(s => {
    const joints = arr(s.joints, L.joints)
    if (!joints.length || new Set(joints).size !== joints.length) fail('invalid skin joints.')
    joints.forEach(j => ref(nodes, j))
    if (s.skeleton !== undefined) ref(nodes, s.skeleton)
    if (s.inverseBindMatrices !== undefined) {
      const a = ref(accessors, s.inverseBindMatrices)
      if (a.type !== 'MAT4' || a.ct !== 5126 || a.count !== joints.length) fail('invalid inverse bind matrices.')
      // glTF 2.0 requires an affine fourth row. Invalid inverse bind matrices
      // can pass positive-weight checks but collapse a limb or disagree with
      // GPU skinning/camera bounds. Preserve nonsingular shear, reflections,
      // and nonuniform scales (inverse global transforms need not be TRS).
      for (let i = 0; i < a.count; i++) {
        if (a.read(i, 3) !== 0 || a.read(i, 7) !== 0 ||
            a.read(i, 11) !== 0 || a.read(i, 15) !== 1)
          fail('inverse bind matrix must be affine.')
        const axes = [0, 4, 8].map(k => {
          const axis = [a.read(i, k), a.read(i, k + 1), a.read(i, k + 2)]
          const length = Math.hypot(...axis)
          if (!length) fail('inverse bind matrix is singular.')
          return axis.map(v => v / length)
        })
        const [x, y, z] = axes
        // Dimensionless scalar triple product; unaffected by absolute axis
        // scale. Near-zero volume is numerically singular for this profile.
        const det = x[0] * (y[1] * z[2] - y[2] * z[1]) -
                    x[1] * (y[0] * z[2] - y[2] * z[0]) +
                    x[2] * (y[0] * z[1] - y[1] * z[0])
        if (Math.abs(det) <= 1e-12) fail('inverse bind matrix is singular.')
      }
    }
    return joints.length
  })
  if (g.animations !== undefined) arr(g.animations, 0)
  if (g.cameras !== undefined) arr(g.cameras, 0)
  const parents = Array<number>(nodes.length).fill(-1)
  let instV = 0, instT = 0, instP = 0, hasInstancedCandidateTriangle = false
  const children = nodes.map((n, i) => {
    for (const [key, len] of [['matrix', 16], ['translation', 3], ['rotation', 4], ['scale', 3]] as const)
      if (n[key] !== undefined) vector(n[key], len)
    // The loader decomposes matrix nodes into TRS, so admit only genuine
    // nonsingular affine TRS transforms. Reflections and nonuniform scales are
    // intentional, valid inputs; zero scale and shear cannot represent a
    // reliably movable fighter limb under this profile.
    if (n.matrix !== undefined) {
      if (n.translation !== undefined || n.rotation !== undefined || n.scale !== undefined)
        fail('node transform must use matrix or TRS, not both.')
      const m = n.matrix as number[]
      if (m[3] !== 0 || m[7] !== 0 || m[11] !== 0 || m[15] !== 1)
        fail('node matrix must be affine.')
      const axes = [m.slice(0, 3), m.slice(4, 7), m.slice(8, 11)].map(axis => {
        const length = Math.hypot(...axis)
        if (!length) fail('node matrix has zero scale.')
        return axis.map(v => v / length)
      })
      for (const [a, b] of [[0, 1], [0, 2], [1, 2]])
        if (Math.abs(axes[a].reduce((sum, v, k) => sum + v * axes[b][k], 0)) > 1e-4)
          fail('node matrix must be decomposable into orthogonal TRS axes.')
    }
    if (n.scale !== undefined && (n.scale as number[]).some(v => v === 0))
      fail('node scale must be nonzero.')
    if (n.rotation !== undefined && Math.abs(Math.hypot(...n.rotation as number[]) - 1) > 1e-4)
      fail('node rotation must be a unit quaternion.')
    if (n.weights !== undefined || n.camera !== undefined) fail('unsupported node payload.')
    const skin = n.skin === undefined ? undefined : ref(skins, n.skin)
    if (n.mesh !== undefined) {
      const c = ref(meshCosts, n.mesh)
      instV += c.v; instT += c.t; instP += c.primitives
      hasInstancedCandidateTriangle ||= c.hasCandidateTriangle
      if (instV > L.vertices || instT > L.triangles || instP > L.primitives) fail('instanced geometry budget exceeded.')
      for (const { joints, weights } of c.skinAttributes) {
        if (skin !== undefined && (!joints || !weights)) fail('missing skinned vertex attributes.')
        if (skin !== undefined && joints && weights) {
          // Validate source bytes, before Three can turn zero-sum weights into
          // a synthetic first-joint influence via normalizeSkinWeights().
          const expectedSum = weights.ct === 5121 ? 255 : weights.ct === 5123 ? 65535 : 1
          const tolerance = weights.ct === 5126 ? 1e-4 : 0
          for (let j = 0; j < joints.count; j++) {
            let total = 0
            const positiveJoints = new Set<number>()
            for (let k = 0; k < 4; k++) {
              const joint = joints.read(j, k), weight = weights.read(j, k)
              if (joint >= skin || weight < 0 || weight > expectedSum) fail('invalid skin vertex influence.')
              if (weight > 0) {
                if (positiveJoints.has(joint)) fail('duplicate positive skin vertex influence.')
                positiveJoints.add(joint)
              }
              total += weight
            }
            if (total <= 0 || Math.abs(total - expectedSum) > tolerance)
              fail('skin vertex weights must have a positive normalized sum.')
          }
        }
      }
    } else if (skin !== undefined) fail('skin without mesh.')
    const kids = arr(n.children ?? [], L.nodes).map(x => nat(x, nodes.length - 1))
    for (const j of kids) {
      if (parents[j] !== -1) fail('multiple node parents.')
      parents[j] = i
    }
    return kids
  })
  const scenes = list(g, 'scenes', 1)
  if (scenes.length !== 1 || (g.scene ?? 0) !== 0) fail('exactly one scene is required.')
  const roots = arr(scenes[0].nodes, L.nodes).map(x => nat(x, nodes.length - 1))
  const seen = new Set<number>()
  const todo = roots.map(n => ({ n, depth: 1 }))
  for (const root of roots) if (parents[root] !== -1) fail('invalid scene root.')
  while (todo.length) {
    const { n, depth } = todo.pop()!
    if (depth > L.depth || seen.has(n)) fail('cyclic or excessive node hierarchy.')
    seen.add(n)
    for (const child of children[n]) todo.push({ n: child, depth: depth + 1 })
  }
  if (seen.size !== nodes.length || !instV) fail('unreachable nodes or empty scene.')
  if (!hasInstancedCandidateTriangle) fail('fighter needs a triangle with three distinct vertex indices.')
  return { vertices: instV, triangles: instT, viewBytes, accessorBytes, nodes: nodes.length, texturePixels: Math.max(pixels, texturePixels, materialPixels) }
}
