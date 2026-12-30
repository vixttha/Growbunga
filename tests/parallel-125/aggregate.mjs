import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {resolve} from 'node:path'
import {createHash} from 'node:crypto'
import {batches,remaining,modelNames,idsForModel,verifyRows} from './plan.mjs'
const root=resolve(process.env.AUDIT_ROOT??''),out=resolve(process.env.AUDIT_OUT??'');assert.ok(process.env.AUDIT_ROOT&&process.env.AUDIT_OUT)
const sha=b=>createHash('sha256').update(b).digest('hex'),entries=[],seen=new Set();let samples=0,images=0,modelRolePairs=0
let gameSha,harnessSha,tree
for(let i=0;i<batches.length;i++){
 const dir=resolve(root,'parallel-125-shard-'+i),r=JSON.parse(readFileSync(resolve(dir,'receipt.json'),'utf8'))
 assert.equal(r.schema,1);assert.equal(r.checkout,process.env.GITHUB_SHA);assert.equal(r.run,process.env.GITHUB_RUN_ID);assert.equal(r.attempt,process.env.GITHUB_RUN_ATTEMPT);assert.equal(r.shard,i);assert.deepEqual(r.ids,batches[i])
 if(i===0){gameSha=r.gameSha;harnessSha=r.harnessSha;tree=r.tree}for(const [a,b] of [[r.gameSha,gameSha],[r.harnessSha,harnessSha],[r.tree,tree]])assert.equal(a,b)
 assert.deepEqual(r.reports.map(m=>m.name),modelNames.filter(n=>idsForModel(i,n).length))
 for(const m of r.reports){const ids=idsForModel(i,m.name);assert.deepEqual(m.ids,ids)
  const raw=readFileSync(resolve(dir,m.name+'-rows.json'));assert.equal(sha(raw),m.rowSha);const rows=JSON.parse(raw);assert.equal(rows.length,m.samples);assert.deepEqual(verifyRows(rows,ids),m.findings)
  samples+=rows.length;modelRolePairs+=ids.length
  assert.deepEqual(m.images.map(x=>x.id).sort(),(m.name==='Frank'?[...ids]:[]).sort())
  for(const x of m.images){assert.equal(x.file,x.id+'-four-views.png');const png=readFileSync(resolve(dir,x.file));assert.equal(sha(png),x.sha256);assert.ok(!seen.has(x.id));seen.add(x.id);images++}
  for(const id of ids){entries.push({model:m.name,id,samples:rows.filter(x=>x.id===id).length,findings:m.findings.filter(x=>x.id===id),shard:i})}
 }
}
assert.equal(seen.size,125);assert.deepEqual([...seen].sort(),[...remaining].sort());assert.equal(images,125)
const report={schema:1,status:'EVIDENCE_COMPLETE_NOT_ARTISTIC_OR_RELEASE_CERTIFICATION',checkout:process.env.GITHUB_SHA,tree,gameSha,harnessSha,run:process.env.GITHUB_RUN_ID,attempt:process.env.GITHUB_RUN_ATTEMPT,roles:seen.size,shards:batches.length,modelRolePairs,samples,images,entries}
mkdirSync(out,{recursive:true});writeFileSync(resolve(out,'parallel-125-report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify({roles:125,shards:batches.length,modelRolePairs,samples,images,findings:entries.filter(e=>e.findings.length).length}))
