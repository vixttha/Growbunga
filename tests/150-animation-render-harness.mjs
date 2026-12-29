#!/usr/bin/env node
import { chromium } from 'playwright'
import { build } from 'esbuild'
import { readFile, writeFile, mkdir, readdir, stat } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { pathToFileURL } from 'node:url'
import path from 'node:path'
import os from 'node:os'

const root = process.cwd()
const runnerTemp = path.resolve(process.env.RUNNER_TEMP ?? os.tmpdir())
const outputDir = path.resolve(process.env.AUDIT_OUTPUT_DIR ?? '')
if (!process.env.AUDIT_OUTPUT_DIR) throw new Error('AUDIT_OUTPUT_DIR is required')
const relativeOutput = path.relative(runnerTemp, outputDir)
if (relativeOutput.startsWith('..') || path.isAbsolute(relativeOutput)) {
  throw new Error('Audit output must be contained within RUNNER_TEMP')
}
const manifestPath = path.join(outputDir, 'manifest.json')
const manifest = JSON.parse(await readFile(manifestPath, 'utf8'))
if (manifest.auditId !== '150-animation-v0.0.1' || manifest.roles.length !== 150) {
  throw new Error('Invalid or incomplete 150-role manifest')
}
const assetPath = path.join(root, 'assets/fighters/frank.glb')
const assetBytes = await readFile(assetPath)
const assetSha256 = createHash('sha256').update(assetBytes).digest('hex')
if (assetSha256 !== manifest.sourceHashes['assets/fighters/frank.glb']) {
  throw new Error('Frank GLB SHA-256 differs from reconciled manifest')
}
const frameRoot = path.join(outputDir, 'rendered')
await mkdir(frameRoot, { recursive: true })

const bundle = (await build({
  entryPoints: ['tests/150-animation-render-harness-entry.ts'],
  bundle: true,
  write: false,
  format: 'iife',
  target: 'es2022'
})).outputFiles[0].text

const browser = await chromium.launch({
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
})
let rows
let externalRequests = []
try {
  const context = await browser.newContext({ offline: true, viewport: { width: 900, height: 700 } })
  await context.route(new RegExp('^https?://'), async route => {
    externalRequests.push(route.request().url())
    await route.abort('internetdisconnected')
  })
  const page = await context.newPage()
  await page.exposeFunction('__writeAuditFrame', async (name, dataUrl) => {
    const target = path.resolve(frameRoot, name)
    const relative = path.relative(frameRoot, target)
    if (relative.startsWith('..') || path.isAbsolute(relative)) throw new Error('Unsafe frame path')
    if (!dataUrl.startsWith('data:image/png;base64,')) throw new Error('Renderer did not return a PNG')
    await mkdir(path.dirname(target), { recursive: true })
    await writeFile(target, Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64'))
  })
  const appUrl = pathToFileURL(path.resolve('dist/Growbunga.html')).href
  await page.goto(appUrl, { waitUntil: 'domcontentloaded' })
  await page.evaluate(() => window.advanceTime(0))
  await page.evaluate(bundle)
  const bytes = assetBytes.toString('base64')
  rows = await page.evaluate(
    async ({ encoded, roles }) => window.motionAuditRender(
      Array.from(Uint8Array.from(atob(encoded), c => c.charCodeAt(0))),
      roles
    ),
    { encoded: bytes, roles: manifest.roles }
  )
  await context.close()
} finally {
  await browser.close()
}
if (externalRequests.length) throw new Error('Unexpected network access: ' + externalRequests.join(', '))
if (!rows || rows.rows.length < 700 || rows.rows.length > 2000) {
  throw new Error('Unexpected rendered sample count: ' + (rows?.rows?.length ?? 'none'))
}
const expectedIds = new Set(manifest.roles.map(role => role.id))
const observedIds = new Set(rows.rows.map(row => row.id))
if (expectedIds.size !== 150 || observedIds.size !== 150 || [...expectedIds].some(id => !observedIds.has(id))) {
  throw new Error('Rendered role coverage is not exactly 150/150')
}
for (const row of rows.rows) {
  if (row.min[1] < -0.01) throw new Error(`Ground penetration: ${row.id} ${row.caseName} ${row.phase} minY=${row.min[1]}`)
  if (row.foreground <= 20) throw new Error('Empty/near-empty render: ' + row.id)
  if (![...row.min, ...row.max, ...row.quats.flat(), row.poseMs].every(Number.isFinite)) {
    throw new Error('Non-finite pose or bounds: ' + row.id)
  }
}
for (const id of expectedIds) {
  const samples = rows.rows.filter(row => row.id === id && (id.startsWith('G') || row.caseName === 'neutral'))
  const hashes = new Set(samples.map(row => row.pixelHash))
  if (id === 'S02' || id === 'S04') {
    if (hashes.size !== 1) throw new Error('Expected static hold changed pixels: ' + id)
  } else if (hashes.size < 2) {
    throw new Error('Rendered role appears frozen: ' + id)
  }
}
const allFiles = []
async function walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) await walk(full)
    else allFiles.push(full)
  }
}
await walk(frameRoot)
const pngFiles = allFiles.filter(file => file.endsWith('.png'))
if (pngFiles.length < 150 * 5) throw new Error('Insufficient rendered PNG evidence: ' + pngFiles.length)
const contactSheet = Buffer.from(rows.contactSheet.slice(rows.contactSheet.indexOf(',') + 1), 'base64')
await writeFile(path.join(outputDir, 'contact-sheet-150.png'), contactSheet)
await writeFile(path.join(outputDir, 'rendered-rows.json'), JSON.stringify(rows.rows, null, 2) + '\n')
const metadata = {
  auditId: manifest.auditId,
  sourceCommit: manifest.source.commit,
  manifestRoles: manifest.roles.length,
  renderedRoles: observedIds.size,
  renderedSamples: rows.rows.length,
  pngFiles: pngFiles.length,
  contactSheet: 'contact-sheet-150.png',
  asset: 'assets/fighters/frank.glb',
  assetSha256,
  browser: 'Playwright Chromium / SwiftShader',
  networkRequestsBlocked: true,
  unexpectedNetworkRequests: externalRequests,
  outputDirectory: outputDir
}
await writeFile(path.join(outputDir, 'render-harness-receipt.json'), JSON.stringify(metadata, null, 2) + '\n')
console.log(JSON.stringify(metadata, null, 2))
