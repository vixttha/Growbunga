import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'

export const runnerOS = Object.freeze({
  'macos-latest': 'macOS', 'ubuntu-24.04': 'Linux', 'windows-latest': 'Windows',
})
export const cells = Object.keys(runnerOS).flatMap(os => ['22','24'].map(node => ({
  os, node, name: `growbunga-hash-${os}-node-${node}`,
})))
export const qualifiedNode = Object.freeze({'22':'v22.24.0','24':'v24.24.0'})
export function verifyNode(version, major) {
  assert.ok(Object.hasOwn(qualifiedNode, major), 'Unsupported Node major')
  assert.equal(version, qualifiedNode[major], 'Actual Node patch mismatch')
}
export const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')
const positive = value => typeof value === 'string' && /^[1-9][0-9]*$/.test(value) && Number.isSafeInteger(Number(value))
export function runContext(env) {
  const {GITHUB_SHA:sha, GITHUB_RUN_ID:runId, GITHUB_RUN_ATTEMPT:attempt} = env
  assert.match(sha ?? '', /^[a-f0-9]{40}$/,'Invalid or missing checkout SHA')
  assert.ok(positive(runId),'Invalid or missing run ID')
  assert.ok(positive(attempt),'Invalid or missing attempt')
  return {sha,runId,attempt}
}
export function verifyReceipt(receipt, bytes, cell, context) {
  assert.equal(receipt.schema,1,'Unsupported receipt schema')
  assert.equal(receipt.sha,context.sha,'Checkout SHA mismatch')
  assert.equal(receipt.runId,context.runId,'Workflow run mismatch')
  assert.ok(positive(receipt.attempt) && Number(receipt.attempt)<=Number(context.attempt),'Invalid workflow attempt')
  assert.equal(receipt.os,cell.os,'Matrix OS label mismatch')
  assert.equal(receipt.runnerOS,runnerOS[cell.os],'Actual runner OS mismatch')
  verifyNode(receipt.nodeVersion, cell.node)
  assert.ok(bytes.length>0,'Empty artifact')
  assert.match(receipt.sha256 ?? '',/^[a-f0-9]{64}$/,'Invalid SHA-256 receipt')
  assert.equal(receipt.sha256,sha256(bytes),'Actual artifact SHA-256 mismatch')
  return receipt.sha256
}
