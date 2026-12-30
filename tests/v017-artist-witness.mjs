import {build} from 'esbuild';import {chromium,webkit} from 'playwright';import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';import {pathToFileURL} from 'node:url';import {resolve} from 'node:path';import assert from 'node:assert/strict'
import {artistSignatureCount,verifyArtistImageKeys,decodeArtistPng} from './artist-image-policy.mjs'
const useWebKit=process.argv.includes('--webkit')
const browser=useWebKit?await webkit.launch({headless:true}):await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
const bundle=(await build({entryPoints:['tests/v017-artist-witness-entry.ts'],bundle:true,write:false,format:'iife'})).outputFiles[0].text
const assets=[['Frank','assets/fighters/frank.glb'],...Array.from({length:6},(_,i)=>['GB-T0'+(i+1),'authoring/template/presets/skin/GB-T0'+(i+1)+'/Skin.glb'])]
const save=process.argv.includes('--save')||(process.env.RUNNER_OS==='Linux'&&process.version.startsWith('v22.'))
const reports=[]
try{
 for(const [name,file] of assets){
  const context=await browser.newContext({offline:!useWebKit,viewport:{width:800,height:600}}),requests=[]
  await context.route(/^https?:\/\//,async route=>{requests.push(route.request().url());await route.abort('internetdisconnected')})
  try{const page=await context.newPage();await page.goto(pathToFileURL(resolve('dist/Growbunga.html')).href,{waitUntil:'domcontentloaded'});await page.evaluate(()=>window.advanceTime(0));await page.evaluate(bundle)
   const data=readFileSync(file).toString('base64');const report=await page.evaluate(async ({data,save})=>window.artistWitness(Array.from(Uint8Array.from(atob(data),c=>c.charCodeAt(0))),save),{data,save})
   assert.equal(report.production,name==='Frank');assert.equal(report.rows.length,name==='Frank'?642+artistSignatureCount*6:642);assert.deepEqual(requests,[])
   if(save){const entries=Object.entries(report.images);verifyArtistImageKeys(name,entries.map(([id])=>id));const decoded=entries.map(([id,url])=>[id,decodeArtistPng(url)]);mkdirSync('qualification/artist',{recursive:true});for(const [id,bytes] of decoded)writeFileSync('qualification/artist/'+name+'-'+id+'.png',bytes)}
   reports.push({name,production:report.production,rows:report.rows});console.log('ARTIST_RENDER_PASS',name,report.rows.length,'fixed cameras, contact, nonempty silhouette; runtime eligibility',report.production)
  }finally{await context.close()}
 }
 if(save)writeFileSync('qualification/artist/artist-render-receipt.json',JSON.stringify(reports,null,2))
}finally{await browser.close()}
