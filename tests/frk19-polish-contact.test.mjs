import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {decodeFighter,guessJoints} from '../src/characters/import.ts'
import {Fighter} from '../src/game/arena.ts'
globalThis.self=globalThis;globalThis.createImageBitmap=async()=>({width:1024,height:1024,close(){}})

test('FRK19 glove polishing sustains glove contact through two rubbing strokes at all growth profiles',async()=>{
 const asset=await decodeFighter(Uint8Array.from(readFileSync('assets/fighters/frank.glb')).buffer)
 const c=asset.create(guessJoints(asset.names)),f=new Fighter(0,0,0,0);f.facing=0
 const maps=[];c.root.traverse(o=>{
  if(!o.isSkinnedMesh)return
  const ix=o.geometry.getAttribute('skinIndex'),wt=o.geometry.getAttribute('skinWeight'),hands=[[],[]]
  for(let i=0;i<ix.count;i++)for(let k=0;k<2;k++){
   const name=k?'RightHand':'LeftHand';let w=0
   for(let j=0;j<4;j++)if(o.skeleton.bones[ix.getComponent(i,j)]?.name===name)w+=wt.getComponent(i,j)
   if(w>.5)hands[k].push(i)
  }
  maps.push({o,hands})
 })
 function sample(phase){
  const before=JSON.stringify(f);c.poseMotion(f,{id:'FRK19',phase});c.root.updateMatrixWorld(true);assert.equal(JSON.stringify(f),before,'cosmetic motion mutated simulation')
  const pts=[[],[]];for(const {o,hands} of maps)for(let k=0;k<2;k++)for(const j of hands[k])pts[k].push(o.getVertexPosition(j,new T.Vector3()).applyMatrix4(o.matrixWorld))
  assert.ok(pts.every(p=>p.length>100),'no actual hand skin witness')
  // Positive x separation is a global separating plane for hand-dominant vertices.
  // A minimum distance alone would also pass on deeply intersecting geometry.
  const gap=Math.min(...pts[0].map(v=>v.x))-Math.max(...pts[1].map(v=>v.x))
  let nearest=Infinity
  for(const a of pts[0])for(const b of pts[1])nearest=Math.min(nearest,a.distanceToSquared(b))
  const floor=new T.Box3().setFromObject(c.root,true).min.y
  return{gap,nearest:Math.sqrt(nearest),floor}
 }
 try{
  const profiles=[[0,0,0,0,0],[12,0,0,0,0],[0,12,0,0,0],[12,12,0,0,0],[0,0,12,0,0],[0,0,0,12,0],[0,0,0,0,12],[12,4,8,12,4],[0,0,12,12,0],[6,12,3,8,12],[12,12,12,12,12]]
  for(const levels of profiles){
   f.levels=levels
   for(const phase of [.36,.53,.72]){
    const m=sample(phase)
    assert.ok(m.nearest<=.025,`FRK19 missed polish at ${phase} growth ${levels}: ${m.nearest}m`)
    assert.ok(m.gap>=-.003,`FRK19 glove plane overlap at ${phase} growth ${levels}: ${m.gap}m`)
    assert.ok(m.floor>=-.0091,`FRK19 floor clip ${levels}: ${m.floor}`)
   }
   for(const phase of [0,1]){
    const m=sample(phase)
    assert.ok(m.nearest>=.08,`FRK19 release lost ${levels}:${m.nearest}`)
   }
  }
  f.levels=[0,0,0,0,0]
  for(const phase of [0,.1,.18,.22,.27,.3,.31,.35,.39,.43,.5,.57,.62,.67,.71,.75,.79,.83,.9,1]){
   const m=sample(phase);assert.ok(m.floor>=-.0091,`FRK19 floor at ${phase}`);assert.ok(m.gap>=-.003,`FRK19 hand overlap at ${phase}: ${m.gap}`)
  }
  const first=sample(0),last=sample(1);assert.ok(Math.abs(first.gap-last.gap)<1e-6,'FRK19 loop/exit seam')
 }finally{c.dispose();asset.dispose()}
})


test('FRK19 keeps left glove as a stable contact anchor while right wrist rolls',async()=>{const a=await decodeFighter(Uint8Array.from(readFileSync('assets/fighters/frank.glb')).buffer),c=a.create(guessJoints(a.names)),f=new Fighter(0,0,0,0);f.facing=0;try{const hand=c.root.getObjectByName('RightHand'),left=c.root.getObjectByName('LeftHand');for(const levels of [[0,0,0,0,0],[12,4,8,12,4],[4,12,12,8,4],[12,12,12,12,12]]){f.levels=levels;const q=[],p=[];for(const phase of [.36,.41,.46,.51,.56,.61,.66,.71,.75]){c.poseMotion(f,{id:'FRK19',phase});c.root.updateMatrixWorld(true);q.push(hand.quaternion.clone());p.push(left.getWorldPosition(new T.Vector3()))}const arc=Math.max(...q.flatMap(a=>q.map(b=>a.angleTo(b)))),drift=Math.max(...p.flatMap(a=>p.map(b=>a.distanceTo(b))));assert.ok(arc>.04&&drift<.035,JSON.stringify({levels,arc,drift}));}}finally{c.dispose();a.dispose()}})
