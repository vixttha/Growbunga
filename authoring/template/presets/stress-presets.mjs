/** Offline CPU adapter challenge, not production import authorization. Run
 * against the existing Growbunga project and the exact static GLBs. Never
 * writes trusted digest lists or game-ready status. */
import {resolve} from 'node:path';import {pathToFileURL} from 'node:url';import {readFileSync,writeFileSync} from 'node:fs';import assert from 'node:assert/strict'
const project=resolve(process.argv[2]??'../../..'),file=p=>pathToFileURL(resolve(project,p)).href
const T=await import(file('node_modules/three/build/three.module.js'))
const {decodeFighter,guessJoints}=await import(file('src/characters/import.ts'))
const {Fighter}=await import(file('src/game/arena.ts'))
const {createCanonicalPose}=await import(file('src/characters/canonical-pose.ts'))
const {createMotionRetarget}=await import(file('src/characters/motion-retarget.ts'))
const {motionRoles,sampleMotion}=await import(file('src/characters/motion-foundation.ts'))
globalThis.self=globalThis;globalThis.createImageBitmap=async()=>({width:1,height:1,close(){}})
const rows=[],skin=process.argv.includes('--skin')
for(const preset of ['GB-T01','GB-T02','GB-T03','GB-T04','GB-T05','GB-T06']){
 const asset=await decodeFighter(Uint8Array.from(readFileSync(skin?`skin/${preset}/Skin.glb`:`templates/${preset}/Template.glb`)).buffer),costume=asset.create(guessJoints(asset.names)),f=new Fighter(0,0,0,0);f.facing=0
 assert.equal(costume.poseMotion,undefined,'Preset must not silently gain trusted runtime capability')
 costume.pose(f,0);costume.root.updateMatrixWorld(true)
 const root=costume.root,rig=root.children[0],model=rig.children[0],joints=[];root.traverse(o=>{if(o instanceof T.Bone)joints.push(o)})
 const selected=['LeftUpperArm','RightUpperArm','LeftUpperLeg','RightUpperLeg','Neck'].map(name=>joints.find(b=>b.name===name));assert.ok(selected.every(Boolean))
 const canonical=createCanonicalPose(root,rig,model,selected,joints,rig.scale.x);assert.ok(canonical)
 const retarget=createMotionRetarget(joints),box=new T.Box3();let count=0,minY=Infinity,fail=[];const floor=()=>{root.updateMatrixWorld(true);return box.setFromObject(model,true).min.y}
 try{for(const id of Object.keys(motionRoles).filter(id=>!id.startsWith('FRK'))){
  const g=id.startsWith('G')?Number(id.slice(1))-1:-1
  for(const levels of (g>=0?[[0,0,0,0,0]]:[[0,0,0,0,0],[12,4,8,12,4]])){
   let hashes=[]
   for(const phase of [0,.25,.5,.75,1]){
    const lv=[...levels];if(g>=0)lv[g]=Math.round(phase*12)
    retarget.restore();canonical.prepare(lv);retarget.captureBase()
    const source=id==='S04'?'K05':motionRoles[id].method==='procedural'?undefined:id
    if(source){const pose=sampleMotion(source,id==='S04'?1:phase);retarget.apply(pose,1);if(floor()<-.009){let lo=0,hi=1;for(let i=0;i<7;i++){const m=(lo+hi)/2;retarget.apply(pose,m);if(floor()>=-.009)lo=m;else hi=m}retarget.apply(pose,lo)}}
    const y=floor();minY=Math.min(minY,y);const q=joints.flatMap(b=>[...b.quaternion.toArray(),...b.position.toArray(),...b.scale.toArray()]);if(y<-.01||!q.every(Number.isFinite)||!box.max.toArray().every(Number.isFinite))fail.push({id,phase,levels:lv,reason:'floor or invalid transform',minY:y});hashes.push(q.map(x=>x.toFixed(4)).join(','));count++
   }
   if(id==='S02'||id==='S04'){if(new Set(hashes).size!==1)fail.push({id,levels,reason:'hold changed'})}else if(new Set(hashes).size===1)fail.push({id,levels,reason:'frozen pose'})
  }
 }assert.equal(count,Object.keys(motionRoles).filter(id=>!id.startsWith('FRK')).length*10-25)}finally{costume.dispose?.();asset.dispose()}
 const summary={preset,count,minY,failures:fail.length,examples:fail.slice(0,20),productAdmission:'UNQUALIFIED',method:'test-only direct trusted canonical adapter on actual static GLB geometry, no texture/render proof'};rows.push(summary);console.log(JSON.stringify(summary))
}
writeFileSync(skin?'skin-adapter-stress.json':'template-adapter-stress.json',JSON.stringify(rows,null,2)+'\n');if(rows.some(r=>r.failures))process.exitCode=1
