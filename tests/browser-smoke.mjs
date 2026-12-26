import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'

const distPath = resolve('dist/Growbunga.html')
assert.ok(existsSync(distPath), 'dist/Growbunga.html missing — run npm run build first')

const browser = await chromium.launch({
  headless: true,
  ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}),
  args: [
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    ...(process.platform === 'linux' ? ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'] : []),
  ],
})

const pageErrors = []
const consoleErrors = []

try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, offline: true })
  const page = await context.newPage()
  page.on('pageerror', (err) => pageErrors.push(err.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text())
  })

  await page.goto(pathToFileURL(distPath).href, { waitUntil: 'load' })
  await page.waitForTimeout(300)

  const readState = async () => JSON.parse(await page.evaluate(() => window.render_game_to_text()))
  const clickAfterHover = async (selector) => {
    const control = page.locator(selector)
    await control.hover()
    // The UI intentionally animates hovered buttons; let its 120ms transform settle
    // before Playwright's stability check instead of bypassing it with force:true.
    await page.waitForTimeout(150)
    await control.click()
  }
  const clickCameraControl = async (selector) => {
    const ui = await page.evaluate(() => {
      const hud = document.querySelector('#hud')
      const controls = document.querySelector('#cameraTools')
      const button = document.querySelector('#zoomReset')
      const rect = button.getBoundingClientRect()
      const style = getComputedStyle(controls)
      return {
        gameState: JSON.parse(window.render_game_to_text()).state,
        hudHidden: hud.hidden,
        controlsDisplay: style.display,
        controlsVisibility: style.visibility,
        buttonRect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
      }
    })
    assert.equal(ui.gameState, 'game', `camera controls require active gameplay: ${JSON.stringify(ui)}`)
    assert.equal(ui.hudHidden, false, `HUD must be visible during gameplay: ${JSON.stringify(ui)}`)
    assert.notEqual(ui.controlsDisplay, 'none', `camera controls must be laid out: ${JSON.stringify(ui)}`)
    assert.equal(ui.controlsVisibility, 'visible', `camera controls must be visible: ${JSON.stringify(ui)}`)
    assert.ok(ui.buttonRect.width > 0 && ui.buttonRect.height > 0, `reset button has no visible bounds: ${JSON.stringify(ui)}`)
    await page.locator('#cameraTools').scrollIntoViewIfNeeded()
    await page.locator(selector).click()
  }

  // A fresh page runs the actual live rAF loop. Check progress and pause/resume
  // before opting into the existing manual simulation hook for precise UI assertions.
  await page.locator('#start-btn').click()
  await page.waitForFunction(() => {
    const state = JSON.parse(window.render_game_to_text())
    return state.state === 'game' && state.clock >= 0.1
  })
  await page.keyboard.press('KeyP')
  const livePaused = await readState()
  assert.equal(livePaused.state, 'pause')
  await page.waitForTimeout(250)
  assert.equal((await readState()).clock, livePaused.clock)
  await page.keyboard.press('KeyP')
  await page.waitForFunction((clock) => {
    const state = JSON.parse(window.render_game_to_text())
    return state.state === 'game' && state.clock > clock
  }, livePaused.clock)
  await page.keyboard.press('KeyP')
  await page.locator('#back').click()
  await page.evaluate(() => window.advanceTime(0))

  // 1. Menu loads cleanly
  let s = await readState()
  assert.equal(s.state, 'menu')
  assert.equal(s.model, 'Frank the Tank')

  // OS browser shortcuts must not be hijacked by the game's fullscreen binding.
  const shortcutFullscreenCalls = await page.evaluate(() => {
    let calls = 0
    Object.defineProperty(document.documentElement, 'requestFullscreen', {
      configurable: true,
      value: () => { calls++; return Promise.resolve() },
    })
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyF', metaKey: true }))
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyF', ctrlKey: true }))
    return calls
  })
  assert.equal(shortcutFullscreenCalls, 0, 'Cmd/Ctrl+F must remain a browser shortcut')

  // Cycle fighter picker
  await clickAfterHover('#next')
  s = await readState()
  assert.equal(s.model, 'Bun Diesel')
  await clickAfterHover('#next')
  s = await readState()
  assert.equal(s.model, 'Fizz Kid')

  // 2. Start Survival mode
  await clickAfterHover('#start-btn')
  await page.waitForTimeout(150)
  s = await readState()
  assert.equal(s.state, 'game')
  assert.equal(s.mode, 'Survival')
  assert.ok(s.camera.far >= 200)

  // 3. Camera zoom controls: wheel, keys, and on-screen buttons
  const startZoom = s.camera.zoomTarget
  await page.mouse.move(640, 360)
  await page.mouse.wheel(0, 240)
  await page.evaluate(() => window.advanceTime(250))
  s = await readState()
  assert.ok(s.camera.zoomTarget > startZoom, `wheel down should zoom out: ${s.camera.zoomTarget} vs ${startZoom}`)

  const beforeCameraDelay = await readState()
  await page.waitForTimeout(900)
  assert.equal((await readState()).clock, beforeCameraDelay.clock, 'camera controls must not race wall-clock combat')
  await clickCameraControl('#zoomReset')
  await page.evaluate(() => window.advanceTime(250))
  s = await readState()
  assert.equal(s.camera.zoomTarget, 1)
  assert.equal(s.camera.overview, false)

  await page.keyboard.press('KeyV')
  await page.evaluate(() => window.advanceTime(100))
  s = await readState()
  assert.equal(s.camera.overview, true)
  const ariaPressed = await page.getAttribute('#camOverview', 'aria-pressed')
  assert.equal(ariaPressed, 'true')

  await page.keyboard.press('KeyR')
  s = await readState()
  assert.equal(s.camera.overview, false)
  assert.equal(s.camera.zoomTarget, 1)

  // 4. On-screen zoom buttons do not trigger punches
  await clickCameraControl('#zoomIn')
  await page.evaluate(() => window.advanceTime(100))
  s = await readState()
  assert.ok(s.camera.zoomTarget < 1)
  assert.deepEqual(s.player.attacks, [])

  await clickCameraControl('#zoomReset')
  const canvasPoint = await page.evaluate(() => {
    const canvas = document.querySelector('canvas')
    const rect = canvas.getBoundingClientRect()
    const candidates = [
      [rect.left + rect.width * 0.5, rect.top + rect.height * 0.78],
      [rect.left + rect.width * 0.5, rect.top + rect.height * 0.5],
      [rect.left + rect.width * 0.32, rect.top + rect.height * 0.68],
    ]
    for (const [x, y] of candidates) {
      if (document.elementFromPoint(x, y) === canvas) return { x, y, hitCanvas: true }
    }
    const [x, y] = candidates[0]
    return { x, y, hitCanvas: false, topElement: document.elementFromPoint(x, y)?.id ?? document.elementFromPoint(x, y)?.tagName }
  })
  assert.equal(canvasPoint.hitCanvas, true, `mouse test point must hit the renderer canvas: ${JSON.stringify(canvasPoint)}`)
  await page.mouse.move(canvasPoint.x, canvasPoint.y)

  // 5. GB-16: Middle mouse click does NOT punch
  await page.mouse.down({ button: 'middle' })
  await page.mouse.up({ button: 'middle' })
  await page.evaluate(() => window.advanceTime(50))
  s = await readState()
  assert.deepEqual(s.player.attacks, [], 'middle click must not trigger any attack')

  // Left click punches part 0
  await page.mouse.down({ button: 'left' })
  await page.evaluate(() => window.advanceTime(50))
  s = await readState()
  assert.ok(
    s.player.attacks.includes(0),
    `left click should trigger left punch: ${JSON.stringify({ state: s.state, canvasPoint, attacks: s.player.attacks, cooldown: s.player.cooldown })}`,
  )
  await page.mouse.up({ button: 'left' })

  // 6. Pause & Resume freeze clock cleanly
  await page.keyboard.press('KeyP')
  s = await readState()
  assert.equal(s.state, 'pause')
  const pausedClock = s.clock
  await page.waitForTimeout(250)
  // Assert the invariant while still paused. Checking after resume is rAF-scheduling
  // dependent because the first resumed simulation frame may already have advanced.
  s = await readState()
  assert.equal(s.state, 'pause')
  assert.equal(s.clock, pausedClock, 'game clock must remain frozen for the entire paused interval')
  await page.keyboard.press('KeyP')
  s = await readState()
  assert.equal(s.state, 'game')
  await page.evaluate(() => window.advanceTime(100))
  s = await readState()
  assert.ok(s.clock > pausedClock, 'game clock must resume advancing after gameplay resumes')

  // 7. Portrait viewport layout bounds sanity (GB-20)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.evaluate(() => window.advanceTime(100))
  const boxes = await page.evaluate(() => {
    const pick = (sel) => {
      const r = document.querySelector(sel)?.getBoundingClientRect()
      return r ? { left: r.left, right: r.right, top: r.top, bottom: r.bottom } : null
    }
    return {
      stats: pick('.stats'),
      goal: pick('#goal'),
      cameraTools: pick('#cameraTools'),
      moves: pick('#moves'),
    }
  })
  for (const [name, box] of Object.entries(boxes)) {
    assert.ok(box, `${name} should be visible`)
    assert.ok(box.left >= -2 && box.right <= 392, `${name} overflows horizontally: ${JSON.stringify(box)}`)
  }

  assert.equal(pageErrors.length, 0, `page errors: ${pageErrors.join('; ')}`)
  assert.equal(consoleErrors.length, 0, `console errors: ${consoleErrors.join('; ')}`)
  console.log('Browser smoke verification PASSED (offline Chrome, 0 page/console errors)')
} finally {
  await browser.close()
}
