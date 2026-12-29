import * as T from 'three'
import {decodeFighter,guessJoints} from '../src/characters/import.ts'
import {Fighter} from '../src/game/arena.ts'
import {motionRoles,type MotionSelection} from '../src/characters/motion-foundation.ts'
import {createCanonicalPose} from '../src/characters/canonical-pose.ts'
import {createMotionRetarget} from '../src/characters/motion-retarget.ts'
import {composeMotion} from '../src/characters/motion-expansion.ts'

declare global {
  interface Window {
    __writeAuditFrame:(name:string,dataUrl:string)=>Promise<void>
    motionAuditRender:(raw:number[],roles:readonly {sequence:string;id:string;framePhases:number[]}[])=>Promise<unknown>
  }
}

/**
 * Renders the exact production Frank GLB through the same canonical runtime
 * pose/retarget path used by the existing motion witness. All PNG writes are
 * delegated to the Node runner and land in RUNNER_TEMP, never the checkout.
 */
window.motionAuditRender=async(raw,manifestRoles)=>{
  const asset=await decodeFighter(Uint8Array.from(raw).buffer)
  if(costume.motionProfile!=='frank')throw new Error('Audit asset is not the qualified Frank motion profile')
  const costume=asset.create(guessJoints(asset.names))
  const f=new Fighter(0,0,0,0);f.facing=0
  const bones:T.Bone[]=[]
  costume.root.traverse(o=>{if(o instanceof T.Bone)bones.push(o)})
  const bounds=new T.Box3()
  const renderer=new T.WebGLRenderer({antialias:false,preserveDrawingBuffer:true,alpha:false})
  const scene=new T.Scene()
  const camera=new T.PerspectiveCamera(35,1,.01,60)
  renderer.setSize(224,224);renderer.setPixelRatio(1)
  scene.add(costume.root,new T.HemisphereLight(0xffffff,0x777777,2.5))
  scene.add(new T.AmbientLight(0xffffff,.35))
  scene.background=new T.Color(0x172135)
  camera.position.set(2.2,1.7,4.6);camera.lookAt(0,.9,0)
  const sheet=document.createElement('canvas')
  sheet.width=10*120;sheet.height=15*142
  const sheetCtx=sheet.getContext('2d')
  if(!sheetCtx)throw new Error('Cannot create audit contact sheet')
  sheetCtx.fillStyle='#eef1f5';sheetCtx.fillRect(0,0,sheet.width,sheet.height)
  sheetCtx.font='12px sans-serif';sheetCtx.fillStyle='#182135'
  const rows=[]
  let sheetIndex=0
  const poseAdapter=costume.poseMotion
  if(!poseAdapter)throw new Error('Production Frank motion adapter is absent')
  const capture=async(name:string,view:'front'|'side'|'threequarter',center:T.Vector3,range:number)=>{
    const direction={
      front:new T.Vector3(.42,.17,1),
      side:new T.Vector3(1,.17,.42),
      threequarter:new T.Vector3(.72,.22,.72)
    }[view]
    camera.position.copy(center).addScaledVector(direction.normalize(),range)
    camera.lookAt(center);camera.updateMatrixWorld(true)
    renderer.render(scene,camera)
    const gl=renderer.getContext()
    const pixels=new Uint8Array(224*224*4)
    gl.readPixels(0,0,224,224,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
    let hash=2166136261,count=0
    const bg=[pixels[0],pixels[1],pixels[2]]
    for(let i=0;i<pixels.length;i+=4){
      if(pixels[i]!==bg[0]||pixels[i+1]!==bg[1]||pixels[i+2]!==bg[2])count++
      hash=Math.imul(hash^pixels[i],16777619)
      hash=Math.imul(hash^pixels[i+1],16777619)
      hash=Math.imul(hash^pixels[i+2],16777619)
    }
    await window.__writeAuditFrame(name,renderer.domElement.toDataURL('image/png'))
    return {pixelHash:hash>>>0,foreground:count}
  }
  try{
    for(const entry of manifestRoles){
      const {id,sequence,framePhases}=entry
      const role=motionRoles[id]
      if(!role)throw new Error('Manifest role missing from runtime: '+id)
      const growthIndex=id.startsWith('G')?Number(id.slice(1))-1:-1
      const cases=growthIndex>=0?[[0,0,0,0,0]]:[[0,0,0,0,0],[12,4,8,12,4]]
      for(let caseIndex=0;caseIndex<cases.length;caseIndex++){
        const levels=[...cases[caseIndex]]
        const caseName=caseIndex===0?'neutral':'mixed-growth'
        for(const phase of framePhases){
          f.levels=[...levels]
          if(growthIndex>=0)f.levels[growthIndex]=Math.round(phase*12)
          const before=JSON.stringify(f),started=performance.now()
          const motion:MotionSelection={id,phase:id==='S04'?1:phase,holdSource:id==='S04'?'K05':undefined}
          poseAdapter(f,motion)
          costume.root.updateMatrixWorld(true)
          if(before!==JSON.stringify(f))throw new Error('Motion mutated simulation state: '+id)
          const poseMs=performance.now()-started
          const box=bounds.setFromObject(costume.root,true)
          const center=box.getCenter(new T.Vector3())
          const size=box.getSize(new T.Vector3())
          const range=Math.max(size.x,size.y,size.z)*2.8
          const phaseLabel=phase.toFixed(2).replace('.','p')
          const prefix=sequence+'-'+id+'/'+caseName+'-p'+phaseLabel
          const front=await capture('frames/'+prefix+'-front.png','front',center,range)
          rows.push({
            sequence,id,caseName,phase,levels:[...f.levels],
            min:box.min.toArray(),max:box.max.toArray(),
            quats:bones.map(b=>b.quaternion.toArray()),
            poseMs,...front
          })
          if(caseIndex===0&&phase===.5){
            const x=(sheetIndex%10)*120,y=Math.floor(sheetIndex/10)*142
            sheetCtx.drawImage(renderer.domElement,x+8,y+4,104,104)
            sheetCtx.fillText(id+' '+role.method,x+7,y+125)
            sheetIndex++
            for(const view of ['side','threequarter'] as const){
              await capture('frames/'+sequence+'-'+id+'/neutral-p0p50-'+view+'.png',view,center,range)
            }
          }
        }
      }
    }
    if(sheetIndex!==150)throw new Error('Incomplete 150-role contact sheet: '+sheetIndex)
    return {rows,contactSheet:sheet.toDataURL('image/png')}
  }finally{
    costume.dispose?.();asset.dispose();renderer.dispose()
  }
}
