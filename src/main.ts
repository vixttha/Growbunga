import { Arena, Fighter, Impact, modes, moves, roster, roof, height } from './game/arena.ts'
import { View } from './scene/view.ts'
import { Sound } from './audio/sound.ts'
import { importFighter, assignJoints } from './characters/import.ts'

declare global {
  interface Window {
    render_game_to_text: () => string
    advanceTime: (ms: number) => void
  }
}
const el = (id: string) => document.getElementById(id)!
const view = new View()
const sound = new Sound()
const names: string[] = [...roster]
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
const keys = new Set<string>()
const held = new Set<number>()
const bindings: Record<string, number> = { KeyQ: 2, KeyE: 3, Space: 4 }
const buttons = Array.from(el('modeList').querySelectorAll('button'))
const clock = (seconds: number) =>
  Math.floor(seconds / 60) + ':' + ((Math.floor(seconds * 100) % 6000) / 100).toFixed(2).padStart(5, '0')
const meters = (n: number) => n.toFixed(2) + ' m'
try {
  record = Number(localStorage.getItem('growbunga-record')) || 0
} catch {
  sessionOnly = true
}

const indicators = moves.map((name, i) => {
  const node = document.createElement('div')
  const label = document.createElement('small')
  label.textContent = ['L CLICK', 'R CLICK', 'Q', 'E', 'SPACE'][i]
  const level = document.createElement('b')
  const bar = document.createElement('i')
  node.append(label, level, bar)
  el('moves').append(node)
  return { level, bar }
})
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
  if (state === 'pause' || state === 'menu') sound.stop()
  if (state === 'menu') {
    preview = undefined
    demonstration = undefined
    game = undefined
    view.clear()
    el('name').textContent = names[model]
  }
}
function impact(e: Impact) {
  if (!game) return
  view.burst(e)
  sound.impact(e, game.time)
  if (e.attacker.player && e.kills) {
    const part = e.stomp ? 'STOMP' : moves[e.part]
    el('caption').textContent = part.toUpperCase() + ' +' + e.kills
    captionTime = 0.83
    if (slow <= 0 && game.time - lastSlow > 1.25) {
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
  sound.start()
  view.clear()
  game = new Arena(mode, model, impact)
  slow = captionTime = 0
  lastSlow = -10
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
  el('score').textContent = p.kills + ' KILLS  ·  ' + names[p.model].toUpperCase()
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
  el('damage').style.opacity = String(p.flash * 6)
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
    'WASD to move · Mouse to aim · Click to punch · Q / E to kick · Space to headbutt'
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
    ' kills  ·  ' +
    clock(g.time) +
    (g.mode === 'Survival' ? '  ·  Best ' + meters(record) : '')
  sound.speak(win ? 'A monumental victory.' : 'The reign of terror has ended.')
}
buttons.forEach((button, i) => (button.onclick = () => start(modes[i])))
el('pause').onclick = pause
el('back').onclick = () => change('menu')
el('resume').onclick = () => {
  sound.start()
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
function choose(n: number) {
  model = (model + n + names.length) % names.length
  el('name').textContent = names[model]
}
el('prev').onclick = () => choose(-1)
el('next').onclick = () => choose(1)
el('import').onclick = () => el('file').click()
const input = el('file') as HTMLInputElement
const use = el('use') as HTMLButtonElement
let savedCostume: View['custom']
el('cancel').onclick = () => {
  view.custom = savedCostume
  view.clear()
  change('menu')
}
input.onchange = async () => {
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  el('msg').textContent = 'Loading fighter…'
  try {
    const imported = await importFighter(file)
    if (state !== 'menu') return
    savedCostume = view.custom
    el('msg').textContent = ''
    change('setup')
    assignJoints(imported.names, (map) => {
      const missing = map.some((i) => i < 0)
      const repeated = new Set(map).size !== 5
      use.disabled = missing || repeated
      el('issue').textContent = missing
        ? 'Choose each missing joint.'
        : repeated
          ? 'Use a different joint for each part.'
          : 'Try each move to preview its growth.'
      el('preview').replaceChildren()
      preview = undefined
      if (use.disabled) return
      view.custom = () => imported.create(map)
      demonstration = new Arena('Survival', 3)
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
      names[3] = file.name.replace(/\.glb$/i, '')
      model = 3
      change('menu')
    }
  } catch (error) {
    if (state === 'setup') el('cancel').click()
    el('msg').textContent =
      error instanceof Error && error.message.length < 120
        ? error.message
        : 'Could not load this model. Choose a self-contained GLB.'
  }
}
window.addEventListener('blur', pause)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause()
})
window.addEventListener('keydown', (e) => {
  if (e.repeat) return
  if (e.code === 'KeyF' && state !== 'setup') {
    if (document.fullscreenElement) void document.exitFullscreen()
    else void document.documentElement.requestFullscreen()
  }
  if (e.code === 'Escape' || e.code === 'KeyP') {
    if (state === 'pause') el('resume').click()
    else if (state === 'setup') el('cancel').click()
    else pause()
  }
  if (state !== 'game') return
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
  held.delete(bindings[e.code])
})
window.addEventListener('mousemove', (e) =>
  view.cursor.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2),
)
const canvas = view.renderer.domElement
canvas.addEventListener('contextmenu', (e) => e.preventDefault())
canvas.addEventListener('mousedown', (e) => {
  if (state !== 'game' || !game || e.button === 1) return
  view.cursor.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2)
  const part = e.button === 0 ? 0 : 1
  held.add(part)
  game.strike(game.player, part, view.aim(game.player))
})
window.addEventListener('mouseup', (e) => held.delete(e.button === 0 ? 0 : 1))

function step(dt: number) {
  elapsed += dt
  if (state === 'setup' && preview && demonstration) {
    if (preview.attacks.length) demonstration.step(dt, 0, 0, 0)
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
  g.step(delta, x, z, angle, dt)
  if (g.result) finish(g)
}
function draw(dt: number) {
  if (state === 'game' && game) {
    view.play(game, dt)
    hud(game)
  } else if (state === 'menu' || state === 'setup')
    view.menu(model, elapsed, state === 'setup' ? preview : undefined)
}
function info(f: Fighter) {
  return {
    id: f.id,
    model: names[f.model],
    x: f.x,
    z: f.z,
    hp: f.hp,
    height: f.size,
    kills: f.kills,
    levels: f.levels,
    aim: f.facing,
    attacks: f.attacks.map((a) => a.part),
    cooldown: f.cooldown,
  }
}
window.render_game_to_text = () =>
  JSON.stringify({
    state,
    model: names[model],
    mode: game?.mode,
    clock: game?.time,
    wave: game?.wave,
    result: game?.result,
    axes: 'x right, z down, origin center, bounds ±14',
    moves,
    player: game ? info(game.player) : undefined,
    enemies: game?.enemies.map(info),
    record,
    preview: preview ? info(preview) : undefined,
  })
let last = performance.now()
let remaining = 0
function frame(now: number) {
  const realSeconds = Math.max(0, (now - last) / 1000)
  const dt = Math.min(0.1, realSeconds)
  if (state === 'game' && game) game.time += realSeconds - dt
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
  for (let i = 0; i < Math.round((ms * 60) / 1000); i++) step(1 / 60)
  draw(ms / 1000)
  last = performance.now()
}
change('menu')
requestAnimationFrame(frame)
