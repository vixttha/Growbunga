import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {validateMasterRig,REQUIRED_PARENTS,OPTIONAL_PARENTS} from '../src/characters/master-rig.ts'
import {validateGlb} from '../src/characters/import.ts'
import {makeGlbFixture} from './fixtures/glb-builder.mjs'
const buffer=b=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)
const read=p=>readFileSync(new URL(p,import.meta.url))
const frank=read('../assets/fighters/frank.glb')
const template=read('../authoring/template/Growbunga-Master-Rig.glb')
function mutate(source,change){
 const n=source.readUInt32LE(12),j=JSON.parse(source.subarray(20,20+n)),b=Buffer.from(source.subarray(28+n))
 change(j,b)
 const json=Buffer.from(JSON.stringify(j)),pad=Buffer.alloc((4-json.length%4)%4,32),head=Buffer.alloc(20),bin=Buffer.alloc(8)
 head.write('glTF');head.writeUInt32LE(2,4);head.writeUInt32LE(28+json.length+pad.length+b.length,8);head.writeUInt32LE(json.length+pad.length,12);head.write('JSON',16)
 bin.writeUInt32LE(b.length);bin.write('BIN\0',4)
 return buffer(Buffer.concat([head,json,pad,bin,b]))
}
test('canonical real Frank and editable mannequin have all distinct semantic roles',()=>{
 assert.equal(Object.keys(REQUIRED_PARENTS).length,17)
 assert.equal(Object.keys(OPTIONAL_PARENTS).length,4)
 assert.equal(validateMasterRig(buffer(frank)).optional,0)
 assert.equal(validateMasterRig(buffer(template)).optional,4)
})
test('valid legacy rigs are not reclassified as full tier',()=>{
 const b=makeGlbFixture('validWeighted').buffer
 assert.ok(validateGlb(buffer(b)))
 assert.throws(()=>validateMasterRig(buffer(b)),/Master rig/)
})
test('full tier rejects duplicate role and missing role',()=>{
 assert.throws(()=>validateMasterRig(mutate(frank,j=>{j.nodes.find(n=>n.name==='Head').name='Neck'})),/duplicate role/)
 assert.throws(()=>validateMasterRig(mutate(frank,j=>{j.nodes.find(n=>n.name==='Head').name='Unknown'})),/unknown canonical/)
})
test('full tier rejects incorrect semantic parent even when regular GLB is legal',()=>{
 const b=mutate(frank,j=>{
  const h=j.nodes.findIndex(n=>n.name==='Head'),neck=j.nodes.find(n=>n.name==='Neck'),chest=j.nodes.find(n=>n.name==='Chest')
  neck.children=neck.children.filter(x=>x!==h);chest.children.push(h)
 })
 assert.ok(validateGlb(b));assert.throws(()=>validateMasterRig(b),/wrong parent/)
})
test('untrusted animation tracks remain rejected',()=>{
 assert.throws(()=>validateMasterRig(mutate(frank,j=>{j.animations=[{}]})))
})
test('full tier rejects a non-singular but wrong inverse bind matrix',()=>{
 const b=mutate(frank,(j,bin)=>{
  const a=j.accessors[j.skins[0].inverseBindMatrices],v=j.bufferViews[a.bufferView]
  const o=(v.byteOffset??0)+(a.byteOffset??0)+48
  bin.writeFloatLE(bin.readFloatLE(o)+0.1,o)
 })
 assert.ok(validateGlb(b))
 assert.throws(()=>validateMasterRig(b),/inverse bind disagrees/)
})
test('full tier rejects positive weights only on the parent (not Head itself)',()=>{
 const b=mutate(frank,(j,bin)=>{
  const joints=j.skins[0].joints
  const head=joints.findIndex(i=>j.nodes[i].name==='Head'), neck=joints.findIndex(i=>j.nodes[i].name==='Neck')
  for(const m of j.meshes)for(const p of m.primitives){
   const ja=j.accessors[p.attributes.JOINTS_0],wa=j.accessors[p.attributes.WEIGHTS_0]
   const jv=j.bufferViews[ja.bufferView],wv=j.bufferViews[wa.bufferView],stride=ja.componentType===5121?1:2
   const ji=(i,k)=>(jv.byteOffset??0)+(ja.byteOffset??0)+i*(jv.byteStride??stride*4)+k*stride
   const wi=(i,k)=>(wv.byteOffset??0)+(wa.byteOffset??0)+i*(wv.byteStride??16)+k*4
   const getJ=(i,k)=>stride===1?bin.readUInt8(ji(i,k)):bin.readUInt16LE(ji(i,k))
   const setJ=(i,k,v)=>stride===1?bin.writeUInt8(v,ji(i,k)):bin.writeUInt16LE(v,ji(i,k))
   assert.equal(wa.componentType,5126)
   for(let i=0;i<ja.count;i++){
    const h=[0,1,2,3].find(k=>getJ(i,k)===head&&bin.readFloatLE(wi(i,k))>0)
    if(h===undefined)continue
    const n=[0,1,2,3].find(k=>getJ(i,k)===neck&&bin.readFloatLE(wi(i,k))>0)
    if(n===undefined)setJ(i,h,neck)
    else{bin.writeFloatLE(bin.readFloatLE(wi(i,n))+bin.readFloatLE(wi(i,h)),wi(i,n));bin.writeFloatLE(0,wi(i,h))}
   }
  }
 })
 assert.ok(validateGlb(b))
 assert.throws(()=>validateMasterRig(b),/no direct positive weights on Head/)
})
test('full tier rejects swapped left/right semantic labels despite valid hierarchy',()=>{
 const b=mutate(frank,j=>{for(const n of j.nodes){if(n.name?.startsWith('Left'))n.name=n.name.replace('Left','Right');else if(n.name?.startsWith('Right'))n.name=n.name.replace('Right','Left')}})
 assert.ok(validateGlb(b))
 assert.throws(()=>validateMasterRig(b),/wrong anatomical side/)
})
test('full tier rejects non-skin scene node masquerading as a required joint',()=>{
 const b=mutate(frank,j=>{const i=j.nodes.findIndex(n=>n.mesh!==undefined);j.nodes[i].name='Hips'})
 assert.ok(validateGlb(b))
 assert.throws(()=>validateMasterRig(b),/duplicate role Hips/)
})
test('full tier rejects a differently scaled canonical rest axis',()=>{
 const b=mutate(frank,j=>{j.nodes.find(n=>n.name==='Chest').scale=[1,1.2,1]})
 assert.ok(validateGlb(b))
 assert.throws(()=>validateMasterRig(b),/nonuniform or near-zero canonical rest scale/)
})
test('full tier rejects detached optional shoulder role',()=>{
 const b=mutate(template,j=>{
  const shoulder=j.nodes.findIndex(n=>n.name==='LeftShoulder'),arm=j.nodes.findIndex(n=>n.name==='LeftUpperArm'),chest=j.nodes.findIndex(n=>n.name==='Chest')
  j.nodes[shoulder].children=j.nodes[shoulder].children.filter(x=>x!==arm);j.nodes[chest].children.push(arm)
 })
 assert.ok(validateGlb(b))
 assert.throws(()=>validateMasterRig(b),/unused shoulder/)
})
