import assert from 'node:assert/strict'
import { readFileSync,writeFileSync } from 'node:fs'
import { runContext,sha256 } from './receipt-policy.mjs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium, webkit } from 'playwright'
import {makeGlbFixture} from './fixtures/glb-builder.mjs'

const useWebKit = process.env.GROWBUNGA_BROWSER === 'webkit'
const browser = await (useWebKit ? webkit : chromium).launch({
  headless:true,
  ...(!useWebKit && process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH}:{}),
  ...(!useWebKit?{args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader',...(process.platform==='linux'?['--no-sandbox','--disable-dev-shm-usage']:[])]}:{}),
})
const browserVersion=browser.version()
const viewportCases=[{width:390,height:844},{width:844,height:390},{width:768,height:1024},{width:1024,height:768}]
let count=0
try {
 for (const viewport of viewportCases){
  const context=await browser.newContext({viewport,deviceScaleFactor:2,isMobile:true,hasTouch:true,offline:!useWebKit})
  try{
   const page=await context.newPage()
   const errors=[]
   page.on('pageerror',e=>errors.push(e.message))
   // WebKit offline emulation can reject even local file navigation before the app runs.
   // Keep the standalone file test and actively block all HTTP(S) requests instead.
   await context.route(/^https?:\/\//,async route=>{
     errors.push('Unexpected network '+route.request().url())
     await route.abort('internetdisconnected')
   })
   page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('Unexpected network '+r.url())})
   await page.goto(pathToFileURL(resolve('dist/Growbunga.html')).href)
   await page.waitForFunction(()=>typeof window.render_game_to_text==='function')
   await page.evaluate(()=>window.advanceTime(0))
   const read=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
   await page.locator('#quality').selectOption('low')
   await page.locator('#fps').selectOption('30')
   await page.locator('#start-btn').tap()
   await page.evaluate(()=>window.advanceTime(16.7))
   let s=await read()
   assert.equal(s.state,'game');assert.equal(s.performance.quality,'low');assert.equal(s.performance.target,30)
   assert.equal(s.touch.enabled,true)
   assert.ok(await page.locator('#touchControls').isVisible())
   const layout=await page.evaluate(()=>{
     const b=e=>{const r=e.getBoundingClientRect();return [r.left,r.top,r.right,r.bottom,r.width,r.height]}
     const leave=document.querySelector('#leavePractice')
     const gameplay=[...document.querySelectorAll('#touchAttacks button, #movePad, #cameraTools button:not(#leavePractice), #pause')]
     return {w:innerWidth,h:innerHeight,practiceExitHidden:leave.hidden&&leave.getBoundingClientRect().width===0,controls:gameplay.map(b),canvas:b(document.querySelector('canvas')),bar:b(document.querySelector('#touchControls'))}
   })
   assert.equal(layout.practiceExitHidden,true,'practice exit must be hidden outside practice')
   assert.equal(layout.controls.length,12,'five attacks, joystick, five camera/emote tools, pause')
   for(const r of layout.controls){assert.ok(r[0]>=0&&r[1]>=0&&r[2]<=layout.w+.5&&r[3]<=layout.h+.5,JSON.stringify({viewport,r,layout}));assert.ok(r[4]>=40&&r[5]>=40,JSON.stringify(r))}
   assert.ok(layout.canvas[3]<=layout.bar[1]+1)
   // Chromium sends real simultaneous touch points via CDP. WebKit uses production
   // PointerEvent handlers with synthetic pointers; actual tap tests below remain real.
   const initialAim=s.player.aim
   const canvasBox=await page.locator('canvas').boundingBox()
   await page.locator('canvas').tap({position:{x:canvasBox.width*.65,y:canvasBox.height*.65}})
   await page.evaluate(()=>window.advanceTime(16.7))
   s=await read()
   assert.notEqual(s.player.aim,initialAim,'touch aim persists')
   assert.deepEqual(s.player.attacks,[],'aim touch must not cause synthetic mouse punch')
   const startPos=s.player.x
   if(!useWebKit){
    const cdp=await context.newCDPSession(page)
    const move=await page.locator('#movePad').boundingBox(), attack=await page.locator('[data-part="0"]').boundingBox()
    const points=[{x:move.x+move.width*.83,y:move.y+move.height*.5,id:1},{x:attack.x+attack.width*.5,y:attack.y+attack.height*.5,id:2}]
    await page.evaluate(()=>{
      window.__touchDelivery={down:[],cancel:[]}
      const witness=(kind,event)=>{
        if(event.pointerType==='touch')window.__touchDelivery[kind].push(event.pointerId)
      }
      window.addEventListener('pointerdown',e=>witness('down',e),true)
      window.addEventListener('pointercancel',e=>witness('cancel',e),true)
    })
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:points})
    await page.waitForFunction(()=>new Set(window.__touchDelivery.down).size===2)
    await page.evaluate(()=>window.advanceTime(100))
    s=await read();assert.ok(s.player.x>startPos,'joystick must move');assert.ok(s.player.attacks.includes(0),'simultaneous touch attack')
    await cdp.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]})
    // CDP command completion is not a DOM delivery guarantee. Observe both
    // actual cancel events before asserting that the game released ownership.
    await page.waitForFunction(()=>window.__touchDelivery.down.every(id=>window.__touchDelivery.cancel.includes(id)))
   }else{
    await page.evaluate(()=>{
      const move=document.querySelector('#movePad'), attack=document.querySelector('[data-part="0"]'), r=move.getBoundingClientRect()
      move.dispatchEvent(new PointerEvent('pointerdown',{pointerId:1,pointerType:'touch',clientX:r.left+r.width*.83,clientY:r.top+r.height*.5,bubbles:true}))
      attack.dispatchEvent(new PointerEvent('pointerdown',{pointerId:2,pointerType:'touch',bubbles:true}))
      window.advanceTime(100)
    })
    s=await read();assert.ok(s.player.x>startPos);assert.ok(s.player.attacks.includes(0))
    await page.evaluate(()=>{for(const [i,selector] of [[1,'#movePad'],[2,'[data-part="0"]']])document.querySelector(selector).dispatchEvent(new PointerEvent('pointercancel',{pointerId:i,pointerType:'touch',bubbles:true}))})
   }
   assert.deepEqual((await read()).touch.vector,[0,0]);assert.deepEqual((await read()).touch.attacks,[])
   // A cancelled pointer may be delivered to a different target when pointer capture
   // was denied or lost. Ownership must still terminate globally.
   await page.evaluate(()=>{
    const pad=document.querySelector('#movePad'),r=pad.getBoundingClientRect()
    pad.dispatchEvent(new PointerEvent('pointerdown',{pointerId:71,pointerType:'touch',clientX:r.left+r.width*.8,clientY:r.top+r.height*.5,bubbles:true}))
    document.querySelector('[data-part="0"]').dispatchEvent(new PointerEvent('pointerdown',{pointerId:72,pointerType:'touch',bubbles:true}))
   })
   assert.ok((await read()).touch.vector[0]>0)
   assert.deepEqual((await read()).touch.attacks,[0])
   await page.evaluate(()=>{
    window.dispatchEvent(new PointerEvent('pointercancel',{pointerId:71,pointerType:'touch',bubbles:true}))
    document.querySelector('canvas').dispatchEvent(new PointerEvent('pointerup',{pointerId:72,pointerType:'touch',bubbles:true}))
   })
   assert.deepEqual((await read()).touch.vector,[0,0]);assert.deepEqual((await read()).touch.attacks,[])
   await page.evaluate(()=>window.advanceTime(600))
   // Test five attack slots individually with real touch, including cooldown on the held one.
   for(const part of [1,2,3,4,0]){
    // Single-action authority: wait for real recovery before a fresh tap.
    for(let tick=0;tick<180;tick++){
      const state=await read()
      if(state.player.cooldown.every(c=>c===0)&&state.player.attacks.length===0)break
      await page.evaluate(()=>window.advanceTime(1000/60+.001))
    }
    await page.locator('[data-part="'+part+'"]').tap()
    await page.evaluate(()=>window.advanceTime(1000/60+.001))
    s=await read();assert.ok(s.player.attacks.includes(part),'part '+part+' must dispatch')
    await page.evaluate(()=>window.advanceTime(600))
    assert.equal((await read()).state,'game','must remain active to exercise every attack')
   }
   if((await read()).state==='game'){
    await page.locator('#zoomOut').tap();assert.ok((await read()).camera.zoomTarget>1)
    await page.locator('#zoomReset').tap();assert.equal((await read()).camera.zoomTarget,1)
    // Exercise cancellation of a claimed pointer on orientation change,
    // including WebKit contexts which cannot carry CDP multitouch.
    await page.evaluate(()=>{
      const pad=document.querySelector('#movePad'),r=pad.getBoundingClientRect()
      pad.dispatchEvent(new PointerEvent('pointerdown',{pointerId:88,pointerType:'touch',clientX:r.left+r.width*.8,clientY:r.top+r.height*.5,bubbles:true}))
      document.querySelector('[data-part="0"]').dispatchEvent(new PointerEvent('pointerdown',{pointerId:89,pointerType:'touch',bubbles:true}))
    })
    assert.ok((await read()).touch.vector[0]>0)
    assert.deepEqual((await read()).touch.attacks,[0])
    // Delay browser resize notification on purpose: the next fixed step
    // must observe changed dimensions and clear stale touches independently.
    await page.evaluate(()=>{
      window.__delayResize=e=>e.stopImmediatePropagation()
      window.addEventListener('resize',window.__delayResize,true)
    })
    const beforeSize=await page.evaluate(()=>({width:innerWidth,height:innerHeight}))
    await page.setViewportSize({width:viewport.height,height:viewport.width})
    await page.waitForFunction(({width,height})=>innerWidth!==width||innerHeight!==height,beforeSize)
    await page.evaluate(()=>window.advanceTime(0));assert.deepEqual((await read()).touch.vector,[0,0])
    assert.deepEqual((await read()).touch.attacks,[])
    await page.evaluate(()=>{
      window.removeEventListener('resize',window.__delayResize,true);delete window.__delayResize
      // A delayed duplicate resize event must not clear a fresh valid touch.
      const pad=document.querySelector('#movePad'),r=pad.getBoundingClientRect()
      pad.dispatchEvent(new PointerEvent('pointerdown',{pointerId:90,pointerType:'touch',clientX:r.left+r.width*.8,clientY:r.top+r.height*.5,bubbles:true}))
      window.dispatchEvent(new Event('resize'))
    })
    assert.ok((await read()).touch.vector[0]>0)
    await page.evaluate(()=>document.querySelector('#movePad').dispatchEvent(new PointerEvent('pointercancel',{pointerId:90,pointerType:'touch',bubbles:true})))
    assert.deepEqual((await read()).touch.vector,[0,0])
    // A lost context must pause and block resume until restored. On WebGL2
    // implementations without the optional loss extension, report only event path.
    await page.evaluate(()=>document.querySelector('canvas').dispatchEvent(new Event('webglcontextlost',{cancelable:true})))
    assert.equal((await read()).performance.contextLost,true)
    assert.equal((await read()).state,'pause')
    await page.evaluate(()=>document.querySelector('canvas').dispatchEvent(new Event('webglcontextrestored')))
    assert.equal((await read()).performance.contextLost,false)
    await page.locator('#resume').tap()
    await page.locator('#pause').tap()
    assert.equal((await read()).state,'pause');assert.ok(!(await page.locator('#touchControls').isVisible()))
    await page.locator('#back').tap()
   } else await page.locator('#back').tap()
   // Real GLB cold/warm selection through existing UI, no policy changes.
   if(viewport.width===390){
    const f=makeGlbFixture('validWeighted')
    for(let i=0;i<2;i++){
      const start=Date.now()
      await page.locator('#file').setInputFiles(f);await page.locator('#setup').waitFor({state:'visible'})
      const time=Date.now()-start
      assert.ok(time>=0)
      await page.locator('#cancel').tap()
      await page.locator('#menu').waitFor({state:'visible'})
      console.log('Mobile import '+(i?'warm':'cold')+' elapsed ms: '+time)
    }
    assert.ok((await read()).assets.hits>=1)
   }
   // A real touch recipe in each portrait and landscape layout, via the book.
   await page.locator('#openBook').tap()
   assert.equal((await read()).state,'book')
   assert.equal(await page.locator('[data-recipe]').count(),24)
   await page.locator('[data-recipe="B01"] button').nth(1).tap()
   assert.equal((await read()).session,'practice')
   const practiceExit=await page.locator('#leavePractice').boundingBox()
   assert.ok(practiceExit&&practiceExit.width>=40&&practiceExit.height>=40,'practice exit needs its own real touch target')
   assert.equal(await page.locator('#cameraTools button:not([hidden])').count(),6,'all six practice tools must be visible')
   for(const part of [0,1]){
    const current=await read(),e=current.enemies[0],box=await page.locator('canvas').boundingBox()
    assert.ok(e&&box)
    await page.locator('canvas').tap({position:{x:(e.groundNdc.x+1)*box.width/2,y:(1-e.groundNdc.y)*box.height/2}})
    await page.locator('[data-part="'+part+'"]').tap()
    await page.evaluate(()=>window.advanceTime(400))
   }
   assert.equal((await read()).combos.lastCombo,'B01','real touch must complete Double Bun')
   await page.locator('#leavePractice').tap()
   assert.equal((await read()).state,'book')
   await page.locator('#closeBook').tap()
   assert.equal((await read()).state,'menu')
   assert.deepEqual(errors,[])
   count++
   console.log('MOBILE PASS '+(useWebKit?'WebKit':'Chromium')+' '+viewport.width+'x'+viewport.height)
  } finally {await context.close()}
 }
}finally{await browser.close()}
assert.equal(count,4)
if(process.env.GROWBUNGA_MAC_CELL==='1'){
  const engine=useWebKit?'webkit':'chromium'
  const observation={schema:1,...runContext(process.env),nodeVersion:process.version,engine,version:browserVersion,layouts:count,sha256:sha256(readFileSync('dist/Growbunga.html'))}
  writeFileSync(useWebKit?'observed-webkit.json':'observed-chromium.json',JSON.stringify(observation)+'\n',{flag:'wx'})
}
console.log('MOBILE SUMMARY: '+count+' / 4 layouts passed (emulated; not physical device certification)')
