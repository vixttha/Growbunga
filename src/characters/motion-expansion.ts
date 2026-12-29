import {Quaternion} from 'three'
import {sampleMotion,type MotionSelection,type MotionPose} from './motion-foundation.ts'
export function selectLink(previous:number,next:number):string|undefined{
 if(!Number.isInteger(previous)||!Number.isInteger(next)||previous<0||previous>4||next<0||next>4||previous===next)return
 if(previous===4)return 'T10'
 if(next===4)return 'T09'
 if(previous<2&&next<2)return previous===0?'T01':'T02'
 if(previous<2)return next===2?'T03':'T04'
 if(next<2)return next===0?'T05':'T06'
 return previous===2?'T07':'T08'
}
/** Cosmetic accents never replace a primary track or own its active limb,
 * ancestors or descendants. At most one overlay; terminal/hit states suppress it. */
function reservedBones(id:string,base:MotionPose){
 const reserved=new Set(Object.keys(base))
 if(/^A0[1-7]$/.test(id)){
  for(const n of ['Hips','Spine','Chest'])reserved.add(n)
  const side=['A01','A03','A06'].includes(id)?'Left':'Right'
  if(id==='A05'){reserved.add('Neck');reserved.add('Head')}
  else for(const suffix of ['A01','A02'].includes(id)?['Shoulder','UpperArm','Forearm','Hand']:['UpperLeg','LowerLeg','Foot','Toe'])reserved.add(side+suffix)
 }
 return reserved
}
function composeTarget(selection:MotionSelection):MotionPose{
 const source=selection.id==='S04'?selection.holdSource:selection.id
 if(!source)throw new Error('No terminal motion source')
 const base=sampleMotion(source,selection.phase)
 const overlay=selection.overlay
 if(!overlay)return base
 const directional=/^H(?:08|09|10|11)$/.test(overlay.id)&&/^H0[1-7]$/.test(selection.id)
 const milestone=(overlay.id==='S10'||/^U0[1-4]$/.test(overlay.id))&&selection.id==='M01'
 if(!directional&&!milestone&&(!/^([TBC])\d\d$/.test(overlay.id)||selection.id.startsWith('K')||selection.id.startsWith('H')||selection.id==='S04'||selection.id==='S03'||selection.id==='FRK03'||selection.id==='FRK04'||/^FRK1[3-6]$/.test(selection.id)))return base
 const reserved=reservedBones(selection.id,base)
 const extra=sampleMotion(overlay.id,overlay.phase),out={...base}
 for(const [n,q] of Object.entries(extra))if(!reserved.has(n))out[n]=q
 return out
}


// Fixed-step handoff from the preceding composed pose, including interrupted
// overlays. Blend only visual joint deltas, never simulation or hit authority.
export function composeMotion(selection:MotionSelection):MotionPose{
 const target=composeTarget(selection),fade=selection.blend
 if(!fade||fade.weight>=1)return target
 const w=Math.max(0,Math.min(1,fade.weight))
 const impact=/^A0[1-7]$/.test(selection.id)&&selection.phase>=.5
 const preserve=impact?reservedBones(selection.id,sampleMotion(selection.id,selection.phase)):undefined
 if(w===0&&!preserve)return fade.from
 const out:Record<string,readonly [number,number,number,number]>={}
 const a=new Quaternion(),b=new Quaternion()
 for(const n of new Set([...Object.keys(fade.from),...Object.keys(target)])){
  if(preserve?.has(n)){if(Object.hasOwn(target,n))out[n]=target[n];continue}
  a.fromArray(fade.from[n]??[0,0,0,1]);b.fromArray(target[n]??[0,0,0,1])
  a.slerp(b,w).normalize();out[n]=[a.x,a.y,a.z,a.w]
 }
 return out
}
