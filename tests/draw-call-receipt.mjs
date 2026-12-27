import { chromium } from 'playwright'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
const browser=await chromium.launch({headless:true,...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH}:{}),args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader',...(process.platform==='linux'?['--no-sandbox','--disable-dev-shm-usage']:[])]})
try{
 for(const file of process.argv.slice(2)){
  const context=await browser.newContext({viewport:{width:960,height:540},deviceScaleFactor:1,offline:true})
  const p=await context.newPage()
  await p.addInitScript(()=>{
   window.__calls=0
   for(const name of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']){
    const proto=WebGL2RenderingContext.prototype, orig=proto[name]
    proto[name]=function(...args){window.__calls++;return orig.apply(this,args)}
   }
  })
  await p.goto(pathToFileURL(resolve(file)).href)
  await p.evaluate(()=>window.advanceTime(0))
  if(await p.locator('#quality').count())await p.locator('#quality').selectOption('high')
  const measure=()=>p.evaluate(()=>{window.__calls=0;window.advanceTime(0);return window.__calls})
  const menu=await measure()
  await p.locator('#start-btn').click()
  const survival=await measure()
  console.log(JSON.stringify({file,menu,survival}))
  await context.close()
 }
}finally{await browser.close()}
