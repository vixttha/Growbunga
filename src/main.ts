import { Arena, Fighter, Impact, modes, moves, roof } from './game/arena.ts'
import { View } from './scene/view.ts'
import { Sound } from './audio/sound.ts'
import { assignJoints } from './characters/import.ts'

import { AssetManager, type Draft } from './characters/assets.ts'

declare global {
  interface Window {
    render_game_to_text: () => string
    advanceTime: (ms: number) => void
  }
}
const el = (id: string) => document.getElementById(id)!
const view = new View()
const sound = new Sound()
const assets = new AssetManager()
const PREVIEW_MODEL = -1
let draft: Draft | undefined
let draftMapping: number[] | undefined
let draftName = ''
let replaceModel: number | undefined
view.custom = (id) => id === PREVIEW_MODEL && draft && draftMapping ? draft.create(draftMapping) : assets.create(id)
let model = 0
let game: Arena | undefined
let state: 'menu' | 'game' | 'pause' | 'end' | 'setup' = 'menu'
let preview: Fighter | undefined
let demonstration: Arena | undefined
let elapsed = 0
let slow = 0
let lastSlow = -10
let captionTime = 0
let record = 0
let sessionOnly = false
let importToken = 0
const keys = new Set<string>()
const held = new Set<number>()
const bindings: Record<string, number> = { KeyJ: 0, KeyK: 1, KeyQ: 2, KeyE: 3, Space: 4 }
const isReducedMotion = () =>
  typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
const buttons = Array.from(el('modeList').querySelectorAll('button'))
const clock = (seconds: number) =>
  Math.floor(seconds / 60) + ':' + ((Math.floor(seconds * 100) % 6000) / 100).toFixed(2).padStart(5, '0')
const meters = (n: number) => n.toFixed(2) + ' m'
try {
  record = Number(localStorage.getItem('growbunga-record')) || 0
} catch {
  sessionOnly = true
}

const indicators = moves.map((_name, i) => {
  const node = document.createElement('div')
  const label = document.createElement('small')
  label.textContent = ['L CLICK', 'R CLICK', 'Q', 'E', 'SPACE'][i]
  const level = document.createElement('b')
  const bar = document.createElement('i')
  node.append(label, level, bar)
  el('moves').append(node)
  return { level, bar }
})
function syncCameraUI() {
  el('camOverview').setAttribute('aria-pressed', String(view.overview))
}
function change(next: typeof state) {
  state = next
  held.clear()
  keys.clear()
  el('menu').hidden = state !== 'menu'
  el('hud').hidden = state !== 'game'
  el('pause').hidden = state !== 'game'
  el('cover').hidden = state !== 'pause' && state !== 'end'
  el('resume').hidden = state !== 'pause'
  el('retry').hidden = state !== 'end'
  el('setup').hidden = state !== 'setup'
  if (state === 'pause' || state === 'menu' || state === 'end') sound.stop()
  if (state === 'menu') {
    preview = undefined
    demonstration = undefined
    game = undefined
    view.clear()
    view.resetCamera()
    syncCameraUI()
    syncRoster()
  }
}
function impact(e: Impact) {
  if (!game) return
  // GB-03: spawn burst for every affected victim (using exact victim & model).
  view.burst(e)
  sound.impact(e, game.time)
  if (e.firstInSwing && e.attacker.player && e.swingKills > 0) {
    const part = e.stomp ? 'STOMP' : moves[e.part]
    el('caption').textContent = part.toUpperCase() + ' +' + e.swingKills
    captionTime = 0.83
    if (!isReducedMotion() && slow <= 0 && game.time - lastSlow > 1.25) {
      slow = 0.17
      lastSlow = game.time
    }
    if (game.mode === 'Survival' && game.player.size > record) {
      record = game.player.size
      try {
        localStorage.setItem('growbunga-record', String(record))
      } catch {
        sessionOnly = true
      }
    }
  }
}
function start(mode: (typeof modes)[number]) {
  importToken++
  sound.start()
  view.clear()
  view.resetCamera()
  syncCameraUI()
  game = new Arena(mode, model, impact)
  slow = captionTime = 0
  lastSlow = -10
  last = performance.now()
  remaining = 0
  change('game')
  view.cursor.set(0, 0.24)
  view.play(game, 0)
  hud(game)
  sound.speak(
    mode === 'Survival'
      ? 'Survive the food chain.'
      : mode === 'Boss Fight'
        ? 'The giant awaits.'
        : 'Rise above the city.',
  )
}
function hud(g: Arena) {
  const p = g.player
  el('health').textContent = p.hp + ' HP'
  el('health').style.background = 'linear-gradient(90deg,#ff336c ' + p.hp + '%,#4f365d ' + p.hp + '%)'
  el('meter').textContent = meters(p.size)
  el('score').textContent = p.kills + ' KOs  ·  ' + assets.name(p.model).toUpperCase()
  const goal =
    g.mode === 'Height Race'
      ? clock(g.time) + '  /  BEAT ' + meters(roof)
      : g.mode === 'Boss Fight' && g.wave === 4
        ? 'GIANT  ·  ' + (g.enemies[0]?.hp ?? 0) + ' HP'
        : 'WAVE ' +
          g.wave +
          (g.mode === 'Survival'
            ? '  ·  ' + (sessionOnly ? 'SESSION' : 'BEST') + ' ' + meters(record)
            : ' / 3')
  el('goal').textContent = goal
  const flashScale = isReducedMotion() ? 0.35 : 1
  el('damage').style.opacity = String(Math.min(1, p.flash * 6) * flashScale)
  el('caption').style.opacity = String(Math.min(1, captionTime * 5))
  el('cross').style.left = (view.cursor.x + 1) * 50 + '%'
  el('cross').style.top = (1 - view.cursor.y) * 50 + '%'
  indicators.forEach(({ level, bar }, i) => {
    level.textContent =
      (i === 2 || i === 3) && p.levels[i] >= 4 ? 'STOMP ' + p.levels[i] : '+' + p.levels[i]
    bar.style.width = Math.max(0, 100 - p.cooldown[i] * 150) + '%'
  })
}
function pause() {
  if (state !== 'game') return
  change('pause')
  el('title').textContent = 'Paused'
  el('summary').textContent =
    'WASD to move · Mouse to aim · Click or J/K to punch · Q/E to kick · Space to headbutt · Wheel/+/- zoom · R reset · V overview'
}
function finish(g: Arena) {
  change('end')
  const win = g.result === 'win'
  el('title').textContent = win
    ? g.mode === 'Height Race'
      ? 'Skyline cleared!'
      : 'Giant down!'
    : 'You got bonked'
  el('summary').textContent =
    meters(g.player.size) +
    '  ·  ' +
    g.player.kills +
    ' KOs  ·  ' +
    clock(g.time) +
    (g.mode === 'Survival' ? '  ·  Best ' + meters(record) : '')
  sound.speak(win ? 'A monumental victory.' : 'The snack legend rests.')
}
buttons.forEach((button, i) => (button.onclick = () => start(modes[i])))
el('pause').onclick = pause
el('back').onclick = () => change('menu')
el('resume').onclick = () => {
  sound.start()
  last = performance.now()
  remaining = 0
  change('game')
}
el('retry').onclick = () => {
  if (game) start(game.mode)
}
el('sound').onclick = () => {
  sound.enabled = !sound.enabled
  el('sound').textContent = sound.enabled ? 'Sound on' : 'Sound off'
  if (sound.enabled) sound.start()
  else sound.stop()
}
// Phase D camera buttons — isolated from combat mouse handlers
el('zoomOut').onclick = (e) => {
  e.stopPropagation()
  view.zoomBy(1.22)
}
el('zoomIn').onclick = (e) => {
  e.stopPropagation()
  view.zoomBy(1 / 1.22)
}
el('zoomReset').onclick = (e) => {
  e.stopPropagation()
  view.resetCamera()
  syncCameraUI()
}
el('camOverview').onclick = (e) => {
  e.stopPropagation()
  view.toggleOverview()
  syncCameraUI()
}
function syncRoster() {
  el('name').textContent = assets.name(model)
  el('assetActions').hidden = !assets.get(model)
}
async function choose(n: number) {
  const ids = assets.models()
  const target = ids[(ids.indexOf(model) + n + ids.length) % ids.length]
  const token = ++importToken
  try {
    await assets.select(target, () => token === importToken && state === 'menu')
    if (token !== importToken || state !== 'menu') return
    view.clear()
    model = target
    el('msg').textContent = ''
    syncRoster()
  } catch (error) { if (token === importToken) showImportError(error) }
}
el('prev').onclick = () => void choose(-1)
el('next').onclick = () => void choose(1)
el('import').onclick = () => { replaceModel = undefined; el('file').click() }
el('replace').onclick = () => { replaceModel = model; el('file').click() }
el('remove').onclick = () => {
  if (!assets.get(model)) return
  importToken++
  view.clear()
  assets.remove(model)
  model = assets.selectedModel
  syncRoster()
  el('msg').textContent = 'Imported fighter removed.'
}
const input = el('file') as HTMLInputElement
const use = el('use') as HTMLButtonElement
input.addEventListener('cancel', () => { replaceModel = undefined })
function closeDraft() {
  view.clear()
  draft?.release()
  draft = undefined
  draftMapping = undefined
  draftName = ''
  preview = undefined
  demonstration = undefined
}
function showImportError(error: unknown) {
  el('msg').textContent = error instanceof Error && error.message.length < 120
    ? error.message : 'Could not load this model. Choose a self-contained GLB.'
}
el('cancel').onclick = () => {
  importToken++
  closeDraft()
  change('menu')
}
input.onchange = async () => {
  const file = input.files?.[0]
  input.value = ''
  const replacing = replaceModel
  replaceModel = undefined
  if (!file || state !== 'menu') return
  const token = ++importToken
  el('msg').textContent = 'Loading fighter…'
  try {
    const imported = await assets.prepare(file, () => token === importToken && state === 'menu')
    if (token !== importToken || state !== 'menu') { imported.release(); return }
    draft = imported
    draftName = file.name.replace(/\.glb$/i, '').slice(0, 128) || 'Imported fighter'
    el('msg').textContent = ''
    change('setup')
    assignJoints([...imported.names], (map) => {
      const issue = imported.validate(map)
      use.disabled = !!issue
      el('issue').textContent = issue ?? 'Try each move to preview its growth.'
      el('preview').replaceChildren()
      preview = undefined
      demonstration = undefined
      draftMapping = undefined
      view.clear()
      if (issue) return
      draftMapping = [...map]
      demonstration = new Arena('Survival', PREVIEW_MODEL)
      preview = demonstration.player
      preview.z = 0
      preview.facing = 0
      moves.forEach((move, i) => {
        const button = document.createElement('button')
        button.textContent = move
        button.onclick = () => {
          if (!preview || !demonstration) return
          preview.attacks = []
          preview.cooldown[i] = 0
          const target = new Fighter(1, 0, 0, 1.4, 1)
          target.wait = 10
          demonstration.enemies = [target]
          demonstration.strike(preview, i, 0)
        }
        el('preview').append(button)
      })
    })
    use.onclick = () => {
      if (!draftMapping || draft !== imported) return
      try {
        const selected = assets.commit(imported, draftMapping, draftName, replacing)
        model = selected.model
        closeDraft()
        change('menu')
      } catch (error) {
        el('issue').textContent = error instanceof Error ? error.message : 'Character registration failed.'
      }
    }
  } catch (error) {
    if (token !== importToken) return
    if (draft) el('cancel').click()
    showImportError(error)
  }
}
window.addEventListener('blur', pause)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause()
})
window.addEventListener('keydown', (e) => {
  if (e.repeat) return
  if (e.metaKey || e.ctrlKey) {
    // OS/browser shortcuts must win; clear held state because Cmd/Ctrl can swallow keyup.
    keys.clear()
    held.clear()
    return
  }
  if (e.code === 'KeyF' && state !== 'setup') {
    try {
      if (document.fullscreenElement) void document.exitFullscreen?.().catch(() => {})
      else void document.documentElement.requestFullscreen?.().catch(() => {})
    } catch {
      // Ignore fullscreen denial on restricted browsers.
    }
  }
  if (e.code === 'Escape' || e.code === 'KeyP') {
    if (state === 'pause') el('resume').click()
    else if (state === 'setup') el('cancel').click()
    else if (state === 'game') pause()
  }
  if (state !== 'game') return
  // Phase D camera keyboard controls
  if (e.code === 'Equal' || e.code === 'NumpadAdd') {
    view.zoomBy(1 / 1.2)
    return
  }
  if (e.code === 'Minus' || e.code === 'NumpadSubtract') {
    view.zoomBy(1.2)
    return
  }
  if (e.code === 'KeyR' || e.code === 'Digit0') {
    view.resetCamera()
    syncCameraUI()
    return
  }
  if (e.code === 'KeyV') {
    view.toggleOverview()
    syncCameraUI()
    return
  }
  if (e.code === 'Space') e.preventDefault()
  keys.add(e.code)
  if (e.code in bindings) {
    const part = bindings[e.code]
    held.add(part)
    if (game) game.strike(game.player, part, view.aim(game.player))
  }
})
window.addEventListener('keyup', (e) => {
  keys.delete(e.code)
  if (e.code in bindings) held.delete(bindings[e.code])
})
window.addEventListener('mousemove', (e) =>
  view.cursor.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2),
)
const canvas = view.renderer.domElement
canvas.addEventListener('contextmenu', (e) => e.preventDefault())
// Phase D scroll wheel zoom (normalized for Windows/Linux wheel + macOS inertial trackpads)
canvas.addEventListener(
  'wheel',
  (e) => {
    if (state !== 'game') return
    e.preventDefault()
    if (e.deltaY === 0) return
    const scale = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? innerHeight : 1
    const pixels = Math.max(-180, Math.min(180, e.deltaY * scale))
    const factor = Math.pow(1.0018, pixels)
    view.zoomBy(factor)
  },
  { passive: false },
)
// GB-16: strictly restrict combat mouse buttons to left (0) and right (2).
canvas.addEventListener('mousedown', (e) => {
  if (state !== 'game' || !game || (e.button !== 0 && e.button !== 2)) return
  view.cursor.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2)
  const part = e.button === 0 ? 0 : 1
  held.add(part)
  game.strike(game.player, part, view.aim(game.player))
})
window.addEventListener('mouseup', (e) => {
  if (e.button !== 0 && e.button !== 2) return
  held.delete(e.button === 0 ? 0 : 1)
})

function step(dt: number) {
  elapsed += dt
  if (state === 'setup' && preview && demonstration) {
    if (preview.attacks.length || demonstration.corpses.length) {
      demonstration.step(dt, 0, 0, 0)
    }
    return
  }
  if (state === 'end' && game) {
    // GB-10 & MR-01: advance player & enemy death visuals without altering result or clock.
    game.stepVisuals(dt)
    return
  }
  if (state !== 'game' || !game) return
  const g = game
  const angle = view.aim(g.player)
  for (const part of held) g.strike(g.player, part, angle)
  const x = Number(keys.has('KeyD')) - Number(keys.has('KeyA'))
  const z = Number(keys.has('KeyS')) - Number(keys.has('KeyW'))
  const delta = dt * (slow > 0 ? 0.39 : 1)
  slow = Math.max(0, slow - dt)
  captionTime = Math.max(0, captionTime - dt)
  // Simulation slows during hit-stop; the separate clockStep stays real-time for Height Race.
  g.step(delta, x, z, angle, dt)
  if (g.result) finish(g)
}
function draw(dt: number) {
  if ((state === 'game' || state === 'end') && game) {
    view.play(game, dt)
    if (state === 'game') hud(game)
  } else if (state === 'menu' || state === 'setup')
    view.menu(model, elapsed, state === 'setup' ? preview : undefined)
}
function info(f: Fighter) {
  return {
    id: f.id,
    model: f.model === PREVIEW_MODEL ? draftName : assets.name(f.model),
    x: f.x,
    z: f.z,
    groundNdc: view.projectPoint(f.x, 0, f.z),
    hp: f.hp,
    height: f.size,
    kills: f.kills,
    levels: f.levels,
    aim: f.facing,
    attacks: f.attacks.map((a) => a.part),
    cooldown: f.cooldown,
    dying: !!f.death,
    deathAge: f.death?.age ?? 0,
  }
}
window.render_game_to_text = () =>
  JSON.stringify({
    state,
    model: assets.name(model),
    mode: game?.mode,
    clock: game?.time,
    wave: game?.wave,
    result: game?.result,
    axes: 'x right, z down, origin center, bounds ±14',
    moves,
    camera: view.cameraState(),
    playerBounds: game ? view.projectFighterBounds(game.player) : null,
    playerIndicators: game ? view.activeIndicatorInfo(game.player) : [],
    player: game ? info(game.player) : undefined,
    enemies: game?.enemies.map(info),
    corpses: game?.corpses.length ?? 0,
    effects: view.effects.length,
    motion: { reduced: isReducedMotion(), slowMotion: slow, shake: view.shake },
    record,
    assets: assets.snapshot(),
    preview: preview ? info(preview) : undefined,
  })
let last = performance.now()
let remaining = 0
// The existing advanceTime inspection hook opts this page into a manual clock.
// Normal play never calls it; a fresh page always uses the live frame loop.
let manualClock = false
function frame(now: number) {
  if (manualClock) return
  const realSeconds = Math.max(0, (now - last) / 1000)
  // GB-17: do not advance race clock with unsimulated excess frame time.
  const dt = Math.min(0.1, realSeconds)
  last = now
  remaining += dt
  while (remaining >= 1 / 60) {
    step(1 / 60)
    remaining -= 1 / 60
  }
  draw(dt)
  requestAnimationFrame(frame)
}
window.advanceTime = (ms: number) => {
  manualClock = true
  remaining = 0
  for (let i = 0; i < Math.round((ms * 60) / 1000); i++) step(1 / 60)
  draw(ms / 1000)
  last = performance.now()
}
change('menu')
requestAnimationFrame(frame)
