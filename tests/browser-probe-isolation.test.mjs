import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'

const independent = [
  'P15-01-CADENCE-PARITY','P15-02-RENDERED-LIFECYCLE-ENDURANCE',
  'P17-02-FRANK-CANONICAL-GROWTH-CONTACT','CT04-NEUTRAL-TEMPLATE-CANONICAL-POSE',
  'P17-02-PRODUCTION-FRANK-IMPORT','P17-02-PRODUCTION-FRANK-EARNED-GROWTH',
  'P17-03-PRODUCTION-FRANK-COMBO-MOTION','P17-A05-PRODUCTION-SHARED-EMOTE-UI'
]
test('sequential expensive verification probes use independent browser lifetimes while retaining every probe ID',()=>{
  const code=readFileSync(new URL('./verify.mjs',import.meta.url),'utf8')
  const closing=code.indexOf('await browser.close()\n    browser = undefined')
  assert.ok(closing>0,'primary browser process must end before independent GPU-intensive probes')
  for(const id of independent){
    const marker="await isolatedProbe('"+id+"'"
    assert.ok(code.indexOf(marker)>closing,'missing process boundary: '+id)
    assert.equal(code.split("'"+id+"'").length-1,1,'duplicate probe: '+id)
  }
})
const helper=async()=>{
  assert.ok(existsSync(new URL('./browser-probe-isolation.mjs',import.meta.url)),'no independent launch/close helper')
  return (await import('./browser-probe-isolation.mjs')).withFreshBrowser
}
function mockBrowser(ledger,opts={}){
  let live=true
  const contexts=opts.initialContexts??[]
  return {contexts:()=>contexts,isConnected:()=>live,close:async()=>{ledger.push('close');live=false;if(opts.closeError)throw opts.closeError},
    scopes:contexts}
}
test('each independent probe launches a new process, verifies it is empty, and closes it before returning',async()=>{
  const run=await helper(),ledger=[]
  let launches=0
  const launch=async()=>{ledger.push('launch');launches++;return mockBrowser(ledger)}
  const one=await run(launch,async browser=>{ledger.push('one');assert.equal(browser.contexts().length,0);return 1})
  const two=await run(launch,async browser=>{ledger.push('two');assert.equal(browser.contexts().length,0);return 2})
  assert.deepEqual([one,two,launches],[1,2,2])
  assert.deepEqual(ledger,['launch','one','close','launch','two','close'])
})
test('navigation failure stays a failure, closes browser, never retries or reports success',async()=>{
  const run=await helper(),ledger=[]
  const failure=Error('page.goto: Timeout 30000ms exceeded')
  let launches=0
  await assert.rejects(run(async()=>{launches++;return mockBrowser(ledger)},async()=>{throw failure}),e=>e===failure)
  assert.equal(launches,1);assert.deepEqual(ledger,['close'])
})
test('launch failure remains a failure with no hidden retry or probe execution',async()=>{
  const run=await helper()
  const failure=Error('Chromium unavailable')
  let launches=0,probes=0
  await assert.rejects(run(async()=>{launches++;throw failure},async()=>{probes++}),e=>e===failure)
  assert.deepEqual([launches,probes],[1,0])
})
test('a leaking context fails closed and releases the browser process',async()=>{
  const run=await helper(),ledger=[]
  await assert.rejects(run(async()=>mockBrowser(ledger),async browser=>{browser.scopes.push({});return 'false success'}),/left.*context/i)
  assert.deepEqual(ledger,['close'])
})
test('an already-used browser is rejected without executing the probe',async()=>{
  const run=await helper(),ledger=[]
  let probes=0
  await assert.rejects(run(async()=>mockBrowser(ledger,{initialContexts:[{}]}),async()=>{probes++}),/fresh.*context/i)
  assert.equal(probes,0);assert.deepEqual(ledger,['close'])
})
test('a cleanup failure cannot silently become a pass or erase the original navigation failure',async()=>{
  const run=await helper(),ledger=[]
  const failure=Error('page.goto timeout'),closeError=Error('close failure')
  await assert.rejects(run(async()=>mockBrowser(ledger,{closeError}),async()=>{throw failure}),e => (e instanceof AggregateError) && e.errors.includes(failure) && e.errors.includes(closeError))
  await assert.rejects(run(async()=>mockBrowser(ledger,{closeError}),async()=>true),e=>e===closeError)
})
