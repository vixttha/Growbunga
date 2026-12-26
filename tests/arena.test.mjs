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
test('A short jab can land during a longer windup', () => {
  const g = new Arena('Survival', 0)
  g.player.levels[1] = 9
  g.enemies = [victim(1)]
  g.strike(g.player, 1, Math.PI)
  g.strike(g.player, 0, Math.PI)
  tick(g, 10)
  assert.equal(g.player.levels[0], 1)
  assert.equal(g.player.attacks[0].landed, false)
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
