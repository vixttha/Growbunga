import * as T from 'three'
export type Quality = 'low' | 'medium' | 'high'
export type QualityMode = Quality | 'auto'
export type RenderRate = 30 | 60 | 'display'
const tiers: Quality[] = ['low', 'medium', 'high']
export class QualityPolicy {
  mode: QualityMode = 'auto'
  rate: RenderRate = 60
  level: Quality = 'high'
  fps: RenderRate = 60
  private frames = 0
  private slow = 0
  private fast = 0
  private recovery = 0
  private severe = 0
  resetSamples() { this.frames = this.slow = this.fast = this.recovery = this.severe = 0 }
  setQuality(mode: QualityMode) {
    this.mode = mode
    this.level = mode === 'auto' ? 'high' : mode
    this.fps = this.rate
    this.resetSamples()
  }
  setRate(rate: RenderRate) { this.rate = rate; this.fps = rate; this.resetSamples() }
  observe(ms: number) {
    if (this.mode !== 'auto' || !Number.isFinite(ms) || ms <= 0) {this.severe=0;return}
    if(ms>1000){
      if(++this.severe>=3){const tier=tiers.indexOf(this.level);if(tier>0)this.level=tiers[tier-1];else if(this.rate===60)this.fps=30;this.resetSamples()}
      return
    }
    this.severe=0
    if (this.fps === 30 && this.rate === 60) {
      // Trial 60 again only after 20 seconds of sustained stable fallback.
      this.recovery = ms <= 38 ? this.recovery + 1 : 0
      if (this.recovery >= 600) { this.fps = 60; this.resetSamples() }
      return
    }
    const budget = this.fps === 30 ? 1000/30 : 1000/60
    this.frames++
    if (ms > budget * 1.25) this.slow++
    if (ms <= budget * 1.06) this.fast++
    if (this.frames < 90) return
    const tier = tiers.indexOf(this.level)
    if (this.slow >= 60) {
      if (tier > 0) this.level = tiers[tier - 1]
      else if (this.rate === 60) this.fps = 30
      this.resetSamples()
    } else if (this.frames >= 300) {
      if (tier < 2 && this.fast >= this.frames * .95) this.level = tiers[tier + 1]
      this.resetSamples()
    } else if (this.fast < this.frames * .7) this.resetSamples()
  }
}
export class RenderCadence {
  private elapsed = 0
  private phase = 0
  reset() { this.elapsed = this.phase = 0 }
  tick(dt: number, fps: RenderRate): number | null {
    if (!Number.isFinite(dt) || dt < 0) return null
    this.elapsed += dt
    this.phase += dt
    if (fps !== 'display') {
      const interval = 1/fps
      if (this.phase < interval - 1e-9) return null
      this.phase = Math.max(0, this.phase - Math.floor((this.phase + 1e-9)/interval)*interval)
    } else this.phase = 0
    const out = this.elapsed
    this.elapsed = 0
    return out
  }
}
export function pixelRatio(dpr: number, level: Quality, width: number, height: number) {
  const native = Number.isFinite(dpr) && dpr > 0 ? Math.min(1.5,dpr) : 1
  const scale = level === 'low' ? .65 : level === 'medium' ? .82 : 1
  return Math.min(native * scale, Math.sqrt(2560*1440/(Math.max(1,width)*Math.max(1,height))))
}
export function changedValue(cache: Map<string,string>, key: string, value: string, write: (value: string)=>void) {
  if (cache.get(key) === value) return false
  write(value); cache.set(key,value);return true
}
export class BoundedPool<T> {
  private idle: T[] = []
  private live = new Set<T>()
  private made = 0
  constructor(private readonly capacity: number, private readonly factory: ()=>T) {}
  take(): T | undefined {
    if (this.live.size >= this.capacity) return undefined
    const value = this.idle.length ? this.idle.pop()! : this.factory()
    if (!this.live.has(value)) { this.live.add(value); this.made = Math.max(this.made,this.live.size+this.idle.length) }
    return value
  }
  release(value: T) { if (this.live.delete(value)) this.idle.push(value) }
  get allocated() { return this.made }
  get active() { return this.live.size }
}

/** Rigid meshes can use conservative transformed cached AABBs; deforming skins need actual posed vertices. */
export function cameraBounds(root: T.Object3D, target: T.Box3, skinned: boolean) {
  if (skinned) root.updateMatrixWorld(true)
  return target.setFromObject(root, skinned)
}

type SkinEnvelope = { boxes: { joint: number; box: T.Box3 }[]; minSum: number; maxSum: number }
// Admitted rig geometry, bind matrices and inverse bind matrices are immutable
// during play. Weak ownership lets a retired costume and its envelope be freed.
const skinEnvelopes = new WeakMap<T.SkinnedMesh, SkinEnvelope | null>()
function affine(matrix: T.Matrix4) {
  const e=matrix.elements
  return e.every(Number.isFinite) && e[3]===0 && e[7]===0 && e[11]===0 && e[15]!==0
}
function buildSkinEnvelope(mesh: T.SkinnedMesh): SkinEnvelope | null {
  const geo = mesh.geometry
  // GLB admission forbids morph targets; unfamiliar geometry uses exact fallback.
  if (geo.morphAttributes.position?.length) return null
  const p = geo.getAttribute('position'), j = geo.getAttribute('skinIndex'), w = geo.getAttribute('skinWeight')
  const skeleton = mesh.skeleton
  if (!p || !j || !w || p.itemSize !== 3 || j.itemSize !== 4 || w.itemSize !== 4 ||
      p.count !== j.count || p.count !== w.count || !p.count ||
      skeleton.bones.length !== skeleton.boneInverses.length ||
      !affine(mesh.bindMatrix) || !skeleton.boneInverses.every(affine)) return null
  const boxes = new Map<number,T.Box3>()
  const position = new T.Vector3(), local = new T.Vector3(), joints = new T.Vector4(), weights = new T.Vector4()
  let minSum = Infinity, maxSum = 0
  for (let i = 0; i < p.count; i++) {
    position.fromBufferAttribute(p,i).applyMatrix4(mesh.bindMatrix)
    joints.set(j.getX(i),j.getY(i),j.getZ(i),j.getW(i))
    weights.set(w.getX(i),w.getY(i),w.getZ(i),w.getW(i))
    let sum = 0
    for (let k = 0; k < 4; k++) {
      const weight = weights.getComponent(k)
      if (!Number.isFinite(weight) || weight < 0) return null
      if (weight === 0) continue
      const joint = joints.getComponent(k)
      if (!Number.isInteger(joint) || joint < 0 || joint >= skeleton.bones.length) return null
      sum += weight
      local.copy(position).applyMatrix4(skeleton.boneInverses[joint])
      if (!Number.isFinite(local.x) || !Number.isFinite(local.y) || !Number.isFinite(local.z)) return null
      let box = boxes.get(joint)
      if (!box) { box = new T.Box3(); boxes.set(joint,box) }
      box.expandByPoint(local)
    }
    if (!(sum > 0) || !Number.isFinite(sum)) return null
    minSum = Math.min(minSum,sum); maxSum = Math.max(maxSum,sum)
  }
  return {boxes:[...boxes].map(([joint,box])=>({joint,box})),minSum,maxSum}
}
const envelopeBox = new T.Box3(), jointBox = new T.Box3(), fittedWorld = new T.Matrix4()
function expandSkinEnvelope(mesh: T.SkinnedMesh, target: T.Box3) {
  if (!skinEnvelopes.has(mesh)) skinEnvelopes.set(mesh,buildSkinEnvelope(mesh))
  const envelope = skinEnvelopes.get(mesh)
  if (!envelope || !affine(mesh.matrixWorld) || !affine(mesh.bindMatrixInverse)) return false
  envelopeBox.makeEmpty()
  for (const {joint,box} of envelope.boxes) {
    const world=mesh.skeleton.bones[joint].matrixWorld
    if (!affine(world)) return false
    envelopeBox.union(jointBox.copy(box).applyMatrix4(world))
  }
  // Each normalized, nonnegative weighted vertex is a convex combination
  // of points in the transformed joint boxes. Account for the precise stored
  // weight sum (including Float32 roundoff) before the final affine transform.
  for (const axis of ['x','y','z'] as const) {
    const lo = envelopeBox.min[axis], hi = envelopeBox.max[axis]
    envelopeBox.min[axis] = Math.min(lo*envelope.minSum,lo*envelope.maxSum,hi*envelope.minSum,hi*envelope.maxSum)
    envelopeBox.max[axis] = Math.max(lo*envelope.minSum,lo*envelope.maxSum,hi*envelope.minSum,hi*envelope.maxSum)
  }
  fittedWorld.multiplyMatrices(mesh.matrixWorld,mesh.bindMatrixInverse)
  envelopeBox.applyMatrix4(fittedWorld)
  const min=envelopeBox.min,max=envelopeBox.max
  if (![min.x,min.y,min.z,max.x,max.y,max.z].every(Number.isFinite)) return false
  // Cover floating-point rounding across equivalent affine evaluation orders.
  envelopeBox.expandByScalar(1e-9*Math.max(1,Math.abs(min.x),Math.abs(min.y),Math.abs(min.z),Math.abs(max.x),Math.abs(max.y),Math.abs(max.z)))
  target.union(envelopeBox)
  return true
}

/** Conservative posed camera enclosure in O(joints + mesh nodes) after one
 * bounded vertex pass per skinned costume. Exact per-vertex diagnostics stay
 * separate. All bone/world matrices must be current before either method.
 */
export function fittedCameraBounds(root: T.Object3D, target: T.Box3, skinned: boolean) {
  if (!skinned) return cameraBounds(root,target,false)
  root.updateMatrixWorld(true)
  target.makeEmpty()
  let supported = true
  root.traverse(object => {
    if (!supported) return
    if (!(object instanceof T.Mesh)) {
      if ('geometry' in object) supported = false
      return
    }
    if (object instanceof T.InstancedMesh || object.geometry.morphAttributes.position?.length) { supported = false; return }
    if (object instanceof T.SkinnedMesh) {
      supported = expandSkinEnvelope(object,target)
    } else {
      if (object.geometry.boundingBox === null) object.geometry.computeBoundingBox()
      if (object.geometry.boundingBox) target.union(jointBox.copy(object.geometry.boundingBox).applyMatrix4(object.matrixWorld))
    }
  })
  // Fail back to exact evaluation rather than underbound an unknown rig.
  return supported ? target : cameraBounds(root,target,true)
}
