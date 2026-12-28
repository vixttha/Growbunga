import assert from 'node:assert/strict'
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { cells, runContext, verifyReceipt } from './receipt-policy.mjs'

const root='hashes'
const context=runContext(process.env)
const directories=(await readdir(root,{withFileTypes:true})).filter(entry=>entry.isDirectory()).map(entry=>entry.name).sort()
assert.deepEqual(directories,cells.map(c=>c.name).sort(),'Expected exactly one receipt from each declared OS/Node matrix cell')
const records=await Promise.all(cells.map(async cell=>{
  const dir=join(root,cell.name)
  const receipt=JSON.parse(await readFile(join(dir,'receipt.json'),'utf8'))
  const bytes=await readFile(join(dir,'Growbunga.html'))
  return {runner:cell.name,sha256:verifyReceipt(receipt,bytes,cell,context)}
}))
const unique=[...new Set(records.map(r=>r.sha256))]
if(unique.length!==1){
  console.error('Cross-platform standalone build hashes differ:')
  for(const record of records) console.error(`  ${record.runner}: ${record.sha256}`)
  process.exitCode=1
}else{
  console.log(`Cross-platform reproducibility PASS: all six runners produced ${unique[0]} (exact checkout ${context.sha}, run ${context.runId})`)
}
