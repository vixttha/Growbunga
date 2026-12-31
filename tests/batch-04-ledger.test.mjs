import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {motionRoles,motionRevisions,batch04ClearanceRole} from '../src/characters/motion-foundation.ts';
test('Batch 04 binds 20 exact independent versions, including the retained ready hold, without duplicate roles',()=>{
 const read=n=>JSON.parse(readFileSync('docs/characters/v017-evidence/'+n+'-revision-ledger.json'));
 const l=read('batch04'),prior=[...read('batch01').roleRevisions,...read('batch02').roleRevisions,...read('batch03').roleRevisions].map(x=>x.role);
 const previous=['E08','E11','E15','E23','E27','E29','E32','FRK02','FRK22','M02','M03','M04','M05','M06','M07','M08','M09','M10','M11','M12','M13','M18','M19','M20','M21','FRK27'];
 const ids=['A06','A07','H01','H02','H03','H04','H05','H06','H07','H08','H09','H10','H11','H12','H13','M16','M17','S01','S02','FRK17'];
 assert.deepEqual(l.roleRevisions.map(x=>x.role),ids);assert.equal(new Set([...previous,...prior,...ids]).size,106);
 const native=new Set(),material=new Set();let dense=0,actual=0;
 for(const [i,x] of l.roleRevisions.entries()){
  assert.equal(x.version,'0.0.2.'+(87+i));assert.ok(Object.hasOwn(motionRoles,x.role));assert.ok(!Object.hasOwn(motionRevisions,x.role));
  assert.equal(batch04ClearanceRole(x.role),!['FRK17','S02'].includes(x.role));
  assert.equal(x.status,x.role==='S02'?'reviewed-retained-pending-integrated':'individual-pass-pending-integrated');
  assert.equal(x.checkout,l.candidate);assert.equal(x.nativeCheckout,l.candidate);assert.equal(x.runId,l.individualRun);assert.equal(x.attempt,1);
  assert.ok(Number.isSafeInteger(x.artifactId)&&Number.isSafeInteger(x.nativeArtifactId));
  for(const h of [x.artifactZipSha256,x.nativeZipSha256,x.nativeReceiptSha256,x.denseReceiptSha256])assert.match(h,/^[a-f0-9]{64}$/);
  assert.equal(x.candidateHandShoeTrianglePairs,0);assert.equal(x.denseCandidatePairs,0);assert.equal(x.densePoseSamples,51);dense+=x.densePoseSamples;actual+=x.actualStateRows;
  if(x.actualStateRows)assert.match(x.actualReceiptSha256,/^[a-f0-9]{64}$/);
  assert.equal(Object.keys(x.nativeImages).length,48);
  for(const [name,hash] of Object.entries(x.nativeImages)){assert.ok(name.startsWith(x.role+'-')&&!native.has(name));assert.match(hash,/^[a-f0-9]{64}$/);native.add(name);}
  for(const [name,hash] of Object.entries(x.materialImages)){assert.ok(name.startsWith(x.role)&&!material.has(name));assert.match(hash,/^[a-f0-9]{64}$/);material.add(name);}
 }
 assert.equal(native.size,960);assert.equal(material.size,22);assert.equal(dense,1020);assert.equal(actual,135);
 assert.equal(l.isolation.allPoseSamples,8525);assert.equal(l.isolation.excludedPoseSamplesIdentical,7185);assert.equal(l.isolation.targetPoseSamples,1340);assert.equal(l.isolation.distinctChangedRoles,19);assert.equal(l.isolation.verifiedRetainedRole,'S02');
 assert.equal(l.releaseStatus,'MACOS_DEFERRED_NOT_RELEASE_CERTIFIED');
});
