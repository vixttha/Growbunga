export const moves = ['Left fist', 'Right fist', 'Left foot', 'Right foot', 'Neck'] as const
export const roster = ['Frank the Tank', 'Bun Diesel', 'Fizz Kid'] as const
export const modes = ['Survival', 'Boss Fight', 'Height Race'] as const
export type Mode = (typeof modes)[number]
export const roof = 6
export const boundary = 14
export const height = (kills: number) => (180 + kills * 21) / 100
export const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n))
export const distance = (a: Fighter, b: Fighter) => Math.hypot(a.x - b.x, a.z - b.z)
export const heading = (a: Fighter, b: Fighter) => Math.atan2(b.x - a.x, b.z - a.z)
export const difference = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b))

export function moveStats(part: number, level: number, boss = false) {
  const foot = part === 2 || part === 3
  const neck = part === 4
  const growth = Math.min(12, level)
  const stomp = foot && level >= 4
  return {
    windup: (foot ? 0.23 : neck ? 0.26 : 0.13) + growth * 0.035 + (boss ? 0.22 : 0),
    reach: (foot ? 2.6 : neck ? 2.25 : 2.85) + growth * 0.28 + (boss ? 1.8 : 0),
    arc: stomp ? Math.PI : Math.min(1.75, (neck ? 0.83 : 0.64) + growth * 0.11),
    damage: (foot ? 34 : neck ? 42 : 25) + growth * 5,
    stomp,
  }
}

export type Attack = ReturnType<typeof moveStats> & {
  part: number
  angle: number
  elapsed: number
  landed: boolean
}
export class Fighter {
  kills = 0
  levels = [0, 0, 0, 0, 0]
  attacks: Attack[] = []
  cooldown = [0, 0, 0, 0, 0]
  hp: number
  facing = Math.PI
  flash = 0
  stun = 0
  wait = 0
  walk = 0
  moving = false

  constructor(
    public id: number,
    public model: number,
    public x: number,
    public z: number,
    public maxHP = 100,
    public boss = false,
  ) {
    this.hp = maxHP
  }
  get size() {
    return height(this.kills) + (this.boss ? 2.8 : 0)
  }
  get player() {
    return this.id === 0
  }
  get radius() {
    return Math.min(1.2, 0.39 + this.size * 0.065)
  }
  get alive() {
    return this.hp > 0
  }
}

export type Impact = { attacker: Fighter; target: Fighter; part: number; kills: number; stomp: boolean }
export class Arena {
  player: Fighter
  enemies: Fighter[] = []
  time = 0
  wave = 0
  result: 'win' | 'loss' | null = null
  nextWave = 0
  nextId = 1
  bossDefeated = false
  constructor(
    public mode: Mode,
    model: number,
    public impact: (event: Impact) => void = () => {},
  ) {
    this.player = new Fighter(0, model, 0, 3)
    this.spawn()
  }
  get fighters() {
    return [this.player, ...this.enemies]
  }
  spawn() {
    this.wave++
    const boss = this.mode === 'Boss Fight' && this.wave === 4
    const count = boss ? 1 : Math.min(9, 4 + this.wave)
    for (let i = 0; i < count; i++) {
      const angle = (i * Math.PI * 2) / count + (this.wave - 1) * 0.8
      const radius = this.wave === 1 && i === 0 ? 2.4 : 6 + (i % 3)
      const x = clamp(this.player.x + Math.sin(angle) * radius, -12, 12)
      const z = clamp(this.player.z - Math.cos(angle) * radius, -12, 12)
      const hp = boss
        ? 410
        : 42 +
          Math.min(65, (this.wave - 1) * 5) +
          (this.mode === 'Survival' ? Math.min(185, Math.max(0, this.wave - 5) * 11) : 0)
      const e = new Fighter(this.nextId++, boss ? 1 : (i + this.wave) % 3, x, z, hp, boss)
      e.wait = 1 + i * 0.12
      this.enemies.push(e)
    }
    if (this.wave > 1)
      this.player.hp = Math.min(100, this.player.hp + (this.mode === 'Survival' ? 8 : 16))
  }
  canHit(a: Fighter, b: Fighter) {
    return a !== b && b.alive && (a.player || b.player || this.mode === 'Survival')
  }
  strike(f: Fighter, part: number, angle: number) {
    if (!f.alive || this.result || f.cooldown[part] > 0 || f.stun > 0) return
    const stats = moveStats(part, f.levels[part], f.boss)
    if (f.player) {
      let best = 0.48
      for (const e of this.enemies) {
        const d = distance(f, e)
        const delta = Math.abs(difference(angle, heading(f, e)))
        if (d < 2.45 && delta < best) {
          best = delta
          angle = heading(f, e)
        }
      }
    }
    f.attacks.push({ ...stats, angle, part, elapsed: 0, landed: false })
    f.cooldown[part] = stats.windup + (part < 2 ? 0.23 : 0.38)
    f.facing = angle
  }
  private land(f: Fighter, attack: Attack) {
    let kills = 0
    let target: Fighter | undefined
    for (const other of this.fighters) {
      if (!this.canHit(f, other)) continue
      const d = distance(f, other)
      if (d > attack.reach + other.radius) continue
      if (d > 1.05 && Math.abs(difference(heading(f, other), attack.angle)) > attack.arc) continue
      const damage = f.player
        ? attack.damage
        : Math.min(18, (f.boss ? 15 : 7) + f.kills + Math.floor(this.wave / 3))
      other.hp = Math.max(0, other.hp - damage)
      other.flash = 0.14
      if (!other.player && !other.boss && !other.attacks.length) {
        other.stun = 0.13
        other.x += Math.sin(attack.angle) * 0.26
        other.z += Math.cos(attack.angle) * 0.26
      }
      if (!other.alive) {
        kills++
        if (other.boss) this.bossDefeated = true
      }
      target = other
    }
    f.kills += kills
    f.levels[attack.part] += kills
    if (target) this.impact({ attacker: f, target, part: attack.part, kills, stomp: attack.stomp })
  }
  private move(f: Fighter, x: number, z: number, speed: number, dt: number) {
    const length = Math.hypot(x, z)
    f.moving = length > 0
    if (!length) return
    const step = (dt * speed) / length
    f.x += x * step
    f.z += z * step
    f.walk += dt * speed * 2.4
  }
  private ai(e: Fighter, dt: number) {
    e.moving = false
    if (e.stun > 0 || e.attacks.length) return
    let target = this.player
    if (this.mode === 'Survival' && e.id % 3 !== 0) {
      for (const rival of this.enemies) {
        if (rival !== e && rival.alive && distance(e, rival) < distance(e, target) * 0.85) target = rival
      }
    }
    const d = distance(e, target)
    e.facing = heading(e, target)
    const part = (e.id + this.wave + e.kills) % 5
    const range = e.boss ? 3.8 : 1.7 + Math.min(2, e.levels[part] * 0.22)
    if (d > range) {
      const speed = e.boss ? 2.85 : 1.42 + Math.min(2.75, this.wave * 0.18)
      this.move(e, target.x - e.x, target.z - e.z, speed, dt)
    } else if (e.wait <= 0) {
      this.strike(e, part, e.facing)
      e.wait = e.boss ? 1.09 : Math.max(0.89, 1.65 - this.wave * 0.05)
    }
  }
  step(dt: number, x = 0, z = 0, aim = Math.PI, clockStep = dt) {
    if (this.result) return
    this.time += clockStep
    const p = this.player
    if (!p.attacks.length) p.facing = aim
    this.move(p, x, z, 5.45, dt)
    const active = this.fighters
    const impacts: [Fighter, Attack][] = []
    for (const f of active) {
      f.wait -= dt
      f.flash = Math.max(0, f.flash - dt)
      f.stun = Math.max(0, f.stun - dt)
      f.cooldown = f.cooldown.map((t) => Math.max(0, t - dt))
      if (!f.player) this.ai(f, dt)
      for (const a of f.attacks) {
        a.elapsed += dt
        if (!a.landed && a.elapsed >= a.windup) {
          a.landed = true
          impacts.push([f, a])
        }
      }
      f.attacks = f.attacks.filter((a) => a.elapsed < a.windup + 0.23)
    }
    for (let i = 0; i < active.length; i++) {
      const a = active[i]
      for (const b of active.slice(i + 1)) {
        const d = distance(a, b)
        const overlap = a.radius + b.radius - d
        if (overlap <= 0) continue
        const dx = d ? (a.x - b.x) / d : 1
        const dz = d ? (a.z - b.z) / d : 0
        const share = a.player ? 0.15 : 0.5
        a.x += dx * overlap * share
        a.z += dz * overlap * share
        b.x -= dx * overlap * (1 - share)
        b.z -= dz * overlap * (1 - share)
      }
    }
    for (const f of active) {
      f.x = clamp(f.x, -boundary, boundary)
      f.z = clamp(f.z, -boundary, boundary)
    }
    for (const [f, a] of impacts) this.land(f, a)
    this.enemies = this.enemies.filter((e) => e.alive)
    if (this.bossDefeated || (this.mode === 'Height Race' && p.size > roof)) this.result = 'win'
    else if (!p.alive) this.result = 'loss'
    else if (!this.enemies.length) {
      this.nextWave += dt
      if (this.nextWave >= 0.85) {
        this.nextWave = 0
        this.spawn()
      }
    }
  }
}
