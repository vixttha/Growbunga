import * as T from 'three'
import { GLTFLoader, type GLTFParser } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js'
import type { Costume } from './mascot.ts'
import { applyKnockout } from './mascot.ts'
import { difference } from '../game/arena.ts'
import { checkGlbProfile, GLB_LIMITS } from './glb-policy.ts'
import { mayUseCanonicalPose, createCanonicalPose, canonicalMotionProfile } from './canonical-pose.ts'
import {motionShoulderGuard,batch02ClearanceRole,batch03ClearanceRole,batch04ClearanceRole,batch05ClearanceRole,batch06ClearanceRole,batch07ClearanceRole,clearanceRole,growthPart,motionRoles,type MotionSelection} from './motion-foundation.ts'
import {composeMotion} from './motion-expansion.ts'
import {requireMotionProfile} from './signature-sources.ts'
import {createMotionRetarget} from './motion-retarget.ts'

const labels = ['Left arm', 'Right arm', 'Left leg', 'Right leg', 'Neck']
const xAxis = new T.Vector3(1, 0, 0)
const yAxis = new T.Vector3(0, 1, 0)
const defaultOffset = new T.Vector3(0, 1, 0)
const tmpRot = new T.Quaternion()
const tmpSubRot = new T.Quaternion()
const tmpAimRot = new T.Quaternion()
const tmpAimInverse = new T.Quaternion()

export function guessJoints(names: string[]) {
  const normalized = names.map((n) => n.toLowerCase().replace(/[^a-z0-9]/g, ''))
  return labels.map((_, i) => {
    const side = i % 2 ? 'right' : 'left'
    const letter = side[0]
    const parts = i < 2 ? ['upperarm', 'arm', 'shoulder'] : ['upperleg', 'thigh', 'leg', 'upleg']
    if (i === 4) return normalized.findIndex((n) => n.includes('neck'))
    for (const part of parts) {
      const index = normalized.findIndex(
        (n) =>
          n.endsWith(side + part) ||
          n.endsWith(part + side) ||
          n.endsWith(letter + part) ||
          n.endsWith(part + letter) ||
          n.endsWith(part + letter + '01'),
      )
      if (index !== -1) return index
    }
    return -1
  })
}

function isDescendant(child: T.Object3D, ancestor: T.Object3D) {
  let cur = child.parent
  while (cur) {
    if (cur === ancestor) return true
    cur = cur.parent
  }
  return false
}

const NON_LIMB_TOKENS = new Set([
  'body', 'torso', 'spine', 'hip', 'hips', 'pelvis', 'root', 'chest', 'waist',
])

function hasNonLimbAlias(name: string): boolean {
  // Match both separated aliases (Spine_01) and common compact rig names (Spine1,
  // mixamorig:Spine2, Hips_end) without depending on a particular exporter.
  const compact = name.toLowerCase().replace(/[^a-z0-9]/g, '')
  return [...NON_LIMB_TOKENS].some((token) => compact.includes(token))
}

export function validateMapping(
  bones: T.Bone[],
  mapping: number[],
  boneWeights?: Map<T.Bone, number>,
  hasSkinnedMesh = false,
): string | null {
  if (!Array.isArray(mapping) || mapping.length !== 5 ||
    [0,1,2,3,4].some(k => !Object.hasOwn(mapping,k) || !Number.isInteger(mapping[k]) || mapping[k] < 0 || mapping[k] >= bones.length))
    return 'Choose each missing joint.'
  if (new Set(mapping).size !== 5) return 'Use a different joint for each part.'
  const selected = mapping.map((i) => bones[i])
  for (let i = 0; i < selected.length; i++) {
    const bone = selected[i]
    if (hasNonLimbAlias(bone.name))
      return `${labels[i]} cannot use torso or root joint "${bone.name}".`
    for (let j = 0; j < selected.length; j++) {
      if (i !== j && isDescendant(bone, selected[j]))
        return `${labels[i]} cannot be nested inside ${labels[j]}.`
    }
    if (hasSkinnedMesh && boneWeights) {
      let influence = 0
      bone.traverse((node) => {
        if (node instanceof T.Bone) influence += boneWeights.get(node) ?? 0
      })
      if (influence <= 1e-4)
        return `${labels[i]} joint "${bone.name}" has no positive skin weight.`
    } else if (!hasSkinnedMesh) {
      let hasMesh = false
      bone.traverse((node) => {
        if (node instanceof T.Mesh) hasMesh = true
      })
      if (!hasMesh)
        return `${labels[i]} joint "${bone.name}" does not move any geometry.`
    }
  }
  return null
}

function inspectGlb(data: ArrayBuffer) {
  const invalid = () => new Error('Choose a complete GLB 2.0 file.')
  if (data.byteLength > GLB_LIMITS.fileBytes) throw new Error('Choose a GLB smaller than 32 MB.')
  if (data.byteLength < 20) throw invalid()
  const header = new DataView(data)
  if (
    header.getUint32(0, true) !== 0x46546c67 ||
    header.getUint32(4, true) !== 2 ||
    header.getUint32(8, true) !== data.byteLength
  ) throw invalid()

  let offset = 12
  let chunkIndex = 0
  let jsonText = ''
  let binChunkLength: number | undefined
  let bin: Uint8Array | undefined
  while (offset < data.byteLength) {
    if (data.byteLength - offset < 8) throw invalid()
    const chunkLength = header.getUint32(offset, true)
    const chunkType = header.getUint32(offset + 4, true)
    const chunkStart = offset + 8
    const chunkEnd = chunkStart + chunkLength
    if (
      chunkLength === 0 ||
      chunkLength % 4 !== 0 ||
      !Number.isSafeInteger(chunkEnd) ||
      chunkEnd > data.byteLength
    ) throw invalid()

    if (chunkIndex === 0) {
      if (chunkType !== 0x4e4f534a || chunkLength < 4 || chunkLength > GLB_LIMITS.jsonBytes) throw invalid()
      try {
        jsonText = new TextDecoder('utf-8', { fatal: true })
          .decode(new Uint8Array(data, chunkStart, chunkLength))
          .trim()
      } catch {
        throw invalid()
      }
    } else if (chunkType === 0x004e4942) {
      // The GLB BIN chunk, when present, must immediately follow the JSON chunk.
      if (chunkIndex !== 1 || binChunkLength !== undefined) throw invalid()
      binChunkLength = chunkLength
      bin = new Uint8Array(data, chunkStart, chunkLength)
    } else throw invalid()
    offset = chunkEnd
    chunkIndex++
  }
  if (offset !== data.byteLength || chunkIndex < 1 || !jsonText) throw invalid()

  let parsed: unknown
  try {
    parsed = JSON.parse(jsonText)
  } catch {
    throw invalid()
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw invalid()
  const json = parsed as {
    asset?: { version?: unknown }
    images?: unknown
    buffers?: unknown
    extensionsRequired?: unknown
  }
  if (!json.asset || json.asset.version !== '2.0') throw invalid()

  for (const collection of [json.images, json.buffers]) {
    if (collection === undefined) continue
    if (!Array.isArray(collection)) throw invalid()
    for (const item of collection) {
      if (!item || typeof item !== 'object' || Array.isArray(item)) throw invalid()
      const uri = (item as { uri?: unknown }).uri
      if (uri !== undefined && typeof uri !== 'string') throw invalid()
      if (typeof uri === 'string' && uri.length > 0 && !uri.startsWith('data:'))
        throw new Error('Embed textures and buffers in the GLB before importing.')
    }
  }

  const buffers = (json.buffers ?? []) as { uri?: string; byteLength?: unknown }[]
  const embeddedBuffers = buffers.filter((buffer) => !buffer.uri)
  if (embeddedBuffers.length > 1 || (binChunkLength !== undefined && embeddedBuffers.length !== 1))
    throw invalid()
  for (const buffer of buffers) {
    if (typeof buffer.byteLength !== 'number' || !Number.isSafeInteger(buffer.byteLength) || buffer.byteLength < 0)
      throw invalid()
    if (!buffer.uri && (buffer.byteLength as number) > 0) {
      if (binChunkLength === undefined) throw invalid()
      const length = buffer.byteLength as number
      if (binChunkLength < length || binChunkLength > length + 3) throw invalid()
    }
  }
  if (json.extensionsRequired !== undefined) {
    if (
      !Array.isArray(json.extensionsRequired) ||
      json.extensionsRequired.some((ext) => typeof ext !== 'string')
    ) throw invalid()
    if ((json.extensionsRequired as string[]).some((ext) => /draco|meshopt|basisu/i.test(ext)))
      throw new Error('Export an uncompressed GLB with PNG or JPEG textures.')
  }
  return { json, profile: checkGlbProfile(json, bin) }
}

export function validateGlb(data: ArrayBuffer) { return inspectGlb(data).json }

export function estimateGlb(data: ArrayBuffer) {
  const { profile } = inspectGlb(data)
  // Accounting units, not measured VRAM: decoded views/attributes, 4-byte CPU pixels
  // plus GPU mip/copy allowance, and conservative scene/instance overhead.
  return {
    templateBytes: data.byteLength + profile.viewBytes + profile.accessorBytes +
      profile.texturePixels * 12 + profile.nodes * 4096,
    instanceBytes: Math.max(4096, profile.nodes * 4096) +
      // Conservative accounting for four influence-region vertex lists and
      // 32 bounded stance cache entries plus 64 bytes/vertex for exact affine
      // floor projection, even before the asset digest is read.
      (mayUseCanonicalPose(data.byteLength) ? profile.vertices * 128 + 131072 : 0),
  }
}

function bonesOf(scene: T.Object3D): T.Bone[] {
  const bones: T.Bone[] = []
  scene.traverse((obj) => {
    if (obj instanceof T.Bone) bones.push(obj)
  })
  return bones
}

/**
 * Supports both skinned rigs (T.Bone) and rigid hierarchical rigs (named T.Object3D with child Meshes).
 */
function rigNodesOf(scene: T.Object3D): { nodes: T.Bone[]; hasSkinnedMesh: boolean } {
  let hasSkinnedMesh = false
  scene.traverse((obj) => {
    if (obj instanceof T.SkinnedMesh) hasSkinnedMesh = true
  })
  if (hasSkinnedMesh) return { nodes: bonesOf(scene), hasSkinnedMesh: true }
  // Rigid rig fallback: collect non-root Object3Ds that own or contain geometry.
  const nodes: T.Bone[] = []
  scene.traverse((obj) => {
    if (obj === scene) return
    if (obj instanceof T.Bone) {
      nodes.push(obj)
    } else if (obj instanceof T.Mesh && obj.name) {
      nodes.push(obj as unknown as T.Bone)
    } else if (obj.type === 'Group' && obj.name && obj.children.some((c) => c instanceof T.Mesh)) {
      nodes.push(obj as unknown as T.Bone)
    }
  })
  return { nodes, hasSkinnedMesh: false }
}

function computeSkinWeights(scene: T.Object3D): Map<T.Bone, number> {
  const totals = new Map<T.Bone, number>()
  scene.traverse((obj) => {
    if (!(obj instanceof T.SkinnedMesh) || !obj.skeleton) return
    const skinIndex = obj.geometry.getAttribute('skinIndex')
    const skinWeight = obj.geometry.getAttribute('skinWeight')
    if (!skinIndex || !skinWeight) return
    const skelBones = obj.skeleton.bones
    const count = skinIndex.count
    for (let v = 0; v < count; v++) {
      for (let k = 0; k < 4; k++) {
        const w = skinWeight.getComponent(v, k)
        if (w <= 0) continue
        const bi = Math.round(skinIndex.getComponent(v, k))
        const bone = skelBones[bi]
        if (!bone) continue
        totals.set(bone, (totals.get(bone) ?? 0) + w)
      }
    }
  })
  return totals
}

/**
 * Explicit reference-counted ownership for shared GLB GPU assets (MR-04).
 * Disposing one cloned instance disposes only its own Skeletons and decrements refs;
 * shared geometries, materials, and textures are disposed ONLY when refs hits 0.
 */
function resourceSet() {
  const geometries = new Set<T.BufferGeometry>()
  const materials = new Set<T.Material>()
  const textures = new Set<T.Texture>()
  const bitmaps = new Set<ImageBitmap>()
  const skeletons = new Set<T.Skeleton>()
  const add = (value: unknown) => {
    if (Array.isArray(value)) { value.forEach(add); return }
    if (value instanceof T.BufferGeometry) geometries.add(value)
    else if (value instanceof T.Texture) {
      textures.add(value)
      if (typeof ImageBitmap !== 'undefined' && value.image instanceof ImageBitmap) bitmaps.add(value.image)
    } else if (value instanceof T.Material) {
      materials.add(value)
      for (const v of Object.values(value)) if (v instanceof T.Texture) add(v)
    } else if (value instanceof T.Skeleton) skeletons.add(value)
    else if (value instanceof T.Object3D) value.traverse(obj => {
      if (obj instanceof T.Mesh) { add(obj.geometry); add(obj.material) }
      if (obj instanceof T.SkinnedMesh && obj.skeleton) add(obj.skeleton)
    })
  }
  let freed = false
  return { add, dispose() {
    if (freed) return
    freed = true
    skeletons.forEach(v => v.dispose())
    textures.forEach(v => v.dispose())
    materials.forEach(v => v.dispose())
    geometries.forEach(v => v.dispose())
    bitmaps.forEach(v => v.close())
    skeletons.clear(); textures.clear(); materials.clear(); geometries.clear(); bitmaps.clear()
  } }
}

export function createAssetPool(root: T.Object3D, resources = resourceSet()) {
  resources.add(root)
  let refs = 1
  let freed = false
  const release = () => {
    if (freed) return
    if (--refs === 0) { freed = true; resources.dispose() }
  }
  return {
    retain() {
      if (freed) throw new Error('Asset already disposed.')
      refs++
    },
    release,
    lease() {
      if (freed) throw new Error('Asset already disposed.')
      refs++
      let active = true
      return () => { if (active) { active = false; release() } }
    },
    get refCount() { return refs },
    get disposed() { return freed },
  }
}

function disposeSkeletons(root: T.Object3D) {
  const skeletons = new Set<T.Skeleton>()
  root.traverse((obj) => {
    if (obj instanceof T.SkinnedMesh && obj.skeleton) skeletons.add(obj.skeleton)
  })
  skeletons.forEach((s) => s.dispose())
}

export async function importFighter(file: File) {
  if (file.size > GLB_LIMITS.fileBytes) throw new Error('Choose a GLB smaller than 32 MB.')
  const data = await file.arrayBuffer()
  return decodeFighter(data)
}

export async function decodeFighter(data: ArrayBuffer) {
  // Snapshot eligible bytes before the asynchronous digest so the reviewed
  // identity and decoded payload cannot diverge through caller mutation.
  if(mayUseCanonicalPose(data.byteLength))data=data.slice(0)
  validateGlb(data)
  const canonicalFixture = await canonicalMotionProfile(data)
  const manager = new T.LoadingManager()
  const resources = resourceSet()
  const urls = new Set<string>()
  const pending = new Set<Promise<unknown>>()
  let parser: GLTFParser | undefined
  let resourceFailed = false
  manager.onError = (url) => {
    resourceFailed = true
    if (urls.has(url)) URL.revokeObjectURL(url)
  }
  manager.setURLModifier((url) => {
    if (!url.startsWith('blob:')) throw new Error('GLB: external resource access denied.')
    urls.add(url)
    return url
  })
  const track = <V>(promise: Promise<V>): Promise<V> => {
    const tracked = promise.then(value => { resources.add(value); return value })
    pending.add(tracked)
    void tracked.then(() => pending.delete(tracked), () => pending.delete(tracked))
    return tracked
  }
  const drain = async () => {
    while (pending.size) await Promise.allSettled([...pending])
    parser?.associations.forEach((_ref, resource) => resources.add(resource))
    for (const url of urls) URL.revokeObjectURL(url)
    urls.clear()
  }
  const loader = new GLTFLoader(manager).register(p => {
    parser = p
    const dependency = p.getDependency.bind(p)
    p.getDependency = (type, index) => track(dependency(type, index))
    const image = p.loadImageSource.bind(p)
    p.loadImageSource = (index, imageLoader) => track(image(index, imageLoader))
    const geometry = p.loadGeometries.bind(p)
    p.loadGeometries = primitives => track(geometry(primitives))
    return { name: 'GrowbungaResourceOwnership' }
  })
  let scene: T.Group
  try {
    scene = (await loader.parseAsync(data, '')).scene
    await drain()
  } catch (error) {
    await drain()
    resources.dispose()
    throw error
  }
  const pool = createAssetPool(scene, resources)
  let templateDisposed = false
  try {
    if (resourceFailed) throw new Error('GLB: embedded texture could not be decoded.')
    scene.updateMatrixWorld(true)
    // GLTFLoader may initialize cached bounds from untrusted accessor extrema.
    // Derive bounds once from validated, decoded vertex positions so frustum
    // culling and the cheap rigid camera path cannot inherit false metadata.
    const boundedGeometry = new Set<T.BufferGeometry>()
    const vertexAlphaUpper = new Map<T.BufferGeometry, number>()
    const potentiallyVisible = (m: T.Material, geometry: T.BufferGeometry) => {
      if (!m.visible || !m.colorWrite) return false
      if (!(m.transparent || m.alphaTest > 0)) return true // OPAQUE ignores base alpha.
      if (m.opacity <= 0) return false
      if (m.alphaTest <= 0 || Math.fround(m.opacity) >= Math.fround(m.alphaTest)) return true
      // MASK discards fragments below the cutoff. PNG/JPEG texel alpha cannot
      // exceed one, so opacity is an upper bound for a valid glTF color.
      // Preserve a conservative bound for decoded per-vertex alpha too,
      // including unusual values accepted by the existing vertex policy.
      let upper = 1
      const color = m.vertexColors ? geometry.getAttribute('color') : undefined
      if (color?.itemSize === 4) {
        upper = vertexAlphaUpper.get(geometry) ?? 1
        if (!vertexAlphaUpper.has(geometry)) {
          for (let i = 0; i < color.count; i++) upper = Math.max(upper, color.getW(i))
          vertexAlphaUpper.set(geometry, upper)
        }
      }
      // Compare GPU-like float values; equality must remain admissible.
      return Math.fround(Math.fround(m.opacity) * Math.fround(upper)) >= Math.fround(m.alphaTest)
    }
    // Use the same draw range for both topology and material evidence. A
    // transparent valid primitive cannot rescue an opaque degenerate one.
    const hasCandidateTriangle = (geometry: T.BufferGeometry, start: number, count: number) => {
      const index = geometry.getIndex()
      const total = index?.count ?? geometry.getAttribute('position').count
      const first = Math.max(start, geometry.drawRange.start)
      const end = Math.min(total, start + count, geometry.drawRange.start + geometry.drawRange.count)
      if (!index) return end - first >= 3
      for (let i = first; i + 2 < end; i += 3) {
        const a = index.getX(i), b = index.getX(i + 1), c = index.getX(i + 2)
        if (a !== b && a !== c && b !== c) return true
      }
      return false
    }
    let hasPotentiallyVisibleMaterial = false
    scene.traverse(obj => {
      if (!obj.matrixWorld.elements.every(Number.isFinite)) throw new Error('GLB: invalid world transform.')
      if (obj instanceof T.Mesh) {
        const geometry: T.BufferGeometry = obj.geometry
        const materials: T.Material | T.Material[] = obj.material
        // Each material array draw uses its own geometry group; a single
        // material draws the entire geometry, intersected with drawRange.
        // This is not a guarantee of visible texels or artistic quality.
        if (!hasPotentiallyVisibleMaterial) {
          hasPotentiallyVisibleMaterial = Array.isArray(materials)
            ? geometry.groups.some(group => {
                const material = materials[group.materialIndex ?? 0]
                return material !== undefined && potentiallyVisible(material, geometry) &&
                  hasCandidateTriangle(geometry, group.start, group.count)
              })
            : potentiallyVisible(materials, geometry) && hasCandidateTriangle(geometry, 0, Infinity)
        }
      }
      if (obj instanceof T.Mesh && !boundedGeometry.has(obj.geometry)) {
        boundedGeometry.add(obj.geometry)
        obj.geometry.computeBoundingBox()
        obj.geometry.computeBoundingSphere()
      }
    })
    if (!hasPotentiallyVisibleMaterial) throw new Error('GLB: fighter needs at least one potentially visible material on a candidate triangle.')
    const { nodes: bones, hasSkinnedMesh } = rigNodesOf(scene)
    if (bones.length < 5) throw new Error('This model needs movable left and right arms, legs and a neck.')
    const boneWeights = hasSkinnedMesh ? computeSkinWeights(scene) : undefined
    if (hasSkinnedMesh && (!boneWeights || boneWeights.size === 0))
      throw new Error('This model skeleton has no positive skin weights.')
    const bounds = new T.Box3().setFromObject(scene, true)
    const size = bounds.getSize(new T.Vector3())
    if (![size.x, size.y, size.z, ...bounds.min.toArray(), ...bounds.max.toArray()].every(v => Number.isFinite(v) && Math.abs(v) <= 1e8) || size.y < 1e-6)
      throw new Error('The fighter needs a standing pose with visible geometry.')
    const center = bounds.getCenter(new T.Vector3())
    const baseScale = GLB_LIMITS.restHeight / size.y
    // Check actual posed-world bounds, not declared accessor extrema or local
    // transforms. This is an admission limit only; gameplay limb growth is unchanged.
    if (![size.x, size.z].every(v => Number.isFinite(v * baseScale) &&
        v * baseScale <= GLB_LIMITS.restHorizontalExtent))
      throw new Error('GLB: resting fighter exceeds normalized width or depth limit (7.2 m).')
    const names = bones.map((bone, i) => bone.name || 'Joint ' + (i + 1))

    function create(mapping: number[]): Costume {
      if (templateDisposed || pool.disposed) throw new Error('This imported model has been disposed.')
      const issue = validateMapping(bones, mapping, boneWeights, hasSkinnedMesh)
      if (issue) throw new Error(issue)
      const root = new T.Group()
      const rig = new T.Group()
      const model = hasSkinnedMesh ? clone(scene) : scene.clone(true)
      const release = pool.lease()
      try {
        const { nodes: joints } = rigNodesOf(model)
        const selected = mapping.map((i) => joints[i])
        const rest = selected.map((b) => ({
          scale: b.scale.clone(),
          rotation: b.quaternion.clone(),
          position: b.position.clone(),
          longAxis: (() => {
            const child = b.children.find((c) => c instanceof T.Bone || c instanceof T.Mesh)
            const offset = child?.position || defaultOffset
            const axes = ['x', 'y', 'z'] as const
            return axes.reduce((a, c) => (Math.abs(offset[a]) > Math.abs(offset[c]) ? a : c))
          })(),
        }))
        rig.add(model)
        root.add(rig)
        model.position.set(-center.x, -bounds.min.y, -center.z)
        root.updateMatrixWorld(true)
        // Selected joints cannot be ancestors of one another. Their parent
        // frames are stable relative to the root, so cache root-up in each
        // parent space once rather than traversing the skeleton every frame.
        const aimFrames = selected.map(bone => {
          const matrix = bone.parent?.matrixWorld ?? new T.Matrix4()
          const axes = [0, 1, 2].map(i => new T.Vector3().setFromMatrixColumn(matrix, i))
          const lengths = axes.map(axis => axis.length())
          const min = Math.min(...lengths), max = Math.max(...lengths)
          axes.forEach(axis => axis.normalize())
          // A rotation-only basis cannot exactly represent world steering
          // through shear, reflection or nonuniform scaling. Keep admission
          // unchanged and use the authoritative attack marker for that case.
          const steerable = min > 1e-9 && max / min < 1.0001 && matrix.determinant() > 0 &&
            Math.abs(axes[0].dot(axes[1])) < 1e-4 && Math.abs(axes[0].dot(axes[2])) < 1e-4 &&
            Math.abs(axes[1].dot(axes[2])) < 1e-4
          const parentRotation = bone.parent?.getWorldQuaternion(new T.Quaternion()) ?? new T.Quaternion()
          return { steerable, up: new T.Vector3(0, 1, 0).applyQuaternion(parentRotation.invert()).normalize() }
        })
        model.traverse((obj) => {
          if (obj instanceof T.SkinnedMesh) obj.frustumCulled = false
        })
        const canonical = canonicalFixture ? createCanonicalPose(root,rig,model,selected,joints,baseScale,canonicalFixture) : undefined
        let disposed = false
        const retarget=canonical?createMotionRetarget(joints):undefined
        const baseGrounded=()=>!!canonical&&canonical.minimumGroundY()>=-0.009
        function pose(f:Parameters<Costume['pose']>[0], _time:number, motion?:MotionSelection) {
            if (disposed) return
            if(motion)requireMotionProfile(motion,canonical?canonicalFixture:undefined)
            const safeKO=!!(f.death&&motion&&canonicalFixture==='frank'&&(motion.id==='S04'||['K01','K02','K03','K04','K05','K06','K07','FRK04'].includes(motion.id)))
            // MR-05: keep rig.scale constant at rest-normalized baseScale so arm-only kills
            // stretch only the mapped limb bone rather than uniformly scaling the whole model.
            rig.scale.set(baseScale, baseScale, baseScale)
            rig.position.set(0, 0, 0)
            retarget?.restore()
            const previewPart=motion?growthPart(motion.id):-1
            const growth=motion?.growth??(previewPart>=0&&f.levels[previewPart]>0?{part:previewPart,from:f.levels[previewPart]-1,to:f.levels[previewPart],phase:motion!.phase}:undefined)
            if(canonical&&growth&&!f.death)canonical.prepareGrowth(f.levels,growth.part,growth.from,growth.to,growth.phase)
            else canonical?.prepare(f.levels)
            // Frank's grown skin blends across neighboring joint influences.
            // Keep neutral-scale choreography intact and reduce visual
            // angular excursion continuously as the largest limb grows.
            // This changes presentation only, not attack range or timing.
            const largestGrowth = Math.max(0, ...f.levels.map(n => Number.isFinite(n) ? Math.min(12, Math.max(0,n)) : 0))
            const visualRange = canonicalFixture === 'frank' ? 1 / (1 + largestGrowth * 0.15) : 1
            const partRange = (i:number) => {
              const ownGrowth = Number.isFinite(f.levels[i]) ? Math.min(12, Math.max(0,f.levels[i])) : 0
              return visualRange + (1 - visualRange) * Math.exp(-ownGrowth)
            }
            const regionalWeight = (name:string) => {
              // Independent limb growth must not mute an un-grown limb's
              // gesture; torso and neck retain the conservative shared range.
              if (/^(Left|Right)(Shoulder|UpperArm|Forearm|Hand)$/.test(name)) {
                const side = name.startsWith('Left') ? 0 : 1
                const range = partRange(side)
                // Batch 02: measured side-specific shoulder seam guards only on
                // the affected roles. Neutral punches remain exact mirrors.
                const shoulder = /(?:Shoulder|UpperArm)$/.test(name)
                const growth = Math.min(1, Math.max(0, (f.levels[side] - 3) / 6))
                if (canonicalFixture === 'frank' && shoulder && motion) {
                  const guard = motionShoulderGuard(motion)
                  return range * (side===0 ? 1-guard.left*growth : 1-guard.growth*growth-guard.neck*Math.min(1,Math.max(0,f.levels[4]/12))*(1-growth))
                }
                return range
              }
              if (/^(Left|Right)(UpperLeg|LowerLeg|Foot|Toe)$/.test(name))
                return partRange(name.startsWith('Left') ? 2 : 3)
              return visualRange
            }
            for (const [i, bone] of selected.entries()) {
              const side = i % 2 === 0 ? 1 : -1
              const a = f.death ? undefined : f.attacks.find((atk) => atk.part === i)
              const deltaYaw = a ? difference(a.angle, f.facing) : 0
              // Do not mute a normal-size striking limb simply because the
              // opposite limb grew. Blend from full normal excursion toward
              // the conservative whole-rig envelope as this limb grows.
              const strikeRange = partRange(i)
              const progress = (a && (aimFrames[i].steerable || Math.abs(deltaYaw) < 1e-6)
                ? a.landed
                  ? Math.max(0, 1 - (a.elapsed - a.windup) / 0.23)
                  : -0.3 * Math.sin((Math.PI * a.elapsed) / a.windup)
                : 0) * strikeRange
              const length = Math.min(12, f.levels[i])
              const r = rest[i]
              if(!canonical) {
                bone.quaternion.copy(r.rotation)
                bone.position.copy(r.position)
                bone.scale.copy(r.scale)
                bone.scale[r.longAxis] *= 1 + length * (i < 2 ? 0.14 : 0.08)
              }
              // Canonical presentation uses bounded, anatomical swing excursion.
              // Legacy assets retain their prior pose. Aim and hit authority are unchanged.
              tmpRot.setFromAxisAngle(xAxis, i === 4 ? progress * (canonical ? 0.72 : 1.35) : -progress * (canonical ? 1.05 : 1.7))
              if (i < 2) {
                tmpSubRot.setFromAxisAngle(yAxis, side * progress * (canonical ? 0.46 : 0.7))
                tmpRot.multiply(tmpSubRot)
              }
              // D-F04: steer only the attack rotation delta, not the rest
              // transform or the growth scale. Conjugation preserves the idle
              // pose exactly, even when the latest swing turns the body.
              if (a && progress !== 0) {
                tmpAimRot.setFromAxisAngle(aimFrames[i].up, deltaYaw)
                tmpAimInverse.copy(tmpAimRot).invert()
                tmpRot.premultiply(tmpAimRot).multiply(tmpAimInverse)
              }
              if (!f.death && (i === 2 || i === 3)) {
                tmpSubRot.setFromAxisAngle(xAxis, side * Math.sin(f.walk) * 0.26 * (f.moving && !(canonical && (motion?.id === 'M18' || motion?.id === 'M19' || motion?.id === 'M20' || motion?.id === 'M21' || motion?.turnExit || motion?.id === 'M02' || motion?.id === 'M03' || motion?.id === 'M04' || motion?.id === 'M05' || motion?.id === 'M06' || motion?.id === 'M10' || motion?.id === 'M11' || motion?.id === 'M12' || motion?.id === 'M13')) ? 1 : 0))
                tmpRot.multiply(tmpSubRot)
              }
              bone.quaternion.premultiply(tmpRot)
            }
            canonical?.clampContact(f.death?[]:f.attacks,f.facing)
            if(canonical&&retarget&&motion){
              const role=Object.hasOwn(motionRoles,motion.id)?motionRoles[motion.id]:undefined
              if(!role)throw new Error('Unknown motion role')
              const source=motion.id==='S04'?motion.holdSource:role.method!=='procedural'?motion.id:undefined
              if(source){
                const sampled=composeMotion(motion)
                retarget.captureBase()
                // Preserve the qualified procedural stance and the existing
                // authoritative attack swing. Pose data is purely additive.
                const weight=(f.attacks.length&&!f.death?0.35:1)*(typeof window!=='undefined'&&window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?0.42:1)
                retarget.apply(sampled,weight,regionalWeight)
                if((!f.death||safeKO)&&!baseGrounded()){
                  let lo=0,hi=weight
                  for(let i=0;i<7;i++){const m=(lo+hi)/2;retarget.apply(sampled,m,regionalWeight);if(baseGrounded())lo=m;else hi=m}
                  retarget.apply(sampled,lo,regionalWeight)
                }
              }
            }
            if(canonical&&retarget&&motion&&!f.death&&motion.id==='E08'&&!f.attacks.length){
              const comfort=typeof window!=='undefined'&&window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?0.42:1
              canonical.clap(motion.phase,comfort*(motion.blend?.weight??1),f.levels,()=>{
                const peak=composeMotion({id:'E08',phase:.35})
                retarget.apply(peak,1,regionalWeight)
                if(!baseGrounded()){let lo=0,hi=1;for(let i=0;i<7;i++){const m=(lo+hi)/2;retarget.apply(peak,m,regionalWeight);if(baseGrounded())lo=m;else hi=m}retarget.apply(peak,lo,regionalWeight)}
              })
            }
            if(canonical&&retarget&&motion&&!f.death&&motion.id==='E29'&&!f.attacks.length){
              const comfort=typeof window!=='undefined'&&window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?0.42:1
              canonical.applause(motion.phase,comfort*(motion.blend?.weight??1),f.levels,()=>{
                // Reuse the certified anatomical glove contact, not E08's
                // animation timing or head and torso pose.
                const peak=composeMotion({id:'E08',phase:.35})
                retarget.apply(peak,1,regionalWeight)
                if(!baseGrounded()){let lo=0,hi=1;for(let i=0;i<7;i++){const m=(lo+hi)/2;retarget.apply(peak,m,regionalWeight);if(baseGrounded())lo=m;else hi=m}retarget.apply(peak,lo,regionalWeight)}
              })
            }
            if(canonical&&retarget&&motion&&!f.death&&!f.attacks.length&&(motion.id==='E04'||motion.id==='FRK19'||motion.id==='FRK07')){
              const comfort=typeof window!=='undefined'&&window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?0.42:1
              const preparePeak=(id:string,phase:number)=>()=>{const peak=composeMotion({id,phase});retarget.apply(peak,1,regionalWeight);if(!baseGrounded()){let lo=0,hi=1;for(let i=0;i<7;i++){const m=(lo+hi)/2;retarget.apply(peak,m,regionalWeight);if(baseGrounded())lo=m;else hi=m}retarget.apply(peak,lo,regionalWeight)}}
              if(motion.id==='E04')canonical.thanks(motion.phase,comfort*(motion.blend?.weight??1),f.levels,preparePeak('E04',.48),preparePeak('M01',0))
              else if(motion.id==='FRK07')canonical.hug(motion.phase,comfort*(motion.blend?.weight??1),f.levels)
              else canonical.polish(motion.phase,comfort*(motion.blend?.weight??1),f.levels,preparePeak('E08',.35))
            }
            if(canonical&&motion?.gestureExit&&!f.death&&!f.attacks.some(a=>a.landed)){
              const comfort=typeof window!=='undefined'&&window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?0.42:1,exit=motion.gestureExit
              if(exit.id==='E04')canonical.thanks(exit.phase,comfort*exit.weight,f.levels)
              else if(exit.id==='FRK07')canonical.hug(exit.phase,comfort*exit.weight,f.levels)
              else if(exit.id==='FRK19')canonical.polish(exit.phase,comfort*exit.weight,f.levels)
            }
            if(canonical&&motion&&!f.death&&!f.attacks.some(a=>a.landed)&&['B02','E30','E33','FRK08','E04','FRK07'].includes(motion.id)){
              const comfort=typeof window!=='undefined'&&window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?0.42:1
              canonical.gestureClearance(motion.id,motion.phase,comfort*(motion.blend?.weight??1),f.levels)
            }
            if(canonical&&motion&&!f.death&&(motion.id==='A03'||motion.id==='A04')){
              const part=motion.id==='A03'?2:3
              if(f.attacks.some(a=>a.part===part&&!a.stomp))canonical.kickAccent(part,motion.phase)
            }
            // Batch 02: measured pre-existing glove/shoe intersections.
            // The contact correction follows the outgoing pose during an
            // interruption, without changing attack authority or timing.
            if(canonical&&canonicalFixture==='frank'&&motion&&(!f.death||safeKO)&&(clearanceRole(motion.id)||motion.clearanceExit)){
              const comfort=typeof window!=='undefined'&&window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?0.42:1
              const ease=(x:number)=>{const t=Math.max(0,Math.min(1,x));return t*t*(3-2*t)}
              const envelope=(p:number)=>ease(p/.1)*ease((1-p)/.1)
              const own=(batch03ClearanceRole(motion.id)||batch04ClearanceRole(motion.id)||batch05ClearanceRole(motion.id)||batch06ClearanceRole(motion.id)||batch07ClearanceRole(motion.id))?1:batch02ClearanceRole(motion.id)?envelope(motion.phase)*(motion.blend?.weight??1):0
              const exit=motion.clearanceExit?((batch03ClearanceRole(motion.clearanceExit.id)||batch04ClearanceRole(motion.clearanceExit.id)||batch05ClearanceRole(motion.clearanceExit.id)||batch06ClearanceRole(motion.clearanceExit.id)||batch07ClearanceRole(motion.clearanceExit.id))?1:envelope(motion.clearanceExit.phase))*motion.clearanceExit.weight:0
              const strike=f.attacks.find(a=>a.landed&&(a.part===0||a.part===1))?.part
              canonical.gestureClearance(motion.id,.5,comfort*Math.min(1,own+exit),f.levels,strike)
            }
            // Actual combo-link windup and late completion recovery can blend
            // the preceding guard into a grown shoe. Restrict clearance to
            // the accepted overlay and leave the actual impact pose intact.
            if(canonical&&canonicalFixture==='frank'&&motion?.overlay&&!f.death){
              const overlay=motion.overlay.id,attack=f.attacks[0]
              const link=['T01','T02','T05','T06','T10'].includes(overlay)&&attack&&!attack.landed
              const recovery=overlay==='C01'&&attack?.landed&&motion.phase>.72
              if(link||recovery){
                const smooth=(v:number)=>{const t=Math.max(0,Math.min(1,v));return t*t*(3-2*t)}
                const amount=link?smooth(motion.overlay.phase/.14):smooth((motion.phase-.72)/.09)
                const comfort=typeof window!=='undefined'&&window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?.42:1
                canonical.gestureClearance('batch05-actual-overlay',.5,comfort*amount,f.levels)
              }
            }
            if(canonical&&motion?.clapExit&&!f.death&&!f.attacks.some(a=>a.landed)){
              const comfort=typeof window!=='undefined'&&window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?0.42:1
              canonical.clap(motion.clapExit.phase,comfort*motion.clapExit.weight,f.levels)
            }
            if(canonical&&motion?.applauseExit&&!f.death&&!f.attacks.some(a=>a.landed)){
              const comfort=typeof window!=='undefined'&&window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?0.42:1
              canonical.applause(motion.applauseExit.phase,comfort*motion.applauseExit.weight,f.levels)
            }
            if(canonical&&motion&&!f.death&&(motion.id==='M02'||motion.id==='M03'||motion.id==='M04'||motion.id==='M05'||motion.id==='M06'||motion.id==='M09'||motion.id==='M18'||motion.id==='M19'||motion.id==='M20'||motion.id==='M21'||motion.id==='M07'||motion.id==='M08'||motion.id==='FRK02'||motion.weighInExit||motion.stationaryExit||motion.turnExit||motion.id==='M10'||motion.id==='M11'||motion.id==='M12'||motion.id==='M13'||motion.walkExit||motion.startExit||motion.stopExit)&&!f.attacks.some(a=>a.landed)){
              const comfort=typeof window!=='undefined'&&window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?0.42:1
              const gaitBaseHeight=rig.position.y
              const turnWeight=(phase:number)=>comfort+(1-comfort)*(1-phase)*(1-phase)
              const applyGait=(id:string,phase:number,amount:number,startDirection:MotionSelection['startDirection'],startExit:MotionSelection['startExit'],exit:MotionSelection['walkExit'])=>{
                const w=comfort*amount
                if(id==='M02')canonical.walkStart(phase,w,f.levels,startDirection)
                else if(id==='M03')canonical.walkForward(phase,w,f.levels)
                else if(id==='M04')canonical.walkBackward(phase,w,f.levels)
                else if(id==='M05')canonical.walkStrafeLeft(phase,w,f.levels)
                else if(id==='M06')canonical.walkStrafeRight(phase,w,f.levels)
                else if(id==='M10')canonical.walkDiagonalForwardLeft(phase,w,f.levels)
                else if(id==='M11')canonical.walkDiagonalForwardRight(phase,w,f.levels)
                else if(id==='M12')canonical.walkDiagonalBackwardLeft(phase,w,f.levels)
                else if(id==='M13')canonical.walkDiagonalBackwardRight(phase,w,f.levels)
                if(startExit)canonical.walkStart(startExit.phase,comfort*startExit.weight,f.levels,startExit.direction)
                if(exit){if(exit.diagonalBackRight)canonical.walkDiagonalBackwardRight(exit.phase,comfort*exit.weight,f.levels);else if(exit.diagonalBackLeft)canonical.walkDiagonalBackwardLeft(exit.phase,comfort*exit.weight,f.levels);else if(exit.diagonalRight)canonical.walkDiagonalForwardRight(exit.phase,comfort*exit.weight,f.levels);else if(exit.diagonal)canonical.walkDiagonalForwardLeft(exit.phase,comfort*exit.weight,f.levels);else if(exit.lateral)canonical.walkStrafeLeft(exit.phase,comfort*exit.weight,f.levels);else canonical.walkForward(exit.phase,comfort*exit.weight,f.levels)}
              }
              const stopSource=(source:MotionSelection['stopFrom']):(()=>void)|undefined=>source&&retarget?()=>{
                // Use the exact captured additive pose on the same grounded
                // base, then replay only its mechanical locomotion layers.
                rig.position.y=gaitBaseHeight
                retarget.apply(source.pose,comfort,regionalWeight)
                if(!baseGrounded()){let lo=0,hi=comfort;for(let i=0;i<7;i++){const m=(lo+hi)/2;retarget.apply(source.pose,m,regionalWeight);if(baseGrounded())lo=m;else hi=m}retarget.apply(source.pose,lo,regionalWeight)}
                if(source.id==='M18')canonical.walkForwardToLeft(source.phase,turnWeight(source.phase),f.levels,stopSource(source.turnFrom))
                else if(source.id==='M19')canonical.walkForwardToRight(source.phase,turnWeight(source.phase),f.levels,stopSource(source.turnFrom))
                else if(source.id==='M20')canonical.walkBackwardToLeft(source.phase,turnWeight(source.phase),f.levels,stopSource(source.turnFrom))
                else if(source.id==='M21')canonical.walkBackwardToRight(source.phase,turnWeight(source.phase),f.levels,stopSource(source.turnFrom))
                else {
                  applyGait(source.id,source.phase,source.amount,source.startDirection,source.priorTurnExit?undefined:source.startExit,source.priorTurnExit?undefined:source.walkExit)
                  const exit=source.priorTurnExit
                  if(exit)(exit.back?(exit.right?canonical.walkBackwardToRight:canonical.walkBackwardToLeft):exit.right?canonical.walkForwardToRight:canonical.walkForwardToLeft)(exit.phase,turnWeight(exit.phase)*exit.weight,f.levels,stopSource(exit.from))
                }
              }:undefined
              if(motion.id==='M07')canonical.walkStationaryLeft(motion.phase,comfort*Math.max(motion.blend?.weight??1,Math.min(1,motion.phase/.10)),f.levels)
              else if(motion.id==='M08')canonical.walkStationaryRight(motion.phase,comfort*Math.max(motion.blend?.weight??1,Math.min(1,motion.phase/.10)),f.levels)
              else if(motion.id==='FRK02')canonical.weighInWalk(motion.phase,comfort*Math.max(motion.blend?.weight??1,Math.min(1,motion.phase/.10)),f.levels)
              else if(motion.id==='M18')canonical.walkForwardToLeft(motion.phase,turnWeight(motion.phase),f.levels,stopSource(motion.turnFrom))
              else if(motion.id==='M19')canonical.walkForwardToRight(motion.phase,turnWeight(motion.phase),f.levels,stopSource(motion.turnFrom))
              else if(motion.id==='M20')canonical.walkBackwardToLeft(motion.phase,turnWeight(motion.phase),f.levels,stopSource(motion.turnFrom))
              else if(motion.id==='M21')canonical.walkBackwardToRight(motion.phase,turnWeight(motion.phase),f.levels,stopSource(motion.turnFrom))
              else if(motion.id==='M09')canonical.walkStop(motion.phase,1,f.levels,motion.stopDirection,stopSource(motion.stopFrom))
              else{
                const amount=(motion.startExit&&motion.id!=='M02'?1:motion.blend?.weight??1)*(motion.walkAmount??1)
                applyGait(motion.id,motion.phase,amount,motion.startDirection,motion.stopExit||motion.turnExit?undefined:motion.startExit,motion.stopExit||motion.turnExit?undefined:motion.walkExit)
                const turnExit=motion.turnExit
                if(turnExit)(turnExit.back?(turnExit.right?canonical.walkBackwardToRight:canonical.walkBackwardToLeft):turnExit.right?canonical.walkForwardToRight:canonical.walkForwardToLeft)(turnExit.phase,turnWeight(turnExit.phase)*turnExit.weight,f.levels,stopSource(turnExit.from))
                const exit=motion.stopExit
                if(exit)canonical.walkStop(exit.phase,exit.weight,f.levels,exit.direction,stopSource(exit.from))
              }
              if(motion.stationaryExit)(motion.stationaryExit.right?canonical.walkStationaryRight:canonical.walkStationaryLeft)(motion.stationaryExit.phase,comfort*motion.stationaryExit.weight,f.levels)
              if(motion.weighInExit)canonical.weighInWalk(motion.weighInExit.phase,comfort*motion.weighInExit.weight,f.levels)
            }
            if(canonical&&canonicalFixture==='frank'&&motion?.shuffleExit&&!f.death&&!f.attacks.some(a=>a.landed)){
              const comfort=typeof window!=='undefined'&&window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?0.42:1
              canonical.bunSideShuffle(motion.shuffleExit.phase,comfort*motion.shuffleExit.weight,f.levels)
            }
            if(canonical&&canonicalFixture==='frank'&&motion?.id==='FRK22'&&!f.death&&!f.attacks.some(a=>a.landed)){
              const comfort=typeof window!=='undefined'&&window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?0.42:1
              canonical.bunSideShuffle(motion.phase,comfort*Math.max(motion.blend?.weight??1,Math.min(1,motion.phase/.10)),f.levels)
            }
            if(canonical&&canonicalFixture==='frank'&&motion?.festivalExit&&!f.death&&!f.attacks.some(a=>a.landed)){
              const comfort=typeof window!=='undefined'&&window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?0.42:1
              canonical.festivalFootwork(motion.festivalExit.phase,comfort*motion.festivalExit.weight,f.levels)
            }
            if(canonical&&canonicalFixture==='frank'&&motion?.id==='FRK27'&&!f.death&&!f.attacks.some(a=>a.landed)){
              const comfort=typeof window!=='undefined'&&window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?0.42:1
              canonical.festivalFootwork(motion.phase,comfort*Math.max(motion.blend?.weight??1,Math.min(1,motion.phase/.10)),f.levels)
            }
            if(canonical&&motion?.paradeExit&&!f.death&&!f.attacks.some(a=>a.landed)){
              const comfort=typeof window!=='undefined'&&window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?0.42:1
              canonical.paradeSteps(motion.paradeExit.phase,comfort*motion.paradeExit.weight,f.levels)
            }
            if(canonical&&motion?.id==='E32'&&!f.death&&!f.attacks.some(a=>a.landed)){
              const comfort=typeof window!=='undefined'&&window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?0.42:1
              canonical.paradeSteps(motion.phase,comfort*Math.max(motion.blend?.weight??1,Math.min(1,motion.phase/.10)),f.levels)
            }
            if(canonical&&motion?.balanceExit&&!f.death&&!f.attacks.some(a=>a.landed)){
              const comfort=typeof window!=='undefined'&&window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?0.42:1
              canonical.balanceHold(motion.balanceExit.phase,comfort*motion.balanceExit.weight,f.levels)
            }
            if(canonical&&motion?.id==='E27'&&!f.death&&!f.attacks.some(a=>a.landed)){
              const comfort=typeof window!=='undefined'&&window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?0.42:1
              canonical.balanceHold(motion.phase,comfort*Math.max(motion.blend?.weight??1,Math.min(1,motion.phase/.10)),f.levels)
            }
            if(canonical&&motion?.marchExit&&!f.death&&!f.attacks.some(a=>a.landed)){
              const comfort=typeof window!=='undefined'&&window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?0.42:1
              canonical.marchInPlace(motion.marchExit.phase,comfort*motion.marchExit.weight,f.levels)
            }
            if(canonical&&motion?.id==='E23'&&!f.death&&!f.attacks.some(a=>a.landed)){
              const comfort=typeof window!=='undefined'&&window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?0.42:1
              canonical.marchInPlace(motion.phase,comfort*Math.max(motion.blend?.weight??1,Math.min(1,motion.phase/.10)),f.levels)
            }
            if(canonical&&motion?.id==='E15'&&!f.death&&!f.attacks.some(a=>a.landed)){
              const comfort=typeof window!=='undefined'&&window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?0.42:1
              canonical.toeTap(motion.phase,comfort,f.levels)
            }
            if(canonical&&motion&&(motion.id==='FRK17'||motion.gestureExit?.id==='FRK17')&&!f.death&&!f.attacks.some(a=>a.landed)){
              const comfort=typeof window!=='undefined'&&window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?0.42:1
              if(motion.id==='FRK17'&&!f.attacks.length)canonical.sneakerMime(motion.phase,comfort*(motion.blend?.weight??1),f.levels)
              else if(motion.gestureExit?.id==='FRK17')canonical.sneakerMime(motion.gestureExit.phase,comfort*motion.gestureExit.weight,f.levels)
            }
            // Frank inspects one heel-anchored toe; preserve the departing
            // contact layer through the same bounded emote interruption.
            if(canonical&&motion&&(motion.id==='FRK09'||motion.gestureExit?.id==='FRK09')&&!f.death&&!f.attacks.some(a=>a.landed)){
              const comfort=typeof window!=='undefined'&&window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?0.42:1
              const inspection=(phase:number,weight:number)=>canonical.toeTap(.32*Math.max(0,Math.min(1,(phase-.10)/.74)),comfort*weight,f.levels)
              if(motion.id==='FRK09'&&!f.attacks.length)inspection(motion.phase,motion.blend?.weight??1)
              else if(motion.gestureExit?.id==='FRK09')inspection(motion.gestureExit.phase,motion.gestureExit.weight)
            }
            if(canonical&&motion&&(motion.id==='FRK12'||motion.gestureExit?.id==='FRK12')&&!f.death&&!f.attacks.some(a=>a.landed)){
              const comfort=typeof window!=='undefined'&&window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?0.42:1
              if(motion.id==='FRK12'&&!f.attacks.length)canonical.snackMime(motion.phase,comfort*(motion.blend?.weight??1),f.levels)
              else if(motion.gestureExit?.id==='FRK12')canonical.snackMime(motion.gestureExit.phase,comfort*motion.gestureExit.weight,f.levels)
            }
            applyKnockout(root, f)
            // The knockout root tilt runs after local contact solving. A grown
            // limb can otherwise swing below the arena even when its local
            // pose is grounded. Correct only the visual root, preserving any
            // positive airborne arc and all authoritative combat coordinates.
            if (canonical && f.death) {
              const ground = canonical.minimumGroundY()
              if (Number.isFinite(ground) && ground < 0) root.position.y -= ground
            }
        }
        return {
          root,
          pose,
          motionProfile:canonical?canonicalFixture:undefined,
          poseMotion:canonical?(f,selection)=>pose(f,0,selection):undefined,
          dispose() {
            if (disposed) return
            disposed = true
            disposeSkeletons(model)
            release()
          },
        }
      } catch (error) {
        disposeSkeletons(model)
        release()
        throw error
      }
    }
    return {
      names,
      bones,
      hasSkinnedMesh,
      assetPool: pool,
      create,
      validate: (mapping: number[]) => validateMapping(bones, mapping, boneWeights, hasSkinnedMesh),
      dispose() {
        if (templateDisposed) return
        templateDisposed = true
        pool.release()
      },
    }
  } catch (error) {
    pool.release()
    throw error
  }
}

export function assignJoints(names: string[], onSelect: (map: number[]) => void) {
  const container = document.getElementById('joints')!
  container.replaceChildren()
  const guess = guessJoints(names)
  const selects = labels.map((label, i) => {
    const row = document.createElement('label')
    const select = document.createElement('select')
    row.textContent = label
    select.add(new Option('Choose joint', '-1'))
    names.forEach((n, j) => select.add(new Option(n + ' · ' + (j + 1), String(j))))
    select.value = String(guess[i])
    row.append(select)
    container.append(row)
    return select
  })
  const update = () => onSelect(selects.map((s) => Number(s.value)))
  selects.forEach((s) => (s.onchange = update))
  update()
}
