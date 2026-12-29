import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {build} from 'esbuild'
export async function frankPoseProof(browser,url,assetPath='assets/fighters/frank.glb'){
 const bundle=(await build({entryPoints:['tests/v017-frank-pose-entry.ts'],bundle:true,write:false,format:'iife'})).outputFiles[0].text
 const context=await browser.newContext({offline:browser.browserType().name()!=='webkit',viewport:{width:800,height:600}})
 const unexpected=[]
 await context.route(/^https?:\/\//,async route=>{unexpected.push(route.request().url());await route.abort('internetdisconnected')})
 try {
  const page=await context.newPage()
  await page.goto(url,{waitUntil:'domcontentloaded'})
  await page.evaluate(()=>window.advanceTime(0))
  await page.evaluate(bundle)
  const encoded=readFileSync(assetPath).toString('base64')
  const receipt=await page.evaluate(async data=>await window.probeFrank(Array.from(Uint8Array.from(atob(data),c=>c.charCodeAt(0)))),encoded)
  assert.deepEqual(unexpected,[])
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
    assert.ok(s.playerBounds.cornersNdc.every(c=>[c.x,c.y,c.z].every(Number.isFinite)))
    await advance(1500)
   }
   assert.deepEqual(errors,[]);assert.deepEqual(requests,[])
   summary.push({viewport,acceptedAttacks:5,model:'frank',renderedInstance:true})
  }finally{await context.close()}
 }
 return summary
}
