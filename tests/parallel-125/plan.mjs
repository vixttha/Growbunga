import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {motionRoles} from '../../src/characters/motion-foundation.ts'
export const reviewed=['M03','M04','M05','M06','E08','E29','M10','M11','M12','M13','M02','M09','M18','M19','M20','M21','M07','M08','FRK02','E11','E15','E23','E27','E32','FRK22']
export const count=20
const registry=readFileSync('authoring/template/role-registry.csv','utf8').trim().split(/\r?\n/).slice(1).map(line=>line.split(',')).filter(r=>r[1]==='shared'||r[1]==='Frank the Tank').map(r=>r[0])
assert.equal(registry.length,150);assert.equal(new Set(registry).size,150)
assert.equal(reviewed.length,25);assert.equal(new Set(reviewed).size,25)
assert.deepEqual([...registry].sort(),Object.keys(motionRoles).sort())
assert.ok(reviewed.every(id=>registry.includes(id)))
export const remaining=registry.filter(id=>!reviewed.includes(id))
assert.equal(remaining.length,125)
export const batches=Array.from({length:count},(_,i)=>remaining.filter((_,j)=>j%count===i))
assert.deepEqual(batches.flat().sort(),[...remaining].sort())
assert.ok(batches.every(ids=>ids.length===6||ids.length===7))
export const modelNames=['Frank',...Array.from({length:6},(_,i)=>'GB-T0'+(i+1))]
export const phases=[0,.25,.5,.75,1]
export const profiles=[[0,0,0,0,0],[12,4,8,12,4]]
export function roleRows(ids){
 return ids.flatMap(id=>{
  const growth=id.startsWith('G')?Number(id.slice(1))-1:-1
  return (growth>=0?[profiles[0]]:profiles).flatMap(level=>phases.map(phase=>{
   const levels=[...level];if(growth>=0)levels[growth]=Math.round(phase*12)
   return JSON.stringify([id,phase,levels])
  }))
 })
}
export function idsForModel(shard,name){assert.ok(Number.isInteger(shard)&&shard>=0&&shard<count&&modelNames.includes(name));return batches[shard].filter(id=>name==='Frank'||!id.startsWith('FRK'))}
export function verifyRows(rows,ids){
 assert.ok(Array.isArray(rows));const expected=new Set(roleRows(ids)),findings=[]
 assert.equal(rows.length,expected.size)
 for(const r of rows){
  assert.ok(expected.delete(JSON.stringify([r.id,r.phase,r.levels])),'duplicate/missing/unexpected case')
  assert.ok(r.min?.length===3&&r.max?.length===3&&[...r.min,...r.max,...r.quats.flat(),r.poseMs].every(Number.isFinite),'nonfinite pose')
  assert.ok(r.min.every((v,i)=>v<=r.max[i]),'inverted bounds')
  assert.ok(r.quats.every(q=>q.length===4&&Math.abs(Math.hypot(...q)-1)<1e-4),'nonunit rotation')
  assert.ok(Number.isInteger(r.pixelHash)&&Number.isInteger(r.foreground)&&r.foreground>20,'empty render')
  if(r.min[1]<-.01)findings.push({id:r.id,phase:r.phase,levels:r.levels,issue:'floor',value:r.min[1]})
  if(r.strain&&(r.strain.maximum>4||r.strain.stretch>100||r.strain.p99>1.65))findings.push({id:r.id,phase:r.phase,levels:r.levels,issue:'strain',value:r.strain})
 }
 assert.equal(expected.size,0)
 for(const id of ids){const group=rows.filter(r=>r.id===id&&(id.startsWith('G')||r.levels.every(x=>x===0))),distinct=new Set(group.map(r=>r.pixelHash)).size
  assert.equal(group.length,5);const hold=['S02','S04'].includes(id);if(hold?distinct!==1:distinct<=1)findings.push({id,issue:hold?'moving-hold':'frozen-motion',distinct})
 }
 return findings
}
