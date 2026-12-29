import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { Fighter, MAX_STAT_LEVEL, difference } from '../game/arena.ts'
import type { MotionSelection } from './motion-foundation.ts'
import type {MotionProfile} from './signature-sources.ts'

export interface Costume {
  root: T.Group
  pose(f: Fighter, time: number): void
  readonly motionProfile?:MotionProfile
  poseMotion?: (f: Fighter, selection: MotionSelection) => void
  dispose?: () => void
}

/**
 * Approximate standing silhouette height from independent leg/neck geometry plus accessories.
 * Camera framing uses actual posed mesh Box3; Height Race and HUD meter use nominal `f.size` (GB-08, MR-05).
 */
export function visualHeight(f: Fighter): number {
  const legLevel = Math.max(f.levels[2], f.levels[3])
  const neckLevel = f.levels[4]
  const accessory = f.model === 2 ? 0.27 : f.model === 3 ? 0.15 : f.model === 0 ? 0.04 : 0.03
  const geomHeight = 1.8 + legLevel * 0.21 + neckLevel * 0.21 + (f.boss ? 2.8 : 0)
  return Math.max(geomHeight, 1.8 + (f.boss ? 2.8 : 0)) + accessory
}

const upAxis = new T.Vector3(0, 1, 0)
const tmpDelta = new T.Vector3()
const tmpA = new T.Vector3()
const tmpB = new T.Vector3()
const tmpFoot = new T.Vector3()
const tmpTop = new T.Vector3()
const tmpAnkle = new T.Vector3()
const tmpKnee = new T.Vector3()
const tmpShoulder = new T.Vector3()
const tmpElbow = new T.Vector3()
const tmpGlove = new T.Vector3()

/**
 * Shared cartoon knockout transform applied to any fighter root (built-in or GLB fallback).
 * Distinct reactions for fists (mirrored spin/slide), feet (tumble), headbutt (collapse),
 * and stomp (squash/pop).
 */
export function applyKnockout(root: T.Group, f: Fighter) {
  const d = f.death
  if (!d) {
    root.rotation.set(0, f.facing, 0)
    root.scale.set(1, 1, 1)
    root.position.set(f.x, 0, f.z)
    return
  }
  const t = Math.min(1, d.age / Math.max(0.01, d.duration))
  const reducedMotion =
    typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  const motion = reducedMotion ? 0.42 : 1
  const ease = (1 - (1 - t) * (1 - t)) * motion
  const dirX = Math.sin(d.angle)
  const dirZ = Math.cos(d.angle)
  const fade = reducedMotion ? 1 : t > 0.72 ? Math.max(0.02, 1 - (t - 0.72) / 0.28) : 1
  const heavy = f.boss ? 0.65 : 1

  let offX = 0
  let offY = 0
  let offZ = 0
  let rotX = 0
  let rotY = f.facing
  let rotZ = 0
  let scaleX = fade
  let scaleY = fade
  let scaleZ = fade

  if (d.stomp) {
    // Cartoon squash + pop rebound
    const pop = Math.sin(t * Math.PI) * 0.22 * heavy * motion
    scaleY = Math.max(0.14, 1 - ease * 0.84) * fade
    scaleX = (1 + ease * 0.45 + pop) * fade
    scaleZ = (1 + ease * 0.45 + pop) * fade
    offY = Math.max(0, Math.sin(Math.min(1, t * 1.5) * Math.PI) * 0.18 * heavy * motion)
  } else if (d.part === 0 || d.part === 1) {
    // Fists: mirrored spin + knockback slide
    const side = d.part === 0 ? 1 : -1
    const slide = ease * (f.boss ? 0.9 : 2.1)
    offX = dirX * slide
    offZ = dirZ * slide
    offY = Math.sin(t * Math.PI) * 0.45 * heavy * motion
    rotY = f.facing + side * ease * Math.PI * 2.2
    rotZ = side * ease * (Math.PI * 0.48)
    rotX = -ease * 0.22
  } else if (d.part === 2 || d.part === 3) {
    // Feet: upward/backward tumble arc
    const side = d.part === 2 ? 1 : -1
    const slide = ease * (f.boss ? 1.1 : 2.5)
    offX = dirX * slide
    offZ = dirZ * slide
    offY = Math.sin(t * Math.PI) * (f.boss ? 0.75 : 1.35) * motion
    rotX = -ease * Math.PI * 1.45
    rotZ = side * ease * 0.65
  } else {
    // Neck / Headbutt: dramatic backward collapse flat onto ground
    const slide = ease * (f.boss ? 0.6 : 1.35)
    offX = dirX * slide
    offZ = dirZ * slide
    const fall = Math.min(1, ease * 1.18)
    rotX = -fall * (Math.PI * 0.5)
    offY = Math.sin(fall * Math.PI) * 0.28 * heavy * motion
  }

  root.position.set(d.startX + offX, offY, d.startZ + offZ)
  root.rotation.set(rotX, rotY, rotZ)
  root.scale.set(scaleX, scaleY, scaleZ)
}

const ball = new T.SphereGeometry(1, 18, 12)
const cylinder = new T.CylinderGeometry(1, 1, 1, 20)
const can = new T.CylinderGeometry(0.409, 0.33, 0.696, 24)
const cube = new T.BoxGeometry(1, 1, 1)
const round = new RoundedBoxGeometry(1, 1, 1, 2, 0.19)
const black = 0x160f29
const white = 0xfff8dc
const materials = new Map<number, T.Material>()
const outline = new T.MeshBasicMaterial({ color: black, side: T.BackSide })
function color(hex: number) {
  if (!materials.has(hex))
    materials.set(hex, new T.MeshStandardMaterial({ color: hex, roughness: 0.66, flatShading: false }))
  return materials.get(hex)!
}
function group(parent: T.Object3D, x = 0, y = 0, z = 0) {
  const obj = new T.Group()
  obj.position.set(x, y, z)
  parent.add(obj)
  return obj
}
function mesh(
  parent: T.Object3D,
  geo: T.BufferGeometry,
  hex: number,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  rim = 0,
) {
  const obj = new T.Mesh(geo, color(hex))
  obj.scale.set(w, h, d)
  obj.position.set(x, y, z)
  parent.add(obj)
  if (rim) {
    const edge = new T.Mesh(geo, outline)
    edge.scale.set(1 + rim / w, 1 + rim / h, 1 + rim / d)
    obj.add(edge)
  }
  return obj
}
function oval(
  parent: T.Object3D,
  hex: number,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  rim = 0,
) {
  return mesh(parent, ball, hex, x, y, z, w, h, d, rim)
}
function bar(parent: T.Object3D, hex: number, w: number, rim = 0) {
  return mesh(parent, cylinder, hex, 0, 0, 0, w, 1, w, rim)
}
function span(obj: T.Object3D, a: T.Vector3, b: T.Vector3) {
  tmpDelta.subVectors(b, a)
  const len = tmpDelta.length()
  obj.position.copy(a).lerp(b, 0.5)
  obj.scale.y = len
  if (len > 1e-5) obj.quaternion.setFromUnitVectors(upAxis, tmpDelta.multiplyScalar(1 / len))
}
function face(head: T.Group, z: number) {
  for (const s of [-1, 1]) {
    const eye = oval(head, white, s * 0.137, 0.02, z, 0.142, 0.173, 0.085, 0.012)
    eye.rotation.z = s * 0.17
    oval(head, black, s * 0.118, 0.015, z + 0.076, 0.067, 0.101, 0.026)
    oval(head, white, s * 0.118 - 0.013, 0.053, z + 0.101, 0.018, 0.023, 0.006)
    const brow = mesh(head, round, black, s * 0.145, 0.15, z + 0.063, 0.278, 0.058, 0.069)
    brow.rotation.z = s * 0.4
  }
  oval(head, black, 0, -0.188, z + 0.006, 0.178, 0.106, 0.051)
  oval(head, 0xff386b, 0, -0.235, z + 0.048, 0.092, 0.039, 0.015)
  mesh(head, round, white, 0, -0.146, z + 0.056, 0.19, 0.043, 0.022)
}

function mascot(head: T.Group, body: T.Group, model: number) {
  if (model === 0) {
    oval(body, 0xffb34d, 0, 0.21, -0.068, 0.416, 0.54, 0.34, 0.018)
    oval(head, 0xfda445, 0, -0.055, -0.06, 0.416, 0.43, 0.34, 0.018)
    oval(body, 0xc42a45, 0, 0.23, 0.175, 0.259, 0.5, 0.244, 0.012)
    oval(head, 0xe94038, 0, -0.04, 0.164, 0.285, 0.408, 0.245, 0.016)
    for (let i = 0; i < 12; i++) {
      const y = i * 0.052
      const a = 0.14 * Math.sin(i * 1.6)
      oval(body, 0xffe031, a, y, 0.419 - y * 0.07, 0.092, 0.055, 0.035)
    }
    for (const s of [-1, 1]) oval(head, 0xffcc74, s * 0.31, -0.065, 0.104, 0.104, 0.389, 0.21)
    face(head, 0.409)
    mesh(head, round, 0x07eec7, 0, 0.29, 0.197, 0.734, 0.105, 0.54, 0.014)
    mesh(head, round, 0x09bff9, 0, 0.286, 0.445, 0.625, 0.076, 0.351, 0.01)
    for (const s of [-1, 1]) mesh(head, cube, 0xfade32, s * 0.19, 0.295, 0.624, 0.12, 0.058, 0.012)
  } else if (model === 1) {
    oval(body, 0xffb445, 0, 0.086, 0, 0.49, 0.18, 0.446, 0.022)
    oval(body, 0x63273d, 0, 0.25, 0, 0.51, 0.152, 0.472, 0.018)
    mesh(body, round, 0xffdd14, 0, 0.36, 0, 0.82, 0.098, 0.83, 0.014).rotation.y = 0.79
    oval(body, 0xef3b50, 0, 0.42, 0, 0.466, 0.08, 0.428)
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6
      oval(body, 0x66ec3d, Math.sin(a) * 0.413, 0.48, Math.cos(a) * 0.398, 0.147, 0.066, 0.112)
    }
    oval(head, 0xffa32d, 0, -0.08, 0, 0.483, 0.437, 0.458, 0.02)
    for (let i = -2; i <= 2; i++)
      oval(head, white, i * 0.114, 0.265 - Math.abs(i) * 0.035, 0.255, 0.039, 0.019, 0.016).rotation.z =
        i * 0.49
    face(head, 0.43)
  } else if (model === 3) {
    // Original crocodile/typewriter: a frustrated writer finding his own voice.
    // Every decorative part stays attached to the existing torso/head pose contract.
    const ink = 0x233633, jade = 0x3b9363, moss = 0x236348, paper = 0xffe9b7
    const cabinet = mesh(body, round, ink, 0, 0.20, 0, 0.79, 0.49, 0.63, 0.018)
    cabinet.name = 'Clackodile_Typewriter'
    mesh(body, round, 0x64756a, 0, 0.37, 0.15, 0.75, 0.16, 0.55, 0.012).rotation.x = -0.25
    mesh(body, round, moss, 0, 0.48, -0.13, 0.48, 0.09, 0.46)
    for (let row = 0; row < 3; row++) for (let col = 0; col < 5; col++) {
      mesh(body, round, paper, (col - 2) * 0.127, 0.36 - row * 0.092, 0.445 + row * 0.006, 0.099, 0.072, 0.038, 0.004)
    }
    mesh(body, round, paper, 0, 0.062, 0.45, 0.38, 0.052, 0.045)
    mesh(body, cylinder, black, 0, 0.52, -0.22, 0.067, 0.72, 0.067).rotation.z = Math.PI / 2
    const sheet = mesh(body, cube, paper, 0, 0.63, -0.26, 0.43, 0.23, 0.025)
    sheet.name = 'Clackodile_Paper'
    sheet.rotation.x = -0.14
    for (let i=0;i<3;i++) mesh(body,cube,ink,-0.025,0.69-i*0.053,-0.241,0.29-i*0.04,0.012,0.006)
    const tail = oval(body, moss, 0, 0.14, -0.43, 0.135, 0.13, 0.37, 0.01)
    tail.name = 'Clackodile_Tail'
    tail.rotation.x = 0.32
    oval(body, jade, 0, 0.23, -0.68, 0.096, 0.095, 0.18, 0.008).rotation.x = 0.5
    oval(head, jade, 0, -0.035, -0.04, 0.407, 0.334, 0.34, 0.018)
    const muzzle = oval(head, jade, 0, -0.085, 0.34, 0.366, 0.176, 0.43, 0.014)
    muzzle.name = 'Clackodile_Muzzle'
    oval(head, 0xb5bd72, 0, -0.238, 0.32, 0.341, 0.102, 0.39, 0.012)
    mesh(head, round, ink, 0, -0.172, 0.44, 0.65, 0.046, 0.45)
    for (const side of [-1,1]) {
      for(let i=0;i<3;i++) {
        mesh(head, round, paper, side*(0.27-i*0.027), -0.166, 0.42+i*0.1, 0.066, 0.086, 0.055)
      }
      oval(head, moss, side*0.15, 0.015, 0.68, 0.062, 0.035, 0.053)
      oval(head, moss, side*0.217, 0.163, 0.157, 0.18, 0.18, 0.165, 0.012)
      oval(head, paper, side*0.205, 0.15, 0.27, 0.115, 0.127, 0.077)
      oval(head, ink, side*0.186, 0.141, 0.336, 0.045, 0.081, 0.025)
      mesh(head, round, moss, side*0.207, 0.251, 0.288, 0.248, 0.065, 0.08).rotation.z=side*0.33
    }
    for(let i=0;i<3;i++) oval(head,moss,0,0.27-i*0.037,-0.08-i*0.12,0.089,0.071,0.081)
  } else {
    const geo = can
    mesh(body, geo, 0x19bbf1, 0, 0.29, 0, 1, 1, 1, 0.016)
    bar(body, white, 0.37).scale.y = 0.095
    mesh(body, cylinder, 0xf95096, 0, 0.28, 0, 0.393, 0.191, 0.393)
    mesh(head, cylinder, 0x20d9fd, 0, -0.01, 0, 0.419, 0.63, 0.419, 0.016)
    mesh(head, cylinder, white, 0, 0.32, 0, 0.465, 0.068, 0.465, 0.012)
    mesh(head, cylinder, 0xff4771, 0.103, 0.449, 0, 0.049, 0.224, 0.049, 0.01).rotation.z = -0.3
    mesh(head, cylinder, white, 0.19, 0.563, 0, 0.05, 0.153, 0.05, 0.01).rotation.z = -1.24
    face(head, 0.412)
  }
}

export function createMascot(model: number, player: boolean): Costume {
  const root = new T.Group()
  const body = group(root)
  const head = group(root)
  const accent = player ? 0xffeb37 : 0xff3e89
  const skin = [0xffa053, 0xffc16a, 0x41daff, 0x3b9363][model]
  const glove = [0xff285f, 0x8264ff, 0xff7b21, 0x71533d][model]
  mascot(head, body, model)
  const neck = bar(root, skin, 0.18, 0.013)
  const limbs = [1, -1].map((s) => {
    const shoe = group(root)
    mesh(shoe, round, white, 0, 0.055, 0.048, 0.351, 0.106, 0.54, 0.015)
    mesh(shoe, round, glove, 0, 0.159, 0.04, 0.352, 0.18, 0.528, 0.014)
    mesh(shoe, round, accent, 0, 0.21, -0.044, 0.36, 0.084, 0.267, 0.012)
    mesh(shoe, round, white, 0, 0.241, 0.097, 0.24, 0.032, 0.043)
    const upper = bar(root, 0x292044, 0.115, 0.014)
    const lower = bar(root, skin, 0.092, 0.012)
    const knee = oval(root, 0x292044, 0, 0, 0, 0.122, 0.122, 0.122)
    const fist = group(root)
    oval(fist, glove, 0, 0, 0, 0.243, 0.238, 0.258, 0.018)
    oval(fist, glove, -s * 0.138, -0.08, 0.127, 0.134, 0.151, 0.132, 0.009)
    mesh(fist, round, white, 0, 0, -0.199, 0.349, 0.364, 0.151, 0.014)
    mesh(fist, round, accent, 0, 0, -0.248, 0.362, 0.372, 0.077)
    const bicep = oval(root, skin, 0, 0, 0, 0.151, 0.194, 0.151, 0.012)
    const forearm = bar(root, skin, 0.122, 0.014)
    const elbow = oval(root, skin, 0, 0, 0, 0.131, 0.131, 0.131)
    return { s, shoe, upper, lower, knee, fist, bicep, forearm, elbow }
  })
  return {
    root,
    pose(f, time) {
      // MR-05: torso, head, legs, arms, and neck are strictly independent physical parts.
      // Canonical progression height `f.size` (+21 cm per kill) is tracked separately for HUD/Height Race.
      const base = 1
      const legLevel = Math.max(f.levels[2], f.levels[3])
      const neckLevel = f.levels[4]
      const neckExtra = neckLevel * 0.125
      const legTilt = Math.max(-0.18, Math.min(0.18, (f.levels[2] - f.levels[3]) * 0.028))
      const bob =
        f.death
          ? 0
          : Math.sin(f.walk) * 0.026 * (f.moving ? 1 : 0) + 0.014 * Math.sin(time * 4 + f.id)
      // Hip height depends strictly on leg levels (never arm or neck kills).
      const hip = 0.514 + legLevel * 0.21 + (f.boss ? 1.4 : 0) + bob
      // Head height depends strictly on hip + fixed torso + neck level (never arm kills).
      const headY = hip + 0.906 + neckLevel * 0.21 + (f.boss ? 1.4 : 0)
      const attack = (part: number) => f.death ? undefined : f.attacks.find(a => a.part === part)
      const yaw = (part: number) => { const a = attack(part); return a ? difference(a.angle, f.facing) : 0 }
      const phase = (part: number) => {
        const a = attack(part)
        if (!a) return 0
        return a.landed
          ? Math.max(0, 1 - (a.elapsed - a.windup) / 0.23)
          : -0.33 * Math.sin((Math.PI * a.elapsed) / a.windup)
      }
      const nod = phase(4)
      body.scale.setScalar(base)
      body.position.set(0, hip, 0)
      body.rotation.z = (f.death ? 0 : 0.042 * Math.sin(time * 3 + f.id)) - legTilt * 0.45
      head.scale.setScalar(base)
      // D-F04: local limb motion is steered by its own captured world aim,
      // not by the latest attack that happens to turn the shared body root.
      const headYaw = yaw(4)
      const headX = nod * Math.sin(nod * 4) * neckExtra * 0.4
      const headZ = nod * (1.48 + neckExtra)
      head.position.set(
        headX * Math.cos(headYaw) + headZ * Math.sin(headYaw),
        headY - Math.max(0, nod) * (headY - 0.82),
        -headX * Math.sin(headYaw) + headZ * Math.cos(headYaw),
      )
      head.rotation.x = nod * 0.9
      head.rotation.y = headYaw * Math.min(1, Math.abs(nod))
      tmpA.set(0, hip + 0.41 * base, 0)
      span(neck, tmpA, head.position)
      for (const [i, l] of limbs.entries()) {
        const s = l.s
        const kick = phase(i + 2)
        const jab = phase(i)
        const swing = attack(i)
        const kickYaw = yaw(i + 2)
        const jabYaw = yaw(i)
        const leg = f.levels[i + 2]
        const arm = f.levels[i]
        const shoeScale = base + Math.min(0.7, leg * 0.032)
        const step = f.death || !f.moving ? 0 : Math.sin(f.walk + i * Math.PI)
        const lift = kick > 0 ? kick * 0.57 : -kick * 1.8
        const long = leg * 0.093
        // Offset by boot outline thickness (0.015 * shoeScale) so soles stay planted at y >= 0.
        const outlineClearance = 0.015 * shoeScale
        tmpFoot.set(
          s * 0.238 * base + Math.sin(kickYaw) * kick * (1.76 + long),
          Math.max(0, step * 0.09) + lift + outlineClearance,
          step * 0.15 + Math.cos(kickYaw) * kick * (1.76 + long),
        )
        l.shoe.position.copy(tmpFoot)
        l.shoe.rotation.x = -kick * 0.72
        l.shoe.rotation.y = kickYaw * Math.min(1, Math.abs(kick))
        l.shoe.scale.setScalar(shoeScale)
        // Unequal leg height offset at the hip socket keeps shorter leg visibly bent/distinct.
        tmpTop.set(s * 0.22 * base, hip + 0.09 + s * legTilt * 0.22 * base, 0)
        tmpAnkle.copy(tmpFoot).add(tmpB.set(0, 0.19 * shoeScale, 0))
        tmpKnee.copy(tmpTop).lerp(tmpAnkle, 0.5)
        tmpKnee.x += s * (0.052 + long * 0.32)
        tmpKnee.z += 0.129 + long * 0.35
        l.knee.position.copy(tmpKnee)
        span(l.upper, tmpTop, tmpKnee)
        span(l.lower, tmpKnee, tmpAnkle)
        tmpShoulder.set(s * 0.394 * base, hip + 0.44 * base, 0)
        // GB-07: keep fist strike extension aligned with MAX_STAT_LEVEL cap.
        const length = Math.min(MAX_STAT_LEVEL, arm) * 0.155
        tmpElbow.set(
          s * (0.585 * base + length * 0.29),
          hip + 0.28 * base - length * 0.27,
          0.114,
        )
        const fistScale = base + Math.min(0.9, arm * 0.037)
        tmpGlove.set(
          s * (0.58 * base + length * 0.42),
          Math.max(0.28 * fistScale, hip + 0.32 * base - length * 0.54),
          0.51 * base + length * 0.21,
        )
        if (jab !== 0) {
          const sweep = swing?.landed ? Math.min(1.6, Math.min(MAX_STAT_LEVEL, arm) * 0.14) * (1 - 2 * jab) : 0
          const dist = 1.93 + Math.min(3.4, length * 1.3)
          const strikeX = s * jab * (0.19 + Math.sin(sweep) * dist)
          const strikeZ = jab * Math.cos(sweep) * dist
          tmpGlove.x += strikeX * Math.cos(jabYaw) + strikeZ * Math.sin(jabYaw)
          tmpGlove.z += -strikeX * Math.sin(jabYaw) + strikeZ * Math.cos(jabYaw)
          tmpGlove.y += jab * (0.65 - tmpGlove.y)
          tmpElbow.lerp(tmpGlove, 0.54 * jab)
        }
        l.fist.position.copy(tmpGlove)
        l.fist.rotation.y = s * 0.24 + jabYaw * Math.min(1, Math.abs(jab))
        l.fist.scale.setScalar(fistScale)
        l.elbow.position.copy(tmpElbow)
        span(l.bicep, tmpShoulder, tmpElbow)
        l.bicep.scale.y *= 0.68
        span(l.forearm, tmpElbow, tmpGlove)
      }
      applyKnockout(root, f)
    },
  }
}
