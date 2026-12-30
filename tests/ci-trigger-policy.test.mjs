import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const yaml = readFileSync(new URL('../.github/workflows/verify.yml', import.meta.url), 'utf8').replace(/\r\n/g, '\n')
const triggerBlock = yaml.match(/^on:\n([\s\S]*?)(?=^\S)/m)?.[1]?.trimEnd()

test('CI-SCHED-01: one automatic matrix per main-target PR revision and main push', () => {
  // Keep the event routing contract deliberately narrow. A pipeline-branch
  // push with an open PR must not launch a second full workflow.
  assert.equal(triggerBlock, [
    '  push:',
    '    branches: [main]',
    '  pull_request:',
    '    branches: [main]',
    '    types: [opened, synchronize, reopened, ready_for_review]',
    '  workflow_dispatch:',
  ].join('\n'))
})

test('CI-SCHED-02: maintain all six cells and fail-closed security/hash dependencies', () => {
  assert.match(yaml, /\n      fail-fast: false\n      matrix:\n        os: \[ubuntu-24\.04, windows-latest\]\n        node: \['22', '24'\]/)
  assert.match(yaml, /\n  dependency-audit:\n    name: Dependency & static security audit\n/)
  assert.match(yaml, /\n  sast-codeql:\n    name: SAST \(CodeQL javascript-typescript\)\n/)
  assert.match(yaml, /\n  cross-platform-reproducibility:\n    name: Cross-platform standalone build reproducibility\n    needs: \[verify, verify-macos, macos-receipts, dependency-audit, sast-codeql\]/)
  assert.match(yaml, /run: npm run verify\n/)
  assert.match(yaml, /run: npm run test:browser\n/)
  assert.match(yaml, /run: node tests\/check-cross-platform-hashes\.mjs/)
})

test('CI-SCHED-03: receipts follow runtime tests and bind actual artifact bytes without extra permissions', () => {
  const ordinary=yaml.indexOf('run: node tests/write-build-receipt.mjs "${{ matrix.os }}')
  assert.ok(ordinary>yaml.indexOf('Offline mobile Chromium smoke tests'))
  const receipt=yaml.indexOf('run: node tests/write-build-receipt.mjs macos-26 24')
  assert.ok(receipt>yaml.indexOf('Network-isolated mobile WebKit smoke tests'))
  assert.ok(yaml.indexOf('name: Upload Mac Node 24 receipt')>receipt)
  assert.ok(yaml.indexOf('run: node tests/write-build-receipt.mjs macos-26 22')>yaml.indexOf('Mac Node 22 offline mobile Chromium smoke tests'))
  assert.match(yaml,/path: hash-receipt\/\n          overwrite: true\n/)
  assert.match(yaml,/permissions:\n  contents: read\n\njobs:/)
  assert.doesNotMatch(yaml,/actions: write/)
})

test('MAC-SCHED: exact draft animation lane distinct; one active full qualification, no cancellation',()=>{
  assert.match(yaml,/concurrency:\n(?:  #.*\n)?  group: .*growbunga-animation-development.*growbunga-qualification.*\n  cancel-in-progress: false\n  queue: max/)
  assert.equal((yaml.match(/runs-on: macos-26\b/g)||[]).length,1)
})

test('CI-SCHED-04: allocated non-Mac cells have bounded headroom for complete qualification',()=>{
  // M21 Windows22 finished all tests and uploaded its valid receipt at
  // 24m58s, yet the 25m job cap cancelled its terminal result (1502s).
  // Budget room for teardown without shortening or skipping any witness.
  const ordinary=yaml.match(/\n  verify:\n([\s\S]*?)(?=\n  [a-z][a-z-]*:\n)/)?.[1]
  assert.ok(ordinary,'ordinary matrix job missing')
  const budget=Number(ordinary.match(/^    timeout-minutes: (\d+)$/m)?.[1])
  assert.ok(Number.isFinite(budget)&&budget>=45&&budget<=60,'non-Mac job budget must be 45–60 minutes')
  for(const [name,minutes] of [
    ['Mechanical, import, and browser verification',10],
    ['Actual Frank and neutral 150-role Frank and 120-role shared motion witnesses',8],
    ['Six-template complete shared role witnesses',8],
    ['Artist fixed-camera seven-model render and contact witnesses',8],
    ['Offline desktop browser smoke tests',5],
    ['Offline Combo Book and practice replay',6],
    ['Offline mobile Chromium smoke tests',6]
  ])assert.ok(ordinary.includes('name: '+name+'\n        timeout-minutes: '+minutes+'\n'),name+' per-step bound must remain intact')
})

// M07's actual allocated two-cell Mac job passed in 48m18s, just 102s
// before its 50m cap. The growing suite must not be cancelled at teardown.
test('CI-SCHED-05: one allocated Mac has finite headroom for both real cells',()=>{
  const mac=yaml.match(/\n  verify-macos:\n([\s\S]*?)(?=\n  [a-z][a-z-]*:\n)/)?.[1]
  assert.ok(mac,'single physical Mac job missing')
  const budget=Number(mac.match(/^    timeout-minutes: (\d+)$/m)?.[1])
  assert.ok(Number.isFinite(budget)&&budget>=65&&budget<=80,'two-cell Mac job budget must be 65–80 minutes')
  assert.equal((mac.match(/runs-on: macos-26\b/g)||[]).length,1)
  for(const [node,dir] of [[24,'macos-node24'],[22,'macos-node22']]){
    for(const [name,minutes] of [['mechanical, import, browser verification',10],['actual 150-role Frank and 120-role shared motion witnesses',8],['artist render and contact witnesses',8],['offline desktop browser smoke tests',5],['offline Combo Book and practice replay',6],['offline mobile Chromium smoke tests',6]])assert.ok(mac.includes(`name: Mac Node ${node} ${name}\n        working-directory: ${dir}\n        timeout-minutes: ${minutes}\n`),`Mac Node ${node} ${name} bound`)
    assert.ok(mac.includes(`name: Mac Node ${node} unit and regression tests\n        working-directory: ${dir}\n        run: npm test\n`))
  }
  for(const name of ['Network-isolated mobile WebKit smoke tests (Mac Node 24)','Mac WebKit shared emote UI witnesses','Mac WebKit actual 150-role Frank and 120-role shared motion witnesses'])assert.ok(mac.includes(`name: ${name}\n`),name)
})
