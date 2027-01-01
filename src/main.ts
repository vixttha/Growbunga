import { RecordStore } from './game/record.ts'
import {renderEmotes} from './ui/emotes.ts'
import { renderComboBook, comboName } from './ui/combo-book.ts'
import { ABILITY_REQUIREMENTS, type Combo } from './game/combos.ts'
import { Arena, Fighter, Impact, modes, moves, roof } from './game/arena.ts'
import { View } from './scene/view.ts'
import { Sound } from './audio/sound.ts'
import { assignJoints } from './characters/import.ts'

import { AssetManager, type Draft } from './characters/assets.ts'
import { QualityPolicy, RenderCadence, changedValue, type QualityMode, type RenderRate } from './scene/performance.ts'
import { TouchInput, AttackInputs } from './ui/touch-input.ts'

declare global {
  interface Window {
    render_game_to_text: () => string
    advanceTime: (ms: number) => void
  }
}
const el = (id: string) => document.getElementById(id)!
function createView() {
  try { return new View() }
  catch {
    el('graphicsErrorText').textContent = 'This browser cannot start the 3D graphics. Try a browser or device with WebGL2 support.'
    el('graphicsError').hidden = false
    ;(el('graphicsReload') as HTMLButtonElement).onclick = () => window.location.reload()
    // Fail closed with visible guidance, not an unusable simulation.
    return null
  }
}
function boot() {
const createdView = createView()
if(!createdView)return
const view: View = createdView
const quality = new QualityPolicy()
const cadence = new RenderCadence()
const touch = new TouchInput()
const touchMedia = window.matchMedia('(pointer: coarse)')
let touchEnabled = touchMedia.matches
const hudValues = new Map<string,string>()
const elements = new Map<string,HTMLElement>()
const cachedEl = (id:string) => { let e=elements.get(id); if(!e){e=el(id);elements.set(id,e)} return e }
const setText = (id:string,value:string) => changedValue(hudValues,id,value,v=>cachedEl(id).textContent=v)
const setStyle = (id:string,key:'background'|'opacity'|'left'|'top',value:string) => changedValue(hudValues,id+':'+key,value,v=>cachedEl(id).style[key]=v)
let contextLost = false
let lastRenderedAt = 0
let layoutWidth = 0
let layoutHeight = 0
function syncGraphics() {
  view.setQuality(quality.level)
  const status = ' ' + quality.level.toUpperCase() + ' · ' + (quality.fps === 'display' ? 'Display refresh' : quality.fps+' FPS target')
  setText('graphicsStatus', status)
}
function syncTouchLayout() {
  layoutWidth = innerWidth
  layoutHeight = innerHeight
  const controls = el('touchControls')
  controls.hidden = state !== 'game' || !touchEnabled
  const inset = controls.hidden ? 0 : controls.getBoundingClientRect().height
  document.body.classList.toggle('touch-play', !controls.hidden)
  document.body.classList.toggle('touch-capable',touchEnabled)
  for(let i=0;i<indicators.length;i++)indicators[i].label.textContent=(touchEnabled?['L FIST','R FIST','L FOOT','R FOOT','HEAD']:['L CLICK','R CLICK','Q','E','SPACE'])[i]
  el('hud').style.bottom = inset+'px'
  view.setViewportInset(inset)
  if (game && (state === 'game' || state === 'end')) view.updateCombatCamera(game, 0)
}
function clearTouches() {
  for(const id of touch.ids())attackInputs.release('touch:'+id)
  touch.clear()
  el('moveKnob').style.transform = 'translate(-50%, -50%)'
  el('touchAttacks').querySelectorAll('button').forEach(b=>b.removeAttribute('aria-pressed'))
}
function resetPerformanceSamples() { quality.resetSamples(); cadence.reset(); lastRenderedAt = 0 }
// Resize notification can arrive after a viewport dimension change. Cancel stale
// touch ownership before consuming any input on the new viewport, even if no
// resize event has been delivered. Idempotent on a delayed duplicate event.
function reconcileViewport() {
  if (layoutWidth === innerWidth && layoutHeight === innerHeight) return
  clearTouches()
  game?.cancelInput()
  syncTouchLayout()
  resetPerformanceSamples()
}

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
let state: 'menu' | 'game' | 'pause' | 'end' | 'setup' | 'book' = 'menu'
let bookOrigin:'menu'|'pause'='menu'
let bookLive:Arena|undefined
let bookFocus:HTMLElement|undefined
let practiceRecipe:Combo|undefined
let preview: Fighter | undefined
let demonstration: Arena | undefined
let elapsed = 0
let slow = 0
let lastSlow = -10
let captionTime = 0
const records=new RecordStore(()=>localStorage)
let record=records.best/100
let sessionOnly=records.sessionOnly
let importToken = 0
const keys = new Set<string>()
const attackInputs = new AttackInputs()
const bindings: Record<string, number> = { KeyJ: 0, KeyK: 1, KeyQ: 2, KeyE: 3, Space: 4 }
const isReducedMotion = () =>
  typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
const buttons = Array.from(el('modeList').querySelectorAll('button'))
const clock = (seconds: number) =>
  Math.floor(seconds / 60) + ':' + ((Math.floor(seconds * 100) % 6000) / 100).toFixed(2).padStart(5, '0')
const meters = (n: number) => n.toFixed(2) + ' m'

const indicators = moves.map((_name, i) => {
  const node = document.createElement('div')
  const label = document.createElement('small')
  label.textContent = ['L CLICK', 'R CLICK', 'Q', 'E', 'SPACE'][i]
  const level = document.createElement('b')
  const bar = document.createElement('i')
  node.append(label, level, bar)
  el('moves').append(node)
  return { label, level, bar }
})
function syncCameraUI() {
  el('camOverview').setAttribute('aria-pressed', String(view.overview))
}
function change(next: typeof state) {
  closeEmotes(false);view.cancelEmotes()
  game?.cancelInput()
  state = next
  attackInputs.clear()
  keys.clear()
  clearTouches()
  hudValues.clear()
  resetPerformanceSamples()
  el('menu').hidden = state !== 'menu'
  el('hud').hidden = state !== 'game'
  el('pause').hidden = state !== 'game'
  el('openEmotes').hidden=state!=='menu'&&state!=='game'
  if(state==='game') el('cameraTools').append(el('openEmotes'))
  else el('openBook').after(el('openEmotes'))
  el('cover').hidden = state !== 'pause' && state !== 'end'
  el('resume').hidden = state !== 'pause'
  el('retry').hidden = state !== 'end'
  el('comboBook').hidden=state!=='book'
  el('leavePractice').hidden=state!=='game'||game?.session.kind!=='practice'
  el('pauseBook').hidden=state!=='pause'
  el('setup').hidden = state !== 'setup'
  el('graphics').hidden = state !== 'menu' && state !== 'pause'
  syncTouchLayout()
  syncGraphics()
  if (state === 'pause' || state === 'menu' || state === 'end'||state==='book') sound.stop()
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

  }
}
function start(mode: (typeof modes)[number]) {
  importToken++
  sound.start()
  view.clear()
  view.resetCamera(true)
  syncCameraUI()
  game = new Arena(mode, model, impact)
  practiceRecipe=undefined
  slow = captionTime = 0
  lastSlow = -10
  last = performance.now()
  remaining = 0
  change('game')
  view.renderer.domElement.tabIndex=0;view.renderer.domElement.focus()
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
  setText('health',p.hp + ' HP')
  setStyle('health','background','linear-gradient(90deg,#ff336c ' + p.hp + '%,#4f365d ' + p.hp + '%)')
  setText('meter',meters(p.size))
  setText('score',p.kills + ' KOs  ·  ' + assets.name(p.model).toUpperCase())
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
  setText('goal',g.session.kind==='practice'?'PRACTICE · no saved score':goal)
  const combo=g.combos.snapshot(g.combatCt,p.kills)
  const unlocked=Object.entries(combo.abilities).filter(([,v])=>v.unlocked).map(([name,v])=>name.replaceAll('_',' ')+(v.remainingCt?' '+Math.ceil(v.remainingCt/6000)+'s':''))
  const current=combo.lastCombo&&g.combatCt-combo.lastComboAt<18000?comboName(combo.lastCombo):''
  setText('comboStatus',[g.session.kind==='practice'&&practiceRecipe?practiceRecipe.name+' · '+practiceRecipe.seq.split('').join(' → '):'',combo.chain?'Chain '+combo.chain:current?'Combo: '+current:'',combo.lastAbility&&current?combo.lastAbility.replaceAll('_',' '):'',unlocked.join(' · ')].filter(Boolean).join('  |  '))
  const flashScale = isReducedMotion() ? 0.35 : 1
  setStyle('damage','opacity',String(Math.min(1, p.flash * 6) * flashScale))
  setStyle('caption','opacity',String(Math.min(1, captionTime * 5)))
  setStyle('cross','left',(view.cursor.x + 1) * 50 + '%')
  setStyle('cross','top',(1 - view.cursor.y) * 50 + '%')
  indicators.forEach(({ level, bar }, i) => {
    changedValue(hudValues,'level'+i,(i === 2 || i === 3) && p.levels[i] >= 4 ? 'STOMP ' + p.levels[i] : '+' + p.levels[i],v=>level.textContent=v)
    changedValue(hudValues,'cooldown'+i,Math.max(0, 100 - p.cooldown[i] * 150) + '%',v=>bar.style.width=v)
  })
}
function pause() {
  if (state !== 'game') return
  change('pause')
  el('title').textContent = 'Paused'
  el('summary').textContent =
    touchEnabled ? 'Joystick to move · Drag arena to aim · Five attack buttons · Camera tools to zoom, reset and view' : 'WASD to move · Mouse to aim · Click or J/K to punch · Q/E to kick · Space to headbutt · Wheel/+/- zoom · R reset · V overview'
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
el('back').onclick = () => game?.session.kind==='practice'?returnToBook():change('menu')
el('resume').onclick = () => {
  if (contextLost) return
  sound.start()
  last = performance.now()
  remaining = 0
  change('game')
  view.renderer.domElement.focus()
}
function previewRetry(){if(state==='end'&&game)view.requestRetryGesture(game)}
el('retry').addEventListener('focus',previewRetry)
el('retry').addEventListener('pointerenter',previewRetry)
el('retry').onclick = () => {
  if(game?.session.kind==='practice')returnToBook()
  else if (game) start(game.mode)
}
function openBook(){
  if(state!=='menu'&&state!=='pause')return
  bookOrigin=state;bookLive=game;bookFocus=document.activeElement instanceof HTMLElement?document.activeElement:undefined
  change('book');el('closeBook').focus()
}
function closeBook(){
  if(state!=='book')return
  game=bookLive;bookLive=undefined;practiceRecipe=undefined
  change(bookOrigin);view.clear();view.resetCamera();if(game)view.play(game,0)
  bookFocus?.focus();bookFocus=undefined
}
function startPractice(row:Combo,drill:'duel'|'relay',trial:boolean){
  if(state!=='book')return
  practiceRecipe=row
  const trialKills=trial&&row.effect!=='NONE'?ABILITY_REQUIREMENTS[row.effect].kills:undefined
  game=new Arena('Survival',model,impact,{kind:'practice',drill,trialKills});slow=captionTime=0;lastSlow=-10
  view.clear();view.resetCamera(true);view.cursor.set(0,.24);sound.start()
  last=performance.now();remaining=0;change('game');view.renderer.domElement.tabIndex=0;view.renderer.domElement.focus();view.play(game,0);hud(game)
}
function returnToBook(){
  if(game?.session.kind!=='practice')return
  game.cancelInput();view.clear();game=bookLive;practiceRecipe=undefined;change('book');el('closeBook').focus()
}
renderComboBook(el('bookContent'),startPractice)
el('openBook').onclick=openBook
el('pauseBook').onclick=()=>game?.session.kind==='practice'?returnToBook():openBook()
el('closeBook').onclick=closeBook
el('leavePractice').onclick=returnToBook
el('comboBook').addEventListener('keydown',e=>{
  if(e.key!=='Tab')return
  const nodes=[...el('comboBook').querySelectorAll<HTMLElement>('button:not([disabled])')]
  if(!nodes.length)return
  if(e.shiftKey&&document.activeElement===nodes[0]){e.preventDefault();nodes.at(-1)?.focus()}
  else if(!e.shiftKey&&document.activeElement===nodes.at(-1)){e.preventDefault();nodes[0].focus()}
})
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
  closeEmotes(false);view.cancelEmotes()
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
      demonstration = new Arena('Survival', PREVIEW_MODEL,()=>{}, {kind:'preview'})
      demonstration.enemies = []
      preview = demonstration.player
      preview.z = 0
      preview.facing = 0
      moves.forEach((move, i) => {
        const button = document.createElement('button')
        button.textContent = move
        button.onclick = () => {
          if (!preview || !demonstration?.playerReady) return
          const target = new Fighter(demonstration.nextId++, 0, 0, 1.4, 1)
          target.wait = 10
          demonstration.enemies = [target]
          demonstration.queueAttack(i,0)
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
function emoteInputClear(){
  return !contextLost&&!isReducedMotion()&&![...attackInputs.parts()].length&&
    !['KeyW','KeyA','KeyS','KeyD'].some(k=>keys.has(k))&&Math.hypot(...touch.vector)<.01
}
function closeEmotes(restore=true){
  if(el('emotePanel').hidden)return
  el('emotePanel').hidden=true;el('openEmotes').setAttribute('aria-expanded','false')
  if(restore)el('openEmotes').focus()
}
function frankEmotesAvailable(){return state==='menu'?view.gallerySignatureSupported(model):view.frankSignatureSupported(game?.player)}
function openEmotes(){
  if(state!=='game'&&state!=='menu')return
  if(!el('emotePanel').hidden){closeEmotes();return}
  const support=state==='menu'?view.galleryEmoteSupported(model):view.emoteSupported(game?.player)
  const available=support&&!isReducedMotion()
  el('emoteAvailability').textContent=isReducedMotion()?'Emotes are disabled by your reduced-motion preference.':support?'Choose a visual emote, no combat advantage.':'This fighter does not have a qualified shared-motion rig yet.'
  el('emoteChoices').hidden=!available
  const frank=frankEmotesAvailable()
  el('signatureContextLabel').hidden=state!=='menu'||!frank
  ;(el('signatureContext') as HTMLInputElement).checked=view.signatureContextEnabled()
  ;(el('emoteSearch') as HTMLInputElement).value=''
  renderEmotes(el('emoteQuick'),el('emoteList'),'',selectEmote,frank)
  el('emotePanel').hidden=false;el('openEmotes').setAttribute('aria-expanded','true')
  el(available?'emoteSearch':'closeEmotes').focus()
}
function selectEmote(id:string){
  const accepted=state==='menu'?view.requestGalleryEmote(model,id,elapsed):state==='game'&&!!game&&view.requestGameEmote(game,id,emoteInputClear())
  if(accepted){closeEmotes(false);(state==='game'?view.renderer.domElement:el('openEmotes')).focus()}
  else el('emoteAvailability').textContent='Not ready. Stop moving or attacking and try again.'
}
el('openEmotes').onclick=openEmotes
el('closeEmotes').onclick=()=>{view.cancelEmotes();closeEmotes()}
el('emoteSearch').addEventListener('input',()=>renderEmotes(el('emoteQuick'),el('emoteList'),(el('emoteSearch') as HTMLInputElement).value,selectEmote,frankEmotesAvailable()))
;(el('signatureContext') as HTMLInputElement).onchange=()=>{if(state==='menu'&&frankEmotesAvailable())view.setSignatureContext((el('signatureContext') as HTMLInputElement).checked)}
window.addEventListener('blur',()=>{closeEmotes(false);view.cancelEmotes();pause()})
window.addEventListener('resize', reconcileViewport)
touchMedia.addEventListener('change', () => { touchEnabled = touchMedia.matches; clearTouches(); syncTouchLayout() })
;(el('quality') as HTMLSelectElement).onchange = () => {
  quality.setQuality((el('quality') as HTMLSelectElement).value as QualityMode);resetPerformanceSamples();syncGraphics()
}
;(el('fps') as HTMLSelectElement).onchange = () => {
  const v=(el('fps') as HTMLSelectElement).value
  quality.setRate(v==='display'?'display':Number(v) as RenderRate);resetPerformanceSamples();syncGraphics()
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {closeEmotes(false);view.cancelEmotes();pause()}
})
window.addEventListener('keydown', (e) => {
  if (e.repeat) return
  if (e.metaKey || e.ctrlKey) {
    // OS/browser shortcuts must win; clear held state because Cmd/Ctrl can swallow keyup.
    keys.clear()
    attackInputs.clear()
    game?.cancelInput()
    clearTouches()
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
  if(!el('emotePanel').hidden){
    if(e.code==='Escape'){e.preventDefault();view.cancelEmotes();closeEmotes();return}
    if ((e.target instanceof HTMLElement) && e.target.closest('#emotePanel')) return
  }
  if(e.code==='KeyB'&&(state==='menu'||state==='game')){e.preventDefault();openEmotes();return}
  if(state==='book'){if(e.code==='Escape'){e.preventDefault();closeBook()}return}
  if (e.code === 'Escape' || e.code === 'KeyP') {
    if (state === 'pause') el('resume').click()
    else if (state === 'setup') el('cancel').click()
    else if (state === 'game') pause()
  }
  if (state !== 'game') return
  const target=e.target
  if(target instanceof HTMLElement && (target.isContentEditable||target.closest('button,input,select,textarea,a[href],[role=button]')) && (e.code==='Space'||e.code==='Enter')) return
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
    if (attackInputs.press('key:'+e.code,part) && game) game.queueAttack(part,view.aim(game.player))
  }
})
window.addEventListener('keyup', (e) => {
  keys.delete(e.code)
  if (e.code in bindings) attackInputs.release('key:'+e.code)
})
const canvas = view.renderer.domElement
function aimAt(x:number,y:number) {
  const r = canvas.getBoundingClientRect()
  view.cursor.set(Math.max(-1,Math.min(1,(x-r.left)/Math.max(1,r.width)*2-1)),Math.max(-1,Math.min(1,1-(y-r.top)/Math.max(1,r.height)*2)))
}
window.addEventListener('mousemove', e => {
  // UI pointer traversal is not an aim command. Preserve camera/arena aim while selecting emotes.
  if ((e.target instanceof Element) && e.target.closest('#emotePanel, #openEmotes')) return
  // Touch-generated compatibility mouse events must not overwrite persistent aim.
  if ((e as MouseEvent & {sourceCapabilities?:{firesTouchEvents:boolean}}).sourceCapabilities?.firesTouchEvents) return
  aimAt(e.clientX,e.clientY)
})
canvas.addEventListener('webglcontextlost', e => {
  e.preventDefault(); contextLost = true; pause(); clearTouches();resetPerformanceSamples()
  el('graphicsErrorText').textContent = 'Graphics interrupted. Wait for recovery or restart the game.'
  el('graphicsError').hidden = false
})
canvas.addEventListener('webglcontextrestored', () => {
  contextLost = false; el('graphicsError').hidden = true; view.resize();resetPerformanceSamples()
})
;(el('graphicsReload') as HTMLButtonElement).onclick=()=>window.location.reload()
function touchBind(node: HTMLElement, role: 'move'|'aim'|number) {
  const adjust=(e:PointerEvent)=>{
    if(touch.role(e.pointerId)==='move'){
      const r=node.getBoundingClientRect();touch.move(e.pointerId,(e.clientX-r.left-r.width/2)/(r.width*.4),(e.clientY-r.top-r.height/2)/(r.height*.4))
      const [x,z]=touch.vector;el('moveKnob').style.transform='translate(calc(-50% + '+x*28+'px),calc(-50% + '+z*28+'px))'
    } else if(touch.role(e.pointerId)==='aim')aimAt(e.clientX,e.clientY)
  }
  node.addEventListener('pointerdown',e=>{
    if(state!=='game'||contextLost||e.pointerType==='mouse'||!game)return
    reconcileViewport()
    if(!touchEnabled){touchEnabled=true;syncTouchLayout()}
    e.preventDefault()
    if(!touch.start(e.pointerId,role))return
    try{node.setPointerCapture(e.pointerId)}catch{/* synthetic pointer or capture unavailable */}
    adjust(e)
    if(typeof role==='number'){
      node.setAttribute('aria-pressed','true')
      if(attackInputs.press('touch:'+e.pointerId,role))game.queueAttack(role,view.aim(game.player))
    }
  })
  node.addEventListener('pointermove',e=>{if(touch.role(e.pointerId)!==undefined){e.preventDefault();adjust(e)}})

}
// Pointer capture can be denied or lost, so terminate ownership globally even
// when the browser delivers up/cancel to a different element. Idempotent for
// lostpointercapture following up/cancel.
function finishTouch(e:PointerEvent) {
  const role=touch.role(e.pointerId)
  if(role===undefined || e.pointerType==='mouse')return
  touch.release(e.pointerId)
  attackInputs.release('touch:'+e.pointerId)
  if(role==='move')el('moveKnob').style.transform='translate(-50%, -50%)'
  if(typeof role==='number'&&!touch.attacks.has(role)){
    const button=el('touchAttacks').querySelector<HTMLButtonElement>('button[data-part="'+role+'"]')
    button?.removeAttribute('aria-pressed')
  }
}
for(const event of ['pointerup','pointercancel','lostpointercapture'] as const)window.addEventListener(event,finishTouch,true)
touchBind(el('movePad'),'move')
touchBind(canvas,'aim')
el('touchAttacks').querySelectorAll<HTMLButtonElement>('button').forEach(b=>touchBind(b,Number(b.dataset.part)))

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
  if ((e as MouseEvent & {sourceCapabilities?:{firesTouchEvents:boolean}}).sourceCapabilities?.firesTouchEvents) return
  aimAt(e.clientX,e.clientY)
  const part = e.button === 0 ? 0 : 1
  if(attackInputs.press('mouse:'+e.button,part))game.queueAttack(part,view.aim(game.player))
})
window.addEventListener('mouseup', (e) => {
  if (e.button !== 0 && e.button !== 2) return
  attackInputs.release('mouse:'+e.button)
})

function step(dt: number) {
  elapsed += dt
  if (state === 'setup' && preview && demonstration) {
    if (demonstration.hasPlayerWork || demonstration.corpses.length) {
      demonstration.stepFixed(0,0,0)
    }
    return
  }
  if (state === 'end' && game) {
    // GB-10 & MR-01: advance player & enemy death visuals without altering result or clock.
    game.stepVisuals(dt)
    view.updateCombatCamera(game, dt)
    return
  }
  if (state !== 'game' || !game) return
  const g = game
  const angle = view.aim(g.player)
  const [tx,tz] = touch.vector
  const x = tx + Number(keys.has('KeyD')) - Number(keys.has('KeyA'))
  const z = tz + Number(keys.has('KeyS')) - Number(keys.has('KeyW'))
  slow = Math.max(0, slow - dt)
  captionTime = Math.max(0, captionTime - dt)
  // All display and motion settings share one active combat clock. Hit-stop is presentation only.
  g.stepFixed(x,z,angle,[...attackInputs.parts()])
  if(!g.faulted){records.commit(g.player.kills,g.session.kind,g.mode);record=records.best/100;sessionOnly=records.sessionOnly}
  view.updateCombatCamera(g, dt, emoteInputClear())
  if (g.result) finish(g)
}
function draw(dt: number) {
  if(contextLost)return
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
    motionRole: view.motionState(f)?.id,
    motionOverlay: view.motionState(f)?.overlay?.id,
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
    session:game?.session.kind,
    combatTick:game?.combatTick,
    combos:game?.combos.snapshot(game.combatCt,game.player.kills),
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
    performance: {...view.performanceState(), mode:quality.mode, rate:quality.rate, target:quality.fps, contextLost},
    touch: {enabled:touchEnabled,vector:touch.vector,attacks:[...touch.attacks]},
    preview: preview ? info(preview) : undefined,
    signatureContext: view.signatureContextEnabled(),
    galleryEmote: state==='menu'?view.galleryEmoteRole(model,elapsed):undefined,
  })
let last = performance.now()
let remaining = 0
// The existing advanceTime inspection hook opts this page into a manual clock.
// Normal play never calls it; a fresh page always uses the live frame loop.
let manualClock = false
let manualRemainder=0
function frame(now: number) {
  if (manualClock) return
  reconcileViewport()
  const realSeconds = Math.max(0, (now - last) / 1000)
  // GB-17: do not advance race clock with unsimulated excess frame time.
  const dt = Math.min(0.1, realSeconds)
  last = now
  remaining += dt
  while (remaining >= 1 / 60) {
    step(1 / 60)
    remaining -= 1 / 60
  }
  const drawDt = cadence.tick(dt,quality.fps)
  if(drawDt!==null && !contextLost){
    const before=quality.fps
    if(state==='game' && lastRenderedAt)quality.observe(now-lastRenderedAt)
    lastRenderedAt=now
    if(before!==quality.fps)cadence.reset()
    syncGraphics()
    draw(drawDt)
  }
  requestAnimationFrame(frame)
}
window.advanceTime = (ms: number) => {
  if(typeof ms!=='number'||!Number.isFinite(ms)||ms<0||ms>30000)return
  manualClock = true
  reconcileViewport()
  remaining = 0
  manualRemainder+=ms*60/1000
  const ticks=Math.min(1800,Math.floor(manualRemainder+1e-9));manualRemainder=Math.max(0,manualRemainder-ticks)
  for (let i = 0; i < ticks; i++) step(1 / 60)
  draw(ms / 1000)
  last = performance.now()
}
change('menu')
requestAnimationFrame(frame)

}
boot()
