import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {mkdirSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
const browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
mkdirSync('receipts',{recursive:true})
const report=[]
try {
 for(const viewport of [{width:1280,height:720},{width:390,height:844},{width:844,height:390}]){
  const context=await browser.newContext({viewport,offline:true})
  const page=await context.newPage()
  const errors=[],requests=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url())})
  await page.goto(pathToFileURL(resolve('dist/Growbunga.html')).href,{waitUntil:'load'})
  const read=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
  const advance=n=>page.evaluate(n=>window.advanceTime(n),n)
  await advance(0)
  await page.setInputFiles('#file',resolve('assets/fighters/frank.glb'))
  await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state==='setup',{},{timeout:60000})
  assert.equal(await page.locator('#use').isEnabled(),true,await page.locator('#issue').textContent())
  await advance(100)
  await page.screenshot({path:'receipts/frank-setup-'+viewport.width+'.png'})
  await page.locator('#use').click()
  await advance(100)
  assert.equal((await read()).model,'frank')
  await page.screenshot({path:'receipts/frank-menu-'+viewport.width+'.png'})
  await page.locator('#start-btn').click()
  await advance(100)
  let s=await read()
  assert.equal(s.player.model,'frank')
  assert.ok(s.playerBounds.cornersNdc.every(c=>[c.x,c.y,c.z].every(Number.isFinite)),JSON.stringify(s.playerBounds))
  const poses=[]
  for(const [key,part] of [['KeyJ',0],['KeyK',1],['KeyQ',2],['KeyE',3],['Space',4]]){
    await page.keyboard.press(key);await advance(100)
    s=await read(); poses.push({part,attacks:s.player.attacks,bounds:s.playerBounds})
    assert.ok(s.player.attacks.includes(part),JSON.stringify(s.player))
    assert.ok(s.playerBounds.cornersNdc.every(c=>[c.x,c.y,c.z].every(Number.isFinite)))
    await advance(1500)
  }
  await page.screenshot({path:'receipts/frank-game-'+viewport.width+'.png'})
  assert.deepEqual(requests,[]);assert.deepEqual(errors,[])
  report.push({viewport,actualFighter:s.player.model,assetState:s.assets,poses,requests,errors})
  await context.close()
 }
 console.log(JSON.stringify(report,null,2))
}finally{await browser.close()}
