import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {motionRoles,motionRevisions,batch05ClearanceRole} from '../src/characters/motion-foundation.ts';
const read=n=>JSON.parse(readFileSync('docs/characters/v017-evidence/'+n+'-revision-ledger.json'));
test('Batch 05 binds 20 independent versions and all source-bound visual and actual role evidence',()=>{
 const l=read('batch05');
 const previous=['E08','E11','E15','E23','E27','E29','E32','FRK02','FRK22','M02','M03','M04','M05','M06','M07','M08','M09','M10','M11','M12','M13','M18','M19','M20','M21','FRK27'];
 const prior=['batch01','batch02','batch03','batch04'].flatMap(n=>read(n).roleRevisions).map(x=>x.role);
 const ids=['T01','T02','T03','T04','T05','T06','T07','T08','T09','T10','B01','C01','C02','C03','S06','S07','S08','S10','S11','U01'];
 assert.deepEqual(l.roleRevisions.map(x=>x.role),ids);
 assert.equal(new Set([...previous,...prior,...ids]).size,126);
 const native=new Set(),material=new Set(),artifacts=new Set();let dense=0,actual=0,actualBrowser=0,priorPairs=0;
 for(const [i,x] of l.roleRevisions.entries()){
  assert.equal(x.version,'0.0.2.'+(107+i));assert.ok(Object.hasOwn(motionRoles,x.role));assert.ok(!Object.hasOwn(motionRevisions,x.role));assert.ok(batch05ClearanceRole(x.role));
  assert.equal(x.status,'individual-pass-pending-integrated');assert.equal(x.checkout,l.candidate);assert.equal(x.nativeCheckout,l.candidate);assert.equal(x.runId,l.individualRun);assert.equal(x.attempt,1);
  for(const id of [x.artifactId,x.nativeArtifactId]){assert.ok(Number.isSafeInteger(id)&&!artifacts.has(id));artifacts.add(id);}
  for(const h of [x.artifactZipSha256,x.nativeZipSha256,x.nativeReceiptSha256,x.denseReceiptSha256,x.actualReceiptSha256])assert.match(h,/^[a-f0-9]{64}$/);
  assert.equal(x.candidateHandShoeTrianglePairs,0);assert.equal(x.denseCandidatePairs,0);assert.equal(x.densePoseSamples,51);assert.equal(x.actualStateRows,9);assert.equal(x.actualBrowserRows,6);
  assert.ok(Number.isFinite(x.poseP95MaxMs)&&x.poseP95MaxMs>=0&&Number.isFinite(x.actualPoseP95MaxMs)&&x.actualPoseP95MaxMs>=0);
  dense+=x.densePoseSamples;actual+=x.actualStateRows;actualBrowser+=x.actualBrowserRows;priorPairs+=x.baselineHandShoeTrianglePairs;
  assert.equal(Object.keys(x.nativeImages).length,48);assert.equal(Object.keys(x.materialImages).length,2);
  for(const [name,h] of Object.entries(x.nativeImages)){assert.ok(name.startsWith(x.role+'-')&&!native.has(name));assert.match(h,/^[a-f0-9]{64}$/);native.add(name);}
  for(const [name,h] of Object.entries(x.materialImages)){assert.ok(name.startsWith(x.role)&&!material.has(name));assert.match(h,/^[a-f0-9]{64}$/);material.add(name);}
 }
 assert.equal(artifacts.size,40);assert.equal(native.size,960);assert.equal(material.size,40);assert.equal(dense,1020);assert.equal(actual,180);assert.equal(actualBrowser,120);
 assert.equal(l.nativeReview.baselineHandShoeTrianglePairs,priorPairs);assert.equal(l.nativeReview.candidateHandShoeTrianglePairs,0);assert.equal(l.nativeReview.denseCandidatePairs,0);assert.equal(l.nativeReview.actualCandidatePairs,0);
 assert.equal(l.isolation.allPoseSamples,8525);assert.equal(l.isolation.excludedPoseSamplesIdentical,7125);assert.equal(l.isolation.targetPoseSamples,1400);assert.equal(l.isolation.distinctChangedRoles,20);
 assert.match(l.nativeReview.archiveSha256,/^[a-f0-9]{64}$/);assert.equal(l.releaseStatus,'MACOS_DEFERRED_NOT_RELEASE_CERTIFIED');
});
