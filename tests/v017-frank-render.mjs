import {build} from 'esbuild'
import {chromium} from 'playwright'
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
const bundle=(await build({entryPoints:['tests/v017-frank-render-entry.ts'],bundle:true,write:false,format:'iife'})).outputFiles[0].text
const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:700,height:700}});await page.goto(pathToFileURL(resolve('dist/Growbunga.html')).href);await page.evaluate(()=>window.advanceTime(0));await page.evaluate(bundle)
 const asset=process.argv[2]??'assets/fighters/frank.glb'
 const output=process.argv[3]??'receipts/pose-renders'
 const bytes=readFileSync(asset)
 await page.evaluate(async data=>await window.initFrank(Array.from(Uint8Array.from(atob(data),c=>c.charCodeAt(0)))),bytes.toString('base64'))
 mkdirSync(output,{recursive:true})
 for(const [name,levels] of [['neutral',[0,0,0,0,0]],['arms',[12,12,0,0,0]],['asym-leg',[0,0,12,0,0]],['both-leg',[0,0,12,12,0]],['mixed',[12,4,8,12,4]],['neck',[0,0,0,0,12]]]){
  for(const [view,angle] of [['front',0],['side',Math.PI/2],['back',Math.PI],['angle',Math.PI/4]]){
   const url=await page.evaluate(([lv,an])=>window.renderFrank(lv,an),[levels,angle])
   writeFileSync(output+'/'+name+'-'+view+'.png',Buffer.from(url.split(',')[1],'base64'))
  }
 }
}finally{await browser.close()}
