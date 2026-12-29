import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'
import { withFreshBrowser } from './browser-probe-isolation.mjs'
import { cadenceReplay } from './cadence-replay.mjs'
import { renderedEndurance } from './render-endurance.mjs'
import {actualEmoteProof} from './v017-emote-browser.mjs'
import { frankPoseProof, actualFrankImportProof, actualFrankRelayProof, actualFrankComboMotionProof } from './v017-frank-proof.mjs'
import { Box3, Group, Mesh, BoxGeometry, MeshBasicMaterial, Texture } from 'three'
import { Arena, Fighter, height, moveStats, moves, roof } from '../src/game/arena.ts'
import { createMascot, applyKnockout, visualHeight } from '../src/characters/mascot.ts'
import { importFighter, createAssetPool } from '../src/characters/import.ts'
import { makeGlbFixture, texturedGlb, mutateGlb } from './fixtures/glb-builder.mjs'

const distPath = resolve('dist/Growbunga.html')
assert.ok(existsSync(distPath), 'dist/Growbunga.html missing — run npm run build first')

const results = []
async function probe(id, fn) {
  let status = 'PASS'
  let detail = ''
  try {
    detail = (await fn()) || ''
  } catch (err) {
    status = err?.unverified ? 'UNVERIFIED' : 'FAIL'
    detail = String(err?.message ?? err).replace(/\s+/g, ' ')
  }
  results.push({ id, status, detail })
  console.log(`${status.padEnd(10)} ${id}${detail ? ' — ' + detail : ''}`)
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
  while(!g.playerReady&&!g.result)g.stepFixed(0,0,angle)
  g.strike(g.player, part, angle)
  const ticks=1+Math.ceil((([780,780,1380,1380,1560][part])+210*Math.min(g.player.levels[part],12))/100)
  for(let i=0;i<ticks;i++)g.stepFixed(0,0,angle)
}

// ---------- ALL 32 ORIGINAL LYDITE PROBES (NODE PART) + MR-01..MR-05 ----------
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
  return 'All 5 single-part & mixed sequences hit canonical 3.90m; 3-KO right fist gave +3 right arm.'
})

await probe('GROWTH-002', () => {
  const g = game()
  for (const x of [-1, 0, 1]) target(g, x, 1.5)
  const outside = target(g, 0, -0.65)
  g.strike(g.player, 1, Math.PI)
  g.strike(g.player, 0, Math.PI)
  for(let i=0;i<9;i++)g.stepFixed()
  assert.equal(g.player.kills, 3)
  assert.equal(outside.hp, 1)
})

await probe('ROSTER-001', () => {
  for (let model = 0; model < 4; model++) {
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
  boss.x = 0
  boss.z = 1.5
  g.player.levels = [2,2,2,2,2]
  g.player.kills = 10
  boss.wait=100;boss.stun=100
  let part=0
  for (let i = 0; i < 1400 && !g.result; i++) {
    if(g.playerReady){g.queueAttack(part%5,Math.atan2(boss.x-g.player.x,boss.z-g.player.z));part++}
    g.stepFixed()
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
  const t = g.time
  g.step(1)
  assert.equal(g.time, t)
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
  g.strike(g.player,0,Math.PI);g.stepFixed();g.strike(enemy,0,0)
  for(let i=0;i<8;i++)g.stepFixed()
  assert.equal(g.player.hp, 100)
})

await probe('GB-02', () => {
  const g = game('Height Race')
  g.player.kills = 20
  g.player.hp = 1
  target(g, 0, 1.5)
  const e2 = target(g, 0, 4.2, 100)
  g.strike(g.player,0,Math.PI);g.stepFixed();g.strike(e2,0,Math.PI)
  for(let i=0;i<8;i++)g.stepFixed()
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
  assert.ok(e.x <= 14 && e.x >= -14)
})

await probe('GB-05', () => {
  const g = game()
  const e = target(g, 0, 3.9, 100)
  finish(g, 0)
  assert.equal(e.hp, 100)
})

await probe('GB-07', () => {
  assert.deepEqual(moveStats(0, 12), moveStats(0, 30))
  assert.equal(height(30), 8.1)
  return 'Intentional MAX_STAT_LEVEL=12 balance cap documented.'
})

await probe('GB-08', () => {
  const frank = new Fighter(0, 0, 0, 0)
  const fizz = new Fighter(0, 2, 0, 0)
  frank.kills = 30; fizz.kills = 30
  assert.equal(frank.size, 8.1)
  assert.equal(fizz.size, 8.1)
  assert.ok(visualHeight(fizz) > visualHeight(frank))
  return 'Nominal size 8.10m; accessory silhouette included in visualHeight/camera bounds.'
})

await probe('GB-09', () => {
  const g = game()
  target(g, 0, 1.5)
  finish(g, 0)
  assert.equal(g.enemies.length, 0)
  assert.equal(g.corpses.length, 1)
  assert.ok(g.visualFighters.length > 1)
})

await probe('GB-12', () => {
  for (const model of [0, 1, 2, 3]) {
    const f = new Fighter(0, model, 0, 0)
    const c = createMascot(model, true)
    c.pose(f, 0)
    const hip0 = c.root.children[0].position.y
    const head0 = c.root.children[1].position.y
    const torso0 = c.root.children[0].scale.y
    f.kills = 10; f.levels[0] = 10
    c.pose(f, 0)
    assert.equal(c.root.children[0].scale.y, torso0)
    assert.equal(c.root.children[0].position.y, hip0)
    assert.equal(c.root.children[1].position.y, head0)
  }
  return 'Arm-only kills leave torso scale, hip height, and head height unchanged (MR-05).'
})

await probe('GB-13', () => {
  const g = game()
  const outside = target(g, 0, -0.15, 100)
  outside.stun = 1
  finish(g, 0)
  assert.equal(outside.hp, 100)
  const g2 = game()
  const inside = target(g2, 0, 0.25, 100)
  inside.stun = 1
  finish(g2, 0)
  assert.ok(inside.hp < 100)
})

await probe('CAMERA-001', () => {
  let lowest = 0
  for (const model of [0, 1, 2, 3]) {
    const c = createMascot(model, true)
    for (const part of moves.keys()) {
      for (const kills of [0, 10, 30]) {
        const f = new Fighter(0, model, 0, 0)
        f.kills = kills; f.levels[part] = kills
        c.pose(f, 0)
        const box = new Box3().setFromObject(c.root, true)
        lowest = Math.min(lowest, box.min.y)
      }
    }
  }
  assert.ok(lowest >= -0.002, `boot outline sank below y=0: ${lowest}`)
  return `Lowest vertex across 45 poses: ${(lowest * 100).toFixed(2)} cm`
})

await probe('MR-01-PLAYER-KO-MOTION', () => {
  for (const mode of ['Survival', 'Boss Fight', 'Height Race']) {
    const g = game(mode)
    g.player.hp = 1
    const k = target(g, 0, 1.5, 100)
    g.strike(k, 2, 0)
    g.step(0.35)
    assert.equal(g.result, 'loss')
    assert.ok(g.player.death)
    const root = createMascot(0, true).root
    applyKnockout(root, g.player)
    const rx0 = root.rotation.x
    g.stepVisuals(0.25)
    applyKnockout(root, g.player)
    assert.ok(g.player.death.age > 0 && root.rotation.x !== rx0)
    g.stepVisuals(1.0)
    assert.equal(g.player.death.age, g.player.death.duration)
  }
})

await probe('MR-03-04-SHARED-OWNERSHIP-AND-INFLUENCE', async () => {
  // Test via File API in Node? Use Buffer -> Blob/File when available (Node 20+)
  const mkFile = (v) => {
    const fix = makeGlbFixture(v)
    return new File([fix.buffer], fix.name, { type: fix.mimeType })
  }
  const weighted = await importFighter(mkFile('validWeighted'))
  const instA = weighted.create([1, 2, 3, 4, 5])
  const instB = weighted.create([1, 2, 3, 4, 5])
  assert.equal(weighted.assetPool.refCount, 3) // template + 2 instances
  const sharedMesh = instA.root.getObjectByProperty('isMesh', true)
  assert.ok(sharedMesh, 'imported clone should contain a mesh')
  const sharedGeometry = sharedMesh.geometry
  const sharedMaterial = Array.isArray(sharedMesh.material) ? sharedMesh.material[0] : sharedMesh.material
  let geometryDisposals = 0
  let materialDisposals = 0
  sharedGeometry.addEventListener('dispose', () => geometryDisposals++)
  sharedMaterial.addEventListener('dispose', () => materialDisposals++)
  instA.dispose?.()
  assert.equal(weighted.assetPool.refCount, 2)
  assert.equal(weighted.assetPool.disposed, false, 'disposing instA must not dispose shared assets used by instB')
  assert.deepEqual([geometryDisposals, materialDisposals], [0, 0], 'shared resources must survive first clone disposal')
  const f = new Fighter(0, 3, 0, 0)
  instB.pose(f, 0)
  instB.dispose?.()
  assert.deepEqual([geometryDisposals, materialDisposals], [0, 0], 'template owner must retain shared resources')
  weighted.dispose()
  assert.equal(weighted.assetPool.disposed, true, 'pool disposes only once all refs reach 0')
  assert.deepEqual([geometryDisposals, materialDisposals], [1, 1], 'shared geometry/material dispose exactly once at refcount zero')
  assert.throws(() => weighted.create([1, 2, 3, 4, 5]), /disposed/)

  // Zero-weight limb rejected
  const zw = await importFighter(mkFile('zeroWeightLimb'))
  assert.ok(zw.validate([1, 2, 3, 4, 5])?.includes('no positive skin weight'))
  zw.dispose()

  // Namespaced torso alias rejected
  const nt = await importFighter(mkFile('namespacedTorso'))
  assert.ok(nt.validate([0, 2, 3, 4, 5])?.includes('cannot use torso or root'))
  nt.dispose()

  // Rigid hierarchical rig supported
  const rigid = await importFighter(mkFile('validRigid'))
  assert.equal(rigid.hasSkinnedMesh, false)
  assert.equal(rigid.validate([1, 2, 3, 4, 5]), null)
  const rigidInst = rigid.create([1, 2, 3, 4, 5])
  rigidInst.pose(new Fighter(0, 3, 0, 0), 0)
  rigidInst.dispose?.()
  rigid.dispose()
  return 'Weighted, rigid, zero-weight, namespaced torso, and ref-counted shared disposal verified.'
})

await probe('DA-01-IMPORTED-GLB-KNOCKOUTS', async () => {
  const cases = [
    { part: 0, stomp: false }, { part: 1, stomp: false },
    { part: 2, stomp: false }, { part: 3, stomp: false },
    { part: 4, stomp: false }, { part: 2, stomp: true },
  ]
  for (const variant of ['validWeighted', 'validRigid']) {
    const fixture = makeGlbFixture(variant)
    const imported = await importFighter(new File([fixture.buffer], fixture.name, { type: fixture.mimeType }))
    const costume = imported.create([1, 2, 3, 4, 5])
    try {
      for (const reaction of cases) {
        const fighter = new Fighter(1, 3, 0, 0)
        fighter.death = { ...reaction, angle: 0.4, age: 0.25, duration: 0.5, startX: 0, startZ: 0 }
        costume.pose(fighter, 0)
        const box = new Box3().setFromObject(costume.root, true)
        assert.ok(!box.isEmpty(), variant + ' ' + reaction.part + ' should retain rendered geometry')
        assert.ok([box.min.x, box.min.y, box.min.z, box.max.x, box.max.y, box.max.z].every(Number.isFinite))
        const transformed =
          costume.root.position.length() > 1e-4 ||
          Math.abs(costume.root.rotation.x) + Math.abs(costume.root.rotation.y) + Math.abs(costume.root.rotation.z) > 1e-4 ||
          costume.root.scale.toArray().some((v) => Math.abs(v - 1) > 1e-4)
        assert.ok(transformed, variant + ' ' + reaction.part + ' should apply a knockout transform')
      }
    } finally {
      costume.dispose?.()
      imported.dispose()
    }
  }
  return 'Weighted and rigid imported GLBs exercised all five finishers plus stomp with finite rendered bounds.'
})

await probe('KO-ALL-MODES-AND-BUILTINS', () => {
  for (const mode of ['Survival', 'Boss Fight', 'Height Race']) {
    for (const model of [0, 1, 2, 3]) {
      const g = new Arena(mode, model)
      g.enemies = []
      target(g, -0.4, 1.5, 1)
      target(g, 0.4, 1.5, 1)
      const part = model
      finish(g, part, Math.PI)
      assert.equal(g.corpses.length, 2, mode + ' model=' + model + ' should retain both KO visuals')
      for (const corpse of g.corpses) {
        const root = createMascot(model, false).root
        applyKnockout(root, corpse)
        assert.ok(Number.isFinite(root.position.x) && Number.isFinite(root.rotation.x))
        assert.ok(root.scale.toArray().every(Number.isFinite))
      }
      g.stepVisuals(1)
      assert.equal(g.corpses.length, 0)
    }
  }
  const boss = new Arena('Boss Fight', 0)
  boss.enemies = []
  boss.wave = 3
  boss.spawn()
  boss.enemies[0].x = 0
  boss.enemies[0].z = 1.5
  boss.enemies[0].hp = 1
  boss.enemies[0].wait = 100
  finish(boss, 4)
  assert.equal(boss.result, 'win')
  assert.equal(boss.corpses.length, 1)
  assert.equal(boss.corpses[0].death?.duration, 0.65)
  boss.stepVisuals(1)
  assert.equal(boss.corpses.length, 0)
  return 'All three modes x three built-in fighters, simultaneous knockouts, boss defeat and corpse cleanup verified.'
})

await probe('DA-05-TEXTURE-DISPOSAL', () => {
  const root = new Group()
  const geometry = new BoxGeometry()
  const texture = new Texture()
  const material = new MeshBasicMaterial({ map: texture })
  root.add(new Mesh(geometry, material))
  const pool = createAssetPool(root)
  let geometryDisposals = 0
  let materialDisposals = 0
  let textureDisposals = 0
  geometry.addEventListener('dispose', () => geometryDisposals++)
  material.addEventListener('dispose', () => materialDisposals++)
  texture.addEventListener('dispose', () => textureDisposals++)
  pool.retain()
  pool.release()
  assert.deepEqual([geometryDisposals, materialDisposals, textureDisposals], [0, 0, 0])
  pool.release()
  assert.deepEqual([geometryDisposals, materialDisposals, textureDisposals], [1, 1, 1])
  assert.equal(pool.disposed, true)
  return 'Shared geometry, material and texture each emit exactly one dispose event at reference count zero.'
})

// ---------- BROWSER PROBES (CROSS-PLATFORM PLAYWRIGHT DISCOVERY) ----------
const launchOpts = {
  headless: true,
  args: [
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    ...(process.platform === 'linux' ? ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'] : []),
  ],
}
if (process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH) {
  launchOpts.executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
}

let browser
try {
  browser = await chromium.launch(launchOpts)
  console.log('Chromium', browser.version(), `(${process.platform})`)
} catch (err) {
  await probe('BROWSER-ENV', () => {
    const e = new Error('Chromium unavailable: ' + err.message)
    e.unverified = true
    throw e
  })
}

if (browser) {
  try {
    const url = pathToFileURL(distPath).href
    const context = await browser.newContext({ offline: true, viewport: { width: 1280, height: 720 } })
    const errors = []
    const requests = []
    const open = async (ctx = context, manual = true) => {
      const p = await ctx.newPage()
      p.setDefaultTimeout(25000)
      p.on('pageerror', (err) => errors.push(err.message))
      p.on('request', (r) => { if (/^https?:/.test(r.url())) requests.push(r.url()) })
      await p.goto(url, { waitUntil: 'domcontentloaded' })
      await p.waitForFunction(() => !!window.render_game_to_text)
      if (manual) await p.evaluate(() => window.advanceTime(0))
      return p
    }
    const page = await open()
    const state = () => page.evaluate(() => JSON.parse(window.render_game_to_text()))
    const advance = (ms) => page.evaluate((t) => window.advanceTime(t), ms)
    const start = async (idx = 0) => {
      await page.locator('#modeList button').nth(idx).click()
      assert.equal((await state()).state, 'game')
    }
    const back = async () => {
      const cur = (await state()).state
      if (cur === 'menu') return
      if (cur === 'setup') {
        await page.click('#cancel')
        return
      }
      if (cur === 'game') await page.keyboard.press('p')
      await page.click('#back')
    }
    const aim = () => page.mouse.move(640, 250)
    const moveIntoRangeAndAim = async () => {
      await page.keyboard.down('w')
      await advance(150)
      await page.keyboard.up('w')
      const s = await state()
      const target = s.enemies[0]
      assert.ok(target, 'expected a first-wave target')
      const point = target.groundNdc
      assert.ok(Number.isFinite(point.x) && Number.isFinite(point.y), 'target ground projection unavailable')
      await page.mouse.move((point.x + 1) * 640, (1 - point.y) * 360)
    }

    const aimEnemy = async (p=page) => {
      const s=await p.evaluate(()=>JSON.parse(window.render_game_to_text())), e=s.enemies[0]
      assert.ok(e)
      const viewport=p.viewportSize()??{width:1280,height:720}
      await p.mouse.move((e.groundNdc.x+1)*viewport.width/2,(1-e.groundNdc.y)*viewport.height/2)
    }
    const hitOnce=async(part,p=page,recovery=true)=>{
      await aimEnemy(p)
      const before=await p.evaluate(()=>JSON.parse(window.render_game_to_text()))
      const wind=[780,780,1380,1380,1560][part]+210*Math.min(before.player.levels[part],12)
      await p.keyboard.press(['KeyJ','KeyK','KeyQ','KeyE','Space'][part])
      const ticks=1+Math.ceil(wind/100)+(recovery?(part<2?14:23):0)
      if(!recovery){await p.evaluate(ms=>window.advanceTime(ms),(ticks-1)*1000/60+.01);await p.evaluate(()=>window.advanceTime(1000/60+.01))}
      else await p.evaluate(ms=>window.advanceTime(ms),ticks*1000/60+.01)
      return p.evaluate(()=>JSON.parse(window.render_game_to_text()))
    }
    await probe('CLOCK-MANUAL-ISOLATION', async () => {
      try {
        await start()
        const before = await state()
        await page.waitForTimeout(900)
        const delayed = await state()
        assert.equal(delayed.clock, before.clock, 'host delay must not advance the manual game clock')
        assert.equal(delayed.player.hp, before.player.hp, 'host delay must not simulate enemy damage')
        assert.equal(delayed.state, 'game')
        assert.equal(await page.locator('#zoomReset').isVisible(), true)
        await advance(100)
        const after = await state()
        assert.ok(Math.abs(after.clock - before.clock - 0.1) < 1e-8, 'six explicit fixed steps must advance 100ms')
      } finally {
        await back()
      }
      return 'Manual clock isolates slow browser command scheduling; explicit fixed steps still execute.'
    })

    await probe('COMBAT-001', async () => {
      for(let i=0;i<5;i++)try{
        await start();await moveIntoRangeAndAim()
        const prep=await hitOnce(i===4?0:4)
        assert.equal(prep.player.kills,0,'first hit must not one-shot wave one')
        await aimEnemy();const key=['q','e','Space'][i-2]
        if(i<2)await page.mouse.down({button:i?'right':'left'});else await page.keyboard.down(key)
        if(i===3)await page.waitForTimeout(900)
        const before=await state();assert.equal(before.player.attacks.length,0,'input event must not arm outside tick')
        await advance(17);const armed=await state();assert.deepEqual(armed.player.attacks,[i])
        if(i<2)await page.mouse.up({button:i?'right':'left'});else await page.keyboard.up(key)
        await advance(350);const s=await state()
        assert.equal(s.player.height,2.01,`attack ${i} should finish the primed first-wave target`)
        assert.deepEqual(s.player.levels,[0,1,2,3,4].map(v=>Number(v===i)))
      }finally{await back()}
    })
    await probe('R-02-BROWSER-SHAKE-AIM', async () => {
      // Real input events on identical game states after the first KO. Only the
      // wall-clock shake phase changes; the simulation clock stays frozen.
      const cases = []
      for (const phase of [0, Math.PI / .08]) {
        try {
          await start()
          await moveIntoRangeAndAim()
          await hitOnce(0)
          await hitOnce(4,page,false)
          const hit = await state()
          assert.equal(hit.player.kills, 1)
          assert.ok(hit.motion.shake > 0, 'fixture must reproduce active KO shake')
          await page.mouse.move(850, 570)
          const cameraX = await page.evaluate(phase => {
            Object.defineProperty(performance, 'now', { configurable: true, value: () => phase })
            window.advanceTime(0)
            return JSON.parse(window.render_game_to_text()).camera.position[0]
          }, phase)
          await page.keyboard.press('k')
          await advance(400)
          const armed = await state()
          assert.ok(armed.player.attacks.includes(1))
          assert.equal(armed.playerIndicators.length, 1)
          cases.push({ cameraX, rotation: armed.playerIndicators[0].rotZ, clock: armed.clock,
            x: armed.player.x, z: armed.player.z, hp: armed.player.hp })
        } finally {
          await page.evaluate(() => { delete performance.now })
          await back()
        }
      }
      assert.ok(Math.abs(cases[0].cameraX - cases[1].cameraX) > 1e-4,
        'fixture must show different render camera shake phases')
      assert.deepEqual(cases.map(x => [x.clock,x.x,x.z,x.hp]), cases.map(() =>
        [cases[0].clock,cases[0].x,cases[0].z,cases[0].hp]))
      assert.ok(Math.abs(cases[0].rotation - cases[1].rotation) < 1e-9,
        'the same real keyboard attack was aimed differently by cosmetic shake')
      return 'Actual keyboard attack indicators match under opposite cosmetic shake phases.'
    })

    await probe('OFFLINE-002', async () => {
      await page.reload({ waitUntil: 'domcontentloaded' })
      await page.waitForFunction(() => !!window.render_game_to_text)
      await page.evaluate(() => window.advanceTime(0))
      assert.equal((await state()).record, 2.01)
    })

    await probe('OFFLINE-001', async () => {
      try {
        for (let i = 0; i < 3; i++) {
          await start(i)
          await aim()
          const s = await page.evaluate(() => {
            const c = document.querySelector('canvas')
            c.dispatchEvent(new MouseEvent('mousedown', { button: 2, clientX: 640, clientY: 250, bubbles: true }))
            c.dispatchEvent(new MouseEvent('mouseup', { button: 2, clientX: 640, clientY: 250, bubbles: true }))
            window.advanceTime(17)
            return JSON.parse(window.render_game_to_text())
          })
          assert.ok(s.player.cooldown[1] > 0)
          await page.evaluate(() => window.dispatchEvent(new Event('blur')))
          assert.equal((await state()).state, 'pause')
          await page.click('#resume')
          await back()
        }
        assert.deepEqual(requests, [])
        assert.deepEqual(errors, [])
      } finally {
        await back()
      }
    })

    await probe('EFFECTS-001', async () => {
      try {
        await start()
        await aim()
        await page.keyboard.down('Space')
        await advance(350)
        await page.keyboard.up('Space')
        const caption = await page.locator('#caption').boundingBox()
        const aimPoint = await page.locator('#cross').boundingBox()
        assert.ok((await state()).enemies.length >= 3)
        assert.ok(caption.x > aimPoint.x + aimPoint.width)
      } finally {
        await back()
      }
    })

    await probe('RACE-002', async () => {
      try {
        await start(2)
        await moveIntoRangeAndAim()
        const before = (await state()).clock
        await hitOnce(0)
        const cur = await hitOnce(1,page,false)
        assert.ok(cur.player.kills > 0, 'deterministically aimed punch should land a Height Race KO')
        assert.ok(cur.clock - before >= 0.50, 'hit-stop must not slow the real-time race clock')
        await page.keyboard.press('p')
        const paused = (await state()).clock
        await advance(2000)
        assert.equal((await state()).clock, paused)
      } finally {
        await back()
      }
    })

    await probe('SURVIVAL-RETRY', async () => {
      try {
        await start()
        await advance(30000)
        const s0 = await state()
        assert.equal(s0.result, 'loss', `expected deterministic survival defeat; state=${JSON.stringify({ hp: s0.player.hp, enemies: s0.enemies.length, clock: s0.clock, result: s0.result })}`)
        assert.ok(s0.player.dying && s0.player.deathAge > 0, `expected player.deathAge > 0, got ${s0.player.deathAge}`)
        await advance(300)
        const s1 = await state()
        assert.equal(s1.clock, s0.clock)
        assert.equal(s1.player.deathAge, 0.5, 'player knockout should reach full duration')
        await page.locator('#retry').focus()
        await page.locator('#retry').hover()
        await advance(250)
        const focused = await state()
        assert.equal(focused.result, 'loss')
        assert.equal(focused.player.deathAge, s1.player.deathAge)
        assert.equal(focused.player.motionRole, s1.player.motionRole)
        assert.equal(focused.clock, s1.clock)
        await page.click('#retry')
        const s = await state()
        assert.equal(s.player.kills, 0)
        assert.equal(s.player.dying, false)
        assert.equal(s.record, 2.01)
      } finally {
        await back()
      }
    })

    await probe('MR-02-ONE-AUTHORITATIVE-INDICATOR', async () => {
      try {
        await start()
        await aim()
        // Dispatch all 5 keydowns atomically inside one JS turn so slow SwiftShader frames
        // cannot land the 0.13s jabs before all 5 windups are queued.
        const s = await page.evaluate(() => {
          for (const code of ['KeyJ', 'KeyK', 'KeyQ', 'KeyE', 'Space']) {
            window.dispatchEvent(new KeyboardEvent('keydown', { code }))
          }
          window.advanceTime(20)
          const snap = JSON.parse(window.render_game_to_text())
          for (const code of ['KeyJ', 'KeyK', 'KeyQ', 'KeyE', 'Space']) {
            window.dispatchEvent(new KeyboardEvent('keyup', { code }))
          }
          return snap
        })
        assert.deepEqual(s.player.attacks,[0],'same-tick chord selects one stable attack')
        assert.equal(s.playerIndicators.length,1,'one indicator for the one authorized player windup')
      } finally {
        await back()
      }
    })

    await probe('GB-06-PRODUCTION-CAMERA', async () => {
      try {
        await start()
        const s = await state()
        assert.ok(s.playerBounds, 'playerBounds missing from production telemetry')
        assert.equal(s.playerBounds.cornersNdc.length, 8, 'all eight posed-mesh corners must be projected')
        for (const corner of s.playerBounds.cornersNdc) {
          assert.ok(Math.abs(corner.x) < 0.95, 'horizontal mesh corner clipped: ' + corner.x)
          assert.ok(Math.abs(corner.y) < 0.95, 'vertical mesh corner clipped: ' + corner.y)
          assert.ok(corner.z >= -1 && corner.z <= 1, 'mesh corner outside depth clip: ' + corner.z)
        }
        assert.ok(Math.abs(s.playerBounds.headNdc.y) < 0.95)
        assert.ok(Math.abs(s.playerBounds.feetNdc.y) < 0.95)
        await page.mouse.move(640, 360)
        await page.mouse.wheel(0, 180)
        await advance(250)
        assert.ok((await state()).camera.zoomTarget > 1)
        await page.keyboard.press('v')
        await advance(200)
        assert.equal((await state()).camera.overview, true)
        const overview = await state()
        for (const corner of overview.playerBounds.cornersNdc) {
          assert.ok(Math.abs(corner.x) < 0.95)
          assert.ok(Math.abs(corner.y) < 0.95)
          assert.ok(corner.z >= -1 && corner.z <= 1)
        }
        await page.keyboard.press('r')
        await advance(200)
        assert.equal((await state()).camera.overview, false)
        assert.equal((await state()).camera.zoomTarget, 1)
      } finally {
        await back()
      }
    })

    await probe('IMPORT-002', async () => {
      for (const file of [makeGlbFixture('truncated'), makeGlbFixture('externalTexture')]) {
        await page.setInputFiles('#file', file)
        await page.waitForFunction(() => /GLB|textures/.test(document.querySelector('#msg').textContent))
        assert.equal((await state()).model, 'Frank the Tank')
      }
    })

    await probe('A-GLB-TEXTURE-BUDGET-RECOVERY', async () => {
      try {
        await page.setInputFiles('#file', texturedGlb(true))
        await page.waitForFunction(() => /oversized integer/.test(document.querySelector('#msg').textContent))
        assert.equal((await state()).state, 'menu')
        await page.setInputFiles('#file', texturedGlb())
        await page.waitForSelector('#setup')
        assert.equal(await page.locator('#use').isEnabled(), true)
        await page.click('#cancel')
        assert.equal((await state()).state, 'menu')
        assert.deepEqual(requests, [])
        assert.deepEqual(errors, [])
      } finally {
        await back()
      }
      return 'Oversized PNG rejected before decode; valid embedded PNG imports offline immediately afterward.'
    })

    await probe('R-04-BROWSER-IMPORT-DEADLINE', async () => {
      // Accelerate only the production import deadline, not simulation time.
      // The File read remains genuinely unsettled until explicitly released.
      await page.evaluate(() => {
        const read = File.prototype.arrayBuffer
        const timeout = window.setTimeout
        window.__restoreImportDeadlineProbe = () => {
          File.prototype.arrayBuffer = read
          window.setTimeout = timeout
          window.__resumeDeadlineFile?.()
          delete window.__resumeDeadlineFile
          delete window.__fireImportDeadline
          delete window.__restoreImportDeadlineProbe
        }
        File.prototype.arrayBuffer = async function () {
          if (this.name === 'StalledDeadline.glb') await new Promise(r => { window.__resumeDeadlineFile = r })
          return read.call(this)
        }
        window.setTimeout = function (fn, ms, ...args) {
          if (ms === 60_000) window.__fireImportDeadline = () => fn(...args)
          return timeout.call(window, fn, ms, ...args)
        }
      })
      try {
        await page.setInputFiles('#file', { ...makeGlbFixture('validWeighted'), name: 'StalledDeadline.glb' })
        await page.waitForFunction(() => !!window.__resumeDeadlineFile)
        assert.ok(await page.evaluate(() => typeof window.__fireImportDeadline === 'function'), 'no production deadline scheduled')
        const before = await state()
        assert.equal(before.assets.reads, 1)
        await page.evaluate(() => window.__fireImportDeadline())
        await page.waitForFunction(() => /timed out.*reload clears custom fighters/i.test(document.querySelector('#msg').textContent))
        const stalled = await state()
        assert.equal(stalled.state, 'menu')
        assert.equal(stalled.assets.reads, 1)
        assert.equal(stalled.assets.stalledRequests, 1)
        assert.equal(stalled.assets.reservedSourceBytes, before.assets.reservedSourceBytes)
        // An unrelated current file can still finish while the old read is held.
        await page.setInputFiles('#file', { ...makeGlbFixture('validRigid'), name: 'Recovery.glb' })
        await page.waitForSelector('#setup')
        assert.equal(await page.locator('#use').isEnabled(), true)
        await page.click('#cancel')
        await page.evaluate(() => window.__resumeDeadlineFile())
        await page.waitForFunction(() => {
          const a = JSON.parse(window.render_game_to_text()).assets
          return a.reads === 0 && a.stalledRequests === 0 && a.reservedSourceBytes === 0
        })
        assert.equal((await state()).state, 'menu')
        assert.deepEqual(requests, [])
        assert.deepEqual(errors, [])
      } finally {
        await page.evaluate(() => window.__restoreImportDeadlineProbe?.())
        await back()
      }
      return 'Visible timeout, held reservation, valid subsequent import, late read cannot reopen preview.'
    })

    await probe('IMPORT-001', async () => {
      try {
        await page.setInputFiles('#file', makeGlbFixture('missingLabel'))
        await page.waitForSelector('#setup')
        assert.match(await page.locator('#issue').innerText(), /missing/)
        await page.click('#cancel')
        await page.setInputFiles('#file', makeGlbFixture('validWeighted'))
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
          await advance(850)
        }
        assert.deepEqual((await state()).preview.levels, [1, 1, 1, 1, 1])
        await page.click('#use')
        await start()
        const customState = await state()
        assert.equal(customState.player.height, 1.8)
        assert.equal(customState.playerBounds.cornersNdc.length, 8)
        for (const corner of customState.playerBounds.cornersNdc) {
          assert.ok(Math.abs(corner.x) < 0.95)
          assert.ok(Math.abs(corner.y) < 0.95)
          assert.ok(corner.z >= -1 && corner.z <= 1)
        }
      } finally {
        await back()
      }
    })

    await probe('GB-14', async () => {
      try {
        await page.setInputFiles('#file', makeGlbFixture('validWeighted'))
        await page.waitForSelector('#setup')
        await page.locator('#joints select').first().selectOption('0')
        const allowed = await page.locator('#use').isEnabled()
        assert.equal(allowed, false)
      } finally {
        await back()
      }
    })

    await probe('GB-15', async () => {
      try {
        await page.setInputFiles('#file', makeGlbFixture('validWeighted'))
        await page.waitForSelector('#setup')
        await page.locator('#preview button').first().click()
        await advance(600)
        const oldHeight = (await state()).preview.height
        await page.locator('#joints select').first().selectOption('0')
        assert.equal(oldHeight, 2.01)
        assert.equal((await state()).preview, undefined, 'invalid torso remap must clear preview')
        assert.equal(await page.locator('#use').isDisabled(), true)
        await page.click('#cancel')
        await page.evaluate(() => {
          const orig = File.prototype.arrayBuffer
          File.prototype.arrayBuffer = async function () {
            if (this.name === 'Older.glb') await new Promise((r) => (window.resumeOlder = r))
            return orig.call(this)
          }
        })
        await page.setInputFiles('#file', { ...makeGlbFixture('validWeighted'), name: 'Older.glb' })
        await page.setInputFiles('#file', { ...makeGlbFixture('validWeighted'), name: 'Newer.glb' })
        await page.waitForSelector('#setup')
        await page.click('#use')
        await page.evaluate(() => window.resumeOlder())
        await page.waitForTimeout(250)
        assert.equal((await state()).state, 'menu')
      } finally {
        await back()
      }
    })

    await probe('GB-16', async () => {
      try {
        await start()
        await page.mouse.move(640, 250)
        await page.locator('canvas').dispatchEvent('mousedown', { button: 3, clientX: 640, clientY: 250 })
        assert.equal((await state()).player.cooldown[1], 0)
        await page.mouse.down({ button: 'right' })
        await page.locator('canvas').dispatchEvent('mouseup', { button: 1 })
        await advance(500)
        assert.ok((await state()).player.cooldown[1] > 0)
        await page.mouse.up({ button: 'right' })
        await advance(1200)
        const released = await state()
        assert.equal(released.player.cooldown[1], 0, 'right punch cooldown should drain after release')
        assert.equal(released.player.attacks.includes(1), false, 'released right button must not queue another punch')
      } finally {
        await back()
      }
    })

    await probe('GB-19-ENDURANCE-RENDERED', async () => {
      try {
        await start()
        await aim()
        await page.keyboard.down('j')
        await page.keyboard.down('k')
        await advance(3000)
        await page.keyboard.up('j')
        await page.keyboard.up('k')
        const s = await state()
        assert.ok(s.effects <= 320, `effects exceeded cap: ${s.effects}`)
        assert.ok(s.corpses < 20, `corpses unbounded: ${s.corpses}`)
      } finally {
        await back()
      }
    })

    await probe('GB-20', async () => {
      await page.setViewportSize({ width: 320, height: 640 })
      await start()
      const box = await page.locator('#moves').boundingBox()
      const overlap = await page.evaluate(() => {
        const a = document.querySelector('.stats').getBoundingClientRect()
        const b = document.querySelector('#tools').getBoundingClientRect()
        return a.right > b.left && a.bottom > b.top
      })
      assert.ok(box.x >= 0 && box.x + box.width <= 320 && !overlap)
    })

    await probe('B-ASSET-REGISTRY-LIFECYCLE', async () => {
      await page.setViewportSize({ width: 1280, height: 720 })
      await page.reload({ waitUntil: 'domcontentloaded' })
      await page.waitForFunction(() => !!window.render_game_to_text)
      const add = async f => {
        await page.setInputFiles('#file', f)
        await page.waitForSelector('#setup')
        assert.ok(await page.locator('#use').isEnabled())
        await page.click('#use')
        await page.waitForSelector('#menu')
      }
      const replace = async f => {
        const chooser = page.waitForEvent('filechooser')
        await page.click('#replace')
        await (await chooser).setFiles(f)
      }
      await add({ ...makeGlbFixture('validWeighted'), name: 'Roster-A.glb' })
      await add({ ...makeGlbFixture('validRigid'), name: 'Roster-B.glb' })
      assert.equal((await state()).assets.registered, 2)
      await page.click('#prev')
      await page.waitForFunction(() => JSON.parse(window.render_game_to_text()).model === 'Roster-A')
      await add({ ...makeGlbFixture('validWeighted'), name: 'Duplicate.glb' })
      assert.equal((await state()).model, 'Roster-A')
      assert.equal((await state()).assets.registered, 2)
      await replace(makeGlbFixture('truncated'))
      await page.waitForFunction(() => /GLB/.test(document.querySelector('#msg').textContent) && !/Loading/.test(document.querySelector('#msg').textContent))
      assert.equal((await state()).model, 'Roster-A')
      assert.equal((await state()).assets.registered, 2)
      await replace({ ...mutateGlb(g => { g.nodes[0].name = 'ReplacementRoot' }), name: 'Replacement.glb' })
      await page.waitForSelector('#setup')
      await page.click('#use')
      await page.waitForFunction(() => JSON.parse(window.render_game_to_text()).model === 'Replacement')
      assert.equal((await state()).assets.registered, 2)
      await page.click('#remove')
      assert.equal((await state()).model, 'Frank the Tank')
      await page.click('#prev')
      await page.waitForFunction(() => JSON.parse(window.render_game_to_text()).model === 'Roster-B')
      await page.click('#remove')
      assert.equal((await state()).assets.registered, 0)
      assert.equal((await state()).assets.instances, 0)
      assert.equal((await state()).assets.sourceBytes, 0)
      assert.deepEqual(requests, [])
      assert.deepEqual(errors, [])
    })

    await probe('B-BITMAP-FINAL-RELEASE', async () => {
      await page.evaluate(() => {
        window.closedBitmaps = 0
        const close = ImageBitmap.prototype.close
        ImageBitmap.prototype.close = function () { window.closedBitmaps++; return close.call(this) }
      })
      await page.setInputFiles('#file', texturedGlb())
      await page.waitForSelector('#setup')
      await page.click('#use')
      await page.waitForSelector('#menu')
      await page.click('#remove')
      assert.equal((await state()).assets.registered, 0)
      assert.equal((await state()).assets.sourceBytes, 0)
      assert.equal((await state()).assets.resourceBytes, 0)
      assert.ok(await page.evaluate(() => window.closedBitmaps > 0))
      assert.deepEqual(requests, [])
      assert.deepEqual(errors, [])
    })

    // Close primary WebGL context before launching isolated contexts so SwiftShader
    // on Windows/macOS runners only ever renders one WebGL context at a time.
    await context.close()

    // Isolated browser contexts must run sequentially: only one WebGL/SwiftShader
    // renderer is active at a time on slower macOS/Windows hosted runners.
    await probe('OFFLINE-003-STORAGE-DENIED', async () => {
      const blocked = await browser.newContext({
        offline: true,
        viewport: { width: 1280, height: 720 },
      })
      try {
        await blocked.addInitScript(() =>
          Object.defineProperty(window, 'localStorage', { get() { throw Error('Storage denied') } }),
        )
        const p = await open(blocked)
        await p.click('#start-btn')
        assert.match(await p.locator('#goal').innerText(), /SESSION/)
      } finally {
        await blocked.close()
      }
    })

    await probe('GB-17', async () => {
      const c2 = await browser.newContext({ offline: true, viewport: { width: 1280, height: 720 } })
      try {
        await c2.addInitScript(() => {
          let tick
          window.requestAnimationFrame = (fn) => { tick = fn; return 1 }
          window.frameAt = (n) => tick(n)
        })
        const p2 = await open(c2, false)
        await p2.evaluate(() => {
          window.frameAt(1000)
          document.querySelector('#start-btn').click()
          window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyD' }))
          window.frameAt(2000)
        })
        const s = await p2.evaluate(() => JSON.parse(window.render_game_to_text()))
        assert.ok(s.clock < 0.2)
      } finally {
        await c2.close()
      }
    })

    await probe('GB-18', async () => {
      const c3 = await browser.newContext({ offline: true })
      try {
        await c3.addInitScript(() => {
          window.AudioContext = class { constructor() { throw Error('Audio blocked') } }
          window.__spoke = 0
          if (window.speechSynthesis) {
            window.speechSynthesis.getVoices = () => [{ name: 'Cloud', lang: 'en-US', localService: false }]
            window.speechSynthesis.speak = () => { window.__spoke++ }
          }
        })
        const p3 = await open(c3)
        await p3.click('#start-btn')
        const res = await p3.evaluate(() => ({
          state: JSON.parse(window.render_game_to_text()).state,
          spoke: window.__spoke,
        }))
        assert.equal(res.state, 'game')
        assert.equal(res.spoke, 0)
      } finally {
        await c3.close()
      }
    })

    await probe('REDUCED-MOTION-COMFORT', async () => {
      const c4 = await browser.newContext({ offline: true, reducedMotion: 'reduce' })
      try {
        const p4 = await open(c4)
        await p4.click('#start-btn')
        assert.equal(await p4.evaluate(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches), true)
        assert.equal((await p4.evaluate(() => JSON.parse(window.render_game_to_text()).state)), 'game')
        await p4.keyboard.down('w')
        await p4.evaluate(() => window.advanceTime(150))
        await p4.keyboard.up('w')
        const target = await p4.evaluate(() => JSON.parse(window.render_game_to_text()).enemies[0])
        assert.ok(target, 'reduced-motion test needs a first-wave target')
        await p4.mouse.move((target.groundNdc.x + 1) * 640, (1 - target.groundNdc.y) * 360)
        const firstHit=await hitOnce(0,p4,false)
        assert.equal(firstHit.motion.reduced,true);assert.equal(firstHit.motion.slowMotion,0)
        assert.ok(firstHit.effects<=2,'reduced-motion hit particle count exceeded')
        await p4.evaluate(()=>window.advanceTime(250))
        const reducedState=await hitOnce(1,p4,false)
        assert.ok(reducedState.player.kills > 0, 'reduced-motion gameplay probe must land a KO')
        assert.equal(reducedState.motion.reduced, true)
        assert.equal(reducedState.motion.slowMotion, 0)
        assert.ok(reducedState.effects <= 5, 'reduced-motion KO particle count exceeded: ' + reducedState.effects)
      } finally {
        await c4.close()
      }
    })
    // Contexts have closed, but the original Chromium/GPU process has served
    // the complete preceding suite. End it before the independent heavy probes.
    assert.equal(browser.contexts().length, 0, 'primary verify browser left a context open')
    await browser.close()
    browser = undefined
    const isolatedProbe = (id, run) => probe(id, async () => {
      const started = performance.now()
      console.log(`BROWSER-ISOLATION START ${id}`)
      try {
        return await withFreshBrowser(() => chromium.launch(launchOpts), run)
      } finally {
        console.log(`BROWSER-ISOLATION END ${id} ${Math.round(performance.now() - started)}ms`)
      }
    })
    await isolatedProbe('P15-01-CADENCE-PARITY', fresh => cadenceReplay(fresh,url))
    await isolatedProbe('P15-02-RENDERED-LIFECYCLE-ENDURANCE', async fresh =>
      JSON.stringify(await renderedEndurance(fresh,url)))
    await isolatedProbe('P17-02-FRANK-CANONICAL-GROWTH-CONTACT', async fresh => {
      const {rows, ...summary} = await frankPoseProof(fresh,url)
      return JSON.stringify(summary)
    })
    await isolatedProbe('CT04-NEUTRAL-TEMPLATE-CANONICAL-POSE', async fresh => {
      const {rows, ...summary} = await frankPoseProof(fresh,url,'authoring/template/Growbunga-Master-Rig.glb')
      return JSON.stringify(summary)
    })
    await isolatedProbe('P17-02-PRODUCTION-FRANK-IMPORT',async fresh =>
      JSON.stringify(await actualFrankImportProof(fresh,url)))
    await isolatedProbe('P17-02-PRODUCTION-FRANK-EARNED-GROWTH',async fresh =>
      JSON.stringify(await actualFrankRelayProof(fresh,url)))
    await isolatedProbe('P17-03-PRODUCTION-FRANK-COMBO-MOTION',async fresh => JSON.stringify(await actualFrankComboMotionProof(fresh,url)))
    await isolatedProbe('P17-A05-PRODUCTION-SHARED-EMOTE-UI',async fresh => JSON.stringify(await actualEmoteProof(fresh,url)))
  } finally {
    if (browser) await browser.close()
  }
}

const pass = results.filter((r) => r.status === 'PASS').length
const fail = results.filter((r) => r.status === 'FAIL').length
const unv = results.filter((r) => r.status === 'UNVERIFIED').length
console.log(`\nVERIFY SUMMARY: ${pass} PASS, ${fail} FAIL, ${unv} UNVERIFIED (${results.length} total probes)`)
if (fail > 0 || unv > 0) process.exit(1)
