import * as T from 'three'
import {decodeFighter,guessJoints} from '../src/characters/import.ts'
import {createCanonicalPose} from '../src/characters/canonical-pose.ts'
import {createMotionRetarget} from '../src/characters/motion-retarget.ts'
import {composeMotion} from '../src/characters/motion-expansion.ts'
import {Fighter,moveStats} from '../src/game/arena.ts'
declare global {interface Window {artistWitness:(raw:number[],saveImages:boolean)=>Promise<unknown>}}
window.artistWitness=async(raw,saveImages)=>{
 const asset=await decodeFighter(Uint8Array.from(raw).buffer),costume=asset.create(guessJoints(asset.names)),f=new Fighter(0,0,0,0);f.facing=0
 const production=!!costume.poseMotion,root=costume.root,rig=root.children[0] as T.Group,model=rig.children[0]
 const joints:T.Bone[]=[];root.traverse(o=>{if(o instanceof T.Bone)joints.push(o)})
 const selected=['LeftUpperArm','RightUpperArm','LeftUpperLeg','RightUpperLeg','Neck'].map(n=>joints.find(b=>b.name===n)!)
 costume.pose(f,0);root.updateMatrixWorld(true)
 const canonical=production?undefined:createCanonicalPose(root,rig,model,selected,joints,rig.scale.x)
 const retarget=production?undefined:createMotionRetarget(joints)
 if(!production&&(!canonical||!retarget))throw Error('No test-only canonical fixture adapter')
 const feet:T.Vector3[]=[new T.Vector3(),new T.Vector3()]
 const ms:{mesh:T.SkinnedMesh;ids:number[][]}[]=[]
 root.traverse(o=>{if(!(o instanceof T.SkinnedMesh))return;const idx=o.geometry.getAttribute('skinIndex'),wt=o.geometry.getAttribute('skinWeight'),ids=[[],[]] as number[][];
  for(let i=0;i<idx.count;i++)for(let j=0;j<2;j++){let sum=0;const s=j?'Right':'Left';for(let k=0;k<4;k++)if([s+'Foot',s+'Toe'].includes(o.skeleton.bones[idx.getComponent(i,k)]?.name))sum+=wt.getComponent(i,k);if(sum>.5)ids[j].push(i)}
  ms.push({mesh:o,ids})
 })
 const footMin=()=>{const y=[Infinity,Infinity];for(const {mesh,ids} of ms)for(let k=0;k<2;k++)for(const i of ids[k]){mesh.getVertexPosition(i,feet[k]).applyMatrix4(mesh.matrixWorld);y[k]=Math.min(y[k],feet[k].y)}return y}
 const box=new T.Box3(),scene=new T.Scene(),renderer=new T.WebGLRenderer({antialias:false,preserveDrawingBuffer:true}),camera=new T.OrthographicCamera(-1.5,1.5,1.5,-1.5,.01,40)
 const rows:unknown[]=[],images:Record<string,string>={}
 renderer.setSize(256,256);renderer.setPixelRatio(1);scene.background=new T.Color(0x172135);scene.add(root,new T.HemisphereLight(0xffffff,0x777777,2.5))
 const light=new T.DirectionalLight(0xffffff,2);light.position.set(3,4,4);scene.add(light)
 try{
  for(const levels of [[0,0,0,0,0],[12,4,8,12,4]]){
   const grown=levels.some(n=>n>0),span=grown?6.6:3.2,cy=grown?1.4:1.0
   camera.left=-span/2;camera.right=span/2;camera.top=span/2;camera.bottom=-span/2;camera.updateProjectionMatrix()
   for(const [id,phase] of [['M01',0],['M02',.25],['M02',.5],['M02',.75],['M09',.25],['M09',.5],['M09',.75],['M18',.25],['M18',.5],['M18',.75],['M19',.25],['M19',.5],['M19',.75],['M20',.25],['M20',.5],['M20',.75],['M21',.25],['M21',.5],['M21',.75],['M03',.25],['M03',.5],['M03',.75],['M04',.25],['M04',.5],['M04',.75],['M05',.25],['M05',.5],['M05',.75],['M06',.25],['M06',.5],['M06',.75],['M07',.25],['M07',.5],['M07',.75],['M08',.25],['M08',.5],['M08',.75],['M10',.25],['M10',.5],['M10',.75],['M11',.25],['M11',.5],['M11',.75],['M12',.25],['M12',.5],['M12',.75],['M13',.25],['M13',.5],['M13',.75],['E08',.35],['E08',.75],['E11',.18],['E11',.36],['E11',.53],['E11',.72],['E15',.20],['E15',.32],['E15',.46],['E15',.58],['E15',.72],['E23',.19],['E23',.28],['E23',.37],['E23',.46],['E23',.55],['E23',.64],['E23',.73],['E27',.22],['E27',.25],['E27',.35],['E27',.65],['E27',.72],['E27',.76],['E32',.20],['E32',.31],['E32',.42],['E32',.52],['E32',.61],['E32',.71],['E32',.80],['E29',.29],['E29',.51],['E29',.73],['A01',.5],['A02',.5],['A05',.5],['S03',.5],['S08',.5],['S09',.5],['S10',.5],['S11',.5],['M01+S10',.5],...Array.from({length:4},(_,i)=>['U0'+String(i+1),.5] as const),...Array.from({length:4},(_,i)=>['M01+U0'+String(i+1),.5] as const),['B03',.5],['K06',1],...Array.from({length:6},(_,i)=>['M'+String(16+i),.5] as const).filter(([id])=>id!=='M18'&&id!=='M19'&&id!=='M20'&&id!=='M21'),...Array.from({length:6},(_,i)=>['H'+String(8+i).padStart(2,'0'),.5] as const),...Array.from({length:4},(_,i)=>['H01+H'+String(8+i).padStart(2,'0'),.5] as const),...Array.from({length:36},(_,i)=>['E'+String(i+1).padStart(2,'0'),.5] as const),...(costume.motionProfile==='frank'?([...Array.from({length:30},(_,i)=>['FRK'+String(i+1).padStart(2,'0'),.5] as const),['FRK02',.25] as const,['FRK02',.75] as const,['FRK22',.14] as const,['FRK22',.18] as const,['FRK22',.39] as const,['FRK22',.58] as const,['FRK22',.80] as const]):[])] as const){
    f.levels=[...levels];f.moving=id==='M18'||id==='M19'||id==='M20'||id==='M21'||id==='M02'||id==='M03'||id==='M04'||id==='M05'||id==='M06'||id==='M10'||id==='M11'||id==='M12'||id==='M13';f.walk=phase*Math.PI*2;f.attacks=[]
    if(production&&id.startsWith('A')){const part=Number(id.slice(1))-1,stat=moveStats(part,levels[part]);f.attacks=[{...stat,part,angle:0,elapsed:stat.windup,landed:true}]}
    const [primary,overlay]=id.split('+'),selection=overlay?{id:primary,phase,overlay:{id:overlay,phase}}:{id,phase}
    if(costume.poseMotion)costume.poseMotion(f,selection)
    else if(canonical&&retarget){
     retarget.restore();canonical.prepare(levels);retarget.captureBase();const p=composeMotion(selection);retarget.apply(p,1)
     if(canonical.minimumGroundY()<-.009){let lo=0,hi=1;for(let i=0;i<7;i++){const m=(lo+hi)/2;retarget.apply(p,m);if(canonical.minimumGroundY()>=-.009)lo=m;else hi=m}retarget.apply(p,lo)}
     if(id==='M03')canonical.walkForward(phase,1,levels)
     if(id==='M18')canonical.walkForwardToLeft(phase,1,levels);if(id==='M19')canonical.walkForwardToRight(phase,1,levels);if(id==='M20')canonical.walkBackwardToLeft(phase,1,levels);if(id==='M21')canonical.walkBackwardToRight(phase,1,levels);if(id==='M07')canonical.walkStationaryLeft(phase,1,levels);if(id==='M08')canonical.walkStationaryRight(phase,1,levels);if(id==='E15')canonical.toeTap(phase,1,levels);if(id==='E23')canonical.marchInPlace(phase,1,levels);if(id==='E27')canonical.balanceHold(phase,1,levels);if(id==='E32')canonical.paradeSteps(phase,1,levels);if(id==='M09')canonical.walkStop(phase,1,levels);if(id==='M02')canonical.walkStart(phase,1,levels);if(id==='M04')canonical.walkBackward(phase,1,levels);if(id==='M05')canonical.walkStrafeLeft(phase,1,levels);if(id==='M06')canonical.walkStrafeRight(phase,1,levels);if(id==='M10')canonical.walkDiagonalForwardLeft(phase,1,levels);if(id==='M11')canonical.walkDiagonalForwardRight(phase,1,levels);if(id==='M12')canonical.walkDiagonalBackwardLeft(phase,1,levels);if(id==='M13')canonical.walkDiagonalBackwardRight(phase,1,levels);if(id==='E08')canonical.clap(phase,1,levels,()=>{const peak=composeMotion({id:'E08',phase:.35});retarget.apply(peak,1);if(canonical.minimumGroundY()<-.009){let lo=0,hi=1;for(let i=0;i<7;i++){const m=(lo+hi)/2;retarget.apply(peak,m);if(canonical.minimumGroundY()>=-.009)lo=m;else hi=m}retarget.apply(peak,lo)}});if(id==='E29')canonical.applause(phase,1,levels,()=>{const peak=composeMotion({id:'E08',phase:.35});retarget.apply(peak,1);if(canonical.minimumGroundY()<-.009){let lo=0,hi=1;for(let i=0;i<7;i++){const m=(lo+hi)/2;retarget.apply(peak,m);if(canonical.minimumGroundY()>=-.009)lo=m;else hi=m}retarget.apply(peak,lo)}})
    }
    root.updateMatrixWorld(true);const ground=box.setFromObject(root,true).min.y,soles=footMin()
    if(!Number.isFinite(ground)||ground<-.01||soles.some(y=>!Number.isFinite(y)))throw Error('artist floor '+id+' '+ground)
    if((id==='FRK02'||id==='M08'||id==='M07'||id==='M01'||id==='M02'||id==='M09'||id==='M18'||id==='M19'||id==='M20'||id==='M21'||id==='M03'||id==='M04'||id==='M05'||id==='M06'||id==='M10'||id==='M11'||id==='M12'||id==='M13'||/^M(?:1[6-9]|2[01])$/.test(id)||/^H(?:0[89]|1[0-3])$/.test(id)||/^S(?:08|09|10|11)$/.test(id)||/^U0[1-4]$/.test(id)||id.includes('+')||id.startsWith('E')||(/^FRK(?:01|0[5-9]|1[0-9]|2[0-9]|30)$/.test(id)))&&Math.min(...soles)>.03)throw Error('no supporting foot '+id+' '+soles)
    for(const [orient,dir] of [['front',[0,0,1]],['side',[1,0,0]],['back',[0,0,-1]]] as const){
     camera.position.set(dir[0]*5,cy+.25,dir[2]*5);camera.lookAt(0,cy,0);camera.updateMatrixWorld(true)
     renderer.render(scene,camera);const data=new Uint8Array(256*256*4);renderer.getContext().readPixels(0,0,256,256,renderer.getContext().RGBA,renderer.getContext().UNSIGNED_BYTE,data)
     let count=0,minX=256,minY=256,maxX=-1,maxY=-1
     for(let i=0;i<data.length;i+=4){if(data[i]===data[0]&&data[i+1]===data[1]&&data[i+2]===data[2])continue;const x=(i/4)%256,y=Math.floor(i/4/256);count++;minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,x);maxY=Math.max(maxY,y)}
     if(count<100||minX<2||minY<2||maxX>253||maxY>253)throw Error('fixed artist framing '+id+' '+orient+' '+JSON.stringify({count,minX,minY,maxX,maxY}))
     rows.push({id,phase,grown,orient,ground,soles,count,bounds:[minX,minY,maxX,maxY]})
     if(saveImages&&!grown&&(['M01','M02','M09','M18','M19','M20','M21','M03','M04','M05','M06','M07','M08','M10','M11','M12','M13','A01','S03'].includes(id)||((id==='E08'||id==='E29'||id==='E11'||id==='E15'||id==='E23'||id==='E27'||id==='E32')&&phase!==.5)||(id.startsWith('E')&&(production||orient==='front'))||id.startsWith('FRK')||((/^M(?:1[6-9]|2[01])$/.test(id)||/^H(?:0[89]|1[0-3])$/.test(id)||/^S(?:08|09|10|11)$/.test(id)||/^U0[1-4]$/.test(id)||id.includes('+'))&&(production||orient==='front'))))images[((id==='M02'||id==='M09'||id==='M18'||id==='M19'||id==='M20'||id==='M21'||id==='M03'||id==='M04'||id==='M05'||id==='M06'||id==='M08'||id==='M07'||id==='M10'||id==='M11'||id==='M12'||id==='M13'||id==='E08'||id==='E29'||id==='E11'||id==='E15'||id==='E23'||id==='E27'||id==='E32'||id==='FRK02'||id==='FRK22')&&phase!==.5?id+'-P'+String(Math.round(phase*100)):id)+'-'+orient]=renderer.domElement.toDataURL('image/png')
    }
   }
  }
 }finally{costume.dispose();asset.dispose();renderer.dispose()}
 return {production,rows,images}
}
