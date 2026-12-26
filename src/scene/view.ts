import * as T from 'three'
import { Arena, Fighter, Attack, Impact, distance } from '../game/arena.ts'
import { createMascot, Costume } from '../characters/mascot.ts'
import { createCity } from './city.ts'

const disk = new T.CircleGeometry(1, 48)
const ring = new T.RingGeometry(0.93, 1, 64)
const shadow = new T.MeshBasicMaterial({
  color: 0x140e31,
  transparent: true,
  opacity: 0.6,
  depthWrite: false,
})
const colors = [0xffec4f, 0xff275d, 0x46f9fc, 0xfff8e7]
const particles = colors.map((color) => new T.MeshBasicMaterial({ color }))
const shard = new T.OctahedronGeometry(1)
const arcCache = new Map<number, T.BufferGeometry>()
function reach(a: Attack) {
  if (!arcCache.has(a.arc))
    arcCache.set(a.arc, new T.RingGeometry(0.01, 1, 48, 1, Math.PI / 2 - a.arc, a.arc * 2))
  return arcCache.get(a.arc)!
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
  const arc = new T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>(
    disk,
    new T.MeshBasicMaterial({
      color: f.player ? 0xffe450 : 0xff154b,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
      side: T.DoubleSide,
    }),
  )
  arc.rotation.x = -Math.PI / 2
  arc.position.y = 0.024
  group.add(arc)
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
  return { group, arc, bar, hp, line, arrow }
}
export class View {
  scene = new T.Scene()
  renderer = new T.WebGLRenderer({
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: true,
  })
  camera = new T.PerspectiveCamera(47, 1, 0.05, 120)
  cursor = new T.Vector2(0, -0.4)
  ray = new T.Raycaster()
  plane = new T.Plane(new T.Vector3(0, 1, 0))
  actors = new Map<Fighter, { costume: Costume; mark: ReturnType<typeof marker> }>()
  effects: { mesh: T.Mesh; v: T.Vector3; age: number }[] = []
  custom?: () => Costume
  menuFighters: Fighter[] = []
  lastModel = -1
  shake = 0
  constructor() {
    this.renderer.setPixelRatio(Math.min(1.5, window.devicePixelRatio))
    document.body.prepend(this.renderer.domElement)
    createCity(this.scene)
    this.resize()
    addEventListener('resize', () => this.resize())
  }
  resize() {
    this.camera.aspect = innerWidth / innerHeight
    this.camera.updateProjectionMatrix()
    this.renderer.setSize(innerWidth, innerHeight)
  }
  aim(p: Fighter) {
    this.ray.setFromCamera(this.cursor, this.camera)
    const point = new T.Vector3()
    if (!this.ray.ray.intersectPlane(this.plane, point)) return Math.PI
    return Math.atan2(point.x - p.x, point.z - p.z)
  }
  show(fighters: Fighter[], t: number, menu = false) {
    for (const [f, { mark, costume }] of this.actors) {
      if (fighters.includes(f)) continue
      this.scene.remove(costume.root, mark.group)
      mark.group.traverse((o) => {
        if (o instanceof T.Mesh && o.material !== shadow) o.material.dispose()
      })
      mark.bar.children.forEach((o) => {
        if (o instanceof T.Mesh) o.geometry.dispose()
      })
      mark.arrow.geometry.dispose()
      this.actors.delete(f)
    }
    for (const f of fighters) {
      let actor = this.actors.get(f)
      if (!actor) {
        const costume = f.model === 3 && this.custom ? this.custom() : createMascot(f.model, f.player)
        const mark = marker(f)
        this.scene.add(costume.root, mark.group)
        actor = { costume, mark }
        this.actors.set(f, actor)
      }
      const { costume, mark } = actor
      costume.pose(f, t)
      mark.group.position.set(f.x, 0.015, f.z)
      mark.line.scale.setScalar(f.radius * 1.35)
      mark.group.visible = !menu
      const near = !f.player && distance(f, fighters[0]) < 3
      mark.arrow.visible = near
      mark.arrow.position.set(0, f.size + 0.55, 0)
      mark.bar.visible = !f.player && (f.hp < f.maxHP || f.boss)
      mark.bar.position.set(0, f.size + 0.35, 0)
      mark.bar.quaternion.copy(this.camera.quaternion)
      mark.hp.scale.x = f.hp / f.maxHP
      mark.hp.position.x = (mark.hp.scale.x - 1) / 2
      const a = f.attacks.find((a) => !a.landed)
      mark.arc.visible = !!a
      if (a) {
        mark.arc.geometry = reach(a)
        mark.arc.rotation.z = a.angle - Math.PI
        mark.arc.scale.setScalar(a.reach)
        mark.arc.material.opacity = 0.19 + (0.35 * a.elapsed) / a.windup
      }
      mark.line.material.color.setHex(f.flash > 0 ? 0xffffff : f.player ? 0x45fff1 : 0xff3572)
    }
  }
  menu(model: number, time: number, preview?: Fighter) {
    if (this.lastModel !== model && !preview) {
      this.menuFighters = [
        new Fighter(0, model, 0, 0),
        new Fighter(1, (model + 1) % 3, -1.67, -2.1),
        new Fighter(2, (model + 2) % 3, 1.58, -2.1),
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
    const dist =
      (preview ? 4.2 : 3.65) * Math.max(1, hero.size / 1.8) * Math.max(1, 1.5 / this.camera.aspect)
    const focus = hero.size * 0.54
    this.camera.position.set(0.16, focus + 0.32, dist)
    this.camera.lookAt(0, focus, 0)
    const aspect = this.camera.aspect
    const x = aspect < 0.92 ? 0 : preview ? 0.45 : Math.min(0.41, 0.18 + Math.max(0, aspect - 1.3) * 0.4)
    const y = aspect < 0.92 ? 0.35 : 0
    this.camera.setViewOffset(
      innerWidth,
      innerHeight,
      (-innerWidth * x) / 2,
      (innerHeight * y) / 2,
      innerWidth,
      innerHeight,
    )
    this.show(group, time, true)
    this.renderer.render(this.scene, this.camera)
  }
  burst(e: Impact) {
    this.shake = e.kills ? 0.19 : 0.055
    const n = e.kills ? 34 : 11
    for (let i = 0; i < n; i++) {
      const mesh = new T.Mesh(shard, particles[i % 4])
      mesh.position.set(e.target.x, 0.83, e.target.z)
      mesh.scale.set(0.12, 0.13, 0.22)
      const angle = i * 2.4
      const speed = 2 + Math.random() * 5
      const v = new T.Vector3(Math.sin(angle) * speed, Math.random() * 6, Math.cos(angle) * speed)
      mesh.rotation.set(0.4, angle, 1)
      this.effects.push({ mesh, v, age: 0 })
      this.scene.add(mesh)
    }
  }
  clear() {
    for (const e of this.effects) this.scene.remove(e.mesh)
    this.effects = []
    this.shake = 0
    this.lastModel = -1
  }
  play(g: Arena, dt: number) {
    const p = g.player
    this.shake = Math.max(0, this.shake - dt * 1.6)
    const lift = Math.max(0, p.size - 1.8)
    const high = 5.65 + lift * 1.18
    const back = 7.45 + lift * 0.57
    this.camera.clearViewOffset()
    this.camera.position.set(p.x + Math.sin(g.time * 120) * this.shake, high, p.z + back)
    this.camera.lookAt(p.x, p.size * 0.54, p.z - 1.48)
    this.camera.updateMatrixWorld()
    this.show(g.fighters, g.time)
    for (const e of this.effects) {
      e.age += dt
      e.v.y -= dt * 13
      e.mesh.position.addScaledVector(e.v, dt)
      e.mesh.scale.multiplyScalar(Math.max(0.01, 1 - dt * 2.4))
      if (e.age > 0.59) this.scene.remove(e.mesh)
    }
    this.effects = this.effects.filter((e) => e.age <= 0.59)
    this.renderer.render(this.scene, this.camera)
  }
}
