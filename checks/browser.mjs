import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

function fixture(option = '') {
  return {
    name: 'TestBot.glb',
    mimeType: 'model/gltf-binary',
    buffer: execFileSync('python', [
      '-B',
      fileURLToPath(new URL('fixture.py', import.meta.url)),
      option,
    ]),
  }
}

export async function auditBrowser(root, check) {
  const { chromium } = createRequire(join(root, 'package.json'))('playwright')
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader'] })
  console.log('Chromium ' + browser.version())
  const url = pathToFileURL(join(root, 'dist/Growbunga.html')).href
  const context = await browser.newContext({ offline: true, viewport: { width: 1280, height: 720 } })
  const errors = []
  const requests = []
  async function open(ctx = context) {
    const p = await ctx.newPage()
    p.setDefaultTimeout(12000)
    p.on('pageerror', (err) => errors.push(err.message))
    p.on('request', (r) => {
      if (/^https?:/.test(r.url())) requests.push(r.url())
    })
    await p.goto(url)
    await p.waitForFunction(() => !!window.render_game_to_text)
    return p
  }
  try {
    const page = await open()
    const state = () => page.evaluate(() => JSON.parse(window.render_game_to_text()))
    const advance = (ms) => page.evaluate((ms) => window.advanceTime(ms), ms)
    const start = async (index = 0) => {
      await page.locator('#modeList button').nth(index).click()
      assert.equal((await state()).state, 'game')
    }
    const back = async () => {
      if ((await state()).state === 'game') await page.keyboard.press('p')
      await page.click('#back')
    }
    const aim = () => page.mouse.move(640, 250)
    await check('COMBAT-001', async () => {
      for (let i = 0; i < 5; i++) {
        await start()
        await aim()
        const key = ['q', 'e', 'Space'][i - 2]
        if (i < 2) await page.mouse.down({ button: i ? 'right' : 'left' })
        else await page.keyboard.down(key)
        await advance(950)
        if (i < 2) await page.mouse.up({ button: i ? 'right' : 'left' })
        else await page.keyboard.up(key)
        const s = await state()
        assert.equal(s.player.height, 2.01)
        assert.deepEqual(
          s.player.levels,
          [0, 1, 2, 3, 4].map((v) => Number(v === i)),
        )
        await back()
      }
      return 'All five inputs produced the correct single gain and 2.01 m. The main tests cover overlapping windups.'
    })
    await check('OFFLINE-002', async () => {
      await page.reload()
      await page.waitForFunction(() => !!window.render_game_to_text)
      assert.equal((await state()).record, 2.01)
      const blocked = await browser.newContext({ offline: true })
      await blocked.addInitScript(() =>
        Object.defineProperty(window, 'localStorage', {
          get() {
            throw Error('Storage denied')
          },
        }),
      )
      const p = await open(blocked)
      await p.click('#start-btn')
      assert.match(await p.locator('#goal').innerText(), /SESSION/)
      await blocked.close()
      return '2.01 m survived reload. Denied local storage selected session mode.'
    })
    await check('OFFLINE-001', async () => {
      for (let i = 0; i < 3; i++) {
        await start(i)
        await aim()
        await page.mouse.click(640, 250, { button: 'right' })
        await advance(200)
        assert.ok((await state()).player.cooldown[1] > 0)
        await page.evaluate(() => window.dispatchEvent(new Event('blur')))
        assert.equal((await state()).state, 'pause')
        await page.click('#resume')
        await back()
      }
      assert.deepEqual(requests, [])
      assert.deepEqual(errors, [])
      return 'All three modes opened from file with networking disabled. Right punch, blur pause and resume worked. Audio startup exercised, audible output unverified.'
    })
    await check('EFFECTS-001', async () => {
      await start()
      await aim()
      await page.keyboard.down('Space')
      await advance(350)
      await page.keyboard.up('Space')
      const caption = await page.locator('#caption').boundingBox()
      const aimPoint = await page.locator('#cross').boundingBox()
      const crowd = (await state()).enemies.length
      await back()
      assert.ok(crowd >= 3)
      assert.ok(caption.x > aimPoint.x + aimPoint.width)
      return 'PARTIAL: four opponents and the first kill caption at 1280 by 720. The caption cleared the center aim point. Readability across all angles and audible narration remain unverified.'
    })
    await check('RACE-002', async () => {
      await start(2)
      await aim()
      await page.keyboard.down('Space')
      const before = (await state()).clock
      await advance(650)
      await page.keyboard.up('Space')
      const current = await state()
      assert.ok(current.player.kills > 0)
      assert.ok(current.clock - before >= 0.649)
      await page.keyboard.press('p')
      const paused = (await state()).clock
      await advance(2000)
      assert.equal((await state()).clock, paused)
      await back()
      return 'The kill sequence advanced the race clock by at least 0.65 s. Two seconds of paused stepping added zero.'
    })
    await check('SURVIVAL-RETRY', async () => {
      await start()
      await advance(18000)
      assert.equal((await state()).result, 'loss')
      await page.click('#retry')
      const s = await state()
      assert.equal(s.player.kills, 0)
      assert.equal(s.record, 2.01)
      await back()
      return 'Survival defeat and retry reset growth while retaining the best height.'
    })
    await check('IMPORT-002', async () => {
      for (const file of [{ ...fixture(), buffer: Buffer.from([0]) }, fixture('external')]) {
        await page.setInputFiles('#file', file)
        await page.waitForFunction(() => /GLB|textures/.test(document.querySelector('#msg').textContent))
        assert.equal((await state()).model, 'Frank the Tank')
      }
      return 'A truncated file and an external missing texture were rejected. The selected fighter stayed available.'
    })
    await check('IMPORT-001', async () => {
      await page.setInputFiles('#file', fixture('missing'))
      await page.waitForSelector('#setup')
      assert.match(await page.locator('#issue').innerText(), /missing/)
      await page.click('#cancel')
      await page.setInputFiles('#file', fixture())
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
      return 'Missing joint label prompted mapping. Duplicate assignment blocked. Corrected mapping, five previews and 1.80 m start passed on the synthetic rig.'
    })
    await check('GB-14', async () => {
      await page.setInputFiles('#file', fixture())
      await page.waitForSelector('#setup')
      await page.locator('#joints select').first().selectOption('0')
      const allowed = await page.locator('#use').isEnabled()
      await page.click('#cancel')
      assert.equal(allowed, false, 'Torso accepted as an arm with no hierarchy or influence checks')
    })
    await check('GB-15', async () => {
      await page.setInputFiles('#file', fixture())
      await page.waitForSelector('#setup')
      await page.locator('#preview button').first().click()
      await advance(600)
      const oldHeight = (await state()).preview.height
      await page.locator('#joints select').first().selectOption('0')
      const newHeight = (await state()).preview.height
      await page.click('#cancel')
      assert.equal(oldHeight, 2.01)
      assert.equal(newHeight, 1.8)
      await page.evaluate(() => {
        const original = File.prototype.arrayBuffer
        File.prototype.arrayBuffer = async function () {
          if (this.name === 'Older.glb') await new Promise((resolve) => (window.resumeOlder = resolve))
          return original.call(this)
        }
      })
      await page.setInputFiles('#file', { ...fixture(), name: 'Older.glb' })
      await page.setInputFiles('#file', { ...fixture(), name: 'Newer.glb' })
      await page.waitForSelector('#setup')
      await page.click('#use')
      await page.evaluate(() => window.resumeOlder())
      await page.waitForTimeout(300)
      const stale = await state()
      if (stale.state === 'setup') await page.click('#cancel')
      assert.equal(
        stale.state,
        'menu',
        'Older import reopened setup after accepting the newer fighter. Remap and cancel passed.',
      )
      return 'Remap and cancel passed. The slower import was discarded.'
    })
    await check('GB-16', async () => {
      await start()
      await page.locator('canvas').dispatchEvent('mousedown', { button: 3, clientX: 640, clientY: 250 })
      const right = (await state()).player.cooldown[1]
      await back()
      assert.equal(right, 0, 'Mouse button 3 triggered a right punch')
    })
    await check('GB-18', async () => {
      const ctx = await browser.newContext({ offline: true })
      await ctx.addInitScript(() => {
        window.AudioContext = class {
          constructor() {
            throw Error('Audio unavailable')
          }
        }
      })
      const p = await open(ctx)
      await p.click('#start-btn')
      const mode = await p.evaluate(() => JSON.parse(window.render_game_to_text()).state)
      await ctx.close()
      assert.equal(mode, 'game', 'AudioContext failure left the game in ' + mode)
    })
    await check('GB-17', async () => {
      const ctx = await browser.newContext({ offline: true, viewport: { width: 1280, height: 720 } })
      await ctx.addInitScript(() => {
        let tick
        window.requestAnimationFrame = (fn) => {
          tick = fn
          return 1
        }
        window.frameAt = (n) => tick(n)
      })
      const p = await open(ctx)
      await p.evaluate(() => {
        window.frameAt(1000)
        document.querySelector('#start-btn').click()
        window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyD' }))
        window.frameAt(2000)
      })
      const s = await p.evaluate(() => JSON.parse(window.render_game_to_text()))
      await ctx.close()
      assert.ok(
        s.clock < 0.2 || s.player.x > 4,
        'Frame gap advanced ' + s.clock.toFixed(2) + ' s but moved only ' + s.player.x.toFixed(2) + ' m',
      )
    })
    await check('GB-20', async () => {
      await page.setViewportSize({ width: 320, height: 640 })
      await start()
      const box = await page.locator('#moves').boundingBox()
      const overlap = await page.evaluate(() => {
        const a = document.querySelector('.stats').getBoundingClientRect()
        const b = document.querySelector('#tools').getBoundingClientRect()
        return a.right > b.left && a.bottom > b.top
      })
      assert.ok(
        box.x >= 0 && box.x + box.width <= 320 && !overlap,
        '320 px viewport, controls width ' + box.width + ' px, top panels overlap ' + overlap,
      )
    })
  } finally {
    await browser.close()
  }
}
