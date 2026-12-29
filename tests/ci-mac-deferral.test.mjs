import test from 'node:test'
import assert from 'node:assert/strict'
import * as policy from './ci-retry-policy.mjs'
const head='80bcfd3bf0a289194310e551a2f7e8ff2a127edf',base='97b60d65bb4bff702a1ca4e72090b7165114c509',tree='019ffa05ef4c08657e929f9b1d40aece6908c6f9'
const repo={id:1512123666,full_name:'vixttha/Growbunga'}
const names=[
 ['Verify (macos-latest / Node 24)','macos-26','cancelled'],
 ['Verify (macos-latest / Node 22)','ubuntu-24.04','skipped'],
 ['Cross-platform standalone build reproducibility','ubuntu-24.04','skipped'],
 ['Verify (ubuntu-24.04 / Node 22)','ubuntu-24.04','success'],
 ['Verify (ubuntu-24.04 / Node 24)','ubuntu-24.04','success'],
 ['Verify (windows-latest / Node 22)','windows-latest','success'],
 ['Verify (windows-latest / Node 24)','windows-latest','success'],
 ['Dependency & static security audit','ubuntu-24.04','success'],
 ['SAST (CodeQL javascript-typescript)','ubuntu-24.04','success']
]
function fixture(attempt=4){
 const id=52541537001,jobs=names.map(([name,label,conclusion],n)=>({id:n+1,name,labels:[label],conclusion,run_id:id,head_sha:head,run_attempt:attempt,status:'completed',runner_id:conclusion==='success'?100+n:conclusion==='cancelled'?0:null,runner_name:conclusion==='success'?'runner':conclusion==='cancelled'?'':null,steps:conclusion==='success'?[{name:'verified',conclusion:'success'}]:[]}))
 return {run:{id,run_attempt:attempt,head_sha:head,head_branch:'pipeline/v0.1.7-assets-animation',status:'completed',conclusion:'failure',repository:repo,head_repository:repo,workflow_id:468876636,path:'.github/workflows/verify.yml',event:'pull_request',pull_requests:[{number:16}]},jobs,live:{authorized:true,noOverlappingRuns:true,latestRunId:id,latestAttempt:attempt,requestedKeys:[id+':3'],contract:'single-macos-v2',target:{event:'pull_request',headRef:'pipeline/v0.1.7-assets-animation',headSha:head,tree,headRepoId:repo.id,number:16,state:'open',baseRef:'main',baseRepoId:repo.id,baseSha:base,currentMainSha:base},checkout:{sha:'8730abe96a022a2f55ae20f5c7e67432a22766e6',tree,parents:[base,head],runId:id,attempt,witnessJobId:4},deferralEvidence:{runId:id,attempt,headSha:head,tree,workflowSha:'770eda9529522e54ee88a9b4a1dd865637a11e9d',policySha:'cb47212365b543c2e194622a69907b5a182062f8',receiptPolicySha:'1fe7a305b0ef7da0f370a18e124dfb40f15ce469',sourceIdentityVerified:true,availableArtifactsVerified:true,localNativeVisualVerified:true,successJobIds:[4,5,6,7,8,9]}}}
}
test('MAC-DEFER-01 allows development continuation at exhausted cap, never a retry or a qualification pass',()=>{
 const s=fixture();assert.equal(policy.classifyRetry(s).reason,'ATTEMPT_LIMIT')
 assert.deepEqual(policy.classifyMacDeferral(s),{decision:'QUALIFICATION_DEFERRED',reason:'MAC_PREALLOCATION_CANCELLED',runId:s.run.id,attempt:4,headSha:head,jobId:1,missingCells:['macos-26/24','macos-26/22']})
})
test('MAC-DEFER-01 same eligible shape at attempt 1; no retry entitlement is created',()=>assert.equal(policy.classifyMacDeferral(fixture(1)).decision,'QUALIFICATION_DEFERRED'))
for(const [name,mutate] of [
 ['actual failure',s=>{s.jobs[0].conclusion='failure';s.jobs[0].runner_id=55;s.jobs[0].steps=[{}]}],
 ['actually allocated',s=>{s.jobs[0].runner_id=55}],
 ['steps present',s=>{s.jobs[0].steps=[{}]}],
 ['blank runner not confirmed',s=>{delete s.jobs[0].runner_name}],
 ['missing runner ID',s=>{delete s.jobs[0].runner_id}],
 ['wrong Mac label',s=>{s.jobs[0].labels=['macos-15']}],
 ['wrong Mac label alongside valid',s=>{s.jobs[0].labels.push('self-hosted')}],
 ['real Linux failure',s=>{s.jobs[3].conclusion='failure'}],
 ['security not run',s=>{s.jobs[8].conclusion='skipped'}],
 ['dependent gate ran',s=>{s.jobs[2].steps=[{}]}],
 ['missing non-Mac cell',s=>s.jobs.pop()],
 ['duplicate jobs',s=>{s.jobs[8].id=s.jobs[7].id}],
 ['stale candidate',s=>{s.live.target.headSha='0'.repeat(40)}],
 ['base drift',s=>{s.live.target.currentMainSha='0'.repeat(40)}],
 ['overlap',s=>{s.live.noOverlappingRuns=false}],
 ['owner paused',s=>{s.live.authorized=false}],
 ['unverified source',s=>{s.live.deferralEvidence.sourceIdentityVerified=false}],
 ['incomplete witnesses',s=>{s.live.deferralEvidence.availableArtifactsVerified=false}],
 ['visual checks not verified',s=>{s.live.deferralEvidence.localNativeVisualVerified=false}],
 ['duplicate success evidence',s=>{s.live.deferralEvidence.successJobIds=[4,5,6,7,8,8]}],
 ['wrong run evidence',s=>{s.live.deferralEvidence.runId++}],
 ['wrong tree',s=>{s.live.deferralEvidence.tree='0'.repeat(40)}],
 ['unknown policy witness',s=>{s.live.deferralEvidence.policySha=null}],
 ['main push',s=>{s.run.event='push'}],
 ['in-progress run',s=>{s.run.status='in_progress'}],
 ['unexpected contract',s=>{s.live.contract='single-macos-v1'}]
])test('MAC-DEFER-01 rejects '+name,()=>{const s=fixture();mutate(s);assert.equal(policy.classifyMacDeferral(s).decision,'HOLD')})
