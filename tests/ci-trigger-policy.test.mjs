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
    '    types: [opened, synchronize, reopened]',
    '  workflow_dispatch:',
  ].join('\n'))
})

test('CI-SCHED-02: maintain all six cells and fail-closed security/hash dependencies', () => {
  assert.match(yaml, /\n      fail-fast: false\n      matrix:\n        os: \[ubuntu-24\.04, windows-latest, macos-latest\]\n        node: \['22', '24'\]/)
  assert.match(yaml, /\n  dependency-audit:\n    name: Dependency & static security audit\n/)
  assert.match(yaml, /\n  sast-codeql:\n    name: SAST \(CodeQL javascript-typescript\)\n/)
  assert.match(yaml, /\n  cross-platform-reproducibility:\n    name: Cross-platform standalone build reproducibility\n    needs: \[verify, dependency-audit, sast-codeql\]/)
  assert.match(yaml, /run: npm run verify\n/)
  assert.match(yaml, /run: npm run test:browser\n/)
  assert.match(yaml, /run: node tests\/check-cross-platform-hashes\.mjs/)
})

test('CI-SCHED-03: receipts follow runtime tests and bind actual artifact bytes without extra permissions', () => {
  const receipt=yaml.indexOf('run: node tests/write-build-receipt.mjs')
  assert.ok(receipt>yaml.indexOf('Network-isolated mobile WebKit smoke tests'))
  assert.ok(yaml.indexOf('name: Upload per-runner build hash receipt')>receipt)
  assert.match(yaml,/path: hash-receipt\/\n          overwrite: true\n/)
  assert.match(yaml,/permissions:\n  contents: read\n\njobs:/)
  assert.doesNotMatch(yaml,/actions: write/)
})
