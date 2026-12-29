import { ComboState, finaleBonus, type Ability } from './combos.ts'
import { CombatCommands, CT_PER_SECOND, TICK_CT, validLimb, windupCt, recoveryCt, type Command } from './combat.ts'
export const moves = ['Left fist', 'Right fist', 'Left foot', 'Right foot', 'Neck'] as const
export const roster = ['Frank the Tank', 'Bun Diesel', 'Fizz Kid', 'Clackodile'] as const
export const modes = ['Survival', 'Boss Fight', 'Height Race'] as const
export type Mode = (typeof modes)[number]
export const roof = 6
export const boundary = 14
export const height = (kills: number) => (180 + kills * 21) / 100
export const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n))
export const distance = (a: Fighter, b: Fighter) => Math.hypot(a.x - b.x, a.z - b.z)
export const heading = (a: Fighter, b: Fighter) => Math.atan2(b.x - a.x, b.z - a.z)
export const difference = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b))

export const MAX_STAT_LEVEL = 12

export function moveStats(part: number, level: number, boss = false) {
  const foot = part === 2 || part === 3
  const neck = part === 4
  // Intentional balance cap (GB-07): combat stats stop scaling at MAX_STAT_LEVEL
  // while visible height continues to grow by exactly +21 cm per kill.
  const growth = Math.min(MAX_STAT_LEVEL, level)
  const stomp = foot && level >= 4
  return {
    windup: (foot ? 0.23 : neck ? 0.26 : 0.13) + growth * 0.035 + (boss ? 0.22 : 0),
    reach: (foot ? 2.6 : neck ? 2.25 : 2.85) + growth * 0.28 + (boss ? 1.8 : 0),
    arc: stomp ? Math.PI : Math.min(1.75, (neck ? 0.83 : 0.64) + growth * 0.11),
    damage: (foot ? 24 : neck ? 28 : 21) + growth * 2.5,
    stomp,
  }
}

export type DeathInfo = {
  part: number
  angle: number
  stomp: boolean
  age: number
  duration: number
  startX: number
  startZ: number
}

export type Attack = ReturnType<typeof moveStats> & {
  part: number
  angle: number
  elapsed: number
  landed: boolean
  id?: number
  startCt?: number
  impactCt?: number
  deliberate?: boolean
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
  death: DeathInfo | null = null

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
    // D-F02: only leg growth widens the logical ground footprint.
    const stanceHeight = height(this.levels[2] + this.levels[3]) + (this.boss ? 2.8 : 0)
    return Math.min(1.2, 0.39 + stanceHeight * 0.065)
  }
  get alive() {
    return this.hp > 0
  }
}

/** Distance a body can travel along a unit vector without leaving the arena. */
function roomAlong(f: Fighter, x: number, z: number) {
  return Math.max(0, Math.min(
    x > 0 ? (boundary - f.x) / x : x < 0 ? (-boundary - f.x) / x : Infinity,
    z > 0 ? (boundary - f.z) / z : z < 0 ? (-boundary - f.z) / z : Infinity,
  ))
}

export type FighterSnapshot = Readonly<{id:number;model:number;x:number;z:number;facing:number;hp:number;maxHP:number;boss:boolean;player:boolean;kills:number;size:number;levels:readonly number[]}>
function snapshot(f:Fighter):FighterSnapshot{return Object.freeze({id:f.id,model:f.model,x:f.x,z:f.z,facing:f.facing,hp:f.hp,maxHP:f.maxHP,boss:f.boss,player:f.player,kills:f.kills,size:f.size,levels:Object.freeze([...f.levels])})}
export type Impact = Readonly<{
  attacker: FighterSnapshot
  target: FighterSnapshot
  part: number
  kills: number
  killed: boolean
  stomp: boolean
  angle: number
  hitCount: number
  swingKills: number
  firstInSwing: boolean
}>
export class Arena {
  player: Fighter
  enemies: Fighter[] = []
  corpses: Fighter[] = []
  time = 0
  wave = 0
  result: 'win' | 'loss' | null = null
  nextWave = 0
  nextId = 1
  bossDefeated = false
  private readonly commands = new CombatCommands()
  readonly combos = new ComboState()
  private playerAttack?: Attack
  private readyCt = 0
  private lastHitCt?: number
  private nextAttackId = 1
  private busy = false
  private stepRemainder = 0
  private receipts: Impact[] = []
  combatTick = 0
  faulted = false
  presentationFailures = 0
  get combatCt(){return this.combatTick*TICK_CT}
  get hasPlayerWork(){return !!this.playerAttack||this.commands.hasPending}
  get playerReady(){return !this.hasPlayerWork&&this.combatCt>=this.readyCt&&this.canQueue}
  get canQueue(){return !this.busy&&!this.result&&!this.faulted&&this.player.alive}
  queueAttack(part:number,angle:number){
    return this.canQueue&&validLimb(part)&&Number.isSafeInteger(this.player.levels[part])&&this.player.levels[part]>=0&&this.commands.add(part,angle,this.combatCt)
  }
  cancelInput(){this.commands.clear();this.combos.clearChain();this.lastHitCt=undefined;if(this.playerAttack)this.playerAttack.deliberate=false}
  constructor(
    public mode: Mode,
    model: number,
    public impact: (event: Impact) => void = () => {},
    readonly session: Readonly<{kind:'live'|'practice'|'preview';drill?:'duel'|'relay';trialKills?:number}> = {kind:'live'},
  ) {
    this.player = new Fighter(0, model, 0, 3)
    if(session.kind==='live')this.spawn()
    else if(session.kind==='practice'){
      this.wave=1;this.player.z=0
      if(session.trialKills&&[3,6,10].includes(session.trialKills)){this.player.kills=session.trialKills;for(let i=0;i<session.trialKills;i++)this.player.levels[i%5]++;this.combos.seedPractice(31)}
      this.practiceTarget()
    }
  }
  get fighters() {
    return [this.player, ...this.enemies]
  }
  get visualFighters() {
    const list: Fighter[] = [this.player, ...this.enemies, ...this.corpses]
    return list
  }
  private clampFighter(f: Fighter) {
    f.x = clamp(f.x, -boundary, boundary)
    f.z = clamp(f.z, -boundary, boundary)
  }
  stepVisuals(dt: number) {
    if (this.player.death) {
      this.player.death.age = Math.min(this.player.death.duration, this.player.death.age + dt)
    }
    for (const c of this.corpses) {
      if (c.death) c.death.age += dt
    }
    this.corpses = this.corpses.filter((c) => c.death && c.death.age < c.death.duration)
  }
  private practiceTarget(){
    const e=new Fighter(this.nextId++,0,this.player.x,this.player.z+1.5,this.session.drill==='relay'?1:1000)
    e.wait=100000;e.stun=100000;this.clampFighter(e);this.enemies=[e]
  }
  spawn() {
    if(this.session.kind!=='live')return
    this.wave++
    this.combos.clearChain()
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
      const e = new Fighter(this.nextId++, boss ? 1 : (i + this.wave) % roster.length, x, z, hp, boss)
      e.wait = 1 + i * 0.12
      this.enemies.push(e)
    }
    if (this.wave > 1)
      this.player.hp = Math.min(100, this.player.hp + (this.mode === 'Survival' ? 8 : 16))
  }
  canHit(a: Fighter, b: Fighter) {
    return a !== b && a.alive && b.alive && (a.player || b.player || this.mode === 'Survival')
  }
  strike(f: Fighter, part: number, angle: number) {
    if(f===this.player){this.queueAttack(part,angle);return}
    if(this.busy)return
    this.armNpc(f,part,angle)
  }
  private armNpc(f: Fighter, part: number, angle: number) {
    // D-F03: reject malformed commands before indexing state or changing facing.
    if (!Number.isInteger(part) || part < 0 || part >= moves.length || !Number.isFinite(angle) ||
      (f !== this.player && !this.enemies.includes(f)) || !f.alive || this.result ||
      !Number.isInteger(f.levels[part]) || f.levels[part] < 0 ||
      !Number.isFinite(f.cooldown[part]) || f.cooldown[part] > 0 || f.stun > 0) return
    angle = Math.atan2(Math.sin(angle), Math.cos(angle))
    const stats = moveStats(part, f.levels[part], f.boss)
    f.attacks.push({ ...stats, angle, part, elapsed: 0, landed: false, id:this.nextAttackId++ })
    f.cooldown[part] = stats.windup + (part < 2 ? 0.23 : 0.38)
    f.facing = angle
  }
  private armPlayer(command:Command){
    const f=this.player, part=command.part
    if(!f.alive||f.stun>0||!Number.isSafeInteger(f.levels[part])||f.levels[part]<0)return
    let angle=command.aim
      const requested = angle
      let best: { error: number; distance: number; id: number; angle: number } | undefined
      for (const e of this.enemies) {
        if (!e.alive) continue
        const d = distance(f, e), candidate = heading(f, e)
        const error = Math.abs(difference(requested, candidate))
        if (!(d < 2.45 && error < .48)) continue
        if (!best || error < best.error || (error === best.error && (d < best.distance || (d === best.distance && e.id < best.id))))
          best = {error, distance:d, id:e.id, angle:candidate}
      }
      angle = best?.angle ?? requested
    const stats=moveStats(part,f.levels[part]), startCt=this.combatCt
    const wind=windupCt(part,f.levels[part]), impactCt=startCt+wind
    this.readyCt=startCt+Math.ceil(wind/TICK_CT)*TICK_CT+recoveryCt(part)
    this.playerAttack={...stats,windup:wind/CT_PER_SECOND,part,angle,elapsed:0,landed:false,id:this.nextAttackId++,startCt,impactCt,deliberate:command.deliberate}
    f.facing=angle
  }
  private projectAttack(){
    const a=this.playerAttack, left=Math.max(0,this.readyCt-this.combatCt)/CT_PER_SECOND
    this.player.attacks=a?[{...a}]:[]
    this.player.cooldown=this.player.levels.map(()=>left)
  }
  private hitCandidates(f: Fighter,attack:Attack){
    return this.fighters.filter(other=>{
      if(!this.canHit(f,other))return false
      const d=distance(f,other)
      return d<=attack.reach&&(attack.stomp||(d>1e-9&&Math.abs(difference(heading(f,other),attack.angle))<=attack.arc))
    }).sort((a,b)=>a.id-b.id)
  }
  private land(f: Fighter, attack: Attack,candidates=this.hitCandidates(f,attack)) {
    if (!f.alive || !this.fighters.includes(f)) return
    candidates=candidates.filter(target=>this.fighters.includes(target)&&this.canHit(f,target))
    let primary:Fighter|undefined
    let plan:ReturnType<ComboState['prepare']>
    let applied:Ability|undefined
    const actual=f.player&&attack.id!==undefined&&attack.startCt!==undefined
    const damage=f.player?(actual?this.combos.damage(attack.part,f.levels[attack.part]):Math.round(attack.damage)):Math.min(18,(f.boss?15:7)+f.kills+Math.floor(this.wave/3))
    if(actual&&candidates.length){
      const start=attack.startCt!,preferred=this.combos.preferred(start,this.wave)
      primary=candidates.find(e=>e.id===preferred)??[...candidates].sort((a,b)=>distance(f,a)-distance(f,b)||a.id-b.id)[0]
      plan=this.combos.prepare({id:attack.id!,part:attack.part,start,impact:this.combatCt,target:primary.id,wave:this.wave,deliberate:attack.deliberate===true},f.kills)
      if(!plan)return // duplicate or stale attack transaction must never score twice
    }else if(actual){this.combos.miss(attack.id!);this.lastHitCt=undefined}
    const victims: { target: Fighter; killed: boolean }[] = []
    for (const other of candidates) {
      if(!this.canHit(f,other))continue
      let total=damage
      if(other===primary&&plan?.effect==='BIG_FINALE'){
        const bonus=finaleBonus(damage);if(bonus>0){total+=bonus;applied='BIG_FINALE'}
      }
      other.hp = Math.max(0, other.hp - total)
      other.flash = 0.14
      if (!other.player && !other.boss && !other.attacks.length) {
        other.stun = 0.13
        other.x += Math.sin(attack.angle) * 0.26
        other.z += Math.cos(attack.angle) * 0.26
        // GB-04: clamp after knockback so living targets stay inside arena bounds.
        this.clampFighter(other)
        if(other===primary&&other.alive&&plan?.effect==='CROWD_BREAKER'){
          const beforeX=other.x,beforeZ=other.z
          const dx=Math.sin(attack.angle),dz=Math.cos(attack.angle)
          const extra=Math.min(.45,roomAlong(other,dx,dz))
          other.x+=dx*extra;other.z+=dz*extra;this.clampFighter(other)
          // Extra movement must neither enter another fighter nor exceed the arena.
          if(this.fighters.some(b=>b!==other&&b.alive&&distance(other,b)+1e-7<other.radius+b.radius)){other.x=beforeX;other.z=beforeZ}
          if(Math.hypot(other.x-beforeX,other.z-beforeZ)>1e-7)applied='CROWD_BREAKER'
        }
      }
      const killed = !other.alive
      if (killed) {
        other.attacks = []
        other.stun = 0
        other.moving = false
        other.death = {
          part: attack.part,
          angle: attack.angle,
          stomp: attack.stomp,
          age: 0,
          duration: other.boss ? 0.65 : 0.5,
          startX: other.x,
          startZ: other.z,
        }
        if (other.boss) this.bossDefeated = true
        if(!f.player)this.combos.invalidateTarget(other.id)
      }
      victims.push({ target: other, killed })
    }
    const swingKills = victims.reduce((sum, v) => sum + (v.killed ? 1 : 0), 0)
    if(f.player)this.lastHitCt=victims.length?this.combatCt:undefined
    if(plan&&primary){
      if(plan.effect==='MOMENTUM'){this.readyCt=this.combatCt+Math.max(1000,recoveryCt(attack.part)*.8);applied='MOMENTUM'}
      this.combos.commit(plan,!primary.alive,applied)
    }
    f.kills += swingKills
    f.levels[attack.part] += swingKills
    // GB-03: emit one event per affected victim with exact killed status and finishing limb.
    for (let i = 0; i < victims.length; i++) {
      const { target, killed } = victims[i]
      this.receipts.push(Object.freeze({
        attacker: snapshot(f),
        target:snapshot(target),
        part: attack.part,
        kills: killed ? 1 : 0,
        killed,
        stomp: attack.stomp,
        angle: attack.angle,
        hitCount: victims.length,
        swingKills,
        firstInSwing: i === 0,
      }))
    }
  }
  private move(f: Fighter, x: number, z: number, speed: number, dt: number) {
    const length = Math.hypot(x, z)
    f.moving = Number.isFinite(length) && length > 0
    if (!f.moving) return
    // D-F01: preserve sub-unit analog input; cap keyboard/mixed vectors at 1.
    const step = (dt * speed) / Math.max(1, length)
    f.x += x * step
    f.z += z * step
    f.walk += dt * speed * 2.4 * Math.min(1, length)
  }
  private ai(e: Fighter, dt: number) {
    e.moving = false
    if (!e.alive || e.stun > 0 || e.attacks.length) return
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
      this.armNpc(e, part, e.facing)
      e.wait = e.boss ? 1.09 : Math.max(0.89, 1.65 - this.wave * 0.05)
    }
  }
  /** Compatibility driver: partitions elapsed time into the same fixed ticks. */
  step(dt:number,x=0,z=0,aim=Math.PI,clockStep=dt){
    if(this.busy||!Number.isFinite(dt)||dt<0||dt>30||clockStep!==dt)return
    this.stepRemainder+=dt*60
    const ticks=Math.min(1800,Math.floor(this.stepRemainder+1e-9));this.stepRemainder=Math.max(0,this.stepRemainder-ticks)
    for(let i=0;i<ticks;i++)this.stepFixed(x,z,aim)
  }
  stepFixed(x=0,z=0,aim=Math.PI,held:readonly number[]=[]){
    if(this.busy||this.result||this.faulted)return
    this.busy=true;this.receipts=[]
    try{this.advanceFixed(x,z,aim,held)}catch{this.faulted=true;this.result='loss';this.cancelInput();this.receipts=[]}
    finally{
      const events=this.receipts;this.receipts=[]
      for(const event of events){try{this.impact(event)}catch{this.presentationFailures=Math.min(256,this.presentationFailures+1)}}
      this.busy=false
    }
  }
  private advanceFixed(x:number,z:number,aim:number,held:readonly number[]){
    const dt=1/60
    this.combatTick++;this.time=this.combatTick/60
    const now=this.combatCt,p=this.player
    this.stepVisuals(dt)
    if(this.playerAttack?.landed&&now>=this.readyCt)this.playerAttack=undefined
    const choice=this.commands.choose(now,this.readyCt,!!this.playerAttack&&!this.playerAttack.landed,this.lastHitCt,held,aim)
    if(choice.chord){this.lastHitCt=undefined;this.combos.clearChain()}
    if(choice.command&&!this.playerAttack&&now>=this.readyCt)this.armPlayer(choice.command)
    if(!this.playerAttack&&Number.isFinite(aim))p.facing=Math.atan2(Math.sin(aim),Math.cos(aim))
    this.move(p,x,z,5.45,dt)
    const active=this.fighters.sort((a,b)=>a.id-b.id)
    const impacts:[Fighter,Attack][]=[]
    for(const f of active){
      f.wait-=dt;f.flash=Math.max(0,f.flash-dt);f.stun=Math.max(0,f.stun-dt)
      if(f.player){
        const a=this.playerAttack
        if(a){a.elapsed=(now-a.startCt!)/CT_PER_SECOND;if(!a.landed&&now>=a.impactCt!){a.landed=true;this.readyCt=now+recoveryCt(a.part);impacts.push([f,a])}}
        this.projectAttack();continue
      }
      f.cooldown=f.cooldown.map(t=>Math.max(0,t-dt));if(this.session.kind==='live')this.ai(f,dt)
      for(const a of f.attacks){a.elapsed+=dt;if(!a.landed&&a.elapsed+1e-9>=a.windup){a.landed=true;impacts.push([f,a])}}
      f.attacks=f.attacks.filter(a=>a.elapsed<a.windup+.23)
    }
    // D-F05: solve contact within arena bounds, transferring a blocked share
    // to the other body. A finite sweep budget handles crowded clusters without
    // an unbounded loop; the following tick can resolve any residual overlap.
    for (const f of active) this.clampFighter(f)
    for (let sweep = 0; sweep < 8; sweep++) {
      let corrected = false
      for (let i = 0; i < active.length; i++) {
        const a = active[i]
        for (let j = i + 1; j < active.length; j++) {
          const b = active[j]
          const d = distance(a, b)
          const overlap = a.radius + b.radius - d
          if (overlap <= 1e-6) continue
          const dx = d ? (a.x - b.x) / d : a.id <= b.id ? 1 : -1
          const dz = d ? (a.z - b.z) / d : 0
          const share = a.player ? 0.15 : 0.5
          const roomA = roomAlong(a, dx, dz)
          const roomB = roomAlong(b, -dx, -dz)
          let moveA = Math.min(roomA, overlap * share)
          let moveB = Math.min(roomB, overlap * (1 - share))
          moveA += Math.min(roomA - moveA, Math.max(0, overlap - moveA - moveB))
          moveB += Math.min(roomB - moveB, Math.max(0, overlap - moveA - moveB))
          if (moveA + moveB <= 1e-9) continue
          a.x += dx * moveA
          a.z += dz * moveA
          b.x -= dx * moveB
          b.z -= dz * moveB
          this.clampFighter(a)
          this.clampFighter(b)
          corrected = true
        }
      }
      if (!corrected) break
    }
    const frozen=impacts.map(([f,a])=>({f,a,candidates:this.hitCandidates(f,a)})).sort((a,b)=>a.f.id-b.f.id||(a.a.id??0)-(b.a.id??0))
    for(const {f,a,candidates} of frozen)this.land(f,a,candidates)
    // GB-04: guarantee arena bounds after all displacement including knockback.
    for (const f of active) this.clampFighter(f)
    // GB-09: immediately exclude dead enemies from combat while retaining visual corpses.
    for (const e of this.enemies) {
      if (!e.alive) this.corpses.push(e)
    }
    this.enemies = this.enemies.filter((e) => e.alive)
    // GB-02: explicit terminal priority — loss takes precedence over simultaneous win.
    if (!p.alive) this.result = 'loss'
    else if (this.bossDefeated || (this.mode === 'Height Race' && p.size > roof)) this.result = 'win'
    else if (!this.enemies.length && this.session.kind==='practice')this.practiceTarget()
    else if (!this.enemies.length && this.session.kind==='live') {
      this.nextWave += dt
      if (this.nextWave >= 0.85) {
        this.nextWave = 0
        this.spawn();this.lastHitCt=undefined
      }
    }
    if(this.result){this.cancelInput();this.playerAttack=undefined;this.readyCt=now}
    this.projectAttack()
  }
}
