import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {motionRoles,motionRevisions,batch02ClearanceRole} from '../src/characters/motion-foundation.ts';
test('Batch 02 exact 20 role/version identities and evidence hashes are distinct, scoped and not release claims',()=>{
 const ledger=JSON.parse(readFileSync('docs/characters/v017-evidence/batch02-revision-ledger.json')),past=JSON.parse(readFileSync('docs/characters/v017-evidence/batch01-revision-ledger.json'));
 const ids=['A01','A02','K01','K05','FRK04','S09','S05','B03','FRK26','FRK13','FRK29','FRK30','FRK10','FRK06','E13','E21','FRK21','E05','E28','E06'];const runtimeOnly=new Set(['A01','A02','K01','K05','FRK04']);assert.deepEqual(ledger.roleRevisions.map(x=>x.role),ids);
 assert.equal(new Set([...past.roleRevisions.map(x=>x.role),...ids]).size,40);
 const images=new Set();for(const [i,row] of ledger.roleRevisions.entries()){
  assert.equal(row.version,'0.0.2.'+(i+47));assert.ok(Object.hasOwn(motionRoles,row.role));if(runtimeOnly.has(row.role)){assert.ok(batch02ClearanceRole(row.role));assert.ok(!Object.hasOwn(motionRevisions,row.role));}else assert.equal(motionRevisions[row.role].version,row.version);
  assert.ok(Number.isSafeInteger(row.runId)&&Number.isSafeInteger(row.artifactId)&&row.attempt===1);assert.match(row.checkout,/^[0-9a-f]{40}$/);assert.match(row.artifactZipSha256,/^[0-9a-f]{64}$/);assert.match(row.runtimeImageSha256,/^[0-9a-f]{64}$/);
  for(const [name,hash] of Object.entries(row.nativeImages)){assert.ok(name.startsWith(row.role+'-')&&!images.has(name));assert.match(hash,/^[0-9a-f]{64}$/);images.add(name);}
 }
 assert.equal(images.size,600);assert.equal(ledger.isolation.allPoseSamples,8525);assert.equal(ledger.isolation.excludedPoseSamplesIdentical,7605);assert.equal(ledger.isolation.targetPoseSamples,920);assert.equal(ledger.releaseStatus,'MACOS_DEFERRED_NOT_RELEASE_CERTIFIED');
});
