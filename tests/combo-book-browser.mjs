import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'
const browser=await chromium.launch({headless:true,...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH}:{}),args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader',...(process.platform==='linux'?['--no-sandbox','--disable-dev-shm-usage']:[])]})
const context=await browser.newContext({viewport:{width:1280,height:720},offline:true});const page=await context.newPage(),errors=[]
page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
const read=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
const advance=ms=>page.evaluate(ms=>window.advanceTime(ms),ms)
const key={J:'KeyJ',K:'KeyK',Q:'KeyQ',E:'KeyE',H:'Space'}
const rows=[['B01','JK'],['B02','KJ'],['B03','JE'],['B04','KQ'],['B05','QJ'],['B06','EK'],['B07','HJ'],['B08','HK'],['I01','JQH'],['I02','KEH'],['I03','QKH'],['I04','EJH'],['I05','HQK'],['I06','HEJ'],['I07','JHE'],['I08','KHQ'],['A01','JKQH'],['A02','KJEH'],['A03','QEJH'],['A04','EQKH'],['A05','HJQK'],['A06','HKEJ'],['A07','JEKQ'],['A08','KQJE']]
try{
 await page.goto(pathToFileURL(resolve('dist/Growbunga.html')).href);await advance(0)
 for(let i=0;i<3;i++)await page.locator('#next').click()
 assert.equal((await read()).model,'Clackodile')
 await page.locator('#openBook').click();assert.equal((await read()).state,'book');assert.equal(await page.locator('[data-recipe]').count(),24)
 for(const [id,seq] of rows){
  await page.locator(`[data-recipe="${id}"] button`).nth(1).click();assert.equal((await read()).session,'practice')
  for(const c of seq){
   const s=await read(),e=s.enemies[0];assert.ok(e)
   await page.mouse.move((e.groundNdc.x+1)*640,(1-e.groundNdc.y)*360)
   const part='JKQEH'.indexOf(c),wind=[780,780,1380,1380,1560][part]+210*Math.min(12,s.player.levels[part])
   await page.keyboard.press(key[c]);await advance((1+Math.ceil(wind/100)+(part<2?14:23))*1000/60+.01)
   assert.equal((await read()).player.cooldown[0],0,'recovery should be complete')
  }
  assert.equal((await read()).combos.lastCombo,id,'recipe '+id);console.log('PASS recipe',id);await page.locator('#leavePractice').click();assert.equal((await read()).state,'book')
 }
 const stored=await page.evaluate(()=>localStorage.getItem('growbunga-record-v2'));assert.equal(stored,null)
 await page.locator('#closeBook').click();await page.locator('#start-btn').click();await advance(100);await page.locator('#pause').focus();await page.keyboard.press('Space');assert.equal((await read()).state,'pause');const prior=await read();await page.locator('#pauseBook').click();await page.locator('[data-recipe="B01"] button').first().click();await advance(100);await page.locator('#leavePractice').click();await page.locator('#closeBook').click();const after=await read();assert.equal(after.state,'pause');const core=({groundNdc,...f})=>f;assert.deepEqual(core(after.player),core(prior.player));assert.deepEqual(after.enemies.map(core),prior.enemies.map(core));assert.equal(after.clock,prior.clock);assert.deepEqual(after.combos,prior.combos);
 assert.deepEqual(errors,[])
 const receipt=await page.evaluate(()=>new Promise(resolve=>{
   const timeout=setTimeout(()=>resolve({blocked:false,ran:!!window.__cspMarker}),2000)
   document.addEventListener('securitypolicyviolation',e=>{
     if(e.effectiveDirective.startsWith('script-src')){clearTimeout(timeout);resolve({blocked:true,ran:!!window.__cspMarker})}
   },{once:true})
   const marker=document.createElement('script');marker.textContent='window.__cspMarker=true';document.head.append(marker)
 }))
 assert.deepEqual(receipt,{blocked:true,ran:false})
 console.log('PASS: 24 real keyboard KO-relay recipes; native Space pause; practice no persistence; exact pause state restoration')
}finally{await context.close();await browser.close()}
