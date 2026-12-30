import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { verifyNode } from './receipt-policy.mjs'
const pkg = JSON.parse(readFileSync(new URL('../package.json',import.meta.url)))
const lock = JSON.parse(readFileSync(new URL('../package-lock.json',import.meta.url)))
const workflow = readFileSync(new URL('../.github/workflows/verify.yml',import.meta.url),'utf8')
test('BL16-02/04: reviewed build and browser versions are exact and installed by lock',()=>{
  for(const [name,version] of [['esbuild','0.28.2'],['playwright','1.66.1']]) {
    assert.equal(pkg.devDependencies[name],version)
    assert.equal(lock.packages[`node_modules/${name}`].version,version)
  }
  for(const [name,entry] of Object.entries(lock.packages)) if(name){
    assert.match(entry.resolved,/^https:\/\/registry\.npmjs\.org\//)
    assert.match(entry.integrity,/^sha512-/)
  }
})
test('BL16-01/03/06: exact maintained Node and CodeQL pins, no persisted checkout credentials',()=>{
  assert.doesNotThrow(()=>verifyNode('v22.24.0','22'))
  assert.doesNotThrow(()=>verifyNode('v24.24.0','24'))
  for(const version of ['v22.23.5','v22.24.1','v22.24.0-rc.1','v22.24.0\n','v24.24.0'])assert.throws(()=>verifyNode(version,'22'))
  // MAC-DEFER-02 adds a separately named draft-only four-cell receipt gate.
  assert.equal((workflow.match(/persist-credentials: false/g)||[]).length,9)
  assert.equal((workflow.match(/github\/codeql-action\/(?:init|analyze)@536ab0cf61cdc964bbc218ac93b5274e7c297b2c/g)||[]).length,2)
  assert.equal((workflow.match(/node tests\/verify-toolchain.mjs/g)||[]).length,8)
  const dev=workflow.split('  animation-development-reproducibility:')[1];assert.ok(dev);
  assert.match(dev,/persist-credentials: false/);assert.match(dev,/node-version: '22\.24\.0'/);
  assert.match(dev,/run: node tests\/verify-toolchain.mjs 22/)
})
