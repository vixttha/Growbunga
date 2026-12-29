import * as T from 'three'
import {decodeFighter, guessJoints} from '../src/characters/import.ts'
import {Fighter, moveStats} from '../src/game/arena.ts'
declare global { interface Window { probeFrank: (data:number[])=>Promise<unknown> } }
window.probeFrank=async raw=>{
 const asset=await decodeFighter(Uint8Array.from(raw).buffer)
 const mapping=guessJoints(asset.names)
 const c=asset.create(mapping)
 const out:any[]=[]
 const hips=c.root.getObjectByName('Hips') as T.Bone, head=c.root.getObjectByName('Head') as T.Bone
 const roots=['LeftUpperArm','RightUpperArm','LeftUpperLeg','RightUpperLeg','Neck'].map(n=>c.root.getObjectByName(n) as T.Bone)
 const support=['LeftFoot','RightFoot'].map(name=>{
  const entries:{mesh:T.SkinnedMesh;ids:number[]}[]=[]
  c.root.traverse(o=>{
   if(!(o instanceof T.SkinnedMesh))return
   const jointIds=new Set(o.skeleton.bones.map((b,i)=>b.name===name||b.name===name.replace('Foot','Toe')?i:-1).filter(i=>i>=0))
   const idx=o.geometry.getAttribute('skinIndex'),wt=o.geometry.getAttribute('skinWeight')
   const ids:number[]=[]
   for(let i=0;i<idx.count;i++)for(let k=0;k<4;k++)if(jointIds.has(idx.getComponent(i,k))&&wt.getComponent(i,k)>0.5){ids.push(i);break}
   if(ids.length)entries.push({mesh:o,ids})
  });return entries
 })
 const v=new T.Vector3(),q=new T.Quaternion()
 let neutral:T.Quaternion[]=[]
 function feetFloor(){
  return support.map(list=>{
   let floor=Infinity
   for(const {mesh,ids} of list)for(const i of ids){mesh.getVertexPosition(i,v).applyMatrix4(mesh.matrixWorld);floor=Math.min(floor,v.y)}
   return floor
  })
 }

 const mesh=new T.Box3()
 try {
  const cases:number[][]=[]
  for(let p=0;p<5;p++)for(const level of [0,4,8,12]){
   const levels=[0,0,0,0,0];levels[p]=level
   cases.push(levels)
  }
  cases.push([12,12,12,12,12],[12,4,8,12,4],[4,8,12,4,12],[12,0,12,0,0],[0,12,0,12,0],[0,0,4,8,0])
  const sample=(f:Fighter,kind:string,extra?:unknown)=>{
    const before=JSON.stringify(f)
    const start=performance.now();c.pose(f,0);c.root.updateMatrixWorld(true);const poseMs=performance.now()-start
    if(JSON.stringify(f)!==before)throw new Error('Visual pose mutated authoritative fighter state')
    const b=mesh.setFromObject(c.root,true)
    if(kind==='neutral')neutral=roots.map(b=>b.quaternion.clone())
    out.push({kind,levels:[...f.levels],extra,min:b.min.toArray(),max:b.max.toArray(),feet:feetFloor(),hip:hips.getWorldPosition(v).toArray(),head:head.getWorldPosition(v).toArray(),headScale:head.getWorldScale(v).toArray(),poseMs,angle:kind==='attack' ? roots[(extra as {part:number}).part].quaternion.angleTo(neutral[(extra as {part:number}).part]) : null})
  }
  for(const [i,levels] of cases.entries()){
   const f=new Fighter(0,0,0,0)
   f.levels=levels
   sample(f,'neutral',i)
   for(const phase of [0,Math.PI/2,Math.PI,3*Math.PI/2]){
    f.walk=phase;f.moving=true;sample(f,'walk',phase)
   }
   f.moving=false
   for(let part=0;part<5;part++)for(const yaw of [0,Math.PI/4,-Math.PI/4,Math.PI]){
    const stats=moveStats(part,levels[part])
    for(const [elapsed,landed] of [[stats.windup*.5,false],[stats.windup,true],[stats.windup+.115,true]] as const){
     f.attacks=[{...stats,part,angle:f.facing+yaw,elapsed,landed}]
     sample(f,'attack',{part,yaw,elapsed,landed})
    }
   }
  }
  // Actual independent clone and shared owned resources. The initial
  // instance stays alive through each recycle and must retain its pose.
  const initial=asset.assetPool.refCount
  for(let i=0;i<100;i++){
    const another=asset.create(mapping)
    if(asset.assetPool.refCount!==initial+1)throw new Error('Clone lease not acquired')
    const f=new Fighter(0,0,0,0);another.pose(f,0)
    another.dispose?.();another.dispose?.()
    if(asset.assetPool.refCount!==initial||asset.assetPool.disposed)throw new Error('Shared lease/stale disposal')
  }
 }finally{c.dispose?.();asset.dispose()}
 if(!asset.assetPool.disposed)throw new Error('Asset pool did not dispose')
 return {rows:out,lifecycleCycles:100}

}
