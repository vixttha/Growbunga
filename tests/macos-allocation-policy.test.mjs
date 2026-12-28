import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { mkdirSync,mkdtempSync,rmSync,writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import * as policy from './receipt-policy.mjs'
import { classifyRetry } from './ci-retry-policy.mjs'

const sha='a'.repeat(40), html=Buffer.from('<html>real fixture</html>')
const context={sha,runId:'1234',attempt:'2'}
const digest=createHash('sha256').update(html).digest('hex')
const allocation='aabbccdd-1234-4321-9888-abcdef123456'
function receipt(major){
 const engine=major==='24'?['chromium','webkit']:['chromium']
 return {schema:2,...context,os:'macos-26',nodeVersion:'v'+major+'.24.0',runnerOS:'macOS',sha256:digest,
  mac:{allocationId:allocation,runnerName:'GitHub Actions 1',runnerArch:'ARM64',nodeArch:'arm64',nodePlatform:'darwin',
   imageOS:'macos26',imageVersion:'20261220.1.0',osVersion:'26.1',workspace:'macos-node'+major,
   browsers:engine.map(name=>({schema:1,...context,nodeVersion:'v'+major+'.24.0',engine:name,version:name==='webkit'?'27.2':'161.0.7964.0',layouts:4,sha256:digest}))}}
}
const pair=()=>['24','22'].map(node=>({cell:{os:'macos-26',node,name:'growbunga-hash-macos-26-node-'+node},receipt:receipt(node),bytes:html}))
test('MAC-01 two full logical cells on one exact allocated Mac pass',()=>{
 assert.equal(policy.verifyMacPair(pair(),context),digest)
})
for(const [name,mutate] of [
 ['missing Node 22',p=>p.pop()],['duplicate Node 24',p=>{p[1]=structuredClone(p[0])}],
 ['stale Mac attempt',p=>{p[0].receipt.attempt='1';p[0].receipt.mac.browsers.forEach(b=>b.attempt='1')}],
 ['different allocation',p=>p[1].receipt.mac.allocationId='11223344-1234-4321-9888-abcdef123456'],
 ['different runner',p=>p[1].receipt.mac.runnerName='GitHub Actions 2'],
 ['wrong runner arch',p=>p[0].receipt.mac.runnerArch='X64'],
 ['wrong actual Node architecture',p=>p[0].receipt.mac.nodeArch='x64'],
 ['wrong image',p=>p[0].receipt.mac.imageOS='macos15'],
 ['wrong OS',p=>p[0].receipt.mac.osVersion='15.1'],
 ['different image version',p=>p[1].receipt.mac.imageVersion='20261221.1.0'],
 ['same workspace',p=>p[1].receipt.mac.workspace='macos-node24'],
 ['missing WebKit',p=>p[0].receipt.mac.browsers.pop()],
 ['duplicate Chromium',p=>p[0].receipt.mac.browsers[1]=structuredClone(p[0].receipt.mac.browsers[0])],
 ['browser stale source',p=>p[0].receipt.mac.browsers[0].sha='b'.repeat(40)],
 ['browser stale attempt',p=>p[0].receipt.mac.browsers[0].attempt='1'],
 ['browser wrong artifact digest',p=>p[0].receipt.mac.browsers[0].sha256='0'.repeat(64)],
 ['browser missing version',p=>p[0].receipt.mac.browsers[0].version=''],
 ['browser insufficient layouts',p=>p[0].receipt.mac.browsers[0].layouts=3],
 ['browser wrong Node patch',p=>p[0].receipt.mac.browsers[0].nodeVersion='v22.24.0'],
 ['different bytes',p=>{p[1].bytes=Buffer.from('different');p[1].receipt.sha256=policy.sha256(p[1].bytes)}],
 ['legacy Mac receipt',p=>{p[0].receipt.schema=1;delete p[0].receipt.mac}],
])test('MAC-01 rejects '+name,()=>{const p=pair();mutate(p);assert.throws(()=>policy.verifyMacPair(p,context))})

test('MAC-02 workflow has precisely one physical Mac, both independent test cells and receipt gate',()=>{
 const yaml=readFileSync(new URL('../.github/workflows/verify.yml',import.meta.url),'utf8')
 assert.equal((yaml.match(/runs-on: macos-26\b/g)||[]).length,1)
 assert.match(yaml,/verify-macos:\n(?:    #.*\n)?    name: Verify \(macos-latest \/ Node 24\)\n    runs-on: macos-26/)
 assert.match(yaml,/macos-receipts:\n(?:    #.*\n)?    name: Verify \(macos-latest \/ Node 22\)\n    needs: \[verify-macos\]\n    runs-on: ubuntu-24\.04/)
 assert.match(yaml,/run: node tests\/check-macos-receipts\.mjs/)
 assert.match(yaml,/path: macos-node24/)
 assert.match(yaml,/path: macos-node22/)
 assert.ok(yaml.indexOf('node-version: \'24.24.0\'',yaml.indexOf('verify-macos:'))<yaml.indexOf('node-version: \'22.24.0\'',yaml.indexOf('verify-macos:')))
 assert.match(yaml,/needs: \[verify, verify-macos, macos-receipts, dependency-audit, sast-codeql\]/)
})
const historical=JSON.parse(readFileSync(new URL('./fixtures/ci-retry-run-52092216859.json',import.meta.url),'utf8'))
function retrySnapshot(){
 const {run,jobs}=structuredClone(historical[0])
 const before=jobs.find(j=>j.name==='Verify (macos-latest / Node 24)')
 const oldHash=jobs.find(j=>j.name.includes('reproducibility'))
 const mac={...before,name:'Verify macOS (Node 24 + 22)',labels:['macos-26']}
 const receipts={...oldHash,id:999999,name:'macOS receipt integrity'}
 return {run,jobs:jobs.filter(j=>!j.name.includes('macos-latest')).concat(mac,receipts),live:{
  contract:'single-macos-v1',authorized:true,latestRunId:run.id,latestAttempt:run.run_attempt,noOverlappingRuns:true,requestedKeys:[],
  target:{event:'pull_request',number:8,state:'open',baseRef:'main',baseSha:'402c6e218e1aed6b707ae323bdf449ea068034c5',currentMainSha:'402c6e218e1aed6b707ae323bdf449ea068034c5',headRef:run.head_branch,headSha:run.head_sha,headRepoId:run.head_repository.id,baseRepoId:run.repository.id},
  checkout:{sha:'dabbe0200557b98d0efb7ce1a8841f68db2a6364',parents:['402c6e218e1aed6b707ae323bdf449ea068034c5',run.head_sha],witnessJobId:jobs.find(j=>j.name==='Verify (ubuntu-24.04 / Node 22)').id,runId:run.id,attempt:run.run_attempt}}}
}
test('MAC-03 single-Mac preallocation cancellation retries only that job',()=>{
 const s=retrySnapshot()
 assert.deepEqual(classifyRetry(s),{decision:'RETRY_FAILED_JOBS',key:s.run.id+':1',jobIds:[s.jobs.find(j=>j.name==='Verify macOS (Node 24 + 22)').id]})
})

const allocatedJob=s=>s.jobs.find(j=>j.name==='Verify macOS (Node 24 + 22)')
const receiptJob=s=>s.jobs.find(j=>j.name==='macOS receipt integrity')
for(const [name,mutate] of [
  ['allocated test failure',s=>{Object.assign(allocatedJob(s),{runner_id:123,runner_name:'GitHub Actions 123',conclusion:'failure',steps:[{name:'tests'}]})}],
  ['partially executed cancellation',s=>{allocatedJob(s).steps=[{name:'Node 24 tests'}]}],
  ['receipt audit actual failure',s=>{receiptJob(s).conclusion='failure'}],
  ['missing receipt gate',s=>{s.jobs=s.jobs.filter(j=>j.name!=='macOS receipt integrity')}],
  ['receipt gate started',s=>{receiptJob(s).runner_id=123}],
  ['incorrect Mac label',s=>{allocatedJob(s).labels=['macos-15-intel']}],
  ['old contract used on new job shape',s=>delete s.live.contract],
  ['wrong contract',s=>s.live.contract='unknown'],
  ['overlapping qualification',s=>s.live.noOverlappingRuns=false],
  ['already claimed',s=>s.live.requestedKeys=[s.run.id+':1']],
  ['maximum attempts',s=>{s.run.run_attempt=3;s.live.latestAttempt=3;s.live.checkout.attempt=3;for(const j of s.jobs)j.run_attempt=3}],
])test('MAC-03 rejects '+name,()=>{
 const s=retrySnapshot();mutate(s);assert.notEqual(classifyRetry(s).decision,'RETRY_FAILED_JOBS')
})

test('MAC-04 independently executed receipt gate validates actual files, rejects corrupt and missing files',t=>{
 const cwd=mkdtempSync(join(tmpdir(),'growbunga-mac-gate-'))
 t.after(()=>rmSync(cwd,{recursive:true,force:true}))
 for(const r of pair()){
  const dir=join(cwd,'mac-hashes',r.cell.name)
  mkdirSync(dir,{recursive:true})
  writeFileSync(join(dir,'receipt.json'),JSON.stringify(r.receipt))
  writeFileSync(join(dir,'Growbunga.html'),r.bytes)
 }
 const command=fileURLToPath(new URL('./check-macos-receipts.mjs',import.meta.url))
 const run=()=>spawnSync(process.execPath,[command],{cwd,encoding:'utf8',env:{...process.env,GITHUB_SHA:sha,GITHUB_RUN_ID:'1234',GITHUB_RUN_ATTEMPT:'2'}})
 assert.equal(run().status,0)
 const path=join(cwd,'mac-hashes','growbunga-hash-macos-26-node-24','Growbunga.html')
 writeFileSync(path,'corrupt artifact')
 assert.notEqual(run().status,0)
 rmSync(path)
 assert.notEqual(run().status,0)
})

// v2 retains the nine protected status-check names without reinstating two Mac allocations.
function protectedRetrySnapshot(){
 const s=retrySnapshot()
 allocatedJob(s).name='Verify (macos-latest / Node 24)'
 receiptJob(s).name='Verify (macos-latest / Node 22)'
 s.live.contract='single-macos-v2'
 return s
}
test('MAC-05 required legacy context names retain single allocation and receipt-dependent retry',()=>{
 const s=protectedRetrySnapshot()
 const mac=s.jobs.find(j=>j.name==='Verify (macos-latest / Node 24)')
 assert.deepEqual(classifyRetry(s),{decision:'RETRY_FAILED_JOBS',key:s.run.id+':1',jobIds:[mac.id]})
})
for(const [name,mutate] of [
 ['legacy contract',s=>delete s.live.contract],
 ['v1 contract',s=>s.live.contract='single-macos-v1'],
 ['old Node22 physical runner shape',s=>s.jobs.find(j=>j.name==='Verify (macos-latest / Node 22)').labels=['macos-latest']],
 ['Node22 receipt failure',s=>s.jobs.find(j=>j.name==='Verify (macos-latest / Node 22)').conclusion='failure'],
 ['Node22 receipt unexpectedly succeeds',s=>s.jobs.find(j=>j.name==='Verify (macos-latest / Node 22)').conclusion='success'],
 ['missing Node22 protection context',s=>s.jobs=s.jobs.filter(j=>j.name!=='Verify (macos-latest / Node 22)')],
])test('MAC-05 rejects '+name,()=>{const s=protectedRetrySnapshot();mutate(s);assert.equal(classifyRetry(s).decision,'HOLD')})
