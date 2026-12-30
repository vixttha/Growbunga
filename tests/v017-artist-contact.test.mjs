import test from 'node:test';import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs';import * as T from 'three'
import {decodeFighter,guessJoints} from '../src/characters/import.ts'
import {createCanonicalPose} from '../src/characters/canonical-pose.ts'
import {createMotionRetarget} from '../src/characters/motion-retarget.ts'
import {composeMotion} from '../src/characters/motion-expansion.ts'
import {Fighter,moveStats} from '../src/game/arena.ts'
globalThis.self=globalThis;globalThis.createImageBitmap=async()=>({width:1024,height:1024,close(){}})
const files=['assets/fighters/frank.glb',...Array.from({length:6},(_,i)=>'authoring/template/presets/skin/GB-T0'+(i+1)+'/Skin.glb')]
for(const file of files)test('artist fixed-camera extent and supporting feet: '+file,async()=>{
 const a=await decodeFighter(Uint8Array.from(readFileSync(file)).buffer),c=a.create(guessJoints(a.names)),f=new Fighter(0,0,0,0);f.facing=0
 const root=c.root,rig=root.children[0],model=rig.children[0],joints=[]
 root.traverse(o=>{if(o.isBone)joints.push(o)});c.pose(f,0);root.updateMatrixWorld(true)
 const selected=['LeftUpperArm','RightUpperArm','LeftUpperLeg','RightUpperLeg','Neck'].map(n=>joints.find(b=>b.name===n)),canonical=c.poseMotion?null:createCanonicalPose(root,rig,model,selected,joints,rig.scale.x),retarget=c.poseMotion?null:createMotionRetarget(joints)
 const skin=[];root.traverse(o=>{if(!o.isSkinnedMesh)return;const idx=o.geometry.getAttribute('skinIndex'),wt=o.geometry.getAttribute('skinWeight'),feet=[[],[]];for(let i=0;i<idx.count;i++)for(let k=0;k<2;k++){let w=0;const side=k?'Right':'Left';for(let j=0;j<4;j++)if([side+'Foot',side+'Toe'].includes(o.skeleton.bones[idx.getComponent(i,j)]?.name))w+=wt.getComponent(i,j);if(w>.5)feet[k].push(i)}skin.push({o,feet})})
 const b=new T.Box3(),v=new T.Vector3(),cam=new T.OrthographicCamera(-1,1,1,-1,.01,40)
 try{assert.equal(!!c.poseMotion,file.startsWith('assets/'));for(const levels of [[0,0,0,0,0],[12,4,8,12,4]]){const grown=levels.some(n=>n>0),span=grown?6.6:3.2,cy=grown?1.4:1;cam.left=-span/2;cam.right=span/2;cam.top=span/2;cam.bottom=-span/2;cam.updateProjectionMatrix()
 for(const [id,phase] of [['M01',0],['M02',.25],['M02',.5],['M02',.75],['M09',.25],['M09',.5],['M09',.75],['M03',.5],['M04',.5],['M05',.5],['M06',.5],['M10',.25],['M10',.5],['M10',.75],['M11',.25],['M11',.5],['M11',.75],['M12',.25],['M12',.5],['M12',.75],['M13',.25],['M13',.5],['M13',.75],['A01',.5],['A02',.5],['A05',.5],['S03',.5],['B03',.5],['K06',1],...Array.from({length:36},(_,i)=>[.25,.5,.75].map(p=>['E'+String(i+1).padStart(2,'0'),p])).flat(),...(c.motionProfile==='frank'?Array.from({length:30},(_,i)=>[.25,.5,.75].map(p=>['FRK'+String(i+1).padStart(2,'0'),p])).flat():[])]){
 f.levels=[...levels];f.moving=id==='M02'||id==='M03'||id==='M04'||id==='M05'||id==='M06'||id==='M10'||id==='M11'||id==='M12'||id==='M13';f.walk=phase*2*Math.PI;f.attacks=[];if(c.poseMotion&&id.startsWith('A')){const part=Number(id.slice(1))-1,stat=moveStats(part,levels[part]);f.attacks=[{...stat,part,angle:0,elapsed:stat.windup,landed:true}]}
 if(c.poseMotion)c.poseMotion(f,{id,phase});else{retarget.restore();canonical.prepare(levels);retarget.captureBase();const p=composeMotion({id,phase});retarget.apply(p,1);if(canonical.minimumGroundY()<-.009){let lo=0,hi=1;for(let i=0;i<7;i++){const m=(lo+hi)/2;retarget.apply(p,m);if(canonical.minimumGroundY()>=-.009)lo=m;else hi=m}retarget.apply(p,lo)}if(id==='M09')canonical.walkStop(phase,1,levels);if(id==='M02')canonical.walkStart(phase,1,levels);if(id==='M03')canonical.walkForward(phase,1,levels);if(id==='M04')canonical.walkBackward(phase,1,levels);if(id==='M05')canonical.walkStrafeLeft(phase,1,levels);if(id==='M06')canonical.walkStrafeRight(phase,1,levels);if(id==='M10')canonical.walkDiagonalForwardLeft(phase,1,levels);if(id==='M11')canonical.walkDiagonalForwardRight(phase,1,levels);if(id==='M12')canonical.walkDiagonalBackwardLeft(phase,1,levels);if(id==='M13')canonical.walkDiagonalBackwardRight(phase,1,levels);if(id==='E08')canonical.clap(phase,1,levels,()=>{const peak=composeMotion({id:'E08',phase:.35});retarget.apply(peak,1);if(canonical.minimumGroundY()<-.009){let lo=0,hi=1;for(let i=0;i<7;i++){const m=(lo+hi)/2;retarget.apply(peak,m);if(canonical.minimumGroundY()>=-.009)lo=m;else hi=m}retarget.apply(peak,lo)}});if(id==='E29')canonical.applause(phase,1,levels,()=>{const peak=composeMotion({id:'E08',phase:.35});retarget.apply(peak,1);if(canonical.minimumGroundY()<-.009){let lo=0,hi=1;for(let i=0;i<7;i++){const m=(lo+hi)/2;retarget.apply(peak,m);if(canonical.minimumGroundY()>=-.009)lo=m;else hi=m}retarget.apply(peak,lo)}})}
 root.updateMatrixWorld(true);const z=b.setFromObject(root,true);assert.ok(z.min.y>=-.01,`${id} levels ${levels}: ground ${z.min.y}`)
 const mins=[Infinity,Infinity];for(const {o,feet} of skin)for(let j=0;j<2;j++)for(const i of feet[j]){o.getVertexPosition(i,v).applyMatrix4(o.matrixWorld);mins[j]=Math.min(mins[j],v.y)}
 assert.ok(mins.every(Number.isFinite));if(id==='M01'||id==='M02'||id==='M09'||id==='M03'||id==='M04'||id==='M05'||id==='M06'||id==='M10'||id==='M11'||id==='M12'||id==='M13'||id.startsWith('E')||/^FRK(?:01|0[5-9]|1[0-9]|2[0-9]|30)$/.test(id))assert.ok(Math.min(...mins)<=.03,`${id} levels ${levels}: no supporting sole ${mins}`)
 for(const [x,z0] of [[0,5],[5,0],[0,-5]]){cam.position.set(x,cy+.25,z0);cam.lookAt(0,cy,0);cam.updateMatrixWorld(true)
 for(const xx of [z.min.x,z.max.x])for(const y of [z.min.y,z.max.y])for(const zz of [z.min.z,z.max.z]){v.set(xx,y,zz).project(cam);assert.ok(Math.abs(v.x)<.98&&Math.abs(v.y)<.98,`${id} levels ${levels}: conservative fixed frame overflow ${v.toArray()}`)}
 }
 }
 }}finally{c.dispose();a.dispose()}
})
