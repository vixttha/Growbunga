import assert from 'node:assert/strict'
import test from 'node:test'
import { enforceCodeqlPolicy } from './codeql-policy.mjs'

function report(results = []) {
  return {
    version: '2.1.0',
    runs: [{
      tool: { driver: { name: 'CodeQL' } },
      invocations: [{ executionSuccessful: true }],
      results,
    }],
  }
}

test('CodeQL policy accepts a completed zero-finding report', () => {
  assert.doesNotThrow(() => enforceCodeqlPolicy(report()))
})
test('CodeQL policy rejects every unresolved finding, regardless of severity', () => {
  for (const level of ['error', 'warning', 'note', undefined]) {
    assert.throws(() => enforceCodeqlPolicy(report([{ ruleId: 'example', level }])), /Unresolved/)
  }
})
test('CodeQL policy rejects empty, incomplete, unsuccessful and foreign reports', () => {
  const invalid = [
    {},
    { version: '2.1.0', runs: [] },
    { version: '2.1.0', runs: [{ tool: { driver: { name: 'Other' } }, results: [] }] },
  ]
  const incomplete = report()
  delete incomplete.runs[0].results
  invalid.push(incomplete)
  const failed = report()
  failed.runs[0].invocations[0].executionSuccessful = false
  invalid.push(failed)
  const extraction = report()
  extraction.runs[0].invocations[0].toolExecutionNotifications = [{ level: 'error' }]
  invalid.push(extraction)
  for (const value of invalid) assert.throws(() => enforceCodeqlPolicy(value))
})
