import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'

/** The clock and real app rAF callbacks are driven by the same schedule; only presentation target changes. */
export async function cadenceReplay(browser, url) {
  const cases = []
  for (const fps of ['30', '60', 'display']) {
    const context = await browser.newContext({ offline: true, viewport: { width: 960, height: 640 } })
    try {
      const errors = []
      await context.addInitScript(() => {
        let raf, now = 0
        Object.defineProperty(performance, 'now', { configurable: true, value: () => now })
        window.requestAnimationFrame = fn => { raf = fn; return 1 }
        window.tick = n => { now += n; raf(now) }
        window.draws = 0
        for (const name of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']) {
          const proto = WebGL2RenderingContext.prototype, original = proto[name]
          proto[name] = function (...args) { window.draws++; return original.apply(this, args) }
        }
      })
      const page = await context.newPage()
      page.on('pageerror', error => errors.push(error.message))
      await page.goto(url, { waitUntil: 'domcontentloaded' })
      await page.waitForFunction(() => typeof window.render_game_to_text === 'function')
      const receipt = await page.evaluate(fps => {
        const read = () => JSON.parse(window.render_game_to_text())
        const event = (type, code) => window.dispatchEvent(new KeyboardEvent(type, { code }))
        const tick = () => window.tick(1000 / 60 + .001)
        const point = (x,y) => {
          const r = document.querySelector('canvas').getBoundingClientRect()
          window.dispatchEvent(new MouseEvent('mousemove',{clientX:r.left+r.width*x,clientY:r.top+r.height*y}))
        }
        const q = document.querySelector('#quality'), s = document.querySelector('#fps')
        q.value = 'high'; q.dispatchEvent(new Event('change'))
        s.value = fps; s.dispatchEvent(new Event('change'))
        document.querySelector('#start-btn').click()
        window.draws = 0
        point(.88,.65)
        event('keydown','KeyD'); tick(); event('keyup','KeyD')
        const first = read()
        const firstDraws = window.draws
        event('keydown','KeyJ')
        event('keyup','KeyJ');tick()
        const armed = read()
        // Intentional camera and pose changes on equal simulation ticks.
        event('keydown','Equal'); event('keyup','Equal')
        for(let i=0;i<14;i++)tick()
        point(.2,.6); event('keydown','KeyK'); event('keyup','KeyK')
        for(let i=0;i<8;i++)tick()
        const second = read()
        for(let i=0;i<18;i++)tick()
        const final = read()
        const logic = s => ({
          clock:s.clock, hp:s.player.hp, x:s.player.x, z:s.player.z, aim:s.player.aim,
          height:s.player.height, kills:s.player.kills, levels:s.player.levels,
          attacks:s.player.attacks, cooldown:s.player.cooldown,
          enemies:s.enemies.map(e=>[e.id,e.x,e.z,e.hp,e.aim,e.attacks]),
          zoom:s.camera.zoom, zoomTarget:s.camera.zoomTarget
        })
        return {target:first.performance.target, firstDraws, draws:window.draws,
          first:logic(first), armed:logic(armed), second:logic(second), final:logic(final)}
      },fps)
      assert.deepEqual(errors, [])
      assert.equal(receipt.target, fps === 'display' ? fps : Number(fps))
      assert.ok(receipt.armed.attacks.includes(0), 'actual left-punch input must arm')
      assert.ok(receipt.second.attacks.includes(1), 'actual right-punch input must arm')
      cases.push(receipt)
    } finally { await context.close() }
  }
  // Prove this actually exercised skipped presentation, not three identical render schedules.
  assert.equal(cases[0].firstDraws, 0, '30 target must skip the first draw')
  assert.ok(cases[1].firstDraws > 0 && cases[2].firstDraws > 0)
  assert.ok(cases[0].draws < cases[1].draws)
  for (const c of cases.slice(1)) {
    assert.equal(c.first.clock, cases[0].first.clock)
    assert.ok(Math.abs(c.armed.aim - cases[0].armed.aim) < 1e-10,
      'P15-01: same fixed-tick pose and cursor changed actual strike angle: '+JSON.stringify(cases.map(x=>[x.target,x.armed.aim])))
    for (const key of ['first','armed','second','final']) {
      assert.deepEqual(c[key],cases[0][key], 'combat state differs at '+key)
    }
  }
  return '30/60/display actual stand-alone callbacks: equal combat trace with distinct draw counts '+cases.map(c=>c.draws).join('/')
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const browser = await chromium.launch({headless:true,...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH}:{}),args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader',...(process.platform==='linux'?['--no-sandbox','--disable-dev-shm-usage']:[])]})
  try { console.log(await cadenceReplay(browser,pathToFileURL(resolve('dist/Growbunga.html')).href)) }
  finally { await browser.close() }
}
