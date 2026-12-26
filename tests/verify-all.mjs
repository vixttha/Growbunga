import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'
import { Box3, PerspectiveCamera, Vector3 } from 'three'
import { Arena, Fighter, height, moveStats, moves, roof } from '../src/game/arena.ts'
import { createMascot, visualHeight, applyKnockout } from '../src/characters/mascot.ts'
import { validateMapping } from '../src/characters/import.ts'

const distPath = resolve('dist/Growbunga.html')
assert.ok(existsSync(distPath), 'dist/Growbunga.html missing — run npm run build first')

const chrome = ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find((p) =>
  existsSync(p),
)
assert.ok(chrome, 'No local Chrome/Chromium found')

// Inline synthetic 6-joint GLB generator (matches Lydite fixture.py)
const FIXTURE_PY = `
import json, struct, sys
binary = bytearray(); views = []; accessors = []
def add(values, fmt, kind, component, count):
    start = len(binary)
    binary.extend(struct.pack("<" + fmt * len(values), *values))
    views.append(dict(buffer=0, byteOffset=start, byteLength=len(binary) - start))
    accessors.append(dict(bufferView=len(views) - 1, componentType=component, count=count, type=kind))
    return len(accessors) - 1
parts = [
    ("Body", 0, .6, .64, .72),
    ("LeftArm", .44, 1.13, .2, .56),
    ("RightArm", -.44, 1.13, .2, .56),
    ("LeftLeg", .18, .6, .22, .6),
    ("RightLeg", -.18, .6, .22, .6),
    ("Neck", 0, 1.32, .56, .52),
]
corners = [(-1,0,-1),(1,0,-1),(1,1,-1),(-1,1,-1),(-1,0,1),(1,0,1),(1,1,1),(-1,1,1)]
triangles = [0,3,2,0,2,1,4,5,6,4,6,7,0,4,7,0,7,3,1,2,6,1,6,5,0,1,5,0,5,4,3,7,6,3,6,2]
positions, joints, weights, indices, matrices = [], [], [], [], []
nodes = [dict(name="Root", children=list(range(1, 8))), dict(mesh=0, skin=0)]
for k, (name, x, y, width, height) in enumerate(parts):
    nodes.append(dict(name=name, translation=[x, y, 0], children=[8 + k]))
    matrices.extend([1,0,0,0, 0,1,0,0, 0,0,1,0, -x,-y,0,1])
    for a, c, d in corners:
        positions.extend([x + a*width/2, y + c*height*(1 if k in (0,5) else -1), d*.15])
        joints.extend([k,0,0,0]); weights.extend([1,0,0,0])
    indices.extend(i + 8*k for i in triangles)
for k in range(6):
    nodes.append(dict(translation=[0, .5 if k in (0,5) else -.5, 0]))
p = add(positions, "f", "VEC3", 5126, len(positions)//3)
accessors[p].update(min=[-.54, 0, -.15], max=[.54, 1.84, .15])
j = add(joints, "B", "VEC4", 5121, len(joints)//4)
w = add(weights, "f", "VEC4", 5126, len(weights)//4)
i = add(indices, "H", "SCALAR", 5123, len(indices))
m = add(matrices, "f", "MAT4", 5126, 6)
data = dict(
    asset={"version":"2.0"}, scene=0, scenes=[dict(nodes=[0])], nodes=nodes,
    meshes=[dict(primitives=[dict(attributes=dict(POSITION=p, JOINTS_0=j, WEIGHTS_0=w), indices=i, material=0)])],
    skins=[dict(joints=list(range(2,8)), inverseBindMatrices=m)],
    materials=[dict(doubleSided=True, pbrMetallicRoughness=dict(baseColorFactor=[.2,1,.35,1], metallicFactor=0))],
    buffers=[dict(byteLength=len(binary))], bufferViews=views, accessors=accessors,
)
mode = sys.argv[1] if len(sys.argv) > 1 else ""
if mode == "external": data["images"] = [{"uri": "missing.png"}]
if mode == "missing": nodes[7]["name"] = "Unknown"
payload = json.dumps(data).encode()
payload += b" " * (-len(payload) % 4)
sys.stdout.buffer.write(
    struct.pack("<III", 0x46546C67, 2, 28 + len(payload) + len(binary))
    + struct.pack("<II", len(payload), 0x4E4F534A) + payload
    + struct.pack("<II", len(binary), 0x004E4942) + binary
)
`
const makeFixture = (variant = '') => ({
  name: `Fixture${variant}.glb`,
  mimeType: 'model/gltf-binary',
  buffer: execFileSync('python3', ['-c', FIXTURE_PY, variant]),
})

const results = []
async function probe(id, fn) {
  let status = 'PASS'
  let detail = ''
  try {
    detail = (await fn()) || ''
  } catch (err) {
    status = 'FAIL'
    detail = err.message.replace(/\s+/g, ' ')
  }
  results.push({ id, status, detail })
  console.log(`${status} ${id}${detail ? ' — ' + detail : ''}`)
}

const game = (mode = 'Survival') => {
  const g = new Arena(mode, 0)
  g.enemies = []
  return g
}
const target = (g, x, z, hp = 1) => {
  const e = new Fighter(g.nextId++, 0, x, z, hp)
  e.wait = 100
  g.enemies.push(e)
  return e
}
const finish = (g, part, angle = Math.PI) => {
  g.strike(g.player, part, angle)
  g.step(moveStats(part, g.player.levels[part]).windup)
}

// ---------- ARENA / CORE / MESH PROBES ----------
await probe('GROWTH-001', () => {
  for (const seq of [[0], [1], [2], [3], [4], [0, 1, 2, 3, 4]]) {
    const g = game()
    for (let i = 0; i < 10; i++) {
      target(g, 0, 1.5)
      finish(g, seq[i % seq.length])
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
  return 'All 5 single-part & mixed sequences hit 3.90m; 3-kill right fist gave +3 right arm.'
})

await probe('GROWTH-002', () => {
  const g = game()
  for (const x of [-1, 0, 1]) target(g, x, 1.5)
  const outside = target(g, 0, -0.65)
  g.strike(g.player, 0, Math.PI)
  finish(g, 1)
  assert.equal(g.player.kills, 3)
  assert.equal(outside.hp, 1)
})

await probe('ROSTER-001', () => {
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
      const before = b.root.children.map((o) => o.matrixWorld.clone())
      target(g, 0, 1.5)
      finish(g, part)
      g.step(0.3)
      a.pose(g.player, 0)
      b.pose(other, 0)
      b.root.updateMatrixWorld(true)
      assert.equal(g.player.levels[part], 1)
      assert.equal(other.kills, 0)
      assert.ok(b.root.children.every((o, i) => o.matrixWorld.equals(before[i])))
    }
  }
})

await probe('BOSS-001', () => {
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
})

await probe('RACE-001', () => {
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
})

await probe('SURVIVAL-001', () => {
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
})

await probe('GB-01', () => {
  const g = game()
  const enemy = target(g, 0, 1.5)
  g.strike(enemy, 0, 0)
  finish(g, 0)
  assert.equal(g.player.hp, 100, `Dead attacker damaged player: HP=${g.player.hp}`)
})

await probe('GB-02', () => {
  const g = game('Height Race')
  g.player.kills = 20
  g.player.hp = 1
  target(g, 0, 1.5)
  const e2 = target(g, 0, 4.2, 100) // second living attacker behind player
  g.strike(e2, 0, Math.PI)
  finish(g, 0)
  assert.equal(g.result, 'loss')
  assert.equal(g.player.hp, 0)
  assert.equal(g.player.kills, 21)
})

await probe('GB-03', () => {
  const g = game()
  const events = []
  g.impact = (e) => events.push([e.target.id, e.target.hp, e.killed, e.kills])
  target(g, -0.5, 0.45)
  target(g, 0.5, 0.45, 100)
  finish(g, 0)
  assert.equal(events.length, 2)
  assert.equal(events.filter((e) => e[2]).length, 1)
  assert.equal(events.filter((e) => !e[2]).length, 1)
})

await probe('GB-04', () => {
  const g = game()
  g.player.x = 12
  const e = target(g, 14, 3, 100)
  e.stun = 1
  finish(g, 0, Math.PI / 2)
  assert.ok(e.x <= 14 && e.x >= -14, `Knockback escaped boundary: x=${e.x}`)
})

await probe('GB-05', () => {
  const g = game()
  const e = target(g, 0, 3.9, 100)
  finish(g, 0)
  assert.equal(e.hp, 100, `Rear target at 0.9m took damage: HP=${e.hp}`)
})

await probe('GB-07', () => {
  assert.deepEqual(moveStats(0, 12), moveStats(0, 30))
  assert.equal(height(30), 8.1)
  return 'Intentional MAX_STAT_LEVEL=12 balance cap documented; height grows +21cm forever.'
})

await probe('GB-09', () => {
  const g = game()
  target(g, 0, 1.5)
  finish(g, 0)
  assert.equal(g.enemies.length, 0)
  assert.equal(g.corpses.length, 1)
  assert.ok(g.visualFighters.length > 1)
  return 'Excluded from living g.fighters immediately; retained in g.corpses/g.visualFighters.'
})

await probe('GB-12-INDEPENDENT-LIMBS', () => {
  for (const model of [0, 1, 2]) {
    const f = new Fighter(0, model, 0, 0)
    const c = createMascot(model, true)
    c.pose(f, 0)
    const torsoBefore = c.root.children[0].scale.y
    const headBefore = c.root.children[1].scale.y
    f.kills = 10
    f.levels[0] = 10 // left arm only
    c.pose(f, 0)
    assert.equal(c.root.children[0].scale.y, torsoBefore, `torso scaled on left-arm kills model=${model}`)
    assert.equal(c.root.children[1].scale.y, headBefore, `head scaled on left-arm kills model=${model}`)
    // Verify unequal leg growth tilts body stance without sinking feet
    const fLeg = new Fighter(0, model, 0, 0)
    fLeg.kills = 10
    fLeg.levels[2] = 10 // left leg only
    c.pose(fLeg, 0)
    assert.ok(Math.abs(c.root.children[0].rotation.z) > 0.05, 'unequal leg growth should tilt hip/torso stance')
  }
  return 'Torso & head stayed 1.00 on 10 single-limb kills across all 3 models; unequal leg tilt confirmed.'
})

await probe('PLANTED-FEET', () => {
  let lowest = 0
  for (const model of [0, 1, 2]) {
    const c = createMascot(model, true)
    for (const part of moves.keys()) {
      for (const kills of [0, 10, 30]) {
        const f = new Fighter(0, model, 0, 0)
        f.kills = kills
        f.levels[part] = kills
        c.pose(f, 0)
        const box = new Box3().setFromObject(c.root, true)
        lowest = Math.min(lowest, box.min.y)
      }
    }
  }
  assert.ok(lowest >= -0.002, `Boot/outline sank below ground: min.y=${lowest}`)
  return `Lowest vertex across 45 poses (0/10/30 kills, all models/limbs): ${(lowest * 100).toFixed(2)} cm`
})

await probe('GB-13-RANGE-AND-OVERLAP', () => {
  const g = game()
  const outside = target(g, 0, -0.15, 100) // center at 3.15m > 2.85m marker
  outside.stun = 1
  finish(g, 0)
  assert.equal(outside.hp, 100, `Target outside 2.85m marker took damage: HP=${outside.hp}`)
  const gInside = game()
  const inside = target(gInside, 0, 0.25, 100) // center at 2.75m <= 2.85m marker
  inside.stun = 1
  finish(gInside, 0)
  assert.ok(inside.hp < 100, `Target inside 2.85m marker should take damage`)
  // Overlapping attacks: left punch + right punch + kick queued simultaneously
  const g2 = game()
  const victim = target(g2, 0, 1.5, 200)
  victim.stun = 1
  g2.strike(g2.player, 0, Math.PI)
  g2.strike(g2.player, 1, Math.PI)
  g2.strike(g2.player, 2, Math.PI)
  assert.equal(g2.player.attacks.length, 3)
  g2.step(0.3)
  assert.ok(victim.hp < 200 - 50, `Expected overlapping attacks to stack damage, got HP=${victim.hp}`)
  return 'Exact 2.85m marker match & 3 simultaneous overlapping attacks verified.'
})

await probe('GB-06-ACTUAL-MESH-FRUSTUM', () => {
  const clipped = []
  const bounds30 = []
  for (const model of [0, 1, 2]) {
    const c = createMascot(model, true)
    for (const kills of [0, 10, 20, 30, 100, 200, 400, 1000]) {
      const f = new Fighter(0, model, 0, 3)
      f.kills = kills
      f.levels[4] = kills
      c.pose(f, 0)
      const box = new Box3().setFromObject(c.root, true)
      if (kills === 30) bounds30.push((box.max.y - box.min.y).toFixed(3))
      const vH = visualHeight(f)
      for (const aspect of [16 / 9, 9 / 16]) {
        const cam = new PerspectiveCamera(47, aspect, 0.05, 180)
        const fovRad = (cam.fov * Math.PI) / 180
        const tanV = Math.tan(fovRad / 2)
        const tanH = tanV * Math.max(0.4, aspect)
        const pitch = 0.52
        const halfH = vH * 0.5 * 1.28
        const focusY = vH * 0.47
        const distV = halfH / tanV + halfH * Math.cos(pitch) * 0.55
        const distH = Math.max(4.5, vH * 0.48) / tanH
        let dist = Math.max(8.2, distV, distH)
        cam.near = Math.max(0.05, Math.min(2.5, dist * 0.012))
        cam.far = Math.max(200, dist + vH * 2.5 + 100)
        cam.updateProjectionMatrix()
        cam.position.set(0, focusY + Math.sin(pitch) * dist, 3 + Math.cos(pitch) * dist)
        cam.lookAt(0, focusY, 3 - 1.1)
        cam.updateMatrixWorld()
        const head = new Vector3(0, box.max.y, 3).project(cam)
        const foot = new Vector3(0, box.min.y, 3).project(cam)
        if (Math.abs(head.y) > 0.98 || Math.abs(foot.y) > 0.98 || foot.z > 1 || head.z < -1) {
          clipped.push([model, kills, aspect.toFixed(2), head.y.toFixed(3), foot.y.toFixed(3), foot.z.toFixed(3)])
        }
      }
    }
  }
  assert.equal(clipped.length, 0, `Clipped mesh bounds: ${JSON.stringify(clipped)}`)
  return `All 3 models x 8 kill tiers (up to 1000) x 2 aspects inside frustum; 30-kill mesh heights=${bounds30.join(', ')}m`
})

await probe('KO-ALL-MODES-AND-CHARACTERS', () => {
  for (const mode of ['Survival', 'Boss Fight', 'Height Race']) {
    for (const model of [0, 1, 2, 3]) {
      const g = new Arena(mode, model)
      g.enemies = []
      const e1 = target(g, -0.4, 1.5, 1)
      const e2 = target(g, 0.4, 1.5, 1)
      g.strike(g.player, model % 5, Math.PI)
      g.step(0.4)
      assert.equal(g.corpses.length, 2, `${mode} model=${model} simultaneous death corpses`)
      for (const c of g.corpses) {
        const root = createMascot(model === 3 ? 0 : model, false).root
        applyKnockout(root, c)
        assert.ok(Number.isFinite(root.position.x) && Number.isFinite(root.rotation.x))
      }
      g.stepVisuals(1.0)
      assert.equal(g.corpses.length, 0)
    }
  }
  // Boss & player defeat KO
  const b = game('Boss Fight')
  b.enemies = []
  b.wave = 3
  b.spawn()
  b.enemies[0].x = 0
  b.enemies[0].z = 1.5
  b.enemies[0].hp = 1
  finish(b, 4)
  assert.equal(b.result, 'win')
  assert.equal(b.corpses.length, 1)
  assert.equal(b.corpses[0].death?.duration, 0.65)
  const pLoss = game('Survival')
  pLoss.player.hp = 1
  const killer = target(pLoss, 0, 1.5, 100)
  pLoss.strike(killer, 2, 0)
  pLoss.step(0.35)
  assert.equal(pLoss.result, 'loss')
  assert.ok(pLoss.player.death)
  return 'All 3 modes x 4 models (incl. custom fallback), simultaneous KO, boss KO & player defeat verified.'
})

await probe('ENDURANCE-PERFORMANCE', () => {
  const g = game('Survival')
  const t0 = performance.now()
  for (let i = 0; i < 600; i++) {
    if (g.enemies.length < 3) target(g, (i % 5) - 2, 1.5, 1)
    g.strike(g.player, i % 5, Math.PI)
    g.step(1 / 60)
  }
  const ms = performance.now() - t0
  assert.ok(g.corpses.length < 30, `corpses unbounded: ${g.corpses.length}`)
  assert.ok(ms < 1500, `endurance sim too slow: ${ms.toFixed(1)}ms`)
  return `600 ticks + multi-kills completed in ${ms.toFixed(1)}ms; corpses=${g.corpses.length}.`
})

// ---------- BROWSER PROBES ----------
const browser = await chromium.launch({
  executablePath: chrome,
  headless: true,
  args: [
    '--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage',
    '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist',
  ],
})
try {
  const open = async (ctx) => {
    const p = await ctx.newPage()
    await p.goto(pathToFileURL(distPath).href, { waitUntil: 'load' })
    await p.waitForTimeout(200)
    return p
  }
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, offline: true })
  const page = await open(ctx)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })

  const state = async () => JSON.parse(await page.evaluate(() => window.render_game_to_text()))
  const advance = async (ms) => page.evaluate((t) => window.advanceTime(t), ms)
  const start = async (idx = 0) => {
    await page.locator('#modeList button').nth(idx).click()
    await page.waitForSelector('#hud')
  }
  const back = async () => {
    const cur = await state()
    if (cur.state === 'game') await page.click('#pause')
    await page.click('#back')
    await page.waitForSelector('#menu')
  }

  await probe('OFFLINE-ALL-MODES', async () => {
    for (let i = 0; i < 3; i++) {
      await start(i)
      await page.evaluate(() => window.dispatchEvent(new Event('blur')))
      assert.equal((await state()).state, 'pause')
      await page.click('#resume')
      await back()
    }
    assert.deepEqual(errors, [])
  })

  await probe('MOUSE-RELEASE-AND-GB-16', async () => {
    await start()
    await page.mouse.move(640, 260)
    // Button 3 must not punch
    await page.locator('canvas').dispatchEvent('mousedown', { button: 3, clientX: 640, clientY: 260 })
    assert.equal((await state()).player.cooldown[1], 0)
    // Hold right punch (button 2), then middle mouseup must NOT cancel right held
    await page.mouse.down({ button: 'right' })
    await page.locator('canvas').dispatchEvent('mouseup', { button: 1 })
    await advance(500)
    assert.ok((await state()).player.cooldown[1] > 0, 'right punch should still repeat after middle mouseup')
    await page.mouse.up({ button: 'right' })
    await advance(700)
    assert.equal((await state()).player.cooldown[1], 0, 'right punch should stop after right mouseup')
    await back()
  })

  await probe('AIM-ALIGNMENT-UNDER-ZOOM-OVERVIEW', async () => {
    await start()
    const baseAim = await (async () => {
      await page.mouse.move(900, 360)
      await advance(50)
      return (await state()).player.aim
    })()
    assert.ok(baseAim > 0.1, `moving cursor right should aim positive X angle, got ${baseAim}`)
    await page.keyboard.press('KeyV')
    await advance(250)
    await page.mouse.move(380, 360)
    await advance(50)
    const leftAim = (await state()).player.aim
    assert.ok(leftAim < -0.1, `moving cursor left in overview should aim negative X angle, got ${leftAim}`)
    await page.keyboard.press('KeyR')
    await back()
  })

  await probe('IMPORT-001-AND-002', async () => {
    for (const file of [{ ...makeFixture(), buffer: Buffer.from([0]) }, makeFixture('external')]) {
      await page.setInputFiles('#file', file)
      await page.waitForFunction(() => /GLB|textures/.test(document.querySelector('#msg').textContent))
    }
    await page.setInputFiles('#file', makeFixture('missing'))
    await page.waitForSelector('#setup')
    assert.match(await page.locator('#issue').innerText(), /missing/)
    await page.click('#cancel')
    await page.setInputFiles('#file', makeFixture())
    await page.waitForSelector('#setup')
    const selects = page.locator('#joints select')
    await selects.nth(0).selectOption('2')
    assert.ok(await page.locator('#use').isDisabled())
    await selects.nth(1).selectOption('1')
    assert.ok(await page.locator('#use').isEnabled())
    await selects.nth(1).selectOption('2')
    await selects.nth(0).selectOption('1')
    for (let i = 0; i < 5; i++) {
      await page.locator('#preview button').nth(i).click()
      await advance(600)
    }
    assert.deepEqual((await state()).preview.levels, [1, 1, 1, 1, 1])
    await page.click('#use')
    await start()
    assert.equal((await state()).player.height, 1.8)
    await back()
  })

  await probe('GB-14-TORSO-REJECTED', async () => {
    await page.setInputFiles('#file', makeFixture())
    await page.waitForSelector('#setup')
    await page.locator('#joints select').first().selectOption('0')
    const allowed = await page.locator('#use').isEnabled()
    await page.click('#cancel')
    assert.equal(allowed, false, 'Torso bone accepted as arm')
  })

  await probe('GB-15-REPEATED-IMPORTS-AND-RACE', async () => {
    // 3 consecutive import + cancel cycles
    for (let i = 0; i < 3; i++) {
      await page.setInputFiles('#file', makeFixture())
      await page.waitForSelector('#setup')
      await page.click('#cancel')
      assert.equal((await state()).state, 'menu')
    }
    await page.evaluate(() => {
      const original = File.prototype.arrayBuffer
      File.prototype.arrayBuffer = async function () {
        if (this.name === 'Older.glb') await new Promise((r) => (window.resumeOlder = r))
        return original.call(this)
      }
    })
    await page.setInputFiles('#file', { ...makeFixture(), name: 'Older.glb' })
    await page.setInputFiles('#file', { ...makeFixture(), name: 'Newer.glb' })
    await page.waitForSelector('#setup')
    await page.click('#use')
    await page.evaluate(() => window.resumeOlder())
    await page.waitForTimeout(250)
    assert.equal((await state()).state, 'menu', 'Stale import reopened setup')
  })

  await probe('GB-17-FRAME-STALL-CLOCK', async () => {
    const c2 = await browser.newContext({ offline: true, viewport: { width: 1280, height: 720 } })
    await c2.addInitScript(() => {
      let tick
      window.requestAnimationFrame = (fn) => { tick = fn; return 1 }
      window.frameAt = (n) => tick(n)
    })
    const p2 = await open(c2)
    await p2.evaluate(() => {
      window.frameAt(1000)
      document.querySelector('#start-btn').click()
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyD' }))
      window.frameAt(2000)
    })
    const s = await p2.evaluate(() => JSON.parse(window.render_game_to_text()))
    await c2.close()
    assert.ok(s.clock < 0.2, `Frame gap leaked unsimulated time: ${s.clock}`)
  })

  await probe('GB-18-AUDIO-FAIL-AND-LOCAL-TTS', async () => {
    const c3 = await browser.newContext({ offline: true })
    await c3.addInitScript(() => {
      window.AudioContext = class { constructor() { throw Error('Audio blocked') } }
      window.__spoke = 0
      if (window.speechSynthesis) {
        window.speechSynthesis.getVoices = () => [{ name: 'CloudVoice', lang: 'en-US', localService: false }]
        window.speechSynthesis.speak = () => { window.__spoke++ }
      }
    })
    const p3 = await open(c3)
    await p3.click('#start-btn')
    const res = await p3.evaluate(() => ({
      state: JSON.parse(window.render_game_to_text()).state,
      spoke: window.__spoke,
    }))
    await c3.close()
    assert.equal(res.state, 'game')
    assert.equal(res.spoke, 0, 'Nonlocal cloud TTS voice must not be called offline')
  })

  await probe('GB-20-320PX-LAYOUT', async () => {
    await page.setViewportSize({ width: 320, height: 640 })
    await start()
    await advance(100)
    const layout = await page.evaluate(() => {
      const box = (sel) => {
        const r = document.querySelector(sel).getBoundingClientRect()
        return { x: r.x, y: r.y, right: r.right, bottom: r.bottom, w: r.width }
      }
      return {
        stats: box('.stats'),
        tools: box('#tools'),
        moves: box('#moves'),
        cam: box('#cameraTools'),
      }
    })
    const overlap =
      layout.stats.right > layout.tools.x &&
      layout.stats.bottom > layout.tools.y
    assert.ok(!overlap, `stats/tools overlap at 320px: ${JSON.stringify(layout)}`)
    assert.ok(layout.moves.x >= 0 && layout.moves.right <= 320, `moves overflow 320px: ${JSON.stringify(layout.moves)}`)
    assert.ok(layout.cam.x >= 0 && layout.cam.right <= 320, `cameraTools overflow 320px: ${JSON.stringify(layout.cam)}`)
    assert.deepEqual(errors, [])
  })

  await ctx.close()
} finally {
  await browser.close()
}

const pass = results.filter((r) => r.status === 'PASS').length
const fail = results.filter((r) => r.status === 'FAIL').length
console.log(`\nSUMMARY: ${pass} PASS, ${fail} FAIL (${results.length} total probes)`)
if (fail > 0) process.exit(1)
