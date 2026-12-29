import * as T from 'three'
import {decodeFighter,guessJoints} from '../src/characters/import.ts'
import {Fighter} from '../src/game/arena.ts'
import {motionRoles} from '../src/characters/motion-foundation.ts'
declare global {interface Window {motionWitness:(raw:number[])=>Promise<unknown>}}
window.motionWitness=async raw=>{
 const asset=await decodeFighter(Uint8Array.from(raw).buffer),costume=asset.create(guessJoints(asset.names))
 const rows=[];const f=new Fighter(0,0,0,0);f.facing=0
 const bones:T.Bone[]=[];costume.root.traverse(o=>{if(o instanceof T.Bone)bones.push(o)})
 const bound=new T.Box3(),renderer=new T.WebGLRenderer({antialias:false,preserveDrawingBuffer:true}),scene=new T.Scene(),camera=new T.PerspectiveCamera(35,1,.01,40)
 renderer.setSize(192,192);renderer.setPixelRatio(1);scene.add(costume.root,new T.HemisphereLight(0xffffff,0x777777,2.5));scene.background=new T.Color(0x172135);camera.position.set(2.2,1.7,4.6);camera.lookAt(0,.9,0)
 try{
  if(!costume.poseMotion)throw new Error('Canonical runtime motion adapter absent')
  for(const id of Object.keys(motionRoles).filter(id=>costume.motionProfile==='frank'||!id.startsWith('FRK'))){
   const growth=id.startsWith('G')?Number(id.slice(1))-1:-1
   const cases=growth>=0?[[0,0,0,0,0]]:[[0,0,0,0,0],[12,4,8,12,4]]
   for(const levels of cases){
    for(const phase of [0,.25,.5,.75,1]){
     f.levels=[...levels];if(growth>=0)f.levels[growth]=Math.round(phase*12)
     const before=JSON.stringify(f),started=performance.now();costume.poseMotion(f,{id,phase:id==='S04'?1:phase,holdSource:id==='S04'?'K05':undefined});costume.root.updateMatrixWorld(true)
     if(before!==JSON.stringify(f))throw new Error('Motion mutated simulation')
     const poseMs=performance.now()-started
     const b=bound.setFromObject(costume.root,true),center=b.getCenter(new T.Vector3()),size=b.getSize(new T.Vector3()),range=Math.max(size.x,size.y,size.z)*2.8
     camera.position.copy(center).add(new T.Vector3(range*.42,range*.17,range));camera.lookAt(center);camera.updateMatrixWorld(true)
     renderer.render(scene,camera)
     const pixels=new Uint8Array(192*192*4);renderer.getContext().readPixels(0,0,192,192,renderer.getContext().RGBA,renderer.getContext().UNSIGNED_BYTE,pixels)
     let h=2166136261,count=0;for(let i=0;i<pixels.length;i+=4){if(pixels[i]!==pixels[0]||pixels[i+1]!==pixels[1]||pixels[i+2]!==pixels[2])count++;h=Math.imul(h^pixels[i],16777619);h=Math.imul(h^pixels[i+1],16777619);h=Math.imul(h^pixels[i+2],16777619)}
     rows.push({id,phase,levels:[...f.levels],min:b.min.toArray(),max:b.max.toArray(),quats:bones.map(b=>b.quaternion.toArray()),poseMs,pixelHash:h>>>0,foreground:count})
    }
   }
  }
 }finally{costume.dispose?.();asset.dispose();renderer.dispose()}
 return rows
}
