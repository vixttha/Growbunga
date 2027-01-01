import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {motionRoles,motionRevisions,batch03ClearanceRole} from '../src/characters/motion-foundation.ts';
test('Batch 03 exact 20 independent role versions and evidence identities preserve prior scope',()=>{
 const read=n=>JSON.parse(readFileSync('docs/characters/v017-evidence/'+n+'-revision-ledger.json'));
 const l=read('batch03'),prior=[...read('batch01').roleRevisions,...read('batch02').roleRevisions].map(x=>x.role);
 const ids=['G01','G02','G03','G04','G05','M01','FRK01','FRK14','FRK15','E36','FRK18','K02','K03','K04','K06','K07','S04','A03','A04','A05'];
 const previous=['E08','E11','E15','E23','E27','E29','E32','FRK02','FRK22','M02','M03','M04','M05','M06','M07','M08','M09','M10','M11','M12','M13','M18','M19','M20','M21','FRK27'];
 assert.deepEqual(l.roleRevisions.map(x=>x.role),ids);assert.equal(new Set([...previous,...prior,...ids]).size,86);
 const native=new Set(),material=new Set();
 for(const [i,x] of l.roleRevisions.entries()){
  assert.equal(x.version,'0.0.2.'+(67+i));assert.ok(Object.hasOwn(motionRoles,x.role));
  if(['FRK01','FRK14','FRK15','E36'].includes(x.role))assert.equal(motionRevisions[x.role].version,x.version);
  else{assert.ok(batch03ClearanceRole(x.role));assert.ok(!Object.hasOwn(motionRevisions,x.role));}
  assert.ok(Number.isSafeInteger(x.runId)&&Number.isSafeInteger(x.artifactId));assert.equal(x.attempt,1);assert.match(x.checkout,/^[a-f0-9]{40}$/);assert.match(x.artifactZipSha256,/^[a-f0-9]{64}$/);
  assert.equal(x.candidateHandShoeTrianglePairs,0);assert.equal(Object.keys(x.nativeImages).length,48);
  assert.match(x.nativeReceiptSha256,/^[a-f0-9]{64}$/);assert.match(x.nativeCheckout,/^[a-f0-9]{40}$/);
  for(const [name,hash] of Object.entries(x.nativeImages)){assert.ok(name.startsWith(x.role+'-')&&!native.has(name));assert.match(hash,/^[a-f0-9]{64}$/);native.add(name);}
  for(const [name,hash] of Object.entries(x.materialImages)){assert.ok(name.startsWith(x.role)&&!material.has(name));assert.match(hash,/^[a-f0-9]{64}$/);material.add(name);}
 }
 assert.equal(native.size,960);assert.equal(material.size,29);assert.equal(l.isolation.allPoseSamples,8525);assert.equal(l.isolation.excludedPoseSamplesIdentical,7540);assert.equal(l.isolation.targetPoseSamples,985);assert.equal(l.releaseStatus,'MACOS_DEFERRED_NOT_RELEASE_CERTIFIED');
});
