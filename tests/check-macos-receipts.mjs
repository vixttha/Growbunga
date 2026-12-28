import assert from 'node:assert/strict'
import { readdir,readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { macCells,runContext,verifyMacPair } from './receipt-policy.mjs'
const root='mac-hashes'
const entries=(await readdir(root,{withFileTypes:true}))
assert.ok(entries.every(e=>e.isDirectory()),'Unexpected file in receipt root')
assert.deepEqual(entries.map(e=>e.name).sort(),macCells.map(c=>c.name).sort(),'Exactly two macOS receipt directories required')
const records=await Promise.all(macCells.map(async cell=>{
  const dir=join(root,cell.name)
  assert.deepEqual((await readdir(dir)).sort(),['Growbunga.html','receipt.json'])
  return {cell,receipt:JSON.parse(await readFile(join(dir,'receipt.json'),'utf8')),bytes:await readFile(join(dir,'Growbunga.html'))}
}))
const hash=verifyMacPair(records,runContext(process.env))
console.log('macOS receipt integrity PASS: two isolated Node cells, one actual ARM64 allocation, identical standalone '+hash)
