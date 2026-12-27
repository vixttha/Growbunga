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
  resetSamples() { this.frames = this.slow = this.fast = this.recovery = 0 }
  setQuality(mode: QualityMode) {
    this.mode = mode
    this.level = mode === 'auto' ? 'high' : mode
    this.fps = this.rate
    this.resetSamples()
  }
  setRate(rate: RenderRate) { this.rate = rate; this.fps = rate; this.resetSamples() }
  observe(ms: number) {
    if (this.mode !== 'auto' || !Number.isFinite(ms) || ms <= 0 || ms > 1000) return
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
  return target.setFromObject(root, skinned)
}
