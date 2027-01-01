import * as T from 'three'
import {decodeFighter,guessJoints} from '../src/characters/import.ts'
import {Fighter} from '../src/game/arena.ts'
import {motionRoles,growthPart,type MotionSelection} from '../src/characters/motion-foundation.ts'
import {createCanonicalPose} from '../src/characters/canonical-pose.ts'
import {createMotionRetarget} from '../src/characters/motion-retarget.ts'
import {composeMotion} from '../src/characters/motion-expansion.ts'
declare global {interface Window {motionWitness:(raw:number[],templateOnly?:boolean)=>Promise<unknown>}}
window.motionWitness=async(raw,templateOnly=false)=>{
 const asset=await decodeFighter(Uint8Array.from(raw).buffer),costume=asset.create(guessJoints(asset.names))
 const rows=[];const f=new Fighter(0,0,0,0);f.facing=0
 const bones:T.Bone[]=[];costume.root.traverse(o=>{if(o instanceof T.Bone)bones.push(o)})
 const bound=new T.Box3(),renderer=new T.WebGLRenderer({antialias:false,preserveDrawingBuffer:true}),scene=new T.Scene(),camera=new T.PerspectiveCamera(35,1,.01,40)
 const sheet=templateOnly?document.createElement('canvas'):undefined;let sheetIndex=0
 if(sheet){sheet.width=8*112;sheet.height=15*118}
 const sheetCtx=sheet?.getContext('2d')
 if(sheetCtx&&sheet){sheetCtx.fillStyle='#eff2f5';sheetCtx.fillRect(0,0,sheet.width,sheet.height);sheetCtx.font='12px sans-serif';sheetCtx.fillStyle='#182135'}
 renderer.setSize(192,192);renderer.setPixelRatio(1);scene.add(costume.root,new T.HemisphereLight(0xffffff,0x777777,2.5));scene.background=new T.Color(0x172135);camera.position.set(2.2,1.7,4.6);camera.lookAt(0,.9,0)
 try{
  let pose=costume.poseMotion
  if(templateOnly){
   if(pose||costume.motionProfile)throw Error('Template unexpectedly received production motion authority')
   costume.pose(f,0);costume.root.updateMatrixWorld(true)
   const rig=costume.root.children[0] as T.Group,model=rig.children[0]
   const selected=['LeftUpperArm','RightUpperArm','LeftUpperLeg','RightUpperLeg','Neck'].map(n=>bones.find(b=>b.name===n)!)
   const canonical=createCanonicalPose(costume.root,rig,model,selected,bones,rig.scale.x),retarget=createMotionRetarget(bones)
   if(!canonical||!retarget)throw Error('Template test adapter absent')
   pose=(fighter:Fighter,motion:MotionSelection)=>{
    retarget.restore()
    const part=growthPart(motion.id)
    if(part>=0&&fighter.levels[part]>0)canonical.prepareGrowth(fighter.levels,part,fighter.levels[part]-1,fighter.levels[part],motion.phase)
    else canonical.prepare(fighter.levels)
    const role=motionRoles[motion.id]
    if(role.method==='procedural'&&!motion.holdSource)return
    retarget.captureBase();const sampled=composeMotion(motion);retarget.apply(sampled,1)
    if(canonical.minimumGroundY()<-.009){let lo=0,hi=1;for(let i=0;i<7;i++){const m=(lo+hi)/2;retarget.apply(sampled,m);if(canonical.minimumGroundY()>=-.009)lo=m;else hi=m}retarget.apply(sampled,lo)}
    if(motion.id==='M03')canonical.walkForward(motion.phase,1,fighter.levels)
    if(motion.id==='M04')canonical.walkBackward(motion.phase,1,fighter.levels)
    if(motion.id==='M05')canonical.walkStrafeLeft(motion.phase,1,fighter.levels)
    if(motion.id==='M06')canonical.walkStrafeRight(motion.phase,1,fighter.levels)
    if(motion.id==='M10')canonical.walkDiagonalForwardLeft(motion.phase,1,fighter.levels)
    if(motion.id==='M11')canonical.walkDiagonalForwardRight(motion.phase,1,fighter.levels)
    if(motion.id==='M12')canonical.walkDiagonalBackwardLeft(motion.phase,1,fighter.levels)
    if(motion.id==='M18')canonical.walkForwardToLeft(motion.phase,1,fighter.levels)
    if(motion.id==='M19')canonical.walkForwardToRight(motion.phase,1,fighter.levels)
    if(motion.id==='M20')canonical.walkBackwardToLeft(motion.phase,1,fighter.levels)
    if(motion.id==='M21')canonical.walkBackwardToRight(motion.phase,1,fighter.levels)
    if(motion.id==='M07')canonical.walkStationaryLeft(motion.phase,1,fighter.levels)
    if(motion.id==='M08')canonical.walkStationaryRight(motion.phase,1,fighter.levels)
    if(motion.id==='E15')canonical.toeTap(motion.phase,1,fighter.levels)
    if(motion.id==='E23')canonical.marchInPlace(motion.phase,1,fighter.levels)
    if(motion.id==='E27')canonical.balanceHold(motion.phase,1,fighter.levels)
    if(motion.id==='E32')canonical.paradeSteps(motion.phase,1,fighter.levels)
    if(motion.id==='M09')canonical.walkStop(motion.phase,1,fighter.levels)
    if(motion.id==='M02')canonical.walkStart(motion.phase,1,fighter.levels)
    if(motion.id==='M13')canonical.walkDiagonalBackwardRight(motion.phase,1,fighter.levels)
    if(motion.id==='E08')canonical.clap(motion.phase,1,fighter.levels,()=>{const peak=composeMotion({id:'E08',phase:.35});retarget.apply(peak,1);if(canonical.minimumGroundY()<-.009){let lo=0,hi=1;for(let i=0;i<7;i++){const m=(lo+hi)/2;retarget.apply(peak,m);if(canonical.minimumGroundY()>=-.009)lo=m;else hi=m}retarget.apply(peak,lo)}})
    if(motion.id==='E29')canonical.applause(motion.phase,1,fighter.levels,()=>{const peak=composeMotion({id:'E08',phase:.35});retarget.apply(peak,1);if(canonical.minimumGroundY()<-.009){let lo=0,hi=1;for(let i=0;i<7;i++){const m=(lo+hi)/2;retarget.apply(peak,m);if(canonical.minimumGroundY()>=-.009)lo=m;else hi=m}retarget.apply(peak,lo)}})
   }
  }
  if(!pose)throw new Error('Canonical runtime motion adapter absent')
  for(const id of Object.keys(motionRoles).filter(id=>costume.motionProfile==='frank'||!id.startsWith('FRK'))){
   const growth=id.startsWith('G')?Number(id.slice(1))-1:-1
   const cases=growth>=0?[[0,0,0,0,0]]:[[0,0,0,0,0],[12,4,8,12,4]]
   for(const levels of cases){
    for(const phase of [0,.25,.5,.75,1]){
     f.levels=[...levels];if(growth>=0)f.levels[growth]=Math.round(phase*12)
     const before=JSON.stringify(f),started=performance.now();pose(f,{id,phase:id==='S04'?1:phase,holdSource:id==='S04'?'K05':undefined});costume.root.updateMatrixWorld(true)
     if(before!==JSON.stringify(f))throw new Error('Motion mutated simulation')
     const poseMs=performance.now()-started
     const b=bound.setFromObject(costume.root,true),center=b.getCenter(new T.Vector3()),size=b.getSize(new T.Vector3()),range=Math.max(size.x,size.y,size.z)*2.8
     camera.position.copy(center).add(new T.Vector3(range*.42,range*.17,range));camera.lookAt(center);camera.updateMatrixWorld(true)
     renderer.render(scene,camera)
     const pixels=new Uint8Array(192*192*4);renderer.getContext().readPixels(0,0,192,192,renderer.getContext().RGBA,renderer.getContext().UNSIGNED_BYTE,pixels)
     let h=2166136261,count=0;for(let i=0;i<pixels.length;i+=4){if(pixels[i]!==pixels[0]||pixels[i+1]!==pixels[1]||pixels[i+2]!==pixels[2])count++;h=Math.imul(h^pixels[i],16777619);h=Math.imul(h^pixels[i+1],16777619);h=Math.imul(h^pixels[i+2],16777619)}
     if(sheetCtx&&phase===.5&&levels.every(n=>n===0)){const x=(sheetIndex%8)*112,y=Math.floor(sheetIndex/8)*118;sheetCtx.drawImage(renderer.domElement,x+5,y+3,102,102);sheetCtx.fillText(id,x+5,y+115);sheetIndex++}
     rows.push({id,phase,levels:[...f.levels],min:b.min.toArray(),max:b.max.toArray(),quats:bones.map(b=>b.quaternion.toArray()),poseMs,pixelHash:h>>>0,foreground:count})
    }
   }
  }
 }finally{costume.dispose?.();asset.dispose();renderer.dispose()}
 if(templateOnly){if(!sheet||sheetIndex!==120)throw Error('Incomplete 120-role visual contact sheet');return {rows,contactSheet:sheet.toDataURL('image/png')}}
 return rows
}
