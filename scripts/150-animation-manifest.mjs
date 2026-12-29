#!/usr/bin/env node
/**
 * Reconcile the locked role registry against the actual runtime motion maps.
 * All outputs must be written outside the repository (AUDIT_OUTPUT_DIR).
 */
import { createHash } from 'node:crypto'
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { motionRoles, motionSources } from '../src/characters/motion-foundation.ts'
import { emoteRoleSources } from '../src/characters/emote-sources.ts'
import { signatureRoleSources } from '../src/characters/signature-sources.ts'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const outputDir = path.resolve(process.env.AUDIT_OUTPUT_DIR ?? '')
if (!process.env.AUDIT_OUTPUT_DIR) throw new Error('AUDIT_OUTPUT_DIR is required')
const relativeOutput = path.relative(root, outputDir)
if (!relativeOutput.startsWith('..') && !path.isAbsolute(relativeOutput)) {
  throw new Error('Audit output must be outside the source checkout')
}

function parseCsv(text) {
  const records = []
  let row = [], field = '', quoted = false
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { field += '"'; i++ }
      else if (ch === '"') quoted = false
      else field += ch
    } else if (ch === '"') quoted = true
    else if (ch === ',') { row.push(field); field = '' }
    else if (ch === '\n') {
      row.push(field.replace(/\r$/, ''))
      if (row.some(value => value.length)) records.push(row)
      row = []; field = ''
    } else field += ch
  }
  if (quoted) throw new Error('Unclosed quoted CSV field')
  if (field.length || row.length) { row.push(field.replace(/\r$/, '')); records.push(row) }
  const [header, ...values] = records
  if (!header) throw new Error('Registry is empty')
  return values.map((values, index) => {
    if (values.length !== header.length) throw new Error(`CSV row ${index + 2} has ${values.length} fields; expected ${header.length}`)
    return Object.fromEntries(header.map((key, i) => [key, values[i]]))
  })
}
const sha256 = async file => createHash('sha256').update(await readFile(path.join(root, file))).digest('hex')
const registryPath = 'authoring/template/role-registry.csv'
const registry = parseCsv(await readFile(path.join(root, registryPath), 'utf8'))
const allIds = registry.map(row => row.role_id)
const duplicates = allIds.filter((id, index) => allIds.indexOf(id) !== index)
if (duplicates.length) throw new Error(`Duplicate registry IDs: ${[...new Set(duplicates)].join(', ')}`)

const targetRows = registry.filter(row => row.scope === 'shared' || row.scope === 'Frank the Tank')
const sharedRows = targetRows.filter(row => row.scope === 'shared')
const frankRows = targetRows.filter(row => row.scope === 'Frank the Tank')
if (registry.length !== 240) throw new Error(`Registry total changed: expected 240, found ${registry.length}`)
if (targetRows.length !== 150 || sharedRows.length !== 120 || frankRows.length !== 30) {
  throw new Error(`Wrong audit scope: total=${targetRows.length}, shared=${sharedRows.length}, Frank=${frankRows.length}`)
}

const targetIds = new Set(targetRows.map(row => row.role_id))
const runtimeIds = Object.keys(motionRoles)
const missingRuntime = [...targetIds].filter(id => !Object.hasOwn(motionRoles, id))
const extraRuntime = runtimeIds.filter(id => !targetIds.has(id))
if (missingRuntime.length || extraRuntime.length) {
  throw new Error(`Runtime/registry mismatch; missing runtime=[${missingRuntime}], extra runtime=[${extraRuntime}]`)
}

const methods = Object.fromEntries(['authored', 'mirror', 'shared', 'procedural'].map(method => [method, 0]))
const authoredSources = new Set()
const rows = targetRows.map((row, index) => {
  const runtime = motionRoles[row.role_id]
  if (runtime.method !== row.production_method) {
    throw new Error(`${row.role_id}: registry method ${row.production_method} != runtime method ${runtime.method}`)
  }
  methods[runtime.method]++
  if (!['L', 'O', 'H', 'P'].includes(runtime.mode)) throw new Error(`${row.role_id}: invalid runtime mode ${runtime.mode}`)
  if (['authored', 'mirror', 'shared'].includes(runtime.method) && !Object.hasOwn(motionSources, runtime.source)) {
    throw new Error(`${row.role_id}: missing canonical source ${runtime.source}`)
  }
  if (runtime.method === 'authored') {
    if (authoredSources.has(runtime.source)) throw new Error(`${row.role_id}: authored source reused: ${runtime.source}`)
    authoredSources.add(runtime.source)
  }
  if (runtime.method === 'mirror' && !targetRows.some(other => other.production_method === 'authored' && motionRoles[other.role_id]?.source === runtime.source)) {
    throw new Error(`${row.role_id}: mirror source has no authored owner: ${runtime.source}`)
  }
  if (runtime.method === 'shared' && !targetRows.some(other => other.production_method === 'authored' && motionRoles[other.role_id]?.source === runtime.source)) {
    throw new Error(`${row.role_id}: shared source has no authored owner: ${runtime.source}`)
  }
  if (runtime.method === 'procedural' && !['grow_arm', 'grow_leg', 'grow_neck', 'ko_terminal_hold'].includes(runtime.source)) {
    throw new Error(`${row.role_id}: unrecognized procedural source ${runtime.source}`)
  }
  const source = ['authored', 'mirror', 'shared'].includes(runtime.method) ? motionSources[runtime.source] : null
  if (source) {
    if (source.length < 2 || source[0][0] !== 0 || source.at(-1)[0] !== 1) throw new Error(`${row.role_id}: source must begin at 0 and end at 1`)
    let previous = -Infinity
    for (const [time, pose] of source) {
      if (!Number.isFinite(time) || time <= previous || time < 0 || time > 1) throw new Error(`${row.role_id}: invalid keyframe time`)
      previous = time
      for (const [bone, angles] of Object.entries(pose)) {
        if (!Array.isArray(angles) || angles.length !== 3 || !angles.every(Number.isFinite)) {
          throw new Error(`${row.role_id}: invalid angle tuple for ${bone}`)
        }
      }
    }
  }
  return {
    sequence: String(index + 1).padStart(3, '0'),
    id: row.role_id,
    filename: null,
    scope: row.scope,
    intendedAction: row.working_name,
    intendedTrigger: row.trigger_or_context,
    registryMode: row.mode,
    implementation: runtime.method,
    runtimeSource: runtime.source,
    runtimeMode: runtime.mode,
    framePhases: runtime.mode === 'L' ? [0, 0.01, 0.25, 0.5, 0.75, 0.99, 1] : [0, 0.25, 0.5, 0.75, 1],
    specification: registryPath
  }
})
if (methods.authored !== 122 || methods.mirror !== 20 || methods.shared !== 2 || methods.procedural !== 6) {
  throw new Error(`Unexpected implementation breakdown: ${JSON.stringify(methods)}`)
}
if (authoredSources.size !== 122 || Object.keys(motionSources).length !== 122) {
  throw new Error(`Authored source count mismatch: unique authored roles=${authoredSources.size}, source map=${Object.keys(motionSources).length}`)
}
for (const [id, source] of Object.entries(emoteRoleSources)) {
  if (!targetIds.has(id) || motionRoles[id]?.source !== source) throw new Error(`Emote source mismatch: ${id}`)
}
for (const [id, source] of Object.entries(signatureRoleSources)) {
  if (!targetIds.has(id) || motionRoles[id]?.source !== source) throw new Error(`Frank signature source mismatch: ${id}`)
}
if (Object.keys(emoteRoleSources).length !== 36 || Object.keys(signatureRoleSources).length !== 30) {
  throw new Error('Emote/signature source map count mismatch')
}

const sourceFiles = [
  registryPath,
  'src/characters/motion-foundation.ts',
  'src/characters/emote-sources.ts',
  'src/characters/signature-sources.ts',
  'assets/fighters/frank.glb',
  'authoring/template/Growbunga-Master-Rig.blend',
  'authoring/motion/Growbunga-150-Frank-Source-Actions.blend'
]
const hashes = Object.fromEntries(await Promise.all(sourceFiles.map(async file => [file, await sha256(file)])))
let commit = process.env.GITHUB_SHA ?? 'unknown'
try { commit = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim() } catch {}
const manifest = {
  schemaVersion: 1,
  auditId: '150-animation-v0.0.1',
  source: { repository: 'vixttha/Growbunga', commit, registry: registryPath, registryRows: registry.length },
  scope: { shared: sharedRows.length, frankExclusive: frankRows.length, expectedTotal: 150 },
  implementationCounts: methods,
  nativeAuthoredActionTarget: 122,
  sourceHashes: hashes,
  roles: rows
}
await mkdir(outputDir, { recursive: true })
await writeFile(path.join(outputDir, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n')
const summary = [
  '# 150-animation v0.0.1 — Manifest Reconciliation',
  '',
  `- Source commit: \`${commit}\``,
  `- Registry: \`${registryPath}\` (${registry.length} total rows)`,
  '- Audit scope: 120 shared + 30 Frank-exclusive = 150 roles',
  `- Runtime role coverage: ${runtimeIds.length}/150`,
  `- Implementation: ${JSON.stringify(methods)}`,
  `- Unique authored sources: ${authoredSources.size}/122`,
  '',
  '## Reconciliation',
  '',
  '- No duplicate registry IDs.',
  '- Runtime role IDs exactly match the 150-role audit scope.',
  '- Every role implementation method matches the registry.',
  '- Authored, mirrored and shared sources resolve to canonical keyframes.',
  '- All source keyframes have finite values and normalized 0–1 time bounds.',
  '- All 36 shared emotes and 30 Frank signature mappings resolve.',
  '- All seven source inputs have SHA-256 receipts.',
  '',
  'This is a manifest/source reconciliation result, not a visual animation certification.'
].join('\n') + '\n'
await writeFile(path.join(outputDir, 'manifest-reconciliation.md'), summary)
console.log(JSON.stringify({ status: 'PASS', commit, registryRows: registry.length, targetRoles: rows.length, methods, authoredSources: authoredSources.size, outputDir }, null, 2))
