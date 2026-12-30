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
test('E04 six neutral body templates achieve chest contact across six growth profiles',async()=>{
for(const name of Array.from({length:6},(_,i)=>'GB-T0'+(i+1))){
 const a=await decodeFighter(Uint8Array.from(readFileSync('authoring/template/presets/skin/'+name+'/Skin.glb')).buffer),c=a.create(guessJoints(a.names)),f=new Fighter(0,0,0,0);f.facing=0
 const joints=[];c.root.traverse(o=>{if(o.isBone)joints.push(o)});c.pose(f,0);c.root.updateMatrixWorld(true)
 const rig=c.root.children[0],model=rig.children[0],roots=['LeftUpperArm','RightUpperArm','LeftUpperLeg','RightUpperLeg','Neck'].map(n=>joints.find(b=>b.name===n)),canonical=createCanonicalPose(c.root,rig,model,roots,joints,rig.scale.x),retarget=createMotionRetarget(joints)
 const chest=[],hand=[];c.root.traverse(o=>{if(!o.isSkinnedMesh)return;const ix=o.geometry.getAttribute('skinIndex'),wt=o.geometry.getAttribute('skinWeight');for(let i=0;i<ix.count;i++){let h=0,g=0;for(let j=0;j<4;j++){const n=o.skeleton.bones[ix.getComponent(i,j)]?.name,w=wt.getComponent(i,j);if(n==='Chest'||n==='Spine')h+=w;if(n==='LeftHand')g+=w}if(h>.5)chest.push({o,i});if(g>.5)hand.push({o,i})}})
 const points=g=>g.map(x=>x.o.getVertexPosition(x.i,new T.Vector3()).applyMatrix4(x.o.matrixWorld));
 function apply(p){retarget.apply(composeMotion({id:'E04',phase:p}),1);if(canonical.minimumGroundY()<-.009){let lo=0,hi=1;for(let i=0;i<7;i++){const m=(lo+hi)/2;retarget.apply(composeMotion({id:'E04',phase:p}),m);if(canonical.minimumGroundY()>=-.009)lo=m;else hi=m}retarget.apply(composeMotion({id:'E04',phase:p}),lo)}}
 try{for(const levels of [[0,0,0,0,0],[12,0,0,0,0],[0,12,0,0,0],[12,12,0,0,0],[12,4,8,12,4],[12,12,12,12,12]]){
 retarget.restore();canonical.prepare(levels);retarget.captureBase();apply(.48);canonical.thanks(.48,1,levels,()=>apply(.48));c.root.updateMatrixWorld(true);const p=points(hand),q=points(chest),box=new T.Box3().setFromPoints(q),size=box.getSize(new T.Vector3()),front=q.filter(v=>v.z>box.min.z+size.z*.6&&v.y>box.min.y+size.y*.25&&v.y<box.min.y+size.y*.92);assert.ok(p.length&&front.length);let nearest=Infinity;for(const x of p)for(const y of front)nearest=Math.min(nearest,x.distanceToSquared(y));nearest=Math.sqrt(nearest);const gaps=[0,.25,.5,.75,1].flatMap(x=>[0,-.5,-.2,.2,.5].map(y=>[x,y])).map(([x,y])=>{const n=new T.Vector3(x,y,1).normalize();return Math.min(...p.map(x=>x.dot(n)))-Math.max(...q.map(x=>x.dot(n)))});assert.ok(nearest<=.025&&Math.max(...gaps)>=-.005&&canonical.minimumGroundY()>=-.0091,JSON.stringify({name,levels,nearest,gaps}));
 }}finally{c.dispose();a.dispose()}
}
});
