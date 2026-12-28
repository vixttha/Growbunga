import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'

const checker = fileURLToPath(new URL('./check-cross-platform-hashes.mjs', import.meta.url))
const sha = 'a'.repeat(40)
const data = '<html>synthetic standalone fixture</html>'
const digest = createHash('sha256').update(data).digest('hex')
const cells = ['macos-26', 'ubuntu-24.04', 'windows-latest'].flatMap(os => ['22', '24'].map(node => ({ os, node })))
const env = { ...process.env, GITHUB_SHA: sha, GITHUB_RUN_ID: '1234', GITHUB_RUN_ATTEMPT: '2' }
const names = cells.map(({os,node}) => `growbunga-hash-${os}-node-${node}`)
function fixture(t) {
  const cwd = mkdtempSync(join(tmpdir(), 'growbunga-receipt-'))
  t.after(() => rmSync(cwd, {recursive:true, force:true}))
  const root = join(cwd, 'hashes')
  for (let i=0; i<cells.length; i++) {
    const {os,node} = cells[i]
    const dir = join(root,names[i])
    mkdirSync(dir,{recursive:true})
    writeFileSync(join(dir,'build-hash.txt'), digest+'\n') // old checker accepts this alone
    writeFileSync(join(dir,'Growbunga.html'), data)
    writeFileSync(join(dir,'receipt.json'), JSON.stringify({
      schema:os==='macos-26'?2:1, sha, runId:'1234', attempt: i===2?'1':'2', os, nodeVersion:`v${node}.24.0`,
      runnerOS: {'macos-26':'macOS','windows-latest':'Windows','ubuntu-24.04':'Linux'}[os],
      sha256:digest,
      ...(os==='macos-26'?{mac:{allocationId:'aabbccdd-1234-4321-9888-abcdef123456',
        runnerName:'GitHub Actions 1',runnerArch:'ARM64',nodeArch:'arm64',nodePlatform:'darwin',
        imageOS:'macos26',imageVersion:'20261220.1.0',osVersion:'26.2',workspace:'macos-node'+node,
        browsers:(node==='24'?['chromium','webkit']:['chromium']).map(engine=>({schema:1,sha,runId:'1234',attempt:'2',nodeVersion:`v${node}.24.0`,engine,version:'161.0.0',layouts:4,sha256:digest}))}}:{})
    }))
  }
  const change=(i,changes)=>{
    const path=join(root,names[i],'receipt.json')
    writeFileSync(path,JSON.stringify({...JSON.parse(readFileSync(path,'utf8')),...changes}))
  }
  const run=()=>spawnSync(process.execPath,[checker],{cwd,env,encoding:'utf8'})
  return {root,change,run}
}
test('R05: all six exact same-run receipts and actual artifacts, including retained earlier attempt, pass',t=>{
  const {run}=fixture(t)
  const r=run()
  assert.equal(r.status,0,r.stderr)
})
test('R05: changed artifact bytes fail despite six identical claimed digests',t=>{
  const {root,run}=fixture(t)
  writeFileSync(join(root,names[1],'Growbunga.html'),'corrupt or different')
  assert.notEqual(run().status,0)
})
test('R05: legacy hash-only receipts are not adequate evidence',t=>{
  const {root,run}=fixture(t)
  for(const name of names) rmSync(join(root,name,'receipt.json'))
  assert.notEqual(run().status,0)
})
for (const [label,changes] of [
  ['checkout SHA',{sha:'b'.repeat(40)}],['run ID',{runId:'1235'}],
  ['future attempt',{attempt:'3'}],['invalid attempt',{attempt:'0'}],
  ['wrong OS',{os:'windows-latest'}],['wrong actual runner',{runnerOS:'Windows'}],
  ['wrong Node major',{nodeVersion:'v24.0.0'}],['schema',{schema:1}],
  ['forged hash',{sha256:'0'.repeat(64)}]
]) test('R05: reject '+label,t=>{
  const {change,run}=fixture(t);change(0,changes);assert.notEqual(run().status,0)
})
test('R05: reject missing or extra matrix cell',t=>{
  const {root,run}=fixture(t)
  rmSync(join(root,names[0]),{recursive:true})
  assert.notEqual(run().status,0)
  mkdirSync(join(root,'unexpected'))
  assert.notEqual(run().status,0)
})
test('R05: individually valid receipts cannot hide different actual builds',t=>{
  const {root,change,run}=fixture(t)
  const different='different standalone'
  writeFileSync(join(root,names[1],'Growbunga.html'),different)
  change(1,{sha256:createHash('sha256').update(different).digest('hex')})
  assert.notEqual(run().status,0)
})

// BL16-01: an old but correct-major runtime is not a qualified receipt.
test('BL16-01: reject stale Node 22 patch in exact-run receipt', t => {
  const {change,run}=fixture(t);change(0,{nodeVersion:'v22.23.5'});assert.notEqual(run().status,0)
})
test('BL16-01: reject stale Node 24 patch in exact-run receipt', t => {
  const {change,run}=fixture(t);change(1,{nodeVersion:'v24.22.3'});assert.notEqual(run().status,0)
})
