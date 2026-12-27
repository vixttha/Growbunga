import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { cells, runContext, sha256, verifyReceipt } from './receipt-policy.mjs'

const context = runContext(process.env)
const [os,node] = process.argv.slice(2)
const cell = cells.find(c=>c.os===os && c.node===node)
assert.ok(cell,'Unknown matrix cell')
assert.equal(execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),context.sha,'Actual checkout mismatch')
const bytes = await readFile('dist/Growbunga.html')
const digest = sha256(bytes)
assert.equal(digest,(await readFile('build-hash.txt','utf8')).trim(),'Tested artifact changed after double-build')
const receipt={schema:1,...context,os,nodeVersion:process.version,runnerOS:process.env.RUNNER_OS,sha256:digest}
verifyReceipt(receipt,bytes,cell,context)
await mkdir('hash-receipt',{recursive:true})
await writeFile('hash-receipt/receipt.json',JSON.stringify(receipt,null,2)+'\n')
await writeFile('hash-receipt/Growbunga.html',bytes)
console.log(`Exact build receipt: ${cell.name}, checkout ${context.sha}, attempt ${context.attempt}, SHA256 ${digest}`)
