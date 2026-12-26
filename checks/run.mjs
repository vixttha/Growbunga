import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { auditArena } from './arena.mjs'
import { auditBrowser } from './browser.mjs'

if (!process.argv[2]) throw new Error('Provide a path to the clean Growbunga game checkout.')
const root = resolve(process.argv[2])
const git = (...args) => execFileSync('git', ['-C', root, ...args], { encoding: 'utf8' }).trim()
const source = 'fd752b603e7b0b341709de622b073e0a6188f474'
assert.equal(git('rev-parse', 'HEAD'), source)
assert.equal(git('status', '--porcelain'), '')
const build = readFileSync(join(root, 'dist/Growbunga.html'))
const digest = createHash('sha256').update(build).digest('hex')
assert.equal(digest, '3368791367b17c6202ad7832a354d384899a3870563ba36635a790df4e679144')
console.log('Game', source, 'SHA256', digest)
const results = []
async function check(id, test) {
  let status = 'PASS'
  let detail = ''
  try {
    detail = (await test()) || ''
    if (detail.startsWith('PARTIAL:')) status = 'PARTIAL'
  } catch (error) {
    status = error instanceof assert.AssertionError ? 'FAIL' : 'ERROR'
    detail = error.message.replace(/\s+/g, ' ')
  }
  results.push({ id, status, detail })
  console.log(id, status, detail)
}
await auditArena(root, check)
await auditBrowser(root, check)
assert.equal(git('rev-parse', 'HEAD'), source)
assert.equal(git('status', '--porcelain'), '')
for (const status of ['PASS', 'PARTIAL', 'FAIL', 'ERROR']) {
  console.log(status, results.filter((r) => r.status === status).length)
}
if (results.some((r) => r.status === 'FAIL' || r.status === 'ERROR')) process.exitCode = 1
