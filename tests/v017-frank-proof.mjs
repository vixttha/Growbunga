import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {build} from 'esbuild'
export async function frankPoseProof(browser,url,assetPath='assets/fighters/frank.glb'){
 const bundle=(await build({entryPoints:['tests/v017-frank-pose-entry.ts'],bundle:true,write:false,format:'iife'})).outputFiles[0].text
 const context=await browser.newContext({offline:browser.browserType().name()!=='webkit',viewport:{width:800,height:600}})
 const unexpected=[], errors=[]
 const started=performance.now()
 let phase='route'
 try {
  await context.route(/^https?:\/\//,async route=>{unexpected.push(route.request().url());await route.abort('internetdisconnected')})
  phase='new-page'
  const page=await context.newPage()
  page.on('pageerror',error=>errors.push(error.message))
  phase='navigation'
  const navigationStarted=performance.now()
  console.error(`FRANK-POSE NAVIGATION START ${assetPath} (${browser.browserType().name()})`)
  await page.goto(url,{waitUntil:'domcontentloaded',timeout:30000})
  console.error(`FRANK-POSE NAVIGATION END ${assetPath} ${Math.round(performance.now()-navigationStarted)}ms`)
  phase='ready'
  await page.waitForFunction(()=>typeof window.advanceTime==='function'&&typeof window.render_game_to_text==='function')
  await page.evaluate(()=>window.advanceTime(0))
  phase='witness'
  await page.evaluate(bundle)
  const encoded=readFileSync(assetPath).toString('base64')
  const receipt=await page.evaluate(async data=>await window.probeFrank(Array.from(Uint8Array.from(atob(data),c=>c.charCodeAt(0)))),encoded)
  phase='assertions'
  assert.deepEqual(unexpected,[])
  assert.deepEqual(errors,[])
  const result=receipt.rows
  assert.equal(result.length,1690)
  assert.equal(receipt.lifecycleCycles,100)
  const neutral=result.filter(x=>x.kind==='neutral')
  const base=neutral[0]
  const motion=result.filter(x=>x.kind==='attack')
  const close=(a,b,tol=1e-5)=>a.every((v,i)=>Math.abs(v-b[i])<=tol)
  for(const row of result){
    assert.ok([...row.min,...row.max,...row.feet,...row.hip,...row.head,...row.headScale].every(Number.isFinite),'non-finite Frank pose')
    assert.ok(row.min[1]>=-0.01,'Ground intersection: '+JSON.stringify(row))
  }
  for(const row of neutral){
    assert.ok(row.feet.every(y=>y>=-0.01&&y<=0.03),'Neutral sole contact: '+JSON.stringify(row))
    assert.ok(close(row.headScale,base.headScale),'Head size drift')
    if(row.levels[2]===0&&row.levels[3]===0){
      assert.ok(close(row.hip,base.hip),'Arm or neck-only growth moved hips')
      if(row.levels[4]===0)assert.ok(close(row.head,base.head),'Arm-only growth moved head')
    }
  }
  assert.equal(motion.length,1560)
  for(const row of motion) assert.ok(row.angle>=0.01,'Frozen existing attack pose: '+JSON.stringify(row))
  return {cases:result.length,neutral:neutral.length,moving:result.length-neutral.length-motion.length,attack:motion.length,lifecycleCycles:receipt.lifecycleCycles,minimumGroundY:Math.min(...result.map(x=>x.min[1])),minAttackAngle:Math.min(...motion.map(x=>x.angle)),rows:result}
 }catch(error){
  console.error(`FRANK-POSE FAILURE ${assetPath} phase=${phase} elapsed=${Math.round(performance.now()-started)}ms contextCount=${browser.contexts().length} pageErrors=${errors.length}`)
  throw error
 }finally{await context.close()}
}

export async function actualFrankImportProof(browser,url){
 const summary=[]
 for(const viewport of [{width:1280,height:720},{width:390,height:844},{width:844,height:390}]){
  const context=await browser.newContext({viewport,offline:browser.browserType().name()!=='webkit'})
  const errors=[],requests=[]
  await context.route(/^https?:\/\//,async route=>{requests.push(route.request().url());await route.abort('internetdisconnected')})
  try{
   const page=await context.newPage()
   page.on('pageerror',e=>errors.push(e.message))
   page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
   await page.goto(url,{waitUntil:'domcontentloaded'})
   await page.waitForFunction(()=>typeof window.render_game_to_text==='function')
   const read=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
   const advance=n=>page.evaluate(n=>window.advanceTime(n),n)
   await advance(0)
   await page.setInputFiles('#file',resolve('assets/fighters/frank.glb'))
   await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state==='setup',{},{timeout:60000})
   assert.equal(await page.locator('#use').isEnabled(),true,await page.locator('#issue').textContent())
   await page.locator('#use').click();await advance(100)
   assert.equal((await read()).model,'frank')
   await page.locator('#start-btn').click();await advance(100)
   let s=await read()
   assert.equal(s.player.model,'frank');assert.ok(s.assets.instances>0)
   for(const [key,part] of [['KeyJ',0],['KeyK',1],['KeyQ',2],['KeyE',3],['Space',4]]){
    await page.keyboard.press(key);await advance(100);s=await read()
    assert.ok(s.player.attacks.includes(part),JSON.stringify(s.player))
    assert.equal(s.player.motionRole,['A01','A02','A03','A04','A05'][part],JSON.stringify(s.player))
    assert.ok(s.playerBounds.cornersNdc.every(c=>[c.x,c.y,c.z].every(Number.isFinite)))
    await advance(1500)
   }
   assert.deepEqual(errors,[]);assert.deepEqual(requests,[])
   summary.push({viewport,acceptedAttacks:5,model:'frank',renderedInstance:true})
  }finally{await context.close()}
 }
 return summary
}

// Real production practice KO relay, not a test-only mutation of Fighter.levels.
// This covers the actual visual growth path and practice record isolation.
export async function actualFrankRelayProof(browser,url){
 const context=await browser.newContext({offline:browser.browserType().name()!=='webkit',viewport:{width:1280,height:720}})
 const errors=[],requests=[]
 try {
  await context.route(/^https?:\/\//,async route=>{requests.push(route.request().url());await route.abort('internetdisconnected')})
  const page=await context.newPage()
  page.on('pageerror',e=>errors.push(e.message))
  await page.goto(url,{waitUntil:'domcontentloaded'})
  await page.waitForFunction(()=>typeof window.render_game_to_text==='function')
  const read=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
  const advance=n=>page.evaluate(n=>window.advanceTime(n),n)
  await advance(0)
  await page.setInputFiles('#file',resolve('assets/fighters/frank.glb'))
  await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state==='setup',{},{timeout:60000})
  assert.ok(await page.locator('#use').isEnabled())
  await page.locator('#use').click();await advance(100)
  const record=(await read()).record
  await page.locator('#openBook').click()
  await page.getByRole('button',{name:/KO relay/i}).first().click();await advance(100)
  assert.equal((await read()).session,'practice')
  let last
  for(const part of [0,1,2,3,4])for(let level=1;level<=12;level++){
   const before=await read(),target=before.enemies[0];assert.ok(target)
   await page.mouse.move((target.groundNdc.x+1)*640,(1-target.groundNdc.y)*360)
   await page.keyboard.press(['KeyJ','KeyK','KeyQ','KeyE','Space'][part])
   const wind=[780,780,1380,1380,1560][part]+210*Math.min(before.player.levels[part],12)
   await advance((1+Math.ceil(wind/100)+(part<2?14:23))*1000/60+1)
   last=await read()
   assert.equal(last.player.levels[part],level)
   assert.equal(last.player.kills,part*12+level)
   assert.equal(last.record,record)
   assert.equal(last.player.height,(180+last.player.kills*21)/100)
   assert.ok(last.playerBounds.minY>=-0.01)
   assert.ok(last.playerBounds.cornersNdc.every(c=>[c.x,c.y,c.z].every(Number.isFinite)&&Math.abs(c.x)<.98&&Math.abs(c.y)<.98))
  }
  await page.locator('#leavePractice').click();assert.equal((await read()).state,'book')
  await page.locator('#closeBook').click();assert.equal((await read()).state,'menu')
  assert.equal((await read()).record,record)
  assert.deepEqual(errors,[]);assert.deepEqual(requests,[])
  return {earnedKos:last.player.kills,levels:last.player.levels,nominalHeight:last.player.height,actualMeshHeight:last.playerBounds.maxY-last.playerBounds.minY,recordUnchanged:true}
 }finally{await context.close()}
}

export async function actualFrankComboMotionProof(browser,url){
 const context=await browser.newContext({offline:browser.browserType().name()!=='webkit',viewport:{width:1280,height:720}}),errors=[],requests=[]
 try{
  await context.route(/^https?:\/\//,async route=>{requests.push(route.request().url());await route.abort('internetdisconnected')})
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  const read=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text())),advance=n=>page.evaluate(n=>window.advanceTime(n),n)
  await page.goto(url,{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>typeof window.render_game_to_text==='function');await advance(0)
  await page.setInputFiles('#file',resolve('assets/fighters/frank.glb'));await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state==='setup',{},{timeout:60000});assert.ok(await page.locator('#use').isEnabled());await page.locator('#use').click();await advance(100)
  const record=(await read()).record;await page.locator('#openBook').click()
  const results=[]
  for(const [recipe,seq,expected,trial] of [['B01','JK','C01',false],['I01','JQH','B01',true],['A07','JEKQ','B02',true],['A01','JKQH','B03',true]]){
   await page.locator(`[data-recipe="${recipe}"] button`).nth(trial?2:0).click();await advance(0)
   let linkSeen=false,last
   for(const [index,c] of [...seq].entries()){
    const before=await read(),target=before.enemies[0];assert.ok(target)
    await page.mouse.move((target.groundNdc.x+1)*640,(1-target.groundNdc.y)*360)
    const part='JKQEH'.indexOf(c),wind=[780,780,1380,1380,1560][part]+210*Math.min(12,before.player.levels[part]);await page.keyboard.press(['KeyJ','KeyK','KeyQ','KeyE','Space'][part]);await advance(1000/60+.1)
    const accepted=await read();assert.ok(accepted.player.attacks.includes(part));if(recipe==='B01'&&index===1){assert.equal(accepted.player.motionOverlay,'T01');linkSeen=true}
    await advance(Math.ceil(wind/100)*1000/60+.1);last=await read()
    if(index===seq.length-1)assert.equal(last.player.motionOverlay,expected,JSON.stringify(last.player))
    await advance((part<2?14:23)*1000/60+.1)
   }
   const final=await read();assert.equal(final.combos.lastCombo,recipe);assert.equal(final.record,record);if(trial)assert.equal(final.combos.lastAbility,{B01:'MOMENTUM',B02:'CROWD_BREAKER',B03:'BIG_FINALE'}[expected]);if(recipe==='B01')assert.ok(linkSeen);results.push({recipe,motionOverlay:expected,realAcceptedLink:linkSeen,recordUnchanged:true});await page.locator('#leavePractice').click();assert.equal((await read()).state,'book')
  }
  assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);return results
 }finally{await context.close()}
}
