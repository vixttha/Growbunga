import {Bone,Quaternion} from 'three'
import type {MotionPose} from './motion-foundation.ts'

/** Actor-space delta rotations are retargeted into the actual rest basis of
 * each bone. No changes to bind transforms, geometry, positions or scales.
 * Capture the current grounded stance before applying the animation layer.
 */
export function createMotionRetarget(joints:readonly Bone[]){
 const items=joints.map(bone=>{const basis=bone.getWorldQuaternion(new Quaternion());return {bone,basis,inverse:basis.clone().invert(),base:bone.quaternion.clone()}})
 const scratch=new Quaternion(),blended=new Quaternion(),identity=new Quaternion()
 const captureBase=()=>{for(const x of items)x.base.copy(x.bone.quaternion)}
 const restore=()=>{for(const x of items)x.bone.quaternion.copy(x.base)}
 function apply(pose:MotionPose,weight:number,regionalWeight?:(name:string)=>number){
  restore()
  if(!Number.isFinite(weight)||weight<=0)return
  const w=Math.min(1,weight)
  for(const x of items){
   const q=Object.hasOwn(pose,x.bone.name)?pose[x.bone.name]:undefined
   if(!q)continue
   scratch.set(q[0],q[1],q[2],q[3]);scratch.premultiply(x.inverse).multiply(x.basis).normalize()
   const jointWeight=w*Math.max(0,Math.min(1,regionalWeight?.(x.bone.name)??1))
   if(jointWeight<1)scratch.copy(blended.slerpQuaternions(identity,scratch,jointWeight))
   x.bone.quaternion.multiply(scratch).normalize()
  }
 }
 return {captureBase,restore,apply}
}
