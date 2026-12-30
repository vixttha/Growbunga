import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {readFileSync} from 'node:fs'
import {decodeFighter,guessJoints} from '../src/characters/import.ts'
import {Fighter} from '../src/game/arena.ts'
globalThis.self=globalThis
globalThis.createImageBitmap=async()=>({width:1024,height:1024,close(){}})
const profiles=[[0,0,0,0,0],[12,0,0,0,0],[0,12,0,0,0],[12,12,0,0,0],[0,0,12,12,0],[12,4,8,12,4],[4,12,12,8,4],[12,12,12,12,12]]
test('E23 actual weighted glove-to-shoe clearance through active beats and intervening steps',async()=>{
 const asset=await decodeFighter(Uint8Array.from(readFileSync('assets/fighters/frank.glb')).buffer),c=asset.create(guessJoints(asset.names)),f=new Fighter(0,0,0,0),v=new T.Vector3()
 f.facing=0
 const groups=[[],[],[],[]],names=['LeftHand','RightHand','LeftFoot','RightFoot']
 c.root.traverse(o=>{
  if(!o.isSkinnedMesh)return
  const ix=o.geometry.getAttribute('skinIndex'),wt=o.geometry.getAttribute('skinWeight')
  for(let i=0;i<ix.count;i++){
   const w=[0,0,0,0]
   for(let j=0;j<4;j++){const b=o.skeleton.bones[ix.getComponent(i,j)]?.name;for(let k=0;k<4;k++)if(b===names[k]||(k===2&&b==='LeftToe')||(k===3&&b==='RightToe'))w[k]+=wt.getComponent(i,j)}
   for(let k=0;k<4;k++)if(w[k]>.5)groups[k].push({o,i})
  }
 })
 assert.ok(groups.every(g=>g.length>1000),'missing weighted actual regions')
 try{
  for(const levels of profiles){
   f.levels=[...levels];f.moving=false
   for(const phase of [...new Set([.12,.19,.28,.37,.46,.55,.64,.73,.88,...Array.from({length:20},(_,i)=>(12+i*4)/100)])].sort((a,b)=>a-b)){
    const before=JSON.stringify(f);c.poseMotion(f,{id:'E23',phase});c.root.updateMatrixWorld(true);assert.equal(JSON.stringify(f),before)
    const boxes=groups.map(g=>{const b=new T.Box3();for(const x of g)b.expandByPoint(x.o.getVertexPosition(x.i,v).applyMatrix4(x.o.matrixWorld));return b})
    for(let a=0;a<2;a++)for(let b=2;b<4;b++){
      const overlap=boxes[a].clone().intersect(boxes[b]);const size=overlap.getSize(new T.Vector3()),volume=size.x*size.y*size.z
      assert.ok(!boxes[a].intersectsBox(boxes[b])||volume<1e-7,JSON.stringify({levels,phase,hand:names[a],foot:names[b],size:size.toArray(),volume}))
    }
   }
  }
 }finally{c.dispose();asset.dispose()}
})
