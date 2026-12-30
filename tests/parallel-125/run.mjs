import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {resolve,relative,isAbsolute} from 'node:path'
import {pathToFileURL} from 'node:url'
import {batches,modelNames,idsForModel,verifyRows} from './plan.mjs'
const shard=Number(process.argv[2]),out=resolve(process.env.AUDIT_OUT??''),buildDir=resolve(process.env.AUDIT_BUILD??'')
assert.ok(process.env.AUDIT_OUT&&process.env.AUDIT_BUILD&&process.env.RUNNER_TEMP)
assert.ok(Number.isInteger(shard)&&shard>=0&&shard<batches.length)
const rel=relative(resolve(process.env.RUNNER_TEMP),out);assert.ok(rel&&!rel.startsWith('..')&&!isAbsolute(rel))
mkdirSync(out,{recursive:true})
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
const identity=JSON.parse(readFileSync(resolve(buildDir,'identity.json'),'utf8'))
const html=readFileSync(resolve(buildDir,'Growbunga.html')),bundle=readFileSync(resolve(buildDir,'witness.js'),'utf8')
assert.equal(identity.checkout,process.env.GITHUB_SHA);assert.equal(identity.gameSha,sha(html));assert.equal(identity.harnessSha,sha(bundle))
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
const reports=[]
try{
 for(const name of modelNames){
  const ids=idsForModel(shard,name);if(!ids.length)continue
  const asset=name==='Frank'?'assets/fighters/frank.glb':'authoring/template/presets/skin/'+name+'/Skin.glb'
  const bytes=readFileSync(asset),templateOnly=name!=='Frank',unexpected=[],errors=[]
  const context=await browser.newContext({offline:true,viewport:{width:800,height:600}})
  try{
   await context.route(/^https?:\/\//,async route=>{unexpected.push(route.request().url());await route.abort('internetdisconnected')})
   const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message))
   await page.goto(pathToFileURL(resolve(buildDir,'Growbunga.html')).href,{waitUntil:'domcontentloaded'})
   await page.evaluate(()=>window.advanceTime(0));await page.evaluate(bundle)
   const {rows,sheets}=await page.evaluate(async ({encoded,ids,templateOnly})=>window.parallelWitness(Array.from(Uint8Array.from(atob(encoded),c=>c.charCodeAt(0))),templateOnly,ids),{encoded:bytes.toString('base64'),ids,templateOnly})
   assert.deepEqual(unexpected,[]);assert.deepEqual(errors,[])
   const findings=verifyRows(rows,ids),images=[]
   assert.deepEqual(Object.keys(sheets).sort(),(templateOnly?[]:[...ids]).sort())
   for(const [id,url] of Object.entries(sheets)){
    assert.ok(ids.includes(id)&&/^data:image\/png;base64,/.test(url))
    const png=Buffer.from(url.split(',')[1],'base64');assert.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a');assert.equal(png.readUInt32BE(16),960);assert.equal(png.readUInt32BE(20),id.startsWith('G')?858:1690)
    const file=id+'-four-views.png';writeFileSync(resolve(out,file),png);images.push({id,file,sha256:sha(png)})
   }
   const rowFile=name+'-rows.json',data=JSON.stringify(rows);writeFileSync(resolve(out,rowFile),data)
   reports.push({name,ids,assetSha:sha(bytes),rowFile,rowSha:sha(data),samples:rows.length,images,findings,templateAdmission:templateOnly?'UNQUALIFIED':'CANONICAL_FRANK'})
   console.log('ROLE_BATCH',shard,name,ids.join(','),rows.length,'samples',findings.length,'diagnostic findings')
  }finally{await context.close()}
 }
}finally{await browser.close()}
assert.equal(reports[0].name,'Frank')
const receipt={schema:1,checkout:identity.checkout,tree:identity.tree,gameSha:identity.gameSha,harnessSha:identity.harnessSha,run:process.env.GITHUB_RUN_ID,attempt:process.env.GITHUB_RUN_ATTEMPT,shard,ids:batches[shard],reports}
writeFileSync(resolve(out,'receipt.json'),JSON.stringify(receipt,null,2))
