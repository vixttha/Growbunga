import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {verifyTemplateWitness} from './template-motion-policy.mjs'
const ids=readFileSync(new URL('../authoring/template/role-registry.csv',import.meta.url),'utf8').split(/\r?\n/).map(x=>x.split(',')).filter(r=>r[1]==='shared'&&(r[2]==='100'||/^M(?:1[6-9]|2[01])$/.test(r[0])||/^H(?:0[89]|1[0-3])$/.test(r[0])||/^S(?:08|09|10|11)$/.test(r[0])||/^U0[1-4]$/.test(r[0])||/^E[23]\d$/.test(r[0]))).map(r=>r[0])
// Synthetic policy fixtures only, not rendering evidence. Actual browser rows
// must pass the same policy on all six exact real template assets.
const fixture=()=>ids.flatMap(id=>{
 const growth=id.startsWith('G')?Number(id.slice(1))-1:-1
 return (growth>=0?[[0,0,0,0,0]]:[[0,0,0,0,0],[12,4,8,12,4]]).flatMap(levels=>[0,.25,.5,.75,1].map((phase,i)=>{
  const lv=[...levels];if(growth>=0)lv[growth]=Math.round(phase*12)
  return {id,phase,levels:lv,min:[-.4,0,-.3],max:[.4,1.8,.3],quats:Array.from({length:21},()=>[0,0,0,1]),pixelHash:id==='S02'||id==='S04'?1:i+1,foreground:120,poseMs:1}
 }))
})
test('template motion evidence demands all 1175 unique shared cases and rejects Frank roles',()=>{
 const rows=fixture();assert.equal(rows.length,1175)
 const result=verifyTemplateWitness(rows,ids);assert.equal(result.roles,120);assert.equal(result.samples,1175);assert.equal(result.productionAdmission,'UNQUALIFIED')
 assert.throws(()=>verifyTemplateWitness(rows.slice(1),ids),/case count/)
 assert.throws(()=>verifyTemplateWitness([...rows.slice(0,-1),rows[0]],ids),/duplicate|matrix/)
 const signature=fixture();signature[0].id='FRK01';assert.throws(()=>verifyTemplateWitness(signature,ids),/role/)
})
test('template motion witness rejects nonfinite transforms, invisible render, floor intrusion, frozen active role or moving hold',()=>{
 for(const alter of [
  r=>{r[0].quats[0][0]=NaN},r=>{r[0].foreground=0},r=>{r[0].min[1]=-.02},r=>{r[0].levels=[1,2,3,4,5]},r=>{r[0].quats.pop()},
  r=>{for(const x of r.filter(x=>x.id==='A01'))x.pixelHash=1},r=>{for(const x of r.filter(x=>x.id==='S04'))x.pixelHash=x.phase*4+1}
 ]){const rows=fixture();alter(rows);assert.throws(()=>verifyTemplateWitness(rows,ids))}
})
