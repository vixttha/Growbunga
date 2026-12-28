import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'

export const runnerOS = Object.freeze({
  'macos-26': 'macOS', 'ubuntu-24.04': 'Linux', 'windows-latest': 'Windows',
})
export const cells = Object.keys(runnerOS).flatMap(os => ['22','24'].map(node => ({
  os, node, name: `growbunga-hash-${os}-node-${node}`,
})))
export const macCells = cells.filter(cell=>cell.os==='macos-26')
export const qualifiedNode = Object.freeze({'22':'v22.24.0','24':'v24.24.0'})
export function verifyNode(version, major) {
  assert.ok(Object.hasOwn(qualifiedNode, major), 'Unsupported Node major')
  assert.equal(version, qualifiedNode[major], 'Actual Node patch mismatch')
}
export const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')
const positive = value => typeof value === 'string' && /^[1-9][0-9]*$/.test(value) && Number.isSafeInteger(Number(value))
const exactKeys=(object,keys)=>assert.deepEqual(Object.keys(object).sort(),[...keys].sort(),'Unexpected or missing receipt fields')
export function runContext(env) {
  const {GITHUB_SHA:sha, GITHUB_RUN_ID:runId, GITHUB_RUN_ATTEMPT:attempt} = env
  assert.match(sha ?? '', /^[a-f0-9]{40}$/,'Invalid or missing checkout SHA')
  assert.ok(positive(runId),'Invalid or missing run ID')
  assert.ok(positive(attempt),'Invalid or missing attempt')
  return {sha,runId,attempt}
}
function verifyMacDetails(receipt,cell,context) {
  const m=receipt.mac
  assert.ok(m && typeof m==='object','Missing allocation witness')
  exactKeys(m,['allocationId','runnerName','runnerArch','nodeArch','nodePlatform','imageOS','imageVersion','osVersion','workspace','browsers'])
  assert.match(m.allocationId,/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/,'Invalid allocation ID')
  assert.ok(typeof m.runnerName==='string'&&m.runnerName.trim().length>0,'Missing runner name')
  assert.equal(m.runnerArch,'ARM64')
  assert.equal(m.nodeArch,'arm64')
  assert.equal(m.nodePlatform,'darwin')
  assert.match(m.imageOS,/^macos-?26(?:-arm64)?$/i,'Wrong macOS runner image')
  assert.match(m.imageVersion,/^[0-9][0-9A-Za-z._-]{0,79}$/,'Missing actual runner image version')
  assert.match(m.osVersion,/^26(?:\.[0-9]+){1,2}$/,'Wrong actual macOS version')
  assert.equal(m.workspace,'macos-node'+cell.node,'Wrong isolated cell workspace')
  assert.equal(receipt.attempt,context.attempt,'Mac pair must be from the current successful allocation attempt')
  const expected=cell.node==='24'?['chromium','webkit']:['chromium']
  assert.ok(Array.isArray(m.browsers),'Missing browser receipts')
  assert.deepEqual(m.browsers.map(b=>b.engine).sort(),expected,'Missing or duplicate browser coverage')
  for(const b of m.browsers){
    exactKeys(b,['schema','sha','runId','attempt','nodeVersion','engine','version','layouts','sha256'])
    assert.equal(b.schema,1)
    assert.equal(b.sha,receipt.sha)
    assert.equal(b.runId,receipt.runId)
    assert.equal(b.attempt,receipt.attempt)
    assert.equal(b.nodeVersion,receipt.nodeVersion)
    assert.equal(b.sha256,receipt.sha256)
    assert.match(b.version,/^[0-9][0-9A-Za-z.+_-]{0,79}$/,'Missing actual browser version')
    assert.equal(b.layouts,4,'Incomplete emulated mobile coverage')
  }
}
export function verifyReceipt(receipt, bytes, cell, context) {
  const isMac=cell.os==='macos-26'
  assert.equal(receipt.schema,isMac?2:1,'Unsupported receipt schema')
  exactKeys(receipt,['schema','sha','runId','attempt','os','nodeVersion','runnerOS','sha256',...(isMac?['mac']:[])])
  assert.equal(receipt.sha,context.sha,'Checkout SHA mismatch')
  assert.equal(receipt.runId,context.runId,'Workflow run mismatch')
  assert.ok(positive(receipt.attempt) && Number(receipt.attempt)<=Number(context.attempt),'Invalid workflow attempt')
  assert.equal(receipt.os,cell.os,'Matrix OS label mismatch')
  assert.equal(receipt.runnerOS,runnerOS[cell.os],'Actual runner OS mismatch')
  verifyNode(receipt.nodeVersion, cell.node)
  assert.ok(bytes.length>0,'Empty artifact')
  assert.match(receipt.sha256 ?? '',/^[a-f0-9]{64}$/,'Invalid SHA-256 receipt')
  assert.equal(receipt.sha256,sha256(bytes),'Actual artifact SHA-256 mismatch')
  if(isMac)verifyMacDetails(receipt,cell,context)
  return receipt.sha256
}
export function verifyMacPair(records,context){
  assert.equal(records.length,2,'Expected exactly two macOS cells')
  const ordered=[...records].sort((a,b)=>a.cell.node.localeCompare(b.cell.node))
  assert.deepEqual(ordered.map(r=>r.cell.name),macCells.map(c=>c.name),'Missing or duplicate macOS cell')
  const hashes=ordered.map(r=>verifyReceipt(r.receipt,r.bytes,r.cell,context))
  assert.equal(hashes[0],hashes[1],'macOS standalone builds differ')
  const [a,b]=ordered.map(r=>r.receipt.mac)
  for(const key of ['allocationId','runnerName','runnerArch','imageOS','imageVersion','osVersion'])assert.equal(a[key],b[key],'macOS cells were not qualified on the same allocation: '+key)
  return hashes[0]
}
