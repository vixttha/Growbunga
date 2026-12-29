import assert from 'node:assert/strict'

// Expensive independent probes share neither browser/GPU processes nor contexts.
// No retries: a launch, navigation, assertion, leak or close failure fails the probe.
export async function withFreshBrowser(launch, run) {
  const browser = await launch()
  let failed = false, failure
  try {
    assert.ok(browser.isConnected(), 'fresh browser device disconnected')
    assert.equal(browser.contexts().length, 0, 'fresh browser must contain no contexts')
    const result = await run(browser)
    assert.ok(browser.isConnected(), 'isolated browser disconnected during probe')
    assert.equal(browser.contexts().length, 0, 'isolated probe left a browser context open')
    return result
  } catch (error) {
    failed = true
    failure = error
    throw error
  } finally {
    try {
      await browser.close()
    } catch (cleanup) {
      if (failed) throw new AggregateError([failure, cleanup], `Probe failed: ${String(failure?.message ?? failure)}; browser cleanup failed: ${String(cleanup?.message ?? cleanup)}`)
      throw cleanup
    }
  }
}
