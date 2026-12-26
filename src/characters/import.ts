import * as T from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { Fighter } from '../game/arena.ts'
import type { Costume } from './mascot.ts'
import { applyKnockout } from './mascot.ts'

const labels = ['Left arm', 'Right arm', 'Left leg', 'Right leg', 'Neck']
const xAxis = new T.Vector3(1, 0, 0)
const yAxis = new T.Vector3(0, 1, 0)
const defaultOffset = new T.Vector3(0, 1, 0)
const tmpRot = new T.Quaternion()
const tmpSubRot = new T.Quaternion()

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

export function validateMapping(bones: T.Bone[], mapping: number[]): string | null {
  if (mapping.length !== 5 || mapping.some((i) => !Number.isInteger(i) || i < 0 || i >= bones.length))
    return 'Choose each missing joint.'
  if (new Set(mapping).size !== 5) return 'Use a different joint for each part.'
  const selected = mapping.map((i) => bones[i])
  const nonLimbPattern = /^(body|torso|spine|hip|hips|pelvis|root|chest|waist)$/i
  for (let i = 0; i < selected.length; i++) {
    if (nonLimbPattern.test(selected[i].name.trim()))
      return `${labels[i]} cannot use torso or root joint "${selected[i].name}".`
    for (let j = 0; j < selected.length; j++) {
      if (i !== j && isDescendant(selected[i], selected[j]))
        return `${labels[i]} cannot be nested inside ${labels[j]}.`
    }
  }
  return null
}

function validate(data: ArrayBuffer) {
  const header = new DataView(data)
  if (
    data.byteLength < 20 ||
    header.getUint32(0, true) !== 0x46546c67 ||
    header.getUint32(4, true) !== 2 ||
    header.getUint32(8, true) !== data.byteLength ||
    header.getUint32(16, true) !== 0x4e4f534a
  )
    throw new Error('Choose a complete GLB 2.0 file.')
  const json = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 20, header.getUint32(12, true))))
  if (
    [...(json.images ?? []), ...(json.buffers ?? [])].some(
      (item) => item.uri && !item.uri.startsWith('data:'),
    )
  )
    throw new Error('Embed textures and buffers in the GLB before importing.')
  if (json.extensionsRequired?.some((ext: string) => /draco|meshopt|basisu/i.test(ext)))
    throw new Error('Export an uncompressed GLB with PNG or JPEG textures.')
}
function bonesOf(scene: T.Object3D) {
  const bones: T.Bone[] = []
  scene.traverse((obj) => {
    if (obj instanceof T.Bone) bones.push(obj)
  })
  return bones
}

function hasSkinnedInfluence(scene: T.Object3D, bones: T.Bone[]): boolean {
  let foundSkin = false
  const influenced = new Set<T.Bone>()
  scene.traverse((obj) => {
    if (obj instanceof T.SkinnedMesh && obj.skeleton) {
      foundSkin = true
      for (const b of obj.skeleton.bones) influenced.add(b)
    }
  })
  // Allow non-skinned hierarchical rigs (rigid-body limbs), or skinned rigs whose bones are in skeleton
  if (!foundSkin) return true
  return bones.some((b) => influenced.has(b))
}

function disposeObject(root: T.Object3D) {
  const geometries = new Set<T.BufferGeometry>()
  const materials = new Set<T.Material>()
  const textures = new Set<T.Texture>()
  root.traverse((obj) => {
    if (obj instanceof T.Mesh) {
      if (obj.geometry) geometries.add(obj.geometry)
      const list = Array.isArray(obj.material) ? obj.material : [obj.material]
      for (const mat of list) {
        if (!mat) continue
        materials.add(mat)
        for (const value of Object.values(mat)) {
          if (value instanceof T.Texture) textures.add(value)
        }
      }
    }
    if (obj instanceof T.SkinnedMesh && obj.skeleton) {
      obj.skeleton.dispose()
    }
  })
  textures.forEach((t) => t.dispose())
  materials.forEach((m) => m.dispose())
  geometries.forEach((g) => g.dispose())
}

export async function importFighter(file: File) {
  if (file.size > 32 * 1024 * 1024) throw new Error('Choose a GLB smaller than 32 MB.')
  const data = await file.arrayBuffer()
  validate(data)
  const { scene } = await new GLTFLoader().parseAsync(data, '')
  const bones = bonesOf(scene)
  if (bones.length < 5) throw new Error('This model needs movable left and right arms, legs and a neck.')
  if (!hasSkinnedInfluence(scene, bones))
    throw new Error('This model skeleton has no skin-influenced bones.')
  const bounds = new T.Box3().setFromObject(scene, true)
  const size = bounds.getSize(new T.Vector3())
  if (!Number.isFinite(size.y) || size.y <= 0)
    throw new Error('The fighter needs a standing pose with visible geometry.')
  const center = bounds.getCenter(new T.Vector3())
  const baseScale = 1.8 / size.y
  const names = bones.map((bone, i) => bone.name || 'Joint ' + (i + 1))

  function create(mapping: number[]): Costume {
    const issue = validateMapping(bones, mapping)
    if (issue) throw new Error(issue)
    const root = new T.Group()
    const rig = new T.Group()
    const model = clone(scene)
    const joints = bonesOf(model)
    const selected = mapping.map((i) => joints[i])
    const rest = selected.map((b) => ({
      scale: b.scale.clone(),
      rotation: b.quaternion.clone(),
      position: b.position.clone(),
      longAxis: (() => {
        const child = b.children.find((c) => c instanceof T.Bone)
        const offset = child?.position || defaultOffset
        const axes = ['x', 'y', 'z'] as const
        return axes.reduce((a, c) => (Math.abs(offset[a]) > Math.abs(offset[c]) ? a : c))
      })(),
    }))
    rig.add(model)
    root.add(rig)
    model.position.set(-center.x, -bounds.min.y, -center.z)
    model.traverse((obj) => {
      if (obj instanceof T.SkinnedMesh) obj.frustumCulled = false
    })
    let disposed = false
    return {
      root,
      pose(f, _time) {
        if (disposed) return
        // Rest-time uniform normalization (no per-frame Box3 stretch distortion — GB-14).
        const growthRatio = f.size / 1.8
        const s = baseScale * growthRatio
        rig.scale.set(s, s, s)
        rig.position.set(0, 0, 0)
        for (const [i, bone] of selected.entries()) {
          const side = i % 2 === 0 ? 1 : -1
          const a = f.death ? undefined : f.attacks.find((atk) => atk.part === i)
          const progress = a
            ? a.landed
              ? Math.max(0, 1 - (a.elapsed - a.windup) / 0.23)
              : -0.3 * Math.sin((Math.PI * a.elapsed) / a.windup)
            : 0
          const length = Math.min(12, f.levels[i])
          const r = rest[i]
          bone.quaternion.copy(r.rotation)
          bone.position.copy(r.position)
          bone.scale.copy(r.scale)
          bone.scale[r.longAxis] *= 1 + length * (i < 2 ? 0.14 : 0.08)
          tmpRot.setFromAxisAngle(xAxis, i === 4 ? progress * 1.35 : -progress * 1.7)
          if (i < 2) {
            tmpSubRot.setFromAxisAngle(yAxis, side * progress * 0.7)
            tmpRot.multiply(tmpSubRot)
          }
          if (!f.death && (i === 2 || i === 3)) {
            tmpSubRot.setFromAxisAngle(xAxis, side * Math.sin(f.walk) * 0.26 * (f.moving ? 1 : 0))
            tmpRot.multiply(tmpSubRot)
          }
          bone.quaternion.premultiply(tmpRot)
        }
        applyKnockout(root, f)
      },
      dispose() {
        if (disposed) return
        disposed = true
        disposeObject(model)
      },
    }
  }
  return {
    names,
    bones,
    create,
    validate: (mapping: number[]) => validateMapping(bones, mapping),
    dispose: () => disposeObject(scene),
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
