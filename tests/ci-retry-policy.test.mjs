import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { classifyRetry } from './ci-retry-policy.mjs'

const historical=JSON.parse(readFileSync(new URL('./fixtures/ci-retry-run-52092216859.json',import.meta.url),'utf8'))
const base='402c6e218e1aed6b707ae323bdf449ea068034c5'
const checkout='dabbe0200557b98d0efb7ce1a8841f68db2a6364'
function snapshot(attempt=1){
  const {run,jobs}=structuredClone(historical[attempt-1])
  return {
    run,jobs,
    live:{
      authorized:true, latestRunId:run.id, latestAttempt:run.run_attempt,
      noOverlappingRuns:true, requestedKeys:[],
      target:{event:'pull_request',number:8,state:'open',baseRef:'main',baseSha:base,currentMainSha:base,
        headRef:run.head_branch,headSha:run.head_sha,headRepoId:run.head_repository.id,baseRepoId:run.repository.id},
      checkout:{sha:checkout,parents:[base,run.head_sha],
        witnessJobId:jobs.find(j=>j.name==='Verify (ubuntu-24.04 / Node 22)').id,
        runId:run.id,attempt:run.run_attempt}
    }
  }
}
const mac24=s=>s.jobs.find(j=>j.name==='Verify (macos-latest / Node 24)')
const decision=s=>classifyRetry(s).decision
test('R06 actual historical attempts 1/2 eligible with reconstructed unchanged refs; attempt 3 no retry',()=>{
  assert.deepEqual(classifyRetry(snapshot(1)),{decision:'RETRY_FAILED_JOBS',key:'52092216859:1',jobIds:[161073431569,161073431617]})
  assert.deepEqual(classifyRetry(snapshot(2)),{decision:'RETRY_FAILED_JOBS',key:'52092216859:2',jobIds:[161081161645]})
  assert.equal(decision(snapshot(3)),'NO_RETRY')
})
for(const [name,mutate] of [
  ['actual later PR head drift',s=>{s.live.target.headSha='ff2db4d365e32b2f1180ce0189735e91f5758c66'}],
  ['base drift',s=>{s.live.target.baseSha='1'.repeat(40);s.live.target.currentMainSha='1'.repeat(40)}],
  ['main drift',s=>s.live.target.currentMainSha='1'.repeat(40)],
  ['wrong workflow',s=>s.run.workflow_id+=1],
  ['wrong workflow path',s=>s.run.path='.github/workflows/other.yml'],
  ['fork',s=>s.run.head_repository.id=42],
  ['wrong repo',s=>s.run.repository.id=42],
  ['wrong PR repo',s=>s.live.target.baseRepoId=42],
  ['closed PR',s=>s.live.target.state='closed'],
  ['wrong base branch',s=>s.live.target.baseRef='dev'],
  ['ambiguous PR association',s=>s.run.pull_requests.push({number:99})],
  ['wrong PR number',s=>s.live.target.number=99],
  ['unverified checkout',s=>delete s.live.checkout],
  ['wrong checkout witness',s=>s.live.checkout.witnessJobId=mac24(s).id],
  ['wrong run in witness',s=>s.live.checkout.runId+=1],
  ['old attempt snapshot',s=>s.live.latestAttempt=2],
  ['newer run snapshot',s=>s.live.latestRunId+=1],
  ['existing retry intent',s=>s.live.requestedKeys=['52092216859:1']],
  ['overlap',s=>s.live.noOverlappingRuns=false],
  ['owner pause',s=>s.live.authorized=false],
  ['running workflow',s=>s.run.status='in_progress'],
  ['workflow cancellation',s=>s.run.conclusion='cancelled'],
  ['real allocated macOS failure',s=>{mac24(s).runner_id=1;mac24(s).runner_name='GitHub Actions 1';mac24(s).steps=[{name:'Unit and regression tests'}];mac24(s).conclusion='failure'}],
  ['allocated then cancelled',s=>{mac24(s).runner_id=1;mac24(s).runner_name='GitHub Actions 1'}],
  ['some steps ran',s=>mac24(s).steps=[{name:'Setup'}]],
  ['missing allocation fields',s=>delete mac24(s).runner_id],
  ['wrong runner label',s=>mac24(s).labels=['ubuntu-24.04']],
  ['actual Linux failure',s=>s.jobs.find(j=>j.name==='Verify (ubuntu-24.04 / Node 24)').conclusion='failure'],
  ['security skipped',s=>s.jobs.find(j=>j.name==='Dependency & static security audit').conclusion='skipped'],
  ['unexpected extra check',s=>s.jobs.push({...s.jobs[0],name:'Extra test',id:42})],
  ['missing job',s=>s.jobs.pop()],
  ['job from other revision',s=>mac24(s).head_sha='1'.repeat(40)],
  ['job from other attempt',s=>mac24(s).run_attempt=2],
  ['duplicate job',s=>{s.jobs[1].id=s.jobs[0].id}],
  ['no skip reason on hash job',s=>s.jobs.find(j=>j.name.includes('reproducibility')).conclusion='failure'],
  ['allocated skipped hash job',s=>s.jobs.find(j=>j.name.includes('reproducibility')).runner_id=42],
])test('R06 rejects '+name,()=>{
  const s=snapshot();mutate(s);assert.notEqual(decision(s),'RETRY_FAILED_JOBS')
})
test('R06 stops after three attempts even on repeated non-allocation',()=>{
  const s=snapshot(2);s.run.run_attempt=3;s.live.latestAttempt=3;s.live.checkout.attempt=3
  for(const j of s.jobs)j.run_attempt=3
  assert.notEqual(decision(s),'RETRY_FAILED_JOBS')
})
test('R06 permits exact current main push without requiring a synthetic merge',()=>{
  const s=snapshot()
  s.run.event='push';s.run.head_branch='main'
  s.live.target={event:'push',headRef:'main',headSha:s.run.head_sha,currentMainSha:s.run.head_sha,headRepoId:s.run.repository.id}
  s.live.checkout.sha=s.run.head_sha;s.live.checkout.parents=[]
  assert.equal(decision(s),'RETRY_FAILED_JOBS')
  s.live.target.currentMainSha=base
  assert.notEqual(decision(s),'RETRY_FAILED_JOBS')
})
