import test from 'node:test'
import assert from 'node:assert/strict'
import {Bone,Group,Quaternion,Vector3} from 'three'
import {sampleMotion} from '../src/characters/motion-foundation.ts'
const path='../src/characters/motion-retarget.ts'
test('rest-axis mapping yields equivalent actor-relative motion across unequal local rest axes',async()=>{
 const {createMotionRetarget}=await import(path)
 for(const angle of [0,.7,-1.2,Math.PI]){
  const root=new Group(),joint=new Bone();joint.name='LeftForearm';joint.quaternion.setFromAxisAngle(new Vector3(0,0,1),angle);root.add(joint);root.updateMatrixWorld(true)
  const base=joint.getWorldQuaternion(new Quaternion());const retarget=createMotionRetarget([joint]);const pose=sampleMotion('A01',.5)
  retarget.apply(pose,1);root.updateMatrixWorld(true)
  const actual=joint.getWorldQuaternion(new Quaternion()).multiply(base.clone().invert());const expected=new Quaternion(...pose.LeftForearm)
  assert.ok(actual.angleTo(expected)<1e-6)
  retarget.restore();assert.ok(joint.quaternion.angleTo(base)<1e-6)
 }
})
test('bounded blend is repeatable, no drift, and never changes positions or scale',async()=>{
 const {createMotionRetarget}=await import(path);const bone=new Bone();bone.name='RightUpperArm';bone.position.set(1,2,3);bone.scale.setScalar(2);bone.updateMatrixWorld(true)
 const retarget=createMotionRetarget([bone]);const pose=sampleMotion('A02',.5)
 const target=new Quaternion(...pose.RightUpperArm)
 retarget.apply(pose,.5);const first=bone.quaternion.clone();assert.ok(Math.abs(first.angleTo(new Quaternion())-target.angleTo(new Quaternion())/2)<1e-6)
 retarget.apply(pose,.5);assert.ok(first.angleTo(bone.quaternion)<1e-6);assert.deepEqual(bone.position.toArray(),[1,2,3]);assert.deepEqual(bone.scale.toArray(),[2,2,2]);retarget.restore();assert.ok(bone.quaternion.angleTo(new Quaternion())<1e-6)
})
