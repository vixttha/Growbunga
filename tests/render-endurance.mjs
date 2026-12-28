import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'

/** Repeated actual rendered match lifecycle; simulated time, not a physical FPS or heap benchmark. */
export async function renderedEndurance(browser,url) {
 const context=await browser.newContext({offline:true,viewport:{width:960,height:540}})
 try {
  const page=await context.newPage(), errors=[], requests=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url())})
  await page.goto(url,{waitUntil:'domcontentloaded'})
  await page.waitForFunction(()=>typeof window.render_game_to_text==='function')
  const result=await page.evaluate(()=>{
   const read=()=>JSON.parse(window.render_game_to_text()), control=(type,code)=>window.dispatchEvent(new KeyboardEvent(type,{code}))
   const input=(x,y)=>window.dispatchEvent(new MouseEvent('mousemove',{clientX:x,clientY:y}))
   const select=(id,value)=>{const el=document.querySelector(id);el.value=value;el.dispatchEvent(new Event('change'))}
   const samples=[]
   window.advanceTime(0)
   for(let round=0;round<12;round++){
    const mode=round%3, quality=['high','medium','low'][Math.floor(round/3)%3]
    select('#quality',quality)
    document.querySelectorAll('#modeList button')[mode].click()
    control('keydown','KeyW');window.advanceTime(150);control('keyup','KeyW')
    let s=read(), point=s.enemies[0].groundNdc
    const r=document.querySelector('canvas').getBoundingClientRect()
    input(r.left+(point.x+1)*r.width/2,r.top+(1-point.y)*r.height/2)
    control('keydown','Space');control('keyup','Space')
    window.advanceTime(700)
    s=read();point=s.enemies[0].groundNdc;input(r.left+(point.x+1)*r.width/2,r.top+(1-point.y)*r.height/2)
    control('keydown','KeyJ');control('keyup','KeyJ');window.advanceTime(170)
    s=read()
    let maxParticles=s.performance.particles,maxAllocated=s.performance.particleObjects,peakActors=s.performance.actors
    // Repeated actual renders while the exact engine progresses; vary the mode.
    control('keydown','KeyJ');control('keydown','KeyK')
    for(let step=0;step<10;step++){
     window.advanceTime(500)
     const a=read()
     maxParticles=Math.max(maxParticles,a.performance.particles)
     maxAllocated=Math.max(maxAllocated,a.performance.particleObjects)
     peakActors=Math.max(peakActors,a.performance.actors)
    }
    control('keyup','KeyJ');control('keyup','KeyK')
    s=read()
    if(s.state==='game')document.querySelector('#pause').click()
    document.querySelector('#back').click();window.advanceTime(0)
    const after=read()
    samples.push({mode:s.mode,quality,clock:s.clock,kills:s.player.kills,maxParticles,maxAllocated,peakActors,
     menu:{state:after.state,actors:after.performance.actors,particles:after.performance.particles,
      effects:after.effects,instances:after.assets.instances,geometries:after.performance.geometries,textures:after.performance.textures,
      allocated:after.performance.particleObjects}})
   }
   return samples
  })
  assert.deepEqual(errors,[]);assert.deepEqual(requests,[])
  assert.equal(result.length,12)
  assert.equal(new Set(result.map(r=>r.mode)).size,3)
  assert.equal(new Set(result.map(r=>r.quality)).size,3)
  for(const r of result){
   assert.ok(r.clock>=.45,'match must advance')
   assert.ok(r.kills>=1,'exercise a real combat KO, not just menu transitions')
   assert.ok(r.maxParticles<=320 && r.maxAllocated<=320)
   assert.deepEqual([r.menu.state,r.menu.actors,r.menu.particles,r.menu.effects,r.menu.instances],['menu',3,0,0,0])
  }
  assert.ok(result.some(r=>r.maxParticles>0),'must observe live rendered particles')
  // Warm every mode × quality combination before comparing the repeated high-quality cycle.
  for(const r of result.slice(9)){
   assert.equal(r.menu.geometries,result[9].menu.geometries)
   assert.equal(r.menu.textures,result[9].menu.textures)
   assert.equal(r.menu.allocated,result[9].menu.allocated)
  }
  return {matches:result.length,simulatedSeconds:result.reduce((n,r)=>n+r.clock,0),kills:result.reduce((n,r)=>n+r.kills,0),maxParticles:Math.max(...result.map(r=>r.maxParticles)),maxAllocated:Math.max(...result.map(r=>r.maxAllocated)),menus:result.map(r=>[r.menu.geometries,r.menu.textures,r.menu.allocated])}
 }finally{await context.close()}
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 const b=await chromium.launch({headless:true,...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH}:{}),args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader',...(process.platform==='linux'?['--no-sandbox','--disable-dev-shm-usage']:[])]})
 try{console.log(JSON.stringify(await renderedEndurance(b,pathToFileURL(resolve('dist/Growbunga.html')).href)))}
 finally{await b.close()}
}
