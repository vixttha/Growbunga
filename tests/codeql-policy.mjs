import assert from 'node:assert/strict'

// No blanket severity exceptions: security and quality results both need resolution.
// Fail closed if the scan output is absent, malformed or unsuccessful.
export function enforceCodeqlPolicy(report) {
  assert.equal(report?.version, '2.1.0', 'Expected SARIF 2.1.0')
  assert.ok(Array.isArray(report.runs) && report.runs.length > 0, 'Missing CodeQL runs')
  const findings = []
  for (const run of report.runs) {
    assert.equal(run.tool?.driver?.name, 'CodeQL', 'Unexpected SARIF producer')
    assert.ok(Array.isArray(run.invocations) && run.invocations.length > 0, 'Missing scan invocation')
    for (const invocation of run.invocations) {
      assert.equal(invocation.executionSuccessful, true, 'CodeQL scan did not succeed')
      assert.ok(!(invocation.toolExecutionNotifications ?? []).some((n) => n.level === 'error'),
        'CodeQL reported an extraction or execution error')
    }
    assert.ok(Array.isArray(run.results), 'Missing CodeQL results array')
    for (const result of run.results) {
      findings.push(result.ruleId ?? 'unidentified finding')
    }
  }
  assert.equal(findings.length, 0, `Unresolved CodeQL findings: ${findings.join(', ')}`)
}
