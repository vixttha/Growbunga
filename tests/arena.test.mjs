import test from 'node:test'
import assert from 'node:assert/strict'
import { Arena, Fighter, height, moves, moveStats, roof } from '../src/game/arena.ts'

function tick(game, steps = 50) {
  for (let i = 0; i < steps; i++) game.step(1 / 60)
}
function victim(id, x = 0, z = 1.5) {
  const e = new Fighter(id, 0, x, z, 1)
  e.wait = 10
  return e
}
test('Each finisher grows only the striking part, with equal height gain', () => {
  for (const model of [0, 1, 2, 3])
    for (const part of moves.keys()) {
      const g = new Arena('Survival', model)
      for (let n = 1; n <= 30; n++) {
        g.enemies = [victim(n, 0, g.player.z - 1.5)]
        g.strike(g.player, part, Math.PI)
        tick(g, 75)
        assert.equal(g.player.size, height(n))
        assert.deepEqual(
          g.player.levels,
          moves.map((_, i) => (i === part ? n : 0)),
        )
      }
    }
})
test('Multi-kill uses the original reach and gives one credit per victim', () => {
  const g = new Arena('Survival', 0)
  g.enemies = [victim(1, -1), victim(2), victim(3, 1), victim(4, 0, -0.65)]
  g.strike(g.player, 1, Math.PI)
  g.strike(g.player, 0, Math.PI)
  tick(g, 12)
  assert.deepEqual(g.player.levels, [0, 3, 0, 0, 0])
  assert.equal(g.enemies[0].id, 4)
})
test('A short jab cannot bypass the global longer windup', () => {
  const g = new Arena('Survival', 0)
  g.player.levels[1] = 9
  g.enemies = [victim(1)]
  g.strike(g.player, 1, Math.PI)
  g.strike(g.player, 0, Math.PI)
  tick(g, 10)
  assert.equal(g.player.levels[0], 0)
  assert.equal(g.player.attacks.length,1)
  assert.equal(g.player.attacks[0].part,1)
  assert.equal(g.player.attacks[0].landed, false)
  tick(g,30);assert.equal(g.player.levels[1],10)
  assert.ok(moveStats(1, 9).reach > moveStats(1, 0).reach)
})
test('Only Survival permits enemy kills and growth', () => {
  for (const mode of ['Survival', 'Boss Fight', 'Height Race']) {
    const g = new Arena(mode, 0)
    const e = new Fighter(1, 0, 0, -5)
    g.enemies = [e, victim(2, 0, -3.6)]
    g.strike(e, 4, 0)
    tick(g, 22)
    assert.equal(e.kills, Number(mode === 'Survival'))
    assert.equal(g.player.kills, 0)
  }
})
test('Race finishes only above the roof, crediting the last hit', () => {
  const g = new Arena('Height Race', 0)
  assert.equal(height(20), roof)
  g.player.kills = 19
  for (let i = 0; i < 2; i++) {
    g.enemies = [victim(1)]
    g.strike(g.player, 4, Math.PI)
    tick(g)
    assert.equal(g.result, i ? 'win' : null)
  }
  const time = g.time
  tick(g)
  assert.equal(g.time, time)
})
test('Boss defeat and survival loss end play', () => {
  const g = new Arena('Boss Fight', 0)
  for (let i = 0; i < 3; i++) {
    g.enemies = []
    tick(g, 52)
  }
  assert.ok(g.enemies[0].boss)
  g.enemies[0].hp = 1
  g.enemies[0].x = 0
  g.enemies[0].z = 1
  g.strike(g.player, 0, Math.PI)
  tick(g)
  assert.equal(g.result, 'win')
  assert.equal(g.player.kills, 1)
  const survival = new Arena('Survival', 0)
  survival.player.hp = 1
  tick(survival, 600)
  assert.equal(survival.result, 'loss')
})

test('GB-01: killed attacker cannot land queued strike on player', () => {
  const g = new Arena('Survival', 0)
  const e = victim(1, 0, g.player.z - 1.2)
  e.hp = 1
  g.enemies = [e]
  // Enemy neck lands at tick 16. Queue player after tick 7; arm at tick 8, land at tick 16.
  // Both impacts resolve on tick 16, with player killing enemy first in the queue.
  g.strike(e, 4, 0)
  tick(g, 7)
  assert.ok(e.attacks.length === 1 && !e.attacks[0].landed)
  g.strike(g.player, 0, Math.PI)
  tick(g, 30)
  assert.equal(g.player.hp, 100)
  assert.equal(e.alive, false)
  assert.equal(e.attacks.length, 0)
})

test('GB-02: Height Race loss takes priority over simultaneous win at 0 HP', () => {
  const g = new Arena('Height Race', 0)
  g.player.kills = 20 // at 6.0m roof; 1 more kill pushes > 6m
  g.player.hp = 1
  const e1 = victim(1, 0, g.player.z - 1.2)
  e1.hp = 1
  const e2 = victim(2, 0, g.player.z + 1.2) // behind player, survives player's forward jab
  e2.hp = 100
  g.enemies = [e1, e2]
  // Player kills e1 (reaches 21 kills > 6m) on the same tick that living e2 kills player.
  g.strike(g.player, 0, Math.PI)
  tick(g,1) // accept at tick 1; both impacts are due at tick 9
  g.strike(e2, 0, Math.PI)
  tick(g, 20)
  assert.equal(g.player.kills, 21)
  assert.equal(g.player.hp, 0)
  assert.equal(g.result, 'loss')
  const frozenTime = g.time
  tick(g, 20)
  assert.equal(g.time, frozenTime)
})

test('GB-03: multi-hit emits one impact event per affected victim with exact killed status', () => {
  const events = []
  const g = new Arena('Survival', 0, (e) => events.push(e))
  const e1 = victim(1, -0.35, g.player.z - 1.5)
  e1.hp = 1
  const e2 = victim(2, 0.35, g.player.z - 1.5)
  e2.hp = 100
  g.enemies = [e1, e2]
  g.strike(g.player, 1, Math.PI)
  tick(g, 20)
  assert.equal(events.length, 2)
  const ev1 = events.find((e) => e.target.id === 1)
  const ev2 = events.find((e) => e.target.id === 2)
  assert.ok(ev1 && ev2)
  assert.equal(ev1.killed, true)
  assert.equal(ev1.kills, 1)
  assert.equal(ev2.killed, false)
  assert.equal(ev2.kills, 0)
  assert.equal(ev1.swingKills, 1)
  assert.equal(ev2.swingKills, 1)
  assert.equal(events.filter((e) => e.firstInSwing).length, 1)
  assert.equal(g.player.size, height(1))
})

test('GB-04: knockback never pushes living target beyond ±14 arena boundary', () => {
  const g = new Arena('Survival', 0)
  g.player.x = 12.8
  g.player.z = 0
  const e = victim(1, 13.9, 0)
  e.hp = 100
  g.enemies = [e]
  g.strike(g.player, 0, Math.PI / 2)
  tick(g, 25)
  assert.ok(e.x <= 14 && e.x >= -14, `expected x in [-14, 14], got ${e.x}`)
  assert.ok(e.z <= 14 && e.z >= -14, `expected z in [-14, 14], got ${e.z}`)
})

test('GB-05: directional forward strike does not hit enemy directly behind; stomp hits 360°', () => {
  const g = new Arena('Survival', 0)
  const behind = victim(1, g.player.x, g.player.z + 0.9)
  behind.hp = 100
  g.enemies = [behind]
  g.strike(g.player, 0, Math.PI) // facing -Z, enemy is at +Z
  tick(g, 20)
  assert.equal(behind.hp, 100)

  // Stomp (foot level >= 4) hits 360°
  g.player.levels[2] = 4
  g.strike(g.player, 2, Math.PI)
  tick(g, 35)
  assert.ok(behind.hp < 100, `stomp should damage enemy behind, got hp=${behind.hp}`)
})

test('GB-07: combat stats cap at MAX_STAT_LEVEL while height keeps growing', () => {
  const at12 = moveStats(0, 12)
  const at40 = moveStats(0, 40)
  assert.deepEqual(at40, at12)
  assert.ok(height(40) > height(12))
})

test('GB-09/Phase C: dying enemies become non-combat corpses with death metadata then despawn', () => {
  const g = new Arena('Survival', 0)
  const e = victim(1, 0, g.player.z - 1.3)
  e.hp = 1
  g.enemies = [e]
  g.strike(g.player, 2, Math.PI)
  tick(g, 22)
  assert.equal(g.enemies.length, 0)
  assert.equal(g.corpses.length, 1)
  assert.equal(g.corpses[0].death?.part, 2)
  assert.equal(g.corpses[0].death?.stomp, false)
  // Corpse cannot be hit or targeted again; despawns after duration.
  assert.equal(g.canHit(g.player, g.corpses[0]), false)
  g.stepVisuals(1.0)
  assert.equal(g.corpses.length, 0)
})

