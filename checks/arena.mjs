import assert from 'node:assert/strict'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

export async function auditArena(root, check) {
  const { Arena, Fighter, height, moveStats, moves, roof } = await import(
    pathToFileURL(join(root, 'src/game/arena.ts'))
  )
  const { createMascot } = await import(pathToFileURL(join(root, 'src/characters/mascot.ts')))
  const { Box3, PerspectiveCamera, Vector3 } = await import(
    pathToFileURL(join(root, 'node_modules/three/build/three.module.js'))
  )
  const game = (mode = 'Survival') => {
    const g = new Arena(mode, 0)
    g.enemies = []
    return g
  }
  function target(g, x, z, hp = 1) {
    const e = new Fighter(g.enemies.length + 1, 0, x, z, hp)
    e.wait = 100
    g.enemies.push(e)
    return e
  }
  function finish(g, part, angle = Math.PI) {
    g.strike(g.player, part, angle)
    g.step(moveStats(part, g.player.levels[part]).windup)
  }
  await check('GROWTH-001', () => {
    for (const sequence of [[0], [1], [2], [3], [4], [0, 1, 2, 3, 4]]) {
      const g = game()
      for (let i = 0; i < 10; i++) {
        const part = sequence[i % sequence.length]
        target(g, 0, 1.5)
        finish(g, part)
        g.nextWave = 0
        g.step(0.7)
        g.nextWave = 0
      }
      assert.equal(g.player.size, 3.9)
    }
    const g = game()
    for (const x of [-1, 0, 1]) target(g, x, 1.5)
    finish(g, 1)
    assert.deepEqual(g.player.levels, [0, 3, 0, 0, 0])
    return 'All five individual sequences and a mixed sequence reached 3.90 m. Three right-fist kills gave three right-arm gains.'
  })
  await check('GROWTH-002', () => {
    const g = game()
    for (const x of [-1, 0, 1]) target(g, x, 1.5)
    const outside = target(g, 0, -0.65)
    g.strike(g.player, 0, Math.PI)
    finish(g, 1)
    assert.equal(g.player.kills, 3)
    assert.equal(outside.hp, 1)
    return 'Two punches credited three victims once each. The fourth stayed outside the original reach.'
  })
  await check('ROSTER-001', () => {
    for (let model = 0; model < 3; model++) {
      for (const part of moves.keys()) {
        const g = game()
        g.player.model = model
        const other = new Fighter(2, model, 4, 0)
        const a = createMascot(model, true)
        const b = createMascot(model, false)
        a.pose(g.player, 0)
        b.pose(other, 0)
        b.root.updateMatrixWorld(true)
        const before = b.root.children.map((obj) => obj.matrixWorld.clone())
        target(g, 0, 1.5)
        finish(g, part)
        g.step(0.3)
        a.pose(g.player, 0)
        b.pose(other, 0)
        b.root.updateMatrixWorld(true)
        assert.equal(g.player.levels[part], 1)
        assert.equal(other.kills, 0)
        assert.ok(b.root.children.every((obj, i) => obj.matrixWorld.equals(before[i])))
        assert.notEqual(a.root, b.root)
      }
    }
    return 'All three built-in models and five finishers. Same-model rival stayed at zero kills. Imported preview checked separately.'
  })
  await check('BOSS-001', () => {
    const g = game('Boss Fight')
    const a = target(g, 0, -5)
    const b = target(g, 0, -3)
    g.strike(a, 0, 0)
    g.step(0.15)
    assert.equal(b.hp, 1)
    g.enemies = []
    g.wave = 3
    g.spawn()
    const boss = g.enemies[0]
    assert.ok(boss.boss)
    boss.z = 1.5
    g.player.levels[1] = 10
    g.player.kills = 10
    for (let i = 0; i < 500 && !g.result; i++) {
      g.strike(g.player, 1, Math.PI)
      g.step(1 / 60)
    }
    assert.equal(g.result, 'win')
    assert.equal(g.player.kills, 11)
    return 'Enemy friendly fire blocked. A single upgraded right fist defeated the full-health boss and gained the final kill.'
  })
  await check('RACE-001', () => {
    const g = game('Height Race')
    g.player.kills = 19
    target(g, 0, 1.5)
    finish(g, 4)
    assert.equal(g.player.size, roof)
    assert.equal(g.result, null)
    g.step(0.7)
    target(g, 0, 1.5)
    finish(g, 4)
    assert.equal(g.result, 'win')
    const time = g.time
    g.step(1)
    assert.equal(g.time, time)
    return '6.00 m tie continued. 6.21 m ended the race and froze the clock. Friendly fire checked by the main suite.'
  })
  await check('SURVIVAL-001', () => {
    const g = game()
    const a = target(g, 0, -5)
    target(g, 0, -3)
    g.strike(a, 0, 0)
    g.step(0.15)
    assert.equal(a.kills, 1)
    assert.equal(g.player.kills, 0)
    g.player.hp = 1
    a.z = 1.5
    g.strike(a, 1, 0)
    g.step(0.2)
    assert.equal(g.result, 'loss')
    return 'Only the enemy attacker grew. Player defeat ended Survival. Browser restart and storage are checked separately.'
  })
  await check('GB-01', () => {
    const g = game()
    const enemy = target(g, 0, 1.5)
    g.strike(enemy, 0, 0)
    finish(g, 0)
    assert.equal(g.player.hp, 100, 'Dead attacker still damaged player. Observed HP ' + g.player.hp)
  })
  await check('GB-02', () => {
    const g = game('Height Race')
    g.player.kills = 20
    g.player.hp = 1
    const enemy = target(g, 0, 1.5)
    g.strike(enemy, 0, 0)
    finish(g, 0)
    assert.equal(
      g.result,
      'loss',
      'Observed ' + g.result + ' with ' + g.player.hp + ' HP and ' + g.player.kills + ' kills',
    )
  })
  await check('GB-03', () => {
    const g = game()
    const events = []
    g.impact = (e) => events.push([e.target.id, e.target.hp, e.kills])
    target(g, -0.5, 0.45)
    target(g, 0.5, 0.45, 100)
    finish(g, 0)
    assert.equal(
      events.length,
      2,
      'Expected two victim impacts. Observed [id, HP, kills] ' + JSON.stringify(events),
    )
  })
  await check('GB-04', () => {
    const g = game()
    g.player.x = 12
    const e = target(g, 14, 3, 100)
    e.stun = 1
    finish(g, 0, Math.PI / 2)
    assert.ok(e.x <= 14, 'Knockback ended at x=' + e.x)
  })
  await check('GB-05', () => {
    const g = game()
    const e = target(g, 0, 3.9, 100)
    finish(g, 0)
    assert.equal(e.hp, 100, 'Rear target at 0.9 m took damage. Observed HP ' + e.hp)
  })
  await check('GB-07', () => {
    assert.deepEqual(moveStats(0, 12), moveStats(0, 30))
    assert.equal(height(30), 8.1)
    return 'The level-12 cap is active. Fist reach 6.21 m, damage 85 and windup 0.55 s stay fixed while standing height grows.'
  })
  await check('GB-09', () => {
    const g = game()
    target(g, 0, 1.5)
    finish(g, 0)
    assert.ok(g.fighters.length > 1, 'Victim removed from the render list on the lethal step')
  })
  await check('GB-12', () => {
    const f = new Fighter(0, 0, 0, 0)
    const c = createMascot(0, true)
    c.pose(f, 0)
    const before = c.root.children[0].scale.y
    f.kills = f.levels[0] = 10
    c.pose(f, 0)
    const after = c.root.children[0].scale.y
    return (
      'PARTIAL: 10 left-arm kills also scaled the torso from ' +
      before +
      ' to ' +
      after.toFixed(2) +
      '. Limb counters are independent.'
    )
  })
  await check('GB-13', () => {
    const g = game()
    const e = target(g, 0, -0.15, 100)
    e.stun = 1
    finish(g, 0)
    assert.equal(e.hp, 100, 'Target center at 3.15 m took damage outside the 2.85 m marker')
  })
  const camera = new PerspectiveCamera(47, 16 / 9, 0.05, 120)
  const clipped = []
  const bounds = []
  let lowest = 0
  for (const model of [0, 1, 2]) {
    const costume = createMascot(model, true)
    for (const part of moves.keys()) {
      for (const kills of [0, 10, 20, 30, 100, 200, 400, 1000]) {
        const f = new Fighter(0, model, 0, 3)
        f.kills = kills
        f.levels[part] = kills
        costume.pose(f, 0)
        const box = new Box3().setFromObject(costume.root, true)
        const lift = f.size - 1.8
        camera.position.set(0, 5.65 + lift * 1.18, 3 + 7.45 + lift * 0.57)
        camera.lookAt(0, f.size * 0.54, 3 - 1.48)
        camera.updateMatrixWorld()
        const head = new Vector3(0, f.size, 3).project(camera)
        const foot = new Vector3(0, 0, 3).project(camera)
        if (head.y > 1 || foot.z > 1) clipped.push([kills, head.y.toFixed(3), foot.z.toFixed(6)])
        if (kills === 30 && part === 0) bounds.push((box.max.y - box.min.y).toFixed(3))
        if (kills <= 30) lowest = Math.min(lowest, box.min.y)
      }
    }
  }
  await check('GB-06', () => {
    assert.equal(
      clipped.length,
      0,
      'Clipped [kills, head Y, foot Z] ' + JSON.stringify([...new Set(clipped.map((a) => a.join('/')))]),
    )
  })
  await check('GB-08', () => {
    assert.ok(
      Number(bounds[2]) <= 8.15,
      '30-kill mesh heights ' + bounds.join(', ') + ' m. Nominal 8.10 m.',
    )
  })
  await check('CAMERA-001', () => {
    return (
      'PARTIAL: 0, 10 and 30 kills checked for all five parts and three built-ins. Boot outlines extend up to ' +
      (-lowest * 100).toFixed(2) +
      ' cm below ground. Full occlusion and aiming coverage pending.'
    )
  })
}
