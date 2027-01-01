import * as T from 'three'
import { type Arena, Fighter, roster, type Attack, type Impact, distance, clamp } from '../game/arena.ts'
import { createMascot, type Costume, visualHeight } from '../characters/mascot.ts'
import { MotionTimeline, emoteDuration, type MotionContext } from '../characters/motion-timeline.ts'
import { selectMotion } from '../characters/motion-foundation.ts'
import {isSignatureRole,isSignatureEmote,selectSignatureMotion} from '../characters/signature-sources.ts'
import { createCity } from './city.ts'
import { BoundedPool, cameraBounds, fittedCameraBounds, pixelRatio, type Quality } from './performance.ts'

const MAX_EFFECTS = 320
const MIN_ZOOM = 0.35
const MAX_ZOOM = 2.8

const disk = new T.CircleGeometry(1, 48)
const ring = new T.RingGeometry(0.93, 1, 64)
const shadow = new T.MeshBasicMaterial({
  color: 0x140e31,
  transparent: true,
  opacity: 0.6,
  depthWrite: false,
})
const defaultColors = [0xffec4f, 0xff275d, 0x46f9fc, 0xfff8e7]
// Character-specific knockout burst accents (Phase C):
// Frank: ketchup/mustard/bun, Bun Diesel: lettuce/patty/cheese/sesame, Fizz Kid: fizz cyan/pink/foam.
const characterColors: Record<number, number[]> = {
  0: [0xe94038, 0xffe031, 0xffb34d, 0xfff8dc],
  1: [0x66ec3d, 0x63273d, 0xffdd14, 0xfff8dc],
  2: [0x20d9fd, 0xff4771, 0xfff8dc, 0x63ffe2],
  3: [0x3b9363, 0xffe9b7, 0x233633, 0x71533d],
}
const materialCache = new Map<number, T.MeshBasicMaterial>()
function particleMat(hex: number) {
  let mat = materialCache.get(hex)
  if (!mat) {
    mat = new T.MeshBasicMaterial({ color: hex })
    materialCache.set(hex, mat)
  }
  return mat
}
const shard = new T.OctahedronGeometry(1)
const bubble = new T.SphereGeometry(0.65, 8, 6)
const arcCache = new Map<number, T.BufferGeometry>()
function reach(a: Attack) {
  if (!arcCache.has(a.arc))
    arcCache.set(a.arc, new T.RingGeometry(0.01, 1, 48, 1, Math.PI / 2 - a.arc, a.arc * 2))
  return arcCache.get(a.arc)!
}

const tmpPoint = new T.Vector3()
const tmpLook = new T.Vector3()
const tmpProj = new T.Vector3()

function createArcMesh(player: boolean) {
  const m = new T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>(
    disk,
    new T.MeshBasicMaterial({
      color: player ? 0xffe450 : 0xff154b,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
      side: T.DoubleSide,
    }),
  )
  m.rotation.x = -Math.PI / 2
  m.position.y = 0.024
  m.visible = false
  return m
}

function marker(f: Fighter) {
  const group = new T.Group()
  const shade = new T.Mesh(disk, shadow)
  shade.rotation.x = -Math.PI / 2
  shade.scale.set(1.04, 0.79, 1)
  group.add(shade)
  const line = new T.Mesh(ring, new T.MeshBasicMaterial({ color: f.player ? 0x8efffb : 0xff387c }))
  line.rotation.x = -Math.PI / 2
  line.position.y = 0.014
  group.add(line)
  const arcs = Array.from({ length: 5 }, () => createArcMesh(f.player))
  arcs.forEach((a) => group.add(a))
  const arrow = new T.Mesh(
    new T.ConeGeometry(0.13, 0.22, 4),
    new T.MeshBasicMaterial({ color: 0xff4d78, depthTest: false, depthWrite: false }),
  )
  arrow.rotation.z = Math.PI
  arrow.renderOrder = 10
  group.add(arrow)
  const bar = new T.Group()
  const back = new T.Mesh(new T.PlaneGeometry(1.1, 0.119), new T.MeshBasicMaterial({ color: 0x130c27 }))
  const hp = new T.Mesh(new T.PlaneGeometry(1, 0.066), new T.MeshBasicMaterial({ color: 0xff3772 }))
  hp.position.z = 0.008
  bar.add(back, hp)
  group.add(bar)
  return { group, arcs, bar, hp, line, arrow }
}

type Effect = { mesh: T.Mesh; v: T.Vector3; age: number; life: number; fizz: boolean }

export class View {
  scene = new T.Scene()
  renderer = new T.WebGLRenderer({
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: false,
  })
  camera = new T.PerspectiveCamera(47, 1, 0.05, 180)
  private aimCamera = new T.PerspectiveCamera(47, 1, 0.05, 180)
  private aimOrigin = new T.Vector2()
  private aimFocus = new T.Vector3()
  cursor = new T.Vector2(0, -0.4)
  ray = new T.Raycaster()
  plane = new T.Plane(new T.Vector3(0, 1, 0))
  actors = new Map<Fighter, { costume: Costume; mark: ReturnType<typeof marker>; skinned: boolean }>()
  effects: Effect[] = []
  private effectPool = new BoundedPool<Effect>(MAX_EFFECTS, () => ({
    mesh: new T.Mesh(shard, particleMat(defaultColors[0])), v: new T.Vector3(), age: 0, life: 0, fizz: false,
  }))
  private quality: Quality = 'high'
  private appliedDpr = 0
  private liveSet = new Set<Fighter>()
  private viewportWidth = 1
  private viewportHeight = 1
  private viewportInset = 0
  setQuality(quality: Quality) {
    if (this.quality === quality) return
    this.quality = quality
    this.resize()
  }
  setViewportInset(inset: number) { this.viewportInset = Math.max(0, inset); this.resize() }
  performanceState() {
    const { render, memory } = this.renderer.info
    return { calls: render.calls, triangles: render.triangles, geometries: memory.geometries, textures: memory.textures,
      particles: this.effectPool.active, particleObjects: this.effectPool.allocated, actors: this.actors.size,
      width: this.renderer.domElement.width, height: this.renderer.domElement.height, quality: this.quality, pixelRatio: this.appliedDpr }
  }
  private releaseEffect(effect: Effect) {
    this.scene.remove(effect.mesh)
    this.effectPool.release(effect)
  }
  custom?: (model: number) => Costume | undefined
  menuFighters: Fighter[] = []
  lastModel = -1
  shake = 0
  // Phase D camera state
  zoom = 1
  zoomTarget = 1
  overview = false
  private baseFogDensity = 0.019
  private fog?: T.FogExp2
  // Reuse camera-fit scratch objects instead of allocating Box3/Vector3 objects each frame.
  private readonly motionTimeline = new MotionTimeline()
  private signatureContext=false
  setSignatureContext(enabled:boolean){this.signatureContext=enabled}
  signatureContextEnabled(){return this.signatureContext}
  private galleryEmote?:{model:number;id:string;at:number;duration:number}
  private boundsScratch = new T.Box3()
  private boundsSizeScratch = new T.Vector3()
  private boundsCenterScratch = new T.Vector3()

  constructor() {
    document.body.prepend(this.renderer.domElement)
    createCity(this.scene)
    if (this.scene.fog instanceof T.FogExp2) {
      this.fog = this.scene.fog
      this.baseFogDensity = this.fog.density
    }
    this.resize()
    addEventListener('resize', () => this.resize())
  }
  resize() {
    const w = Math.max(1, innerWidth)
    const h = Math.max(1, innerHeight - this.viewportInset)
    this.viewportWidth = w
    this.viewportHeight = h
    const dpr = pixelRatio(window.devicePixelRatio, this.quality, w, h)
    if(this.appliedDpr !== dpr) { this.renderer.setPixelRatio(dpr); this.appliedDpr = dpr }
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    this.aimCamera.aspect = w / h
    this.aimCamera.updateProjectionMatrix()
    this.renderer.setSize(w, h)
  }
  zoomBy(factor: number) {
    this.zoomTarget = clamp(this.zoomTarget * factor, MIN_ZOOM, MAX_ZOOM)
  }
  resetCamera(snap = false) {
    this.zoomTarget = 1
    if (snap) this.zoom = 1
    this.overview = false
  }
  toggleOverview() {
    this.overview = !this.overview
    if (this.overview && this.zoomTarget < 1) this.zoomTarget = 1
    return this.overview
  }
  motionState(f: Fighter) {
    return this.actors.get(f)?.costume.poseMotion?this.motionTimeline.selection(f):undefined
  }
  emoteSupported(f?: Fighter) { return !!f&&!!this.actors.get(f)?.costume.poseMotion }
  frankSignatureSupported(f?:Fighter){return !!f&&this.actors.get(f)?.costume.motionProfile==='frank'}
  gallerySignatureSupported(model:number){const f=this.menuFighters[0];return f?.model===model&&this.frankSignatureSupported(f)}
  galleryEmoteSupported(model:number) { const f=this.menuFighters[0];return f?.model===model&&this.emoteSupported(f) }
  galleryEmoteRole(model:number,time:number){const m=this.galleryEmote;return m?.model===model&&!this.reducedMotion()&&this.galleryEmoteSupported(model)&&time>=m.at&&time-m.at<m.duration?m.id:undefined}
  requestGalleryEmote(model:number,id:string,time:number){
    if(!this.galleryEmoteSupported(model)||this.reducedMotion()||!Object.hasOwn(emoteDuration,id)||(isSignatureRole(id)&&(!isSignatureEmote(id)||!this.gallerySignatureSupported(model)))||!Number.isFinite(time))return false
    this.galleryEmote={model,id,at:time,duration:emoteDuration[id]};return true
  }
  private context(g:Arena,emoteAllowed=true):MotionContext {
    return {mode:g.mode,result:g.result,wave:g.wave,session:g.session.kind,combatCt:g.combatCt,practiceTarget:g.session.kind==='practice'?g.enemies[0]?.id:undefined,combo:g.combos.snapshot(g.combatCt,g.player.kills),playerReady:g.playerReady,emoteAllowed:emoteAllowed&&!this.reducedMotion(),presentationAllowed:!this.reducedMotion(),signatureContext:this.signatureContext&&!this.reducedMotion(),profileFor:f=>this.actors.get(f)?.costume.motionProfile}
  }
  requestGameEmote(g:Arena,id:string,allowed:boolean){
    return this.emoteSupported(g.player)&&this.motionTimeline.requestEmote(g.player,id,this.context(g,allowed))
  }
  requestRetryGesture(g:Arena){return this.emoteSupported(g.player)&&this.motionTimeline.requestRetryGesture(g.player,this.context(g))}
  cancelEmotes(){this.galleryEmote=undefined;this.motionTimeline.cancelEmote()}
  cameraState() {
    return {
      zoom: this.zoom,
      zoomTarget: this.zoomTarget,
      overview: this.overview,
      near: this.camera.near,
      far: this.camera.far,
      position: this.camera.position.toArray(),
    }
  }
  projectPoint(x: number, y: number, z: number) {
    this.camera.updateMatrixWorld()
    tmpProj.set(x, y, z).project(this.camera)
    return { x: tmpProj.x, y: tmpProj.y, z: tmpProj.z }
  }
  aim(_p: Fighter) {
    this.aimCamera.updateMatrixWorld()
    this.ray.setFromCamera(this.cursor, this.aimCamera)
    if (!this.ray.ray.intersectPlane(this.plane, tmpPoint)) return Math.PI
    // Interpret the pointer relative to the player in the same camera snapshot.
    // A skipped render cannot inject additional movement into input direction.
    return Math.atan2(tmpPoint.x - this.aimOrigin.x, tmpPoint.z - this.aimOrigin.y)
  }
  private disposeActor(actor: { costume: Costume; mark: ReturnType<typeof marker> }) {
    const { costume, mark } = actor
    this.scene.remove(costume.root, mark.group)
    costume.dispose?.()
    mark.group.traverse((o) => {
      if (o instanceof T.Mesh && o.material !== shadow) {
        const mats = Array.isArray(o.material) ? o.material : [o.material]
        mats.forEach((m) => m.dispose())
      }
    })
    mark.bar.children.forEach((o) => {
      if (o instanceof T.Mesh) o.geometry.dispose()
    })
    mark.arrow.geometry.dispose()
  }
  private ensureActor(f: Fighter) {
    let actor = this.actors.get(f)
    if (!actor) {
      const costume = this.custom?.(f.model) ?? createMascot(f.model, f.player)
      const mark = marker(f)
      this.scene.add(costume.root, mark.group)
      let skinned = false
      costume.root.traverse(o => { if (o instanceof T.SkinnedMesh) skinned = true })
      actor = { costume, mark, skinned }
      this.actors.set(f, actor)
    }
    return actor
  }
  show(fighters: Fighter[], t: number, menu = false, posedPlayer?: Fighter, previewReady = false) {
    const liveSet = this.liveSet
    liveSet.clear()
    for (const f of fighters) liveSet.add(f)
    for (const [f, actor] of this.actors) {
      if (liveSet.has(f)) continue
      this.disposeActor(actor)
      this.actors.delete(f)
    }
    const hero = fighters[0]
    for (const f of fighters) {
      const { costume, mark } = this.ensureActor(f)
      // The fixed-step camera has already posed the player. Do not repeat the
      // same work or let rendering mutate the logical aim snapshot.
      if(costume.poseMotion){
        const m=menu&&hero===f&&!this.reducedMotion()&&this.galleryEmote?.model===f.model?this.galleryEmote:undefined
        const gallery=m&&t-m.at>=0&&t-m.at<m.duration?{id:m.id,phase:(t-m.at)/m.duration}:undefined
        const selection=menu?(gallery??selectSignatureMotion(selectMotion({facing:f.facing,walk:f.walk,moving:f.moving,time:t,ready:previewReady,lobby:!previewReady&&!(this.signatureContext&&costume.motionProfile==='frank'),attacks:f.attacks,death:f.death}),costume.motionProfile,this.signatureContext&&!this.reducedMotion())):this.motionTimeline.selection(f)
        if(selection)costume.poseMotion(f,selection)
        else if(f!==posedPlayer)costume.pose(f,t)
      }else if (f !== posedPlayer) costume.pose(f, t)
      const isDead = !!f.death
      const vH = visualHeight(f)
      mark.group.position.set(f.x, 0.015, f.z)
      mark.line.scale.setScalar(f.radius * 1.35)
      mark.group.visible = !menu && !isDead
      const near = !isDead && !f.player && hero && distance(f, hero) < 3.5 + hero.radius
      mark.arrow.visible = near
      mark.arrow.position.set(0, vH + 0.55, 0)
      mark.bar.visible = !isDead && !f.player && (f.hp < f.maxHP || f.boss)
      mark.bar.position.set(0, vH + 0.35, 0)
      mark.bar.quaternion.copy(this.camera.quaternion)
      const hpRatio = Math.max(0, f.hp / Math.max(1, f.maxHP))
      mark.hp.scale.x = hpRatio
      mark.hp.position.x = (hpRatio - 1) / 2
      // GB-13: render every active windup attack matching exact reach/arc.
      let pendingIndex = 0
      for (let i = 0; i < mark.arcs.length; i++) {
        const arc = mark.arcs[i]
        while (pendingIndex < f.attacks.length && f.attacks[pendingIndex].landed) pendingIndex++
        const a = isDead ? undefined : f.attacks[pendingIndex++]
        arc.visible = !!a
        if (a) {
          arc.geometry = reach(a)
          arc.rotation.z = a.angle - Math.PI
          arc.scale.setScalar(a.reach)
          arc.material.opacity = 0.19 + (0.35 * a.elapsed) / a.windup
        }
      }
      mark.line.material.color.setHex(f.flash > 0 ? 0xffffff : f.player ? 0x45fff1 : 0xff3572)
    }
  }
  menu(model: number, time: number, preview?: Fighter) {
    if (this.lastModel !== model && !preview) {
      this.menuFighters = [
        new Fighter(0, model, 0, 0),
        new Fighter(1, (model + 1) % roster.length, -1.67, -2.1),
        new Fighter(2, (model + 2) % roster.length, 1.58, -2.1),
      ]
      this.lastModel = model
    }
    const group = preview ? [preview] : this.menuFighters
    const hero = group[0]
    if (!preview) hero.facing = -0.29 + Math.sin(time * 1.45) * 0.09
    if (!preview) {
      group[1].facing = 0.62
      group[2].facing = -0.47
    }
    const vH = visualHeight(hero)
    const dist =
      (preview ? 4.2 : 3.65) * Math.max(1, vH / 1.8) * Math.max(1, 1.5 / this.camera.aspect)
    const focus = vH * 0.52
    this.camera.near = 0.05
    this.camera.far = Math.max(180, dist * 4)
    this.camera.updateProjectionMatrix()
    this.camera.position.set(0.16, focus + 0.32, dist)
    this.camera.lookAt(0, focus, 0)
    if (this.fog) this.fog.density = this.baseFogDensity
    const aspect = this.camera.aspect
    const x = aspect < 0.92 ? 0 : preview ? 0.45 : Math.min(0.41, 0.18 + Math.max(0, aspect - 1.3) * 0.4)
    const y = aspect < 0.92 ? 0.35 : 0
    this.camera.setViewOffset(
      this.viewportWidth,
      this.viewportHeight,
      (-this.viewportWidth * x) / 2,
      (this.viewportHeight * y) / 2,
      this.viewportWidth,
      this.viewportHeight,
    )
    this.show(group, time, true,undefined,!!preview)
    this.renderer.render(this.scene, this.camera)
  }
  burst(e: Impact) {
    this.motionTimeline.observeImpact(e)
    const reduced = this.reducedMotion()
    if (e.firstInSwing) {
      const shake = e.swingKills > 0 ? (e.target.boss ? 0.32 : 0.19) : 0.055
      this.shake = Math.max(this.shake, reduced ? shake * 0.12 : shake)
    }
    const palette = e.killed
      ? (characterColors[e.target.model] ?? defaultColors)
      : defaultColors
    const normalCount = e.killed ? (e.target.boss ? 48 : 26) : 9
    const n = reduced ? (e.killed ? (e.target.boss ? 8 : 5) : 2) : Math.max(2, Math.round(normalCount * (this.quality === 'low' ? .45 : this.quality === 'medium' ? .75 : 1)))
    const motionScale = reduced ? 0.35 : 1
    const isFizz = e.killed && e.target.model === 2
    const originY = Math.min(2.4, Math.max(0.6, e.target.size * 0.45))
    for (let i = 0; i < n; i++) {
      // GB-19: cap active particles so endurance runs stay bounded.
      if (this.effects.length >= MAX_EFFECTS) {
        const old = this.effects.shift()
        if (old) this.releaseEffect(old)
      }
      const effect = this.effectPool.take()
      if (!effect) break
      const mesh = effect.mesh
      mesh.geometry = isFizz ? bubble : shard
      mesh.material = particleMat(palette[i % palette.length])
      mesh.position.set(e.target.x, originY, e.target.z)
      const s = e.killed ? (e.target.boss ? 0.22 : 0.13) : 0.11
      mesh.scale.set(s, s * 1.1, s * (isFizz ? 1 : 1.7))
      const angle = i * 2.4 + Math.random() * 0.4
      const speed = ((e.killed ? 2.6 : 1.8) + Math.random() * (e.target.boss ? 7 : 5)) * motionScale
      const upSpeed =
        (isFizz ? 3.5 + Math.random() * 6 : Math.random() * (e.killed ? 6.5 : 4.5)) * motionScale
      effect.v.set(Math.sin(angle) * speed, upSpeed, Math.cos(angle) * speed)
      mesh.rotation.set(0.4, angle, 1)
      const life = (e.killed ? (e.target.boss ? 0.72 : 0.56) : 0.42) * (reduced ? 0.65 : 1)
      effect.age = 0; effect.life = life; effect.fizz = isFizz
      this.effects.push(effect)
      this.scene.add(mesh)
    }
  }
  clear() {
    this.cancelEmotes()
    this.motionTimeline.clear()
    for (const e of this.effects) this.releaseEffect(e)
    this.effects.length = 0
    this.liveSet.clear()
    this.shake = 0
    this.lastModel = -1
    for (const actor of this.actors.values()) this.disposeActor(actor)
    this.actors.clear()
  }
  private reducedMotion() {
    return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  }
  private posedBounds(p: Fighter, precise = true): T.Box3 | null {
    const actor = this.actors.get(p)
    if (!actor) return null
    const box = precise
      ? cameraBounds(actor.costume.root, this.boundsScratch, true)
      : fittedCameraBounds(actor.costume.root, this.boundsScratch, actor.skinned)
    return box.isEmpty() ? null : box
  }
  private measureHeight(p: Fighter, bounds = this.posedBounds(p)): number {
    if (!bounds) return visualHeight(p)
    const posedHeight = bounds.max.y - Math.min(0, bounds.min.y)
    return Number.isFinite(posedHeight) && posedHeight > 0.2
      ? Math.max(visualHeight(p), posedHeight)
      : visualHeight(p)
  }
  projectFighterBounds(p: Fighter) {
    const box = this.posedBounds(p)
    if (!box) return null
    this.camera.updateMatrixWorld()
    const centerX = (box.min.x + box.max.x) * 0.5
    const centerZ = (box.min.z + box.max.z) * 0.5
    const head = tmpProj.set(centerX, box.max.y, centerZ).project(this.camera).clone()
    const feet = tmpProj.set(centerX, Math.max(0, box.min.y), centerZ).project(this.camera).clone()
    const cornersNdc: { x: number; y: number; z: number }[] = []
    for (const x of [box.min.x, box.max.x]) {
      for (const y of [box.min.y, box.max.y]) {
        for (const z of [box.min.z, box.max.z]) {
          const point = tmpProj.set(x, y, z).project(this.camera)
          cornersNdc.push({ x: point.x, y: point.y, z: point.z })
        }
      }
    }
    return {
      min: box.min.toArray(),
      max: box.max.toArray(),
      minY: box.min.y,
      maxY: box.max.y,
      headNdc: { x: head.x, y: head.y, z: head.z },
      feetNdc: { x: feet.x, y: feet.y, z: feet.z },
      cornersNdc,
    }
  }
  activeIndicatorInfo(f: Fighter) {
    const actor = this.actors.get(f)
    if (!actor) return []
    return actor.mark.arcs
      .filter((a) => a.visible)
      .map((a) => ({ reach: a.scale.x, rotZ: a.rotation.z }))
  }
  private fitCamera(p: Fighter) {
    const bounds = this.posedBounds(p, false)
    const vH = this.measureHeight(p, bounds)
    const fovRad = T.MathUtils.degToRad(this.aimCamera.fov)
    const tanHalfV = Math.tan(fovRad / 2)
    const tanHalfH = tanHalfV * Math.max(0.4, this.aimCamera.aspect)
    const pitch = this.overview ? 0.94 : 0.52
    const padV = this.overview ? 1.38 : 1.28
    const halfH = vH * 0.5 * padV
    const focusY = vH * (this.overview ? 0.36 : 0.47)
    const leadZ = this.overview ? 0.4 : 1.1
    const size = bounds ? bounds.getSize(this.boundsSizeScratch) : this.boundsSizeScratch.set(0, 0, 0)
    const center = bounds
      ? bounds.getCenter(this.boundsCenterScratch)
      : this.boundsCenterScratch.set(p.x, 0, p.z)
    const focusX = center.x
    const focusZ = center.z
    const combatHalfW = Math.max(
      this.overview ? 15 : 4.5,
      vH * (this.overview ? 0.65 : 0.48),
      size.x * 0.7,
      size.z * 0.7,
    )
    const distV = halfH / tanHalfV + halfH * Math.cos(pitch) * 0.55
    const distH = combatHalfW / tanHalfH
    let dist = Math.max(8.2, distV, distH) * this.zoom
    const setCamera = (distance: number) => {
      const high = focusY + Math.sin(pitch) * distance
      const back = Math.cos(pitch) * distance
      this.aimCamera.near = Math.max(0.05, Math.min(2.5, distance * 0.012))
      this.aimCamera.far = Math.max(200, distance + vH * 2.5 + size.length() + 100)
      this.aimCamera.updateProjectionMatrix()
      this.aimCamera.clearViewOffset()
      this.aimCamera.position.set(focusX, high, focusZ + back)
      tmpLook.set(focusX, focusY, focusZ - leadZ)
      this.aimCamera.lookAt(tmpLook)
      this.aimCamera.updateMatrixWorld()
    }
    setCamera(dist)
    if (bounds && this.zoom >= 0.99) {
      for (let attempt = 0; attempt < 3; attempt++) {
        let scale = 1
        for (const x of [bounds.min.x, bounds.max.x]) {
          for (const y of [bounds.min.y, bounds.max.y]) {
            for (const z of [bounds.min.z, bounds.max.z]) {
              tmpProj.set(x, y, z).project(this.aimCamera)
              if (!Number.isFinite(tmpProj.x) || !Number.isFinite(tmpProj.y)) {
                scale = Math.max(scale, 1.5)
                continue
              }
              scale = Math.max(scale, Math.abs(tmpProj.x) / 0.82, Math.abs(tmpProj.y) / 0.82)
            }
          }
        }
        if (scale <= 1.001) break
        dist *= scale * 1.025
        setCamera(dist)
      }
    }
    // Both origin and projection come from the same fixed-step pose.
    this.aimOrigin.set(p.x, p.z)
    this.aimFocus.set(focusX, focusY, focusZ - leadZ)
    this.aimCamera.updateMatrixWorld()
    if (this.fog) {
      this.fog.density = this.baseFogDensity * Math.min(1, 35 / Math.max(35, dist))
    }
  }
  /** Advance only the player pose and unshaken camera on the simulation clock.
   *  Render cadence, GPU load, effects and wall-clock shake cannot change aim.
   *  Zero-time refresh handles layout changes without moving the zoom clock.
   */
  updateCombatCamera(g: Arena, dt: number, emoteAllowed=true) {
    this.ensureActor(g.player)
    this.motionTimeline.update(g.visualFighters,dt,g.result==='win'?g.player:undefined,this.context(g,emoteAllowed))
    const rate = this.zoomTarget > this.zoom ? 12 : 7
    if (dt > 0) {
      this.zoom += (this.zoomTarget - this.zoom) * (1 - Math.exp(-dt * rate))
      if (Math.abs(this.zoomTarget - this.zoom) < 0.002) this.zoom = this.zoomTarget
    }
    this.ensureActor(g.player).costume.pose(g.player, g.time)
    this.fitCamera(g.player)
  }
  private presentCamera(p: Fighter) {
    this.camera.copy(this.aimCamera)
    const shakeScale = this.reducedMotion() ? 0.12 : 1
    const shakeOffset = Math.sin(p.walk * 7 + performance.now() * 0.08) * this.shake * shakeScale
    if (shakeOffset !== 0) {
      this.camera.position.x += shakeOffset
      this.camera.lookAt(this.aimFocus)
    }
    this.camera.updateMatrixWorld()
  }
  play(g: Arena, dt: number) {
    this.ensureActor(g.player)
    if(!this.motionTimeline.selection(g.player))this.motionTimeline.update(g.visualFighters,0,g.result==='win'?g.player:undefined,this.context(g,false))
    this.shake = Math.max(0, this.shake - dt * 1.6)
    this.show(g.visualFighters, g.time, false, g.player)
    this.presentCamera(g.player)
    for (const { mark } of this.actors.values()) {
      if (mark.bar.visible) mark.bar.quaternion.copy(this.camera.quaternion)
    }
    let kept = 0
    for (const e of this.effects) {
      e.age += dt
      e.v.y += e.fizz ? dt * 1.5 : -dt * 13
      e.mesh.position.addScaledVector(e.v, dt)
      e.mesh.scale.multiplyScalar(Math.max(0.01, 1 - dt * (e.fizz ? 1.4 : 2.3)))
      if (e.age > e.life) this.releaseEffect(e)
      else this.effects[kept++] = e
    }
    this.effects.length = kept
    this.renderer.render(this.scene, this.camera)
  }
}
