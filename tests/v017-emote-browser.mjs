import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {chromium,webkit} from 'playwright'
const roleIDs=Array.from({length:36},(_,i)=>'E'+String(i+1).padStart(2,'0'))
const signatures=[...Array.from({length:8},(_,i)=>'FRK'+String(i+5).padStart(2,'0')),...Array.from({length:14},(_,i)=>'FRK'+String(i+17))]
export async function actualEmoteProof(browser,url){
 const reports=[]
 for(const viewport of [{width:1280,height:720},{width:390,height:844},{width:844,height:390}]){
  const mobile=viewport.width!==1280,context=await browser.newContext({viewport,hasTouch:mobile,isMobile:mobile,offline:browser.browserType().name()!=='webkit'}),errors=[],requests=[]
  await context.route(/^https?:\/\//,async route=>{requests.push(route.request().url());await route.abort('internetdisconnected')})
  try{
   const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
   const read=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text())),advance=n=>page.evaluate(n=>window.advanceTime(n),n)
   await page.goto(url,{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>typeof window.render_game_to_text==='function');await advance(100)
   const open=()=>page.locator('#openEmotes').click(),close=()=>page.locator('#closeEmotes').click(),select=id=>page.locator('#emoteList [data-emote="'+id+'"]').click()
   await open();assert.equal(await page.locator('#emoteChoices').isVisible(),false,'legacy fallback must not claim emote capability')
   await close()
   await page.setInputFiles('#file',resolve('assets/fighters/frank.glb'));await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state==='setup',{},{timeout:60000});assert.ok(await page.locator('#use').isEnabled());await page.locator('#use').click();await advance(100)
   assert.equal((await read()).model,'frank')
   await open();assert.equal(await page.locator('#emoteList [data-emote^=E]').count(),36);assert.equal(await page.locator('#emoteList [data-emote^=FRK]').count(),22)
   for(const [id,name] of [["FRK17", "Sneaker Lace Mime"], ["FRK18", "Heavyweight Weighing"], ["FRK19", "Glove Polishing"], ["FRK20", "Hotdog Stretch"], ["FRK21", "Condiment Conveyor"], ["FRK22", "Bun Side Shuffle"], ["FRK23", "Trophy Inspection"]]){await page.locator('#emoteSearch').fill(name);assert.equal(await page.locator('#emoteList [data-emote]').count(),1);assert.equal(await page.locator('#emoteList [data-emote]').getAttribute('data-emote'),id)}await page.locator('#emoteSearch').fill('');
   for(const [id,name] of [["FRK24", "Snack Stand Salute"], ["FRK25", "Grill Master Bow"], ["FRK26", "Overcooked Surprise"], ["FRK27", "Festival Footwork"], ["FRK28", "Perfect Toast Pose"], ["FRK29", "Picnic Parade"], ["FRK30", "Champion Reflection"]]){await page.locator('#emoteSearch').fill(name);assert.equal(await page.locator('#emoteList [data-emote]').count(),1);assert.equal(await page.locator('#emoteList [data-emote]').getAttribute('data-emote'),id)}await page.locator('#emoteSearch').fill('');
   assert.equal(await page.locator('#signatureContext').isChecked(),false);await page.locator('#signatureContext').check();assert.equal((await read()).signatureContext,true)
   assert.equal(await page.locator('#emoteQuick [data-emote]').count(),8)
   const panel=await page.locator('#emotePanel').boundingBox();assert.ok(panel.x>=0&&panel.y>=0&&panel.x+panel.width<=viewport.width+1&&panel.y+panel.height<=viewport.height+1,'panel escapes viewport')
   const box=await page.locator('#emoteQuick button').first().boundingBox();assert.ok(box.height>=43&&box.width>=43)
   await page.locator('#emoteSearch').fill('wave');assert.equal(await page.locator('#emoteList [data-emote]').count(),1)
   await select('E01');await advance(100);assert.equal((await read()).galleryEmote,'E01')
   await advance(2400);assert.equal((await read()).galleryEmote,undefined)
   await page.emulateMedia({reducedMotion:'reduce'});await open();assert.equal(await page.locator('#emoteChoices').isVisible(),false)
   assert.match(await page.locator('#emoteAvailability').textContent(),/reduced.motion/i);await close();await page.emulateMedia({reducedMotion:'no-preference'})
   const before=(await read()).record;await page.locator('#openBook').click();await page.locator('[data-recipe="B01"] button').first().click();await advance(600)
   assert.equal((await read()).session,'practice');assert.equal((await read()).player.motionRole,'FRK01','enabled context uses Frank idle')
   assert.equal(await page.locator('#cameraTools #openEmotes').count(),1,'emote button must not widen top status controls')
   assert.equal(await page.locator('#cameraTools #leavePractice').count(),1,'practice controls must share the wrapping row')
   // Every visible tool must own its center hit target and stay inside the actual viewport.
   const cameraHits=await page.evaluate(()=>[...document.querySelectorAll('#cameraTools button')].filter(b=>!b.hidden).map(b=>{const r=b.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return {id:b.id,visible:r.width>0&&r.height>0,inside:r.x>=0&&r.y>=0&&r.right<=innerWidth+.5&&r.bottom<=innerHeight+.5,receives:hit===b||b.contains(hit)}}))
   assert.equal(cameraHits.length,6);assert.ok(cameraHits.every(x=>x.visible&&x.inside&&x.receives),JSON.stringify(cameraHits))

   const toolsOverlap=await page.evaluate(()=>{const a=document.querySelector('.stats').getBoundingClientRect(),b=document.querySelector('#tools').getBoundingClientRect();return a.right>b.left&&a.bottom>b.top})
   assert.equal(toolsOverlap,false,'status and tools overlap')
   const chosen=mobile?['E01','E05','E09','E11','E16','E24','E25','E29','E33','E36','FRK05','FRK09','FRK12','FRK17','FRK18','FRK19','FRK20','FRK21','FRK22','FRK23','FRK24','FRK25','FRK26','FRK27','FRK28','FRK29','FRK30']:[...roleIDs,...signatures]
   for(const id of chosen){
    const prior=await read();await open();await select(id);await advance(150);const s=await read()
    assert.equal(s.state,'game');assert.equal(s.player.motionRole,id,JSON.stringify(s.player))
    assert.equal(s.player.kills,prior.player.kills);assert.deepEqual(s.player.levels,prior.player.levels);assert.equal(s.record,before)
    assert.ok(s.combatTick>prior.combatTick,'menu halted simulation')
    await advance(2600);assert.notEqual((await read()).player.motionRole,id,'emote failed to finish')
   }
   await open();await select('FRK06');await advance(80);assert.equal((await read()).player.motionRole,'FRK06')
   await page.keyboard.press('KeyJ');await advance(34);assert.equal((await read()).player.motionRole,'A01','attack must immediately preempt emote')
   await advance(1000)
   await open();await select('E01');await advance(80);assert.equal((await read()).player.motionRole,'E01');await page.keyboard.press('KeyJ');await advance(34);assert.equal((await read()).player.motionRole,'A01');await advance(1000)
   await open();const opened=await read();await advance(100);assert.ok((await read()).combatTick>opened.combatTick,'open panel paused simulation')
   await page.keyboard.press('Escape');assert.equal((await read()).state,'game');assert.equal(await page.locator('#emotePanel').isVisible(),false)
   await page.locator('#leavePractice').click();assert.equal((await read()).state,'book');await page.locator('#closeBook').click()
   assert.equal((await read()).record,before)
   if(!mobile){await page.setInputFiles('#file',resolve('authoring/template/Growbunga-Master-Rig.glb'));await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state==='setup',{},{timeout:60000});await page.locator('#use').click();await advance(100);await open();assert.equal(await page.locator('#emoteList [data-emote^=E]').count(),36);assert.equal(await page.locator('#emoteList [data-emote^=FRK]').count(),0);assert.equal(await page.locator('#signatureContextLabel').isVisible(),false);await close()}
   assert.deepEqual(errors,[]);assert.deepEqual(requests,[])
   reports.push({viewport,actualStarted:chosen.length,gallery:true,legacyDenied:true,reducedMotion:true,attackInterrupt:true,continuesSimulation:true,recordUnchanged:true})
  }finally{await context.close()}
 }
 return reports
}
if(process.argv[1]?.endsWith('v017-emote-browser.mjs')){
 const useWebKit=process.argv.includes('--webkit');const browser=useWebKit?await webkit.launch({headless:true}):await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
 try{console.log('EMOTE_UI_PASS',JSON.stringify(await actualEmoteProof(browser,pathToFileURL(resolve('dist/Growbunga.html')).href)))}finally{await browser.close()}
}
