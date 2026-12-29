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
export function composeMotion(selection:MotionSelection):MotionPose{
 const source=selection.id==='S04'?selection.holdSource:selection.id
 if(!source)throw new Error('No terminal motion source')
 const base=sampleMotion(source,selection.phase)
 const overlay=selection.overlay
 if(!overlay||!/^([TBC])\d\d$/.test(overlay.id)||selection.id.startsWith('K')||selection.id.startsWith('H')||selection.id==='S04'||selection.id==='S03')return base
 const reserved=new Set(Object.keys(base))
 if(/^A0[1-7]$/.test(selection.id)){
  for(const n of ['Hips','Spine','Chest'])reserved.add(n)
  const side=['A01','A03','A06'].includes(selection.id)?'Left':'Right'
  if(selection.id==='A05'){reserved.add('Neck');reserved.add('Head')}
  else for(const suffix of ['A01','A02'].includes(selection.id)?['Shoulder','UpperArm','Forearm','Hand']:['UpperLeg','LowerLeg','Foot','Toe'])reserved.add(side+suffix)
 }
 const extra=sampleMotion(overlay.id,overlay.phase),out={...base}
 for(const [n,q] of Object.entries(extra))if(!reserved.has(n))out[n]=q
 return out
}
