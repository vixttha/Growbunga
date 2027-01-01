import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const [parent,candidate]=process.argv.slice(2)
assert.ok(parent&&candidate,'Usage: node tests/e08-compare-isolation.mjs parent.json candidate.json')
const a=JSON.parse(readFileSync(parent)),b=JSON.parse(readFileSync(candidate))
const models=['Frank',...Array.from({length:6},(_,i)=>'GB-T0'+(i+1))]
assert.deepEqual(Object.keys(a),models);assert.deepEqual(Object.keys(b),models)
let unchanged=0,changed=0,targetEndpoints=0
for(const name of models){
 const p=a[name],q=b[name],keys=Object.keys(p)
 assert.equal(keys.length,name==='Frank'?1475:1175)
 assert.deepEqual(Object.keys(q),keys)
 const ids=new Set()
 for(const key of keys){
  const [id,phase]=JSON.parse(key);ids.add(id)
  assert.match(p[key],/^[a-f0-9]{64}$/);assert.match(q[key],/^[a-f0-9]{64}$/)
  if(id==='E08'&&phase!==0&&phase!==1){assert.notEqual(q[key],p[key],name+' E08 unchanged '+key);changed++}
  else{assert.equal(q[key],p[key],name+' unchanged pose differs '+key);if(id==='E08')targetEndpoints++;else unchanged++}
 }
 assert.equal(ids.size,name==='Frank'?150:120)
}
assert.equal(changed,42);assert.equal(unchanged,8455);assert.equal(targetEndpoints,28)
console.log('E08 ISOLATION PASS',changed,'target poses changed,',targetEndpoints,'target endpoints exact,',unchanged,'non-target pose matrices byte-identical')
