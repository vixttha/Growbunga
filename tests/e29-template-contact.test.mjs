import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {decodeFighter,guessJoints} from '../src/characters/import.ts'
import {createCanonicalPose} from '../src/characters/canonical-pose.ts'
import {createMotionRetarget} from '../src/characters/motion-retarget.ts'
import {composeMotion} from '../src/characters/motion-expansion.ts'
import {Fighter} from '../src/game/arena.ts'
globalThis.self=globalThis;globalThis.createImageBitmap=async()=>({width:1024,height:1024,close(){}})
test('E29 six neutral body templates clap without glove-plane overlap across six growth profiles',async()=>{
for(const name of Array.from({length:6},(_,i)=>'GB-T0'+(i+1))){
 const a=await decodeFighter(Uint8Array.from(readFileSync('authoring/template/presets/skin/'+name+'/Skin.glb')).buffer),c=a.create(guessJoints(a.names)),f=new Fighter(0,0,0,0);f.facing=0
 const joints=[];c.root.traverse(o=>{if(o.isBone)joints.push(o)});c.pose(f,0);c.root.updateMatrixWorld(true)
 const rig=c.root.children[0],model=rig.children[0],roots=['LeftUpperArm','RightUpperArm','LeftUpperLeg','RightUpperLeg','Neck'].map(n=>joints.find(b=>b.name===n)),canonical=createCanonicalPose(c.root,rig,model,roots,joints,rig.scale.x),retarget=createMotionRetarget(joints)
 const maps=[];c.root.traverse(o=>{if(!o.isSkinnedMesh)return;const ix=o.geometry.getAttribute('skinIndex'),wt=o.geometry.getAttribute('skinWeight'),hands=[[],[]];for(let i=0;i<ix.count;i++)for(let k=0;k<2;k++){const n=k?'RightHand':'LeftHand';let w=0;for(let j=0;j<4;j++)if(o.skeleton.bones[ix.getComponent(i,j)]?.name===n)w+=wt.getComponent(i,j);if(w>.5)hands[k].push(i)}maps.push({o,hands})})
 function apply(p){retarget.apply(composeMotion({id:'E29',phase:p}),1);if(canonical.minimumGroundY()<-.009){let lo=0,hi=1;for(let i=0;i<7;i++){const m=(lo+hi)/2;retarget.apply(composeMotion({id:'E29',phase:p}),m);if(canonical.minimumGroundY()>=-.009)lo=m;else hi=m}retarget.apply(composeMotion({id:'E29',phase:p}),lo)}}
 for(const levels of [[0,0,0,0,0],[12,0,0,0,0],[0,12,0,0,0],[12,12,0,0,0],[12,4,8,12,4],[12,12,12,12,12]]){
  for(const phase of [.29,.51,.73]){
  retarget.restore();canonical.prepare(levels);retarget.captureBase();apply(phase);canonical.applause(phase,1,levels,()=>{const peak=composeMotion({id:'E08',phase:.35});retarget.apply(peak,1);if(canonical.minimumGroundY()<-.009){let lo=0,hi=1;for(let i=0;i<7;i++){const m=(lo+hi)/2;retarget.apply(peak,m);if(canonical.minimumGroundY()>=-.009)lo=m;else hi=m}retarget.apply(peak,lo)}});c.root.updateMatrixWorld(true)
  const pts=[[],[]];for(const {o,hands} of maps)for(let k=0;k<2;k++)for(const j of hands[k])pts[k].push(o.getVertexPosition(j,new T.Vector3()).applyMatrix4(o.matrixWorld))
  let min=Infinity;for(const x of pts[0])for(const y of pts[1])min=Math.min(min,x.distanceToSquared(y))
  const nearest=Math.sqrt(min),gap=Math.min(...pts[0].map(v=>v.x))-Math.max(...pts[1].map(v=>v.x)),floor=canonical.minimumGroundY();assert.ok(nearest<=.025&&gap>=-.003&&floor>=-.0091,JSON.stringify({name,levels,phase,nearest,gap,floor}))
  }
 }
 c.dispose();a.dispose()
}
})
