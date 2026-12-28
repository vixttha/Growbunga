import { inspectSyntax } from './security-ast.mjs'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'

function walk(dir, out = []) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry)
    const st = statSync(full)
    if (st.isDirectory()) walk(full, out)
    else if (/\.(ts|js|mjs|html|css)$/.test(entry)) out.push(full)
  }
  return out
}

const files = [...walk('src'), 'build.mjs']

const forbiddenPatterns = [
  { id: 'EVAL', regex: /\beval\s*\(/, reason: 'Dynamic eval() execution sink' },
  { id: 'NEW_FUNCTION', regex: /\bnew\s+Function\s*\(/, reason: 'Dynamic Function() constructor sink' },
  { id: 'INNER_HTML', regex: /\.innerHTML\s*=/, reason: 'Direct innerHTML assignment XSS sink' },
  { id: 'OUTER_HTML', regex: /\.outerHTML\s*=/, reason: 'Direct outerHTML assignment XSS sink' },
  { id: 'DOC_WRITE', regex: /\bdocument\.write\s*\(/, reason: 'document.write injection sink' },
  { id: 'INSERT_ADJ_HTML', regex: /\.insertAdjacentHTML\s*\(/, reason: 'insertAdjacentHTML XSS sink' },
  { id: 'FETCH', regex: /\bfetch\s*\(/, reason: 'Unexpected outbound fetch() in offline game' },
  { id: 'XHR', regex: /\bXMLHttpRequest\b/, reason: 'Unexpected XMLHttpRequest in offline game' },
  { id: 'WEBSOCKET', regex: /\bWebSocket\b/, reason: 'Unexpected WebSocket in offline game' },
  { id: 'SEND_BEACON', regex: /\bsendBeacon\s*\(/, reason: 'Unexpected navigator.sendBeacon in offline game' },
  { id: 'EXTERNAL_URL', regex: /https?:\/\//i, reason: 'Unexpected hardcoded HTTP/HTTPS URL in offline runtime source' },
  { id: 'CHILD_PROCESS', regex: /\bchild_process\b/, reason: 'Unexpected child_process import in runtime/build script' },
]

const findings = []
for (const file of files) {
  const rel = relative(process.cwd(), file).replace(/\\/g, '/')
  const source=readFileSync(file,'utf8')
  if(/\.(ts|js|mjs)$/.test(file))for(const hit of inspectSyntax(source,file))findings.push(`AST ${rel}:${hit.line} — ${hit.sink}`)
  const lines = source.split(/\r?\n/)
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    const trimmed = line.trim()
    // Skip pure single-line comments to avoid matching documentation prose.
    if (trimmed.startsWith('//') || trimmed.startsWith('*') || trimmed.startsWith('/*')) continue
    for (const rule of forbiddenPatterns) {
      if (rule.regex.test(line)) {
        findings.push(`${rule.id} ${rel}:${i + 1} — ${rule.reason}`)
      }
    }
  }
}

assert.equal(
  findings.length,
  0,
  `Static security scan found ${findings.length} issue(s):\n${findings.join('\n')}`,
)
console.log(`Static security scan PASSED (${files.length} files scanned, ${forbiddenPatterns.length} rules, 0 findings)`)
