import assert from 'node:assert/strict'
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'

const root = 'hashes'
const directories = (await readdir(root, { withFileTypes: true }))
  .filter((entry) => entry.isDirectory())
  .sort((a, b) => a.name.localeCompare(b.name))
const records = await Promise.all(directories.map(async (directory) => ({
  runner: directory.name,
  sha256: (await readFile(join(root, directory.name, 'build-hash.txt'), 'utf8')).trim(),
})))

const expected = ['macos-latest', 'ubuntu-24.04', 'windows-latest']
  .flatMap((os) => ['22', '24'].map((node) => `growbunga-hash-${os}-node-${node}`))
  .sort()
assert.deepEqual(records.map((record) => record.runner).sort(), expected,
  'Expected exactly one receipt from each declared OS/Node matrix cell')
for (const record of records) {
  assert.match(record.sha256, /^[a-f0-9]{64}$/, `Invalid SHA-256 receipt from ${record.runner}`)
}
const unique = [...new Set(records.map((record) => record.sha256))]
if (unique.length !== 1) {
  console.error('Cross-platform standalone build hashes differ:')
  for (const record of records) console.error(`  ${record.runner}: ${record.sha256}`)
  process.exitCode = 1
} else {
  console.log(`Cross-platform reproducibility PASS: all six runners produced ${unique[0]}`)
}
