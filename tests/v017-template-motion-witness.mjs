import {build} from 'esbuild'
import {chromium,webkit} from 'playwright'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {motionRoles,motionSources} from '../src/characters/motion-foundation.ts'
import {inspectCreatorGlb} from '../scripts/validate-animation-template.mjs'
import {verifyTemplateWitness} from './template-motion-policy.mjs'

const useWebKit=process.argv.includes('--webkit'),save=process.argv.includes('--save')||(process.env.RUNNER_OS==='Linux'&&process.version.startsWith('v22.'))
const ids=readFileSync('authoring/template/role-registry.csv','utf8').split(/\r?\n/).map(x=>x.split(',')).filter(r=>r[1]==='shared'&&(r[2]==='100'||/^M(?:1[6-9]|2[01])$/.test(r[0])||/^H(?:0[89]|1[0-3])$/.test(r[0])||/^S(?:08|09|10|11)$/.test(r[0])||/^U0[1-4]$/.test(r[0])||/^E[23]\d$/.test(r[0]))).map(r=>r[0])
const hash=b=>createHash('sha256').update(b).digest('hex')
const fileHash=path=>hash(readFileSync(path))
const roles=Object.fromEntries(Object.entries(motionRoles).filter(([id])=>ids.includes(id)))
const sources=Object.fromEntries(Object.entries(motionSources).filter(([id])=>!id.startsWith('frank_')))
const sharedPackSha256=hash(JSON.stringify({roles,sources}))
assert.equal(ids.length,120);assert.equal(Object.keys(roles).length,120);assert.equal(Object.keys(sources).length,92)
assert.equal(sharedPackSha256,'8858a334f01b8d05eae76ff7dde35a74d6ac1effb525cd8df27ef13a98687196')
const contract={
 rigSchemaSha256:fileHash('authoring/template/rig-schema.json'),
 registrySha256:fileHash('authoring/template/role-registry.csv'),
 masterSourceSha256:fileHash('authoring/template/Growbunga-Master-Rig.blend'),
 sharedPackSha256,
 adapterAndWitness:Object.fromEntries(['src/characters/canonical-pose.ts','src/characters/motion-retarget.ts','src/characters/motion-foundation.ts','src/characters/emote-sources.ts','src/characters/motion-expansion.ts','src/characters/import.ts','tests/v017-motion-witness-entry.ts','tests/template-motion-policy.mjs','tests/v017-template-motion-witness.mjs'].map(p=>[p,fileHash(p)]))
}
const bundle=(await build({entryPoints:['tests/v017-motion-witness-entry.ts'],bundle:true,write:false,format:'iife'})).outputFiles[0].text
const browser=useWebKit?await webkit.launch({headless:true}):await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
const report=[]
try{
 for(let i=1;i<=6;i++){
  const id='GB-T0'+i,dir='authoring/template/presets/skin/'+id+'/',assetPath=dir+'Skin.glb',sourcePath=dir+'Skin.blend'
  const bytes=readFileSync(assetPath),manifest=JSON.parse(readFileSync(dir+'creator-manifest.json','utf8')),struct=inspectCreatorGlb(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength))
  assert.equal(struct.canonicalStructure,'PASS');assert.equal(struct.gameReady,false);assert.equal(struct.requiredRoles,17);assert.equal(struct.optionalRoles,4)
  const runtimeSha256=hash(bytes),sourceSha256=fileHash(sourcePath);assert.equal(manifest.runtimeSha256,runtimeSha256);assert.equal(manifest.sourceSha256,sourceSha256);assert.equal(manifest.qualification,'UNQUALIFIED')
  const context=await browser.newContext({offline:!useWebKit,viewport:{width:800,height:600}}),unexpected=[],errors=[]
  await context.route(/^https?:\/\//,async route=>{unexpected.push(route.request().url());await route.abort('internetdisconnected')})
  try{
   const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));await page.goto(pathToFileURL(resolve('dist/Growbunga.html')).href,{waitUntil:'domcontentloaded'});await page.evaluate(()=>window.advanceTime(0));await page.evaluate(bundle)
   const witness=await page.evaluate(async data=>window.motionWitness(Array.from(Uint8Array.from(atob(data),c=>c.charCodeAt(0))),true),bytes.toString('base64'))
   assert.deepEqual(unexpected,[]);assert.deepEqual(errors,[])
   const {rows,contactSheet}=witness;assert.match(contactSheet,/^data:image\/png;base64,/);const png=Buffer.from(contactSheet.split(',')[1],'base64');assert.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a')
   const result=verifyTemplateWitness(rows,ids)
   const durations=rows.map(x=>x.poseMs).sort((a,b)=>a-b), sampleSha256=hash(JSON.stringify(rows))
   const roleSummaries=ids.map(role=>{const samples=rows.filter(x=>x.id===role);return {id:role,samples:samples.length,minY:Math.min(...samples.map(x=>x.min[1])),minForeground:Math.min(...samples.map(x=>x.foreground)),distinctRenderedHashes:new Set(samples.map(x=>x.pixelHash)).size}})
   const record={id,assetPath,sourcePath,runtimeSha256,sourceSha256,sourcePreflightSha256:fileHash(dir+'source-preflight.json'),skinValidationSha256:fileHash(dir+'skin-validation.json'),khronosValidationSha256:fileHash(dir+'khronos-validation.json'),sampleSha256,contactSheetSha256:hash(png),result,roleSummaries,poseP95Ms:durations[Math.floor(durations.length*.95)]}
   report.push(record)
   if(save){mkdirSync('qualification/template-motion',{recursive:true});writeFileSync('qualification/template-motion/'+id+'-samples.json',JSON.stringify(rows));writeFileSync('qualification/template-motion/'+id+'-contact.png',png)}
   console.log('TEMPLATE_SHARED_RENDER_PASS',id,result.samples,'samples',result.roles,'roles; production admission UNQUALIFIED')
  }finally{await context.close()}
 }
 assert.equal(report.length,6);assert.equal(report.reduce((sum,r)=>sum+r.result.samples,0),7050)
 const receipt={schema:'growbunga-template-shared-motion-evidence-v1',purpose:'exact neutral creator fixture verification; NOT production admission',runId:process.env.GITHUB_RUN_ID??null,attempt:process.env.GITHUB_RUN_ATTEMPT??null,checkout:process.env.GITHUB_SHA??null,engine:browser.browserType().name(),browserVersion:browser.version(),node:process.version,platform:process.platform,contract,report,totalSamples:7050,totalModelRolePairs:720}
 if(save){mkdirSync('qualification/template-motion',{recursive:true});writeFileSync('qualification/template-motion/receipt.json',JSON.stringify(receipt,null,2))}
 console.log('TEMPLATE_SHARED_MATRIX_PASS',receipt.totalSamples,'samples,',receipt.totalModelRolePairs,'actual model-role pairs')
}finally{await browser.close()}
