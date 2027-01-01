// Pure policy: this module never calls GitHub, starts a runner, or grants permission.
// Its caller must fetch a fresh, authenticated snapshot and durably claim the retry key.
import { cells } from './receipt-policy.mjs'

const repoId=1512123666
const repoName='vixttha/Growbunga'
const workflowId=468876636
const maxAttempts=3
const hashJob='Cross-platform standalone build reproducibility'
const macJob='Verify macOS (Node 24 + 22)'
const macReceiptJob='macOS receipt integrity'
const protectedMacJob='Verify (macos-latest / Node 24)'
const protectedMacReceiptJob='Verify (macos-latest / Node 22)'
const commonJobs=[
  ['Dependency & static security audit','ubuntu-24.04'],
  ['SAST (CodeQL javascript-typescript)','ubuntu-24.04'],
  [hashJob,'ubuntu-24.04'],
]
const legacy=new Map([
  ...['macos-latest','ubuntu-24.04','windows-latest'].flatMap(os=>['22','24'].map(node=>[`Verify (${os} / Node ${node})`,os])),
  ...commonJobs,
])
const singleMac=new Map([
  ...cells.filter(c=>c.os!=='macos-26').map(c=>[`Verify (${c.os} / Node ${c.node})`,c.os]),
  [macJob,'macos-26'],[macReceiptJob,'ubuntu-24.04'],...commonJobs,
])
const protectedSingleMac=new Map([
  ...cells.filter(c=>c.os!=='macos-26').map(c=>[`Verify (${c.os} / Node ${c.node})`,c.os]),
  [protectedMacJob,'macos-26'],[protectedMacReceiptJob,'ubuntu-24.04'],...commonJobs,
])
const hold=reason=>({decision:'HOLD',reason})
const sha=v=>typeof v==='string'&&/^[a-f0-9]{40}$/.test(v)
const positive=v=>Number.isSafeInteger(v)&&v>0
const sameRepo=r=>r?.id===repoId&&r.full_name===repoName
const allocated=j=>positive(j.runner_id)&&typeof j.runner_name==='string'&&j.runner_name.length>0&&Array.isArray(j.steps)&&j.steps.length>0
const unallocated=j=>j.runner_id===0&&j.runner_name===''&&Array.isArray(j.steps)&&j.steps.length===0
export function classifyRetry(snapshot){return classify(snapshot,false)}
// This is development continuity only. It does not authorize a retry or certify CI.
export function classifyMacDeferral(snapshot){return classify(snapshot,true)}
function classify(snapshot,defer){
  const {run,jobs,live}=snapshot??{}
  if(!run||!live||!Array.isArray(jobs))return hold('INCOMPLETE_SNAPSHOT')
  if(!positive(run.id)||!positive(run.run_attempt)||!sha(run.head_sha)||
    !sameRepo(run.repository)||!sameRepo(run.head_repository)||run.workflow_id!==workflowId||
    run.path!=='.github/workflows/verify.yml')return hold('WRONG_RUN_IDENTITY')
  if(live.authorized!==true||live.noOverlappingRuns!==true||
    live.latestRunId!==run.id||live.latestAttempt!==run.run_attempt||
    !Array.isArray(live.requestedKeys))return hold('UNAUTHORIZED_STALE_OR_OVERLAPPING')
  const key=`${run.id}:${run.run_attempt}`
  if(!defer&&live.requestedKeys.includes(key))return hold('RETRY_ALREADY_CLAIMED')
  if(run.status!=='completed')return hold('RUN_NOT_TERMINAL')
  const t=live.target,c=live.checkout
  if(!t||t.event!==run.event||t.headRef!==run.head_branch||t.headSha!==run.head_sha||
    t.headRepoId!==repoId||!sha(t.currentMainSha))return hold('TARGET_DRIFT')
  if(!c||!sha(c.sha)||c.runId!==run.id||c.attempt!==run.run_attempt||
    !Array.isArray(c.parents))return hold('CHECKOUT_UNVERIFIED')
  if(run.event==='pull_request'){
    if(!positive(t.number)||t.state!=='open'||t.baseRef!=='main'||t.baseRepoId!==repoId||
      t.baseSha!==t.currentMainSha||!sha(t.baseSha)||
      !Array.isArray(run.pull_requests)||run.pull_requests.length!==1||run.pull_requests[0].number!==t.number||
      c.parents.length!==2||c.parents[0]!==t.baseSha||c.parents[1]!==t.headSha)
      return hold('PR_OR_BASE_DRIFT')
  }else if(run.event==='push'){
    if(t.headRef!=='main'||t.headSha!==t.currentMainSha||c.sha!==t.headSha)return hold('MAIN_DRIFT')
  }else return hold('UNSUPPORTED_EVENT')
  // Legacy shape remains replayable for historical evidence only. An active
  // new contract must be explicitly selected by the trusted external caller.
  if(live.contract!==undefined&&!['single-macos-v1','single-macos-v2'].includes(live.contract))return hold('UNKNOWN_CONTRACT')
  if(defer&&(live.contract!=='single-macos-v2'||run.event!=='pull_request'))return hold('DEFERRAL_REQUIRES_CURRENT_PROTECTED_PR')
  const isProtectedSingle=live.contract==='single-macos-v2'
  const isSingle=live.contract==='single-macos-v1'||isProtectedSingle
  const required=isProtectedSingle?protectedSingleMac:isSingle?singleMac:legacy
  const allocationJob=isProtectedSingle?protectedMacJob:macJob
  const receiptGate=isProtectedSingle?protectedMacReceiptJob:macReceiptJob
  if(jobs.length!==required.size||new Set(jobs.map(j=>j.name)).size!==required.size||
    new Set(jobs.map(j=>j.id)).size!==required.size)return hold('INCOMPLETE_OR_DUPLICATE_MATRIX')
  if(jobs.some(j=>!positive(j.id)||!required.has(j.name)||j.run_id!==run.id||
    j.head_sha!==run.head_sha||j.run_attempt!==run.run_attempt||j.status!=='completed'||
    !Array.isArray(j.labels)||!j.labels.includes(required.get(j.name))))return hold('WRONG_JOB_IDENTITY_OR_STATE')
  if(!jobs.some(j=>j.id===c.witnessJobId&&j.conclusion==='success'&&allocated(j)))return hold('CHECKOUT_WITNESS_NOT_SUCCESSFUL')
  if(run.conclusion==='success'){
    return jobs.every(j=>j.conclusion==='success'&&allocated(j))?{decision:'NO_RETRY',reason:'ALL_CHECKS_PASSED'}:hold('INCONSISTENT_SUCCESS')
  }
  if(run.conclusion!=='failure')return hold('RUN_NOT_FAILURE')
  if(!defer&&run.run_attempt>=maxAttempts)return hold('ATTEMPT_LIMIT')
  const failed=[]
  for(const j of jobs){
    if(j.name===hashJob||(isSingle&&j.name===receiptGate)){
      if(j.conclusion!=='skipped'||!Array.isArray(j.steps)||j.steps.length!==0||
        ![null,0].includes(j.runner_id)||![null,''].includes(j.runner_name))
        return hold('HASH_GATE_NOT_CLEANLY_DEPENDENCY_SKIPPED')
    }else if(j.conclusion==='success'&&allocated(j))continue
    else if((isSingle?j.name===allocationJob:required.get(j.name)==='macos-latest')&&j.conclusion==='cancelled'&&unallocated(j))failed.push(j.id)
    else return hold('REAL_FAILURE_OR_UNVERIFIED_ALLOCATION')
  }
  if(!failed.length)return hold('NO_ALLOCATION_CANCELLATION')
  if(defer){
    // The authenticated caller independently replays exact source and available evidence.
    // Bind its attestation to this live snapshot; never treat it as a Mac receipt.
    const e=live.deferralEvidence
    const allocation=jobs.find(j=>j.id===failed[0])
    const successes=jobs.filter(j=>j.conclusion==='success').map(j=>j.id).sort((a,b)=>a-b)
    if(failed.length!==1||allocation?.name!==protectedMacJob||
      allocation.labels.length!==1||allocation.labels[0]!=='macos-26'||
      !e||e.runId!==run.id||e.attempt!==run.run_attempt||e.headSha!==run.head_sha||
      !sha(e.tree)||e.tree!==c.tree||e.tree!==t.tree||
      !sha(e.workflowSha)||!sha(e.policySha)||!sha(e.receiptPolicySha)||
      e.sourceIdentityVerified!==true||e.availableArtifactsVerified!==true||
      e.localNativeVisualVerified!==true||!Array.isArray(e.successJobIds)||
      successes.length!==6||e.successJobIds.length!==6||new Set(e.successJobIds).size!==6||
      successes.some(id=>!e.successJobIds.includes(id)))return hold('MISSING_OR_DRIFTED_DEFERRAL_EVIDENCE')
    return {decision:'QUALIFICATION_DEFERRED',reason:'MAC_PREALLOCATION_CANCELLED',runId:run.id,
      attempt:run.run_attempt,headSha:run.head_sha,jobId:allocation.id,missingCells:['macos-26/24','macos-26/22']}
  }
  return {decision:'RETRY_FAILED_JOBS',key,jobIds:failed.sort((a,b)=>a-b)}
}
