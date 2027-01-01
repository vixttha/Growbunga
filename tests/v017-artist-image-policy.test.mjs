import test from 'node:test'
import assert from 'node:assert/strict'
import {motionRoles} from '../src/characters/motion-foundation.ts'
import {artistSignatureCount,expectedArtistImageKeys,verifyArtistImageKeys,expectedArtistRowKeys,verifyArtistRows,decodeArtistPng} from './artist-image-policy.mjs'
import {artistSamplePlan} from './artist-sample-plan.mjs'
import {build} from 'esbuild'
test('A14 image-name gate matches actual implemented signature registry, not stale 16 limit',()=>{
 const ids=Object.keys(motionRoles).filter(id=>id.startsWith('FRK')).sort()
 assert.deepEqual(ids,Array.from({length:artistSignatureCount},(_,i)=>'FRK'+String(i+1).padStart(2,'0')))
 const keys=expectedArtistImageKeys('Frank')
 for(const id of ids)for(const view of ['front','side','back'])assert.ok(keys.includes(id+'-'+view))
 assert.equal(keys.length,477+artistSignatureCount*3)
 assert.equal(verifyArtistImageKeys('Frank',keys),keys.length)
})
test('A14 and final 150 witness image counts exact, neutral never gets signatures',()=>{
 for(const [n,total] of [[23,2424],[30,2463]]){
  const frank=expectedArtistImageKeys('Frank',n)
  let count=frank.length
  for(let i=1;i<=6;i++){
   const name='GB-T0'+i,keys=expectedArtistImageKeys(name,n)
   assert.equal(keys.length,316)
   assert.ok(!keys.some(x=>x.startsWith('FRK')))
   assert.equal(verifyArtistImageKeys(name,keys,n),316)
   count+=keys.length
  }
  assert.equal(count,total)
 }
})
test('fail closed on missing, duplicate, future, invalid camera and traversal keys',()=>{
 const keys=expectedArtistImageKeys('Frank')
 assert.throws(()=>verifyArtistImageKeys('Frank',keys.slice(1)),/Missing or unexpected/)
 assert.throws(()=>verifyArtistImageKeys('Frank',[...keys,keys[0]]),/Duplicate/)
 for(const poison of ['FRK00-front','FRK31-front','FRK17-top','../../escape-front','FRK99-back','H01+H12-front']){
  assert.throws(()=>verifyArtistImageKeys('Frank',[...keys.slice(1),poison]),/Missing or unexpected/)
 }
 assert.throws(()=>verifyArtistImageKeys('Frank',[...expectedArtistImageKeys('Frank',23),'FRK24-front'],23),/Missing or unexpected/)
 const neutral=expectedArtistImageKeys('GB-T01')
 assert.throws(()=>verifyArtistImageKeys('GB-T01',[...neutral.slice(1),'FRK01-front']),/Missing or unexpected/)
 assert.throws(()=>expectedArtistImageKeys('../Frank'),/Unknown/)
 assert.throws(()=>expectedArtistImageKeys('Frank',31),/Invalid/)
})
test('artifact witness rejects non PNG, truncated and wrong size payloads',()=>{
 assert.throws(()=>decodeArtistPng('data:application/octet-stream;base64,AAAA'))
 assert.throws(()=>decodeArtistPng('data:image/png;base64,AAAA'))
 const header=Buffer.alloc(40);Buffer.from('89504e470d0a1a0a','hex').copy(header);header.write('IHDR',12);header.writeUInt32BE(256,16);header.writeUInt32BE(256,20)
 const url=b=>'data:image/png;base64,'+b.toString('base64')
 assert.deepEqual(decodeArtistPng(url(header)),header)
 header.writeUInt32BE(128,16);assert.throws(()=>decodeArtistPng(url(header)))
})

test('actual artist sample plan matches every expected role, phase, growth and camera',()=>{
 for(const [name,n] of [['Frank',23],['Frank',30],['GB-T01',30]]){
  const plan=artistSamplePlan(name==='Frank',n)
  const rows=plan.flatMap(([id,phase])=>[false,true].flatMap(grown=>['front','side','back'].map(orient=>({id,phase,grown,orient}))))
  const expected=expectedArtistRowKeys(name,n).length
  assert.equal(rows.length,expected)
  assert.equal(verifyArtistRows(name,rows,n),expected)
  assert.throws(()=>verifyArtistRows(name,rows.slice(1),n),/Missing or unexpected/)
  assert.throws(()=>verifyArtistRows(name,[...rows,rows[0]],n),/Duplicate/)
  assert.throws(()=>verifyArtistRows(name,[{...rows[0],phase:.123},...rows.slice(1)],n),/Missing or unexpected/)
 }
})

test('artist browser witness bundles without Node-only dependencies',async()=>{
 const result=await build({entryPoints:['tests/v017-artist-witness-entry.ts'],bundle:true,write:false,format:'iife'})
 assert.equal(result.errors.length,0);assert.ok(result.outputFiles[0].text.length>10000)
})
