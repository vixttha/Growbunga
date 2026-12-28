import assert from 'node:assert/strict'
import test from 'node:test'
import { QualityPolicy } from '../src/scene/performance.ts'
import { inspectSyntax } from './security-ast.mjs'
import { createHash } from 'node:crypto'
import { readFileSync,existsSync } from 'node:fs'
test('GT16-01 severe visible foreground stalls reduce Auto but never manual quality',()=>{
 const q=new QualityPolicy();q.observe(1200);q.observe(1200);assert.equal(q.level,'high');q.observe(1200);assert.equal(q.level,'medium');q.observe(1200);q.observe(1200);q.observe(16);q.observe(1200);assert.equal(q.level,'medium');q.setQuality('high');for(let i=0;i<12;i++)q.observe(1500);assert.equal(q.level,'high')
})
test('OT16-03 syntax detector catches direct, literal computed and multiline sinks',()=>{
 for(const source of ['node.innerHTML = x','node["innerHTML"] = x','node[\n"outerHTML"\n] += x','document["write"](x)','globalThis["fetch"](x)','new Function(x)','eval(x)'])assert.ok(inspectSyntax(source).length,source)
 for(const source of ['node.textContent = x','const s = "node.innerHTML = x"','// node.innerHTML = x\nnode.replaceChildren()'])assert.equal(inspectSyntax(source).length,0,source)
})
