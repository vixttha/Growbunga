import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {writeFileSync} from 'node:fs'
const browser=await chromium.launch({headless:true,...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH}:{}),args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader',...(process.platform==='linux'?['--no-sandbox','--disable-dev-shm-usage']:[])]})
const sample=async page=>page.evaluate(async()=>{const t=[], start=performance.now();let prev=start;return new Promise(resolve=>{function frame(now){if(now>prev)t.push(now-prev);prev=now;if(now-start<3000)requestAnimationFrame(frame);else{t.sort((a,b)=>a-b);const q=p=>t[Math.min(t.length-1,Math.floor(t.length*p))];resolve({frames:t.length,medianMs:q(.5),p95Ms:q(.95),p99Ms:q(.99)})}}requestAnimationFrame(frame)})})
const out={backend:'SwiftShader software renderer; not physical GPU evidence',os:process.platform,node:process.version,browser:browser.version(),viewport:[960,540],samples:[]}
try{
 for(let rep=0;rep<3;rep++){
  const c=await browser.newContext({viewport:{width:960,height:540},deviceScaleFactor:1,offline:true});const p=await c.newPage()
  await p.goto(pathToFileURL(resolve(process.env.GROWBUNGA_HTML ?? 'dist/Growbunga.html')).href);if(await p.locator('#quality').count())await p.locator('#quality').selectOption('high');await p.waitForTimeout(1200)
  out.samples.push({rep,scenario:'menu',...await sample(p),stats:await p.evaluate(()=>JSON.parse(window.render_game_to_text()).performance)})
  await p.locator('#start-btn').click();await p.waitForTimeout(500)
  out.samples.push({rep,scenario:'survival',...await sample(p),stats:await p.evaluate(()=>JSON.parse(window.render_game_to_text()).performance)})
  await c.close()
 }
}finally{await browser.close()}
console.log(JSON.stringify(out,null,2));if(process.argv[2])writeFileSync(process.argv[2],JSON.stringify(out,null,2)+'\n')
