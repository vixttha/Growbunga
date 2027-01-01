import { roster } from '../game/arena.ts'
import { decodeFighter, estimateGlb } from './import.ts'
import { GLB_LIMITS } from './glb-policy.ts'
import type { Costume } from './mascot.ts'

type Template = Awaited<ReturnType<typeof decodeFighter>>
type Estimate = ReturnType<typeof estimateGlb>
type Source = {
  id: number; data: ArrayBuffer; estimate: Estimate; template?: Template
  loading: boolean; retired?: boolean; drafts: number; instances: number; touched: number
}
export type Character = Readonly<{ model: number; name: string; source: number; mapping: readonly number[]; revision: number }>
export type Draft = {
  readonly names: readonly string[]
  validate(mapping: number[]): string | null
  create(mapping: number[]): Costume
  release(): void
}
type Limits = { characters: number; sources: number; sourceBytes: number; resourceBytes: number }
export const ASSET_LIMITS: Readonly<Limits> = Object.freeze({
  characters: 4, sources: 8, sourceBytes: 128 * 1024 * 1024, resourceBytes: 256 * 1024 * 1024,
})
const cancelled = () => new Error('Character request superseded.')
const REQUEST_DEADLINE_MS = 60_000
const stalled = () => new Error('An import is still finishing. Retry shortly or reload; reload clears custom fighters.')
export function equalBytes(a: ArrayBuffer, b: ArrayBuffer) {
  if (a.byteLength !== b.byteLength) return false
  // Exact comparison: compare aligned words, then all remaining bytes.
  // No lossy fingerprint, security or cache-identity policy change.
  const words = Math.floor(a.byteLength / 4)
  const x = new Uint32Array(a,0,words), y = new Uint32Array(b,0,words)
  for (let i=0;i<words;i++) if (x[i]!==y[i]) return false
  const tailA = new Uint8Array(a,words*4), tailB = new Uint8Array(b,words*4)
  for (let i=0;i<tailA.length;i++) if(tailA[i]!==tailB[i])return false
  return true
}

/** Single session owner. No storage, networking, or file-name-based identity. */
export class AssetManager {
  private sources = new Map<number, Source>()
  private characters = new Map<number, Character>()
  private drafts = new Map<Draft, Source>()
  private nextSource = 1
  private nextModel = roster.length as number
  private clock = 0
  private selected = 0
  private reads = 0
  private readReserved = 0
  private decoding = false
  private stalledRequests = 0
  private queued?: () => void
  private instanceBytes = 0
  private hits = 0
  private misses = 0
  private failures = 0
  private evictions = 0
  private disposedTemplates = 0

  constructor(
    private readonly limits: Readonly<Limits> = ASSET_LIMITS,
    private readonly decode: (data: ArrayBuffer) => Promise<Template> = decodeFighter,
    private readonly estimate: (data: ArrayBuffer) => Estimate = estimateGlb,
  ) {}
  models() { return [...roster.map((_name, i) => i), ...this.characters.keys()] }
  name(model: number) { return roster[model] ?? this.characters.get(model)?.name ?? 'Imported fighter' }
  get(model: number) { return this.characters.get(model) }
  get selectedModel() { return this.selected }
  private sourceBytes() { return [...this.sources.values()].reduce((n, s) => n + s.data.byteLength, 0) }
  private resourceBytes() {
    return this.instanceBytes + [...this.sources.values()].reduce((n, s) =>
      n + (s.template || s.loading ? s.estimate.templateBytes : 0) + (this.hasInstanceReserve(s) ? s.estimate.instanceBytes : 0), 0)
  }
  private hasInstanceReserve(s: Source) {
    return s.instances === 0 && (s.drafts > 0 || this.characters.get(this.selected)?.source === s.id)
  }
  private registered(s: Source) { return [...this.characters.values()].some(c => c.source === s.id) }
  private protected(s: Source) {
    return s.loading || s.drafts > 0 || s.instances > 0 || this.characters.get(this.selected)?.source === s.id
  }
  private candidates() {
    return [...this.sources.values()].filter(s => !this.protected(s)).sort((a, b) => a.touched - b.touched || a.id - b.id)
  }
  private touch(s: Source) { s.touched = ++this.clock }
  private evict(s: Source) {
    if (s.template) {
      s.template.dispose()
      s.template = undefined
      this.evictions++
      this.disposedTemplates++
    }
  }
  private retireIfOrphan(s: Source) {
    if (!this.registered(s)) s.retired = true
    this.collect(s)
  }
  private collect(s: Source) {
    if (s.retired && !this.registered(s) && !this.protected(s)) {
      this.evict(s)
      this.sources.delete(s.id)
    }
  }
  private reserveSource(bytes: number) {
    for (const s of this.candidates()) {
      if (this.sourceBytes() + this.readReserved + bytes <= this.limits.sourceBytes) break
      if (!this.registered(s)) { this.evict(s); this.sources.delete(s.id) }
    }
    if (this.sourceBytes() + this.readReserved + bytes > this.limits.sourceBytes)
      throw new Error('Character source budget exceeded. Remove an unused fighter.')
  }
  private reserveResources(bytes: number, exclude?: Source) {
    for (const s of this.candidates()) {
      if (this.resourceBytes() + bytes <= this.limits.resourceBytes) break
      if (s !== exclude) this.evict(s)
    }
    if (this.resourceBytes() + bytes > this.limits.resourceBytes)
      throw new Error('Character resource budget exceeded. Remove an unused fighter.')
  }
  // A caller deadline is not a native cancellation. The underlying operation
  // retains its read/decoder/source reservations until actual settlement.
  // Its effective current predicate prevents late publication.
  private async deadline<V>(
    current: () => boolean,
    operation: (active: () => boolean, expired: () => boolean) => Promise<V>,
  ): Promise<V> {
    let expired = false
    let timer: ReturnType<typeof setTimeout> | undefined
    const pending = operation(() => !expired && current(), () => expired)
    const timeout = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(() => {
        expired = true
        this.stalledRequests++
        reject(new Error('Import timed out. Retry shortly or reload; reload clears custom fighters.'))
      }, REQUEST_DEADLINE_MS)
    })
    try { return await Promise.race([pending, timeout]) }
    finally {
      if (timer !== undefined) clearTimeout(timer)
      if (expired) {
        // Observe both outcomes, including a late native rejection, without
        // making any capacity available before the underlying finally runs.
        void pending.then(() => { this.stalledRequests-- }, () => { this.stalledRequests-- })
      }
    }
  }
  private async serial<V>(fn: () => Promise<V>): Promise<V> {
    if (this.decoding) {
      if (this.stalledRequests) throw stalled()
      if (this.queued) throw new Error('Character import queue is full.')
      await new Promise<void>(resolve => { this.queued = resolve })
    } else this.decoding = true
    try { return await fn() }
    finally {
      const next = this.queued
      this.queued = undefined
      if (next) next()
      else this.decoding = false
    }
  }
  private async resident(s: Source) {
    this.touch(s)
    if (s.template) { this.hits++; return s.template }
    this.misses++
    this.reserveResources(s.estimate.templateBytes, s)
    s.loading = true
    try {
      s.template = await this.decode(s.data)
      return s.template
    } finally { s.loading = false }
  }
  async prepare(file: File, current: () => boolean = () => true): Promise<Draft> {
    return this.deadline(current, (active, expired) => this.prepareRequest(file, active, expired))
  }
  private async prepareRequest(file: File, current: () => boolean, expired: () => boolean): Promise<Draft> {
    if (!Number.isSafeInteger(file.size) || file.size <= 0 || file.size > GLB_LIMITS.fileBytes)
      throw new Error('Choose a GLB smaller than 32 MB.')
    // Two bounded reads let a newer request pass a stalled obsolete File read;
    // only one decoder and one queued decoder are ever permitted.
    if (this.reads >= 2 || this.drafts.size >= 2) {
      if (this.stalledRequests) throw stalled()
      throw new Error('Character import queue is full.')
    }
    this.reserveSource(file.size)
    this.reads++
    this.readReserved += file.size
    let reserved = true
    try {
      const data = await file.arrayBuffer()
      if (data.byteLength !== file.size) throw new Error('GLB file size changed during read.')
      if (!current()) throw cancelled()
      return await this.serial(async () => {
        if (!current()) throw cancelled()
        let s = [...this.sources.values()].find(x => equalBytes(x.data, data))
        if (!s) {
          for (const candidate of this.candidates()) {
            if (this.sources.size < this.limits.sources) break
            if (!this.registered(candidate)) { this.evict(candidate); this.sources.delete(candidate.id) }
          }
          if (this.sources.size >= this.limits.sources) throw new Error('Character asset cache is full.')
          const estimate = this.estimate(data)
          if (estimate.templateBytes > this.limits.resourceBytes) throw new Error('Character resource budget exceeded.')
          s = { id: this.nextSource++, data, estimate, loading: false, drafts: 0, instances: 0, touched: ++this.clock }
          this.sources.set(s.id, s)
          this.readReserved -= file.size
          reserved = false
        }
        // Pin while decoding, including a stale result until it has settled.
        s.drafts++
        try {
          this.reserveResources(0, s)
          const template = await this.resident(s)
          if (!current()) throw cancelled()
          if (this.drafts.size >= 2) throw new Error('Character preview queue is full.')
          const source = s
          let open = true
          const draft: Draft = {
            names: Object.freeze([...template.names]),
            validate: mapping => open ? template.validate(mapping) : 'Import closed.',
            create: mapping => {
              if (!open) throw cancelled()
              return this.instance(source, mapping)
            },
            release: () => {
              if (!open) return
              open = false
              this.drafts.delete(draft)
              source.drafts--
              this.touch(source)
              this.collect(source)
            },
          }
          this.drafts.set(draft, source)
          return draft
        } catch (error) {
          s.drafts--
          this.collect(s)
          // Failed decoder must not retain invalid source. A stale successful load
          // stays bounded in the cache and can serve the next identical request.
          if ((!s.template || expired()) && !this.registered(s) && !this.protected(s)) {
            this.evict(s)
            this.sources.delete(s.id)
          }
          throw error
        }
      })
    } catch (error) { this.failures++; throw error }
    finally {
      if (reserved) this.readReserved -= file.size
      this.reads--
    }
  }
  commit(draft: Draft, mapping: number[], name: string, replace?: number) {
    const source = this.drafts.get(draft)
    if (!source?.template) throw new Error('Import closed.')
    const problem = draft.validate(mapping)
    if (problem) throw new Error(problem)
    if (replace !== undefined && !this.characters.has(replace)) throw new Error('Choose an existing imported fighter.')
    if (replace === undefined) {
      const duplicate = [...this.characters.values()].find(c => c.source === source.id && c.mapping.every((x, i) => x === mapping[i]))
      if (duplicate) { draft.release(); this.selected = duplicate.model; return duplicate }
      if (this.characters.size >= this.limits.characters) throw new Error('Custom roster full. Replace or remove a fighter.')
    }
    const old = replace === undefined ? undefined : this.characters.get(replace)
    const model = replace ?? this.nextModel++
    const character = Object.freeze({
      model, name: name.trim().slice(0, 128) || 'Imported fighter', source: source.id,
      mapping: Object.freeze([...mapping]), revision: (this.characters.get(model)?.revision ?? 0) + 1,
    })
    this.characters.set(model, character)
    source.retired = false
    this.selected = model
    if (old && old.source !== source.id) this.retireIfOrphan(this.sources.get(old.source)!)
    draft.release()
    return character
  }
  async select(model: number, current: () => boolean = () => true) {
    return this.deadline(current, active => this.selectRequest(model, active))
  }
  private async selectRequest(model: number, current: () => boolean) {
    if (model >= 0 && model < roster.length) {
      if (!current()) throw cancelled()
      this.selected = model
      return
    }
    const c = this.characters.get(model)
    if (!c) throw new Error('Unknown fighter.')
    const s = this.sources.get(c.source)!
    // Pin the target while loading and reserve one instance before publication.
    s.drafts++
    try {
      this.reserveResources(0, s)
      if (!s.template) await this.serial(async () => {
        if (!current() || this.characters.get(model) !== c) throw cancelled()
        await this.resident(s)
      })
      if (!current() || this.characters.get(model) !== c || !s.template) throw cancelled()
      this.touch(s)
      this.selected = model
    } finally { s.drafts--; this.collect(s) }
  }
  private instance(s: Source, mapping: readonly number[]): Costume {
    if (!s.template) throw new Error('Character not loaded.')
    this.reserveResources(this.hasInstanceReserve(s) ? 0 : s.estimate.instanceBytes, s)
    this.instanceBytes += s.estimate.instanceBytes
    s.instances++
    this.touch(s)
    let costume: Costume
    try { costume = s.template.create([...mapping]) }
    catch (error) { this.instanceBytes -= s.estimate.instanceBytes; s.instances--; throw error }
    let active = true
    return {
      root: costume.root,
      pose: (f, time) => { if (active) costume.pose(f, time) },
      motionProfile: costume.motionProfile,
      poseMotion: costume.poseMotion ? (f, selection) => { if (active) costume.poseMotion?.(f, selection) } : undefined,
      dispose: () => {
        if (!active) return
        active = false
        try { costume.dispose?.() }
        finally { s.instances--; this.instanceBytes -= s.estimate.instanceBytes; this.touch(s); this.collect(s) }
      },
    }
  }
  create(model: number): Costume | undefined {
    const c = this.characters.get(model)
    return c ? this.instance(this.sources.get(c.source)!, c.mapping) : undefined
  }
  remove(model: number) {
    const c = this.characters.get(model)
    if (!c || !this.characters.delete(model)) return false
    if (this.selected === model) this.selected = 0
    this.retireIfOrphan(this.sources.get(c.source)!)
    return true
  }
  purgeIdle() {
    for (const s of this.candidates()) {
      this.evict(s)
      if (!this.registered(s)) this.sources.delete(s.id)
    }
  }
  snapshot() {
    return {
      registered: this.characters.size, sources: this.sources.size,
      resident: [...this.sources.values()].filter(s => s.template).length,
      instances: [...this.sources.values()].reduce((n, s) => n + s.instances, 0),
      drafts: this.drafts.size, sourceBytes: this.sourceBytes(), reservedSourceBytes: this.readReserved,
      resourceBytes: this.resourceBytes(), instanceBytes: this.instanceBytes, reads: this.reads,
      decoding: this.decoding, queued: Boolean(this.queued), stalledRequests: this.stalledRequests, hits: this.hits, misses: this.misses,
      failures: this.failures, evictions: this.evictions, disposedTemplates: this.disposedTemplates,
    }
  }
}
