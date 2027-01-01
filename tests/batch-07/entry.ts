import * as T from 'three'
import {decodeFighter,guessJoints} from '../../src/characters/import.ts'
import {Fighter,moveStats} from '../../src/game/arena.ts'
import {motionRoles,type MotionSelection} from '../../src/characters/motion-foundation.ts'
import {createCanonicalPose} from '../../src/characters/canonical-pose.ts'
import {createMotionRetarget} from '../../src/characters/motion-retarget.ts'
import {composeMotion} from '../../src/characters/motion-expansion.ts'
declare global {interface Window {parallelWitness:(raw:number[],templateOnly:boolean,ids:string[],actualAction?:boolean)=>Promise<unknown>}}
window.parallelWitness=async(raw,templateOnly,ids,actualAction)=>{
 const asset=await decodeFighter(Uint8Array.from(raw).buffer),costume=asset.create(guessJoints(asset.names))
 const rows=[];const f=new Fighter(0,0,0,0);f.facing=0
 const bones:T.Bone[]=[];costume.root.traverse(o=>{if(o instanceof T.Bone)bones.push(o)})
 const bound=new T.Box3(),renderer=new T.WebGLRenderer({antialias:false,preserveDrawingBuffer:true}),scene=new T.Scene(),camera=new T.PerspectiveCamera(35,1,.01,40)
 const sheets:Record<string,string>={}
 const fixed=new T.OrthographicCamera(-2,2,2,-2,.01,60)
 const meshes:{o:T.SkinnedMesh;edges:[number,number][]}[]=[]
 if(!templateOnly)costume.root.traverse(o=>{
  if(!(o instanceof T.SkinnedMesh))return
  const ix=o.geometry.index;if(!ix)return
  const edges=new Map<string,[number,number]>()
  for(let n=0;n<ix.count;n+=3){const tri=[ix.getX(n),ix.getX(n+1),ix.getX(n+2)];for(let k=0;k<3;k++){let a=tri[k],b=tri[(k+1)%3];if(a>b)[a,b]=[b,a];edges.set(a+','+b,[a,b])}}
  meshes.push({o,edges:[...edges.values()]})
 })
 const v=new T.Vector3()
 const vertices=(o:T.SkinnedMesh)=>{const p=new Float64Array(o.geometry.getAttribute('position').count*3);for(let i=0;i<p.length/3;i++)o.getVertexPosition(i,v).applyMatrix4(o.matrixWorld).toArray(p,i*3);return p}
 const edge=(p:Float64Array,a:number,b:number)=>Math.hypot(p[a*3]-p[b*3],p[a*3+1]-p[b*3+1],p[a*3+2]-p[b*3+2])
 const refCache=new Map<string,{o:T.SkinnedMesh;edges:number[][]}[]>()
 renderer.setSize(256,256);renderer.setPixelRatio(1);scene.add(costume.root,new T.HemisphereLight(0xffffff,0x777777,2.5));scene.background=new T.Color(0x172135);camera.position.set(2.2,1.7,4.6);camera.lookAt(0,.9,0)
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
    retarget.restore();canonical.prepare(fighter.levels)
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
  if(!ids.length||new Set(ids).size!==ids.length||ids.some(id=>!motionRoles[id]||(templateOnly&&id.startsWith('FRK'))))throw Error('Invalid shard role list')
  for(const id of ids){
   const growth=id.startsWith('G')?Number(id.slice(1))-1:-1
   const cases=[[0,0,0,0,0],[12,4,8,12,4]]
   const sheet=templateOnly?undefined:document.createElement('canvas')
   if(sheet){sheet.width=5*192;sheet.height=cases.length*4*208+26}
   const sheetCtx=sheet?.getContext('2d')
   if(sheetCtx&&sheet){sheetCtx.fillStyle='#172135';sheetCtx.fillRect(0,0,sheet.width,sheet.height);sheetCtx.font='14px sans-serif';sheetCtx.fillStyle='white';sheetCtx.fillText(id+(actualAction?' | active attack / defeat state':' | actual runtime pose')+' | four fixed views',8,18)}
   for(const [caseIndex,levels] of cases.entries()){
    let refs=refCache.get(levels.join(','))
    if(!templateOnly&&growth<0&&!refs){f.death=null;f.attacks=[];f.levels=[...levels];pose(f,{id:'M01',phase:0});costume.root.updateMatrixWorld(true);refs=meshes.map(({o,edges})=>{const p=vertices(o);return{o,edges:edges.map(([a,b])=>[a,b,edge(p,a,b)]).filter(e=>e[2]>1e-5)}});refCache.set(levels.join(','),refs)}

    for(const phase of [0,.25,.5,.75,1]){
     f.levels=[...levels];if(growth>=0)f.levels[growth]=Math.min(12,f.levels[growth]+1)
     f.death=null;f.attacks=[]
     if(actualAction){
      if(/^K0[1-7]$/.test(id)||id==='S04'){
       const part=id==='S04'?4:id==='K02'?1:id==='K03'||id==='K06'?2:id==='K04'||id==='K07'?3:4,stomp=id==='K06'||id==='K07'
       f.death={part,stomp,age:(id==='S04'?1:phase)*.6,duration:.6,angle:0,startX:0,startZ:0}
      }else if(/^A0[34567]$/.test(id)){
       const part=id==='A06'?2:id==='A07'?3:Number(id.slice(1))-1
       if(part<4)f.levels[part]=id==='A06'||id==='A07'?Math.max(4,f.levels[part]):Math.min(3,f.levels[part])
       const stat=moveStats(part,f.levels[part],false)
       f.attacks=[{...stat,id:1,part,angle:0,elapsed:phase>=.5?stat.windup+(phase-.5)*2*.38:phase*2*stat.windup,landed:phase>=.5}]
      }
     }
     const before=JSON.stringify(f),started=performance.now();pose(f,{id,phase:id==='S04'?1:phase,holdSource:id==='S04'?'K05':undefined});costume.root.updateMatrixWorld(true)
     if(before!==JSON.stringify(f))throw new Error('Motion mutated simulation')
     const poseMs=performance.now()-started
     const b=bound.setFromObject(costume.root,true),center=b.getCenter(new T.Vector3()),size=b.getSize(new T.Vector3()),range=Math.max(size.x,size.y,size.z)*2.8
     camera.position.copy(center).add(new T.Vector3(range*.42,range*.17,range));camera.lookAt(center);camera.updateMatrixWorld(true)
     renderer.render(scene,camera)
     const pixels=new Uint8Array(256*256*4);renderer.getContext().readPixels(0,0,256,256,renderer.getContext().RGBA,renderer.getContext().UNSIGNED_BYTE,pixels)
     let h=2166136261,count=0;for(let i=0;i<pixels.length;i+=4){if(pixels[i]!==pixels[0]||pixels[i+1]!==pixels[1]||pixels[i+2]!==pixels[2])count++;h=Math.imul(h^pixels[i],16777619);h=Math.imul(h^pixels[i+1],16777619);h=Math.imul(h^pixels[i+2],16777619)}
     let strain:undefined|{maximum:number;stretch:number;p99:number}
     if(refs&&growth<0&&!actualAction){let maximum=0,stretch=0;const values:number[]=[];for(const {o,edges} of refs){const p=vertices(o);for(const [a,b,d] of edges){const r=edge(p,a,b)/d;maximum=Math.max(maximum,r);if(r>2)stretch++;values.push(r)}}values.sort((a,b)=>a-b);strain={maximum,stretch,p99:values[Math.floor(values.length*.99)]??0}}
     rows.push({id,phase,levels:[...f.levels],min:b.min.toArray(),max:b.max.toArray(),quats:bones.map(b=>b.quaternion.toArray()),poseMs,pixelHash:h>>>0,foreground:count,strain})
     if(sheetCtx&&sheet){
      const grown=caseIndex>0||growth>=0,span=grown?7.2:3.8,cy=grown?1.7:1.0
      fixed.left=-span/2;fixed.right=span/2;fixed.top=span/2;fixed.bottom=-span/2;fixed.updateProjectionMatrix()
      for(const [vi,view] of [[0,[0,0,1]],[1,[1,0,0]],[2,[0,0,-1]],[3,[.707,0,.707]]] as const){
       const cx=actualAction&&f.death?costume.root.position.x:0,cz=actualAction&&f.death?costume.root.position.z:0;fixed.position.set(cx+view[0]*9,cy+.25,cz+view[2]*9);fixed.lookAt(cx,cy,cz);fixed.updateMatrixWorld(true);renderer.render(scene,fixed)
       const x=Math.round(phase*4)*192,y=26+(caseIndex*4+vi)*208
       sheetCtx.drawImage(renderer.domElement,x,y,192,192);sheetCtx.fillText((grown?'growth':'neutral')+' '+['front','side','back','3/4'][vi]+' '+phase.toFixed(2),x+3,y+204)
      }
     }
    }
   }
   if(sheet)sheets[id]=sheet.toDataURL('image/png')
  }
 }finally{costume.dispose?.();asset.dispose();renderer.dispose()}
 return {rows,sheets}
}
declare global {interface Window {batch07Actual:(raw:number[],witness:{role:string;samples:{f:Fighter;s:MotionSelection}[]})=>Promise<unknown>}}
window.batch07Actual=async(raw,witness)=>{
 const asset=await decodeFighter(Uint8Array.from(raw).buffer),model=asset.create(guessJoints(asset.names))
 if(!model.poseMotion||!witness.samples.length||witness.samples.length>3)throw Error('Invalid actual state witness')
 const renderer=new T.WebGLRenderer({antialias:false,preserveDrawingBuffer:true}),scene=new T.Scene(),camera=new T.OrthographicCamera(-2,2,2,-2,.01,60)
 renderer.setSize(256,256);renderer.setPixelRatio(1)
 scene.add(model.root,new T.HemisphereLight(0xffffff,0x777777,2.5));scene.background=new T.Color(0x172135)
 const sheet=document.createElement('canvas');sheet.width=4*256;sheet.height=witness.samples.length*2*276+24
 const ctx=sheet.getContext('2d');if(!ctx)throw Error('Missing sheet context')
 ctx.fillStyle='#172135';ctx.fillRect(0,0,sheet.width,sheet.height);ctx.font='14px sans-serif';ctx.fillStyle='white';ctx.fillText(witness.role+' | actual Arena selection | four views',8,17)
 const rows=[]
 try{
  for(const [li,levels] of [[0,0,0,0,0],[12,4,8,12,4]].entries())for(const [i,sample] of witness.samples.entries()){
   const f=Object.assign(new Fighter(sample.f.id,0,sample.f.x,sample.f.z,sample.f.hp),structuredClone(sample.f));f.levels=[...levels]
   const s=sample.s;if(s.id!==witness.role&&s.overlay?.id!==witness.role)throw Error('Actual selection mismatch')
   const before=JSON.stringify(f);model.poseMotion(f,s);model.root.updateMatrixWorld(true)
   if(before!==JSON.stringify(f))throw Error('Presentation mutated actual fighter')
   const b=new T.Box3().setFromObject(model.root,true)
   if(![...b.min.toArray(),...b.max.toArray()].every(Number.isFinite)||b.min.y<-.0091)throw Error('Invalid actual skin bounds')
   const center=b.getCenter(new T.Vector3()),size=b.getSize(new T.Vector3()),span=Math.max(size.x,size.y,size.z)*1.35
   camera.left=-span/2;camera.right=span/2;camera.top=span/2;camera.bottom=-span/2;camera.updateProjectionMatrix()
   const y=24+(li*witness.samples.length+i)*276;ctx.fillStyle='white';ctx.fillText(levels.join('/')+' | '+s.id+' / '+(s.overlay?.id??'none')+' | phase '+(s.overlay?.phase??s.phase).toFixed(3),8,y+15)
   const views=[new T.Vector3(0,.12,1),new T.Vector3(1,.12,0),new T.Vector3(0,.12,-1),new T.Vector3(.75,.24,1)],pixelHashes=[]
   for(const [j,d] of views.entries()){
    camera.position.copy(center).add(d.normalize().multiplyScalar(span*3));camera.lookAt(center);camera.updateMatrixWorld(true);renderer.render(scene,camera)
    const pixels=new Uint8Array(256*256*4);renderer.getContext().readPixels(0,0,256,256,renderer.getContext().RGBA,renderer.getContext().UNSIGNED_BYTE,pixels)
    let hash=2166136261,count=0
    for(let k=0;k<pixels.length;k+=4){if(pixels[k]!==pixels[0]||pixels[k+1]!==pixels[1]||pixels[k+2]!==pixels[2])count++;hash=Math.imul(hash^pixels[k],16777619);hash=Math.imul(hash^pixels[k+1],16777619);hash=Math.imul(hash^pixels[k+2],16777619)}
    if(count<100)throw Error('Blank actual render')
    pixelHashes.push(hash>>>0);ctx.drawImage(renderer.domElement,j*256,y+20)
   }
   rows.push({role:witness.role,primary:s.id,overlay:s.overlay??null,phase:s.phase,levels,min:b.min.toArray(),max:b.max.toArray(),pixelHashes})
  }
  return {rows,sheet:sheet.toDataURL('image/png')}
 }finally{model.dispose();asset.dispose();renderer.dispose();renderer.forceContextLoss()}
}
