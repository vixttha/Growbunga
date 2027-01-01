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
test('M08 six neutral body templates retain supported stationary right turns',async()=>{
for(const name of Array.from({length:6},(_,i)=>'GB-T0'+(i+1))){
 const a=await decodeFighter(Uint8Array.from(readFileSync('authoring/template/presets/skin/'+name+'/Skin.glb')).buffer),c=a.create(guessJoints(a.names)),f=new Fighter(0,0,0,0);f.facing=0
 const joints=[];c.root.traverse(o=>{if(o.isBone)joints.push(o)});c.pose(f,0);c.root.updateMatrixWorld(true)
 const rig=c.root.children[0],model=rig.children[0],roots=['LeftUpperArm','RightUpperArm','LeftUpperLeg','RightUpperLeg','Neck'].map(n=>joints.find(b=>b.name===n)),canonical=createCanonicalPose(c.root,rig,model,roots,joints,rig.scale.x),retarget=createMotionRetarget(joints)
 const maps=[];c.root.traverse(o=>{if(!o.isSkinnedMesh)return;const ix=o.geometry.getAttribute('skinIndex'),wt=o.geometry.getAttribute('skinWeight'),feet=[[],[]];for(let i=0;i<ix.count;i++)for(let k=0;k<2;k++){const side=k?'Right':'Left';let w=0;for(let j=0;j<4;j++)if(o.skeleton.bones[ix.getComponent(i,j)]?.name===side+'Foot'||o.skeleton.bones[ix.getComponent(i,j)]?.name===side+'Toe')w+=wt.getComponent(i,j);if(w>.5)feet[k].push(i)}maps.push({o,feet})})
 function apply(p){retarget.apply(composeMotion({id:'M08',phase:p}),1);if(canonical.minimumGroundY()<-.009){let lo=0,hi=1;for(let i=0;i<7;i++){const m=(lo+hi)/2;retarget.apply(composeMotion({id:'M08',phase:p}),m);if(canonical.minimumGroundY()>=-.009)lo=m;else hi=m}retarget.apply(composeMotion({id:'M08',phase:p}),lo)}}
 for(const levels of [[0,0,0,0,0],[0,0,0,12,0],[0,0,12,0,0],[0,0,12,12,0],[12,4,8,12,4],[12,12,12,12,12]]){
  retarget.restore();canonical.prepare(levels);c.root.updateMatrixWorld(true)
  const rest=[[],[]];for(const {o,feet} of maps)for(let k=0;k<2;k++)for(const j of feet[k])rest[k].push(o.getVertexPosition(j,new T.Vector3()).applyMatrix4(o.matrixWorld).x)
  const restFloor=[Infinity,Infinity]
  for(const {o,feet} of maps)for(let k=0;k<2;k++)for(const j of feet[k])restFloor[k]=Math.min(restFloor[k],o.getVertexPosition(j,new T.Vector3()).applyMatrix4(o.matrixWorld).y)
  const peak=[-Infinity,-Infinity],restRanges=rest.map(a=>[Math.min(...a),Math.max(...a)]).sort((a,b)=>a[0]-b[0]),restGap=restRanges[1][0]-restRanges[0][1]
  for(const direction of ['right'])for(const phase of [0,.125,.25,.375,.5,.625,.75,.875,1]){
  retarget.restore();canonical.prepare(levels);retarget.captureBase();apply(phase);canonical.walkStationaryRight?.(phase,1,levels);c.root.updateMatrixWorld(true)
  const pts=[[],[]];for(const {o,feet} of maps)for(let k=0;k<2;k++)for(const j of feet[k])pts[k].push(o.getVertexPosition(j,new T.Vector3()).applyMatrix4(o.matrixWorld))
  const soles=pts.map(a=>Math.min(...a.map(v=>v.y))),ranges=pts.map(a=>[Math.min(...a.map(v=>v.x)),Math.max(...a.map(v=>v.x))]).sort((a,b)=>a[0]-b[0])
  for(let k=0;k<2;k++)peak[k]=Math.max(peak[k],soles[k]-restFloor[k]);const gap=ranges[1][0]-ranges[0][1],floor=canonical.minimumGroundY();assert.ok(Math.min(...soles)<=.035&&gap>=Math.min(.005,restGap)-.001&&floor>=-.0091,JSON.stringify({name,levels,direction,phase,soles,gap,floor,restGap}))
  }
 assert.ok(peak.every(v=>v>=(levels.some(Boolean)?.003:.008)),JSON.stringify({name,levels,peak}))
 }
 c.dispose();a.dispose()
}
})
