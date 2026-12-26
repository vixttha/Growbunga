import * as T from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { Fighter } from '../game/arena.ts'
import type { Costume } from './mascot.ts'

const labels = ['Left arm', 'Right arm', 'Left leg', 'Right leg', 'Neck']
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

export async function importFighter(file: File) {
  if (file.size > 32 * 1024 * 1024) throw new Error('Choose a GLB smaller than 32 MB.')
  const data = await file.arrayBuffer()
  validate(data)
  const { scene } = await new GLTFLoader().parseAsync(data, '')
  const bones = bonesOf(scene)
  if (bones.length < 5) throw new Error('This model needs movable left and right arms, legs and a neck.')
  const bounds = new T.Box3().setFromObject(scene, true)
  const size = bounds.getSize(new T.Vector3())
  if (!Number.isFinite(size.y) || size.y <= 0)
    throw new Error('The fighter needs a standing pose with visible geometry.')
  const center = bounds.getCenter(new T.Vector3())
  const scale = 1.8 / size.y
  const names = bones.map((bone, i) => bone.name || 'Joint ' + (i + 1))
  function create(mapping: number[]): Costume {
    const root = new T.Group()
    const rig = new T.Group()
    const model = clone(scene)
    const joints = bonesOf(model)
    const selected = mapping.map((i) => joints[i])
    const rest = selected.map((b) => ({
      scale: b.scale.clone(),
      rotation: b.quaternion.clone(),
      position: b.position.clone(),
    }))
    rig.add(model)
    root.add(rig)
    model.position.sub(new T.Vector3(center.x, bounds.min.y, center.z))
    model.traverse((obj) => {
      if (obj instanceof T.SkinnedMesh) obj.frustumCulled = false
    })
    return {
      root,
      pose(f, time) {
        const neck = f.levels[4]
        const leg = Math.max(f.levels[2], f.levels[3])
        const lift = 1 + 0.06 * leg + 0.07 * neck
        rig.scale.set(
          scale * (1 + 0.015 * f.kills),
          (scale * f.size) / 1.8 / lift,
          scale * (1 + 0.015 * f.kills),
        )
        for (const [i, bone] of selected.entries()) {
          const side = i % 2 === 0 ? 1 : -1
          const a = f.attacks.find((a) => a.part === i)
          const progress = a
            ? a.landed
              ? Math.max(0, 1 - (a.elapsed - a.windup) / 0.23)
              : -0.3 * Math.sin((Math.PI * a.elapsed) / a.windup)
            : 0
          const length = f.levels[i]
          bone.quaternion.copy(rest[i].rotation)
          bone.position.copy(rest[i].position)
          bone.scale.copy(rest[i].scale)
          const child = bone.children.find((b) => b instanceof T.Bone)
          const offset = child?.position || new T.Vector3(0, 1, 0)
          const axis = ['x', 'y', 'z'] as const
          const long = axis.reduce((a, b) => (Math.abs(offset[a]) > Math.abs(offset[b]) ? a : b))
          bone.scale[long] *= 1 + length * (i < 2 ? 0.17 : 0.09)
          const rotation = new T.Quaternion().setFromAxisAngle(
            new T.Vector3(1, 0, 0),
            i === 4 ? progress * 1.35 : -progress * 1.7,
          )
          if (i < 2)
            rotation.multiply(
              new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), side * progress * 0.7),
            )
          if (i === 2 || i === 3)
            rotation.multiply(
              new T.Quaternion().setFromAxisAngle(
                new T.Vector3(1, 0, 0),
                side * Math.sin(f.walk) * 0.26 * (f.moving ? 1 : 0),
              ),
            )
          bone.quaternion.premultiply(rotation)
        }
        const box = new T.Box3().setFromObject(rig, true)
        const h = box.max.y - box.min.y
        if (h > 0 && Number.isFinite(h)) {
          rig.scale.y *= f.size / h
          rig.position.y = ((rig.position.y - box.min.y) * f.size) / h
        }
        root.position.set(f.x, 0, f.z)
        root.rotation.y = f.facing
      },
    }
  }
  return { names, create }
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
