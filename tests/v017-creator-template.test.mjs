import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdtempSync,rmSync,truncateSync,symlinkSync} from 'node:fs'
import {spawnSync} from 'node:child_process'
import {join,resolve} from 'node:path'
import {tmpdir} from 'node:os'
import {isCanonicalFixture} from '../src/characters/canonical-pose.ts'
import {checkCreatorContract,inspectCreatorGlb} from '../scripts/validate-animation-template.mjs'
const read=p=>readFileSync(new URL(p,import.meta.url))
const bytes=b=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)
const frank=read('../assets/fighters/frank.glb')
test('creator contract agrees with installed profile and locked 150 role registry',()=>{
 const contract=checkCreatorContract()
 assert.equal(contract.distinctRoleIds,240)
 assert.equal(contract.firstRoleCells,400)
 assert.equal(contract.fullRoleCells,600)
})
test('real Frank and neutral template pass only source-structure preflight',()=>{
 for(const [data,optional] of [[frank,0],[read('../authoring/template/Growbunga-Master-Rig.glb'),4]]){
  const r=inspectCreatorGlb(bytes(data));assert.equal(r.canonicalStructure,'PASS')
  assert.equal(r.requiredRoles,17);assert.equal(r.optionalRoles,optional)
  assert.equal(r.visualQualification,'UNQUALIFIED')
  assert.equal(r.motionQualification,'UNQUALIFIED');assert.equal(r.gameReady,false)
 }
})
test('CLI fails closed on truncated GLB, forged manifest status and unexpected hash',()=>{
 const folder=mkdtempSync(join(tmpdir(),'growbunga-template-'))
 try{
  const asset=join(folder,'fighter.glb'),broken=join(folder,'broken.glb'),oversized=join(folder,'oversized.glb'),manifest=join(folder,'manifest.json')
  writeFileSync(asset,frank);writeFileSync(broken,frank.subarray(0,200));writeFileSync(oversized,Buffer.alloc(1));truncateSync(oversized,32*1024*1024+1)
  const invoke=(...a)=>spawnSync(process.execPath,['--experimental-transform-types',resolve('scripts/validate-animation-template.mjs'),...a],{encoding:'utf8'})
  const malformed=invoke(broken);assert.notEqual(malformed.status,0);assert.match(malformed.stderr,/"canonicalStructure":"FAIL"/)
  const large=invoke(oversized);assert.notEqual(large.status,0);assert.match(large.stderr,/File size outside permitted profile/)
  const directory=invoke(folder);assert.notEqual(directory.status,0);assert.match(directory.stderr,/File size outside permitted profile|EISDIR/)
  const m=JSON.parse(read('../authoring/template/character-manifest.example.json'))
  Object.assign(m,{characterId:'frank-test',displayName:'Frank Test',runtimeSha256:JSON.parse(read('../authoring/frank/asset-manifest.json')).runtimeSha256})
  m.qualification='PASS';writeFileSync(manifest,JSON.stringify(m))
  const forged=invoke(asset,manifest);assert.notEqual(forged.status,0);assert.match(forged.stderr,/cannot declare qualification/)
  m.qualification='UNQUALIFIED';m.runtimeSha256='0'.repeat(64);writeFileSync(manifest,JSON.stringify(m))
  const drift=invoke(asset,manifest);assert.notEqual(drift.status,0);assert.match(drift.stderr,/runtime hash mismatch/)
  m.runtimeSha256=JSON.parse(read('../authoring/frank/asset-manifest.json')).runtimeSha256;writeFileSync(manifest,JSON.stringify(m))
  const valid=invoke(asset,manifest);assert.equal(valid.status,0,valid.stderr)
  const r=JSON.parse(valid.stdout);assert.equal(r.manifestRuntimeIdentity,'PASS');assert.equal(r.sourceIdentity,'UNVERIFIED');assert.equal(r.gameReady,false)
  if(process.platform!=='win32'){
   const link=join(folder,'validate-template.mjs');symlinkSync(resolve('scripts/validate-animation-template.mjs'),link)
   const viaLink=spawnSync(process.execPath,['--experimental-transform-types',link,broken],{encoding:'utf8'});assert.notEqual(viaLink.status,0);assert.match(viaLink.stderr,/"canonicalStructure":"FAIL"/)
  }
 }finally{rmSync(folder,{recursive:true,force:true})}
})

test('scoped pose adapter requires cryptographic identity of actual fixture bytes',async()=>{
 assert.equal(await isCanonicalFixture(bytes(frank)),true)
 const master=read('../authoring/template/Growbunga-Master-Rig.glb')
 assert.equal(await isCanonicalFixture(bytes(master)),true)
 const mutated=Buffer.from(frank);mutated[mutated.length-8]^=1
 assert.equal(await isCanonicalFixture(bytes(mutated)),false)
 assert.equal(await isCanonicalFixture(new ArrayBuffer(20)),false)
})
