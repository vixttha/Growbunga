import assert from 'node:assert/strict'
import {batches,remaining,modelNames,idsForModel,roleRows,verifyRows} from './plan.mjs'
assert.equal(batches.length,20);assert.equal(remaining.length,125)
let pairs=0,samples=0
for(let i=0;i<20;i++)for(const name of modelNames){const ids=idsForModel(i,name);pairs+=ids.length;samples+=roleRows(ids).length}
assert.equal(pairs,707);assert.equal(samples,6895)
const ids=['S04'],rows=roleRows(ids).map(k=>{const [id,phase,levels]=JSON.parse(k);return{id,phase,levels,min:[0,0,0],max:[1,1,1],quats:[[0,0,0,1]],poseMs:1,pixelHash:1,foreground:100}})
assert.deepEqual(verifyRows(rows,ids),[])
assert.throws(()=>verifyRows(rows.slice(1),ids))
assert.throws(()=>verifyRows([...rows.slice(1),rows[1]],ids))
assert.throws(()=>verifyRows([{...rows[0],phase:.123},...rows.slice(1)],ids))
assert.throws(()=>verifyRows([{...rows[0],foreground:0},...rows.slice(1)],ids))
assert.equal(verifyRows([{...rows[0],pixelHash:2},...rows.slice(1)],ids)[0].issue,'moving-hold')
console.log('PREFLIGHT PASS: 20 exact groups, 125 roles, 707 model-role pairs, 6895 cases; synthetic negative policy tests only')
