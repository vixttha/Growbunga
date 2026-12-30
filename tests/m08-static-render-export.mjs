import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import * as T from 'three'
import {decodeFighter,guessJoints} from '../src/characters/import.ts'
import {Fighter} from '../src/game/arena.ts'
globalThis.self=globalThis;globalThis.createImageBitmap=async()=>({width:1024,height:1024,close(){}})
const a=await decodeFighter(Uint8Array.from(readFileSync('assets/fighters/frank.glb')).buffer),c=a.create(guessJoints(a.names)),f=new Fighter(0,0,0,0)
f.facing=0;f.moving=false
const v=new T.Vector3(),out=process.argv[2];mkdirSync(out,{recursive:true})
for(const [profile,levels] of [['neutral',[0,0,0,0,0]],['grown',[12,4,8,12,4]]]){
 f.levels=levels
 for(let frame=0;frame<8;frame++){
  const phase=[0,.125,.25,.375,.5,.625,.75,1][frame];f.walk=phase*Math.PI*2;c.poseMotion(f,{id:'M08',phase});c.root.updateMatrixWorld(true)
  let lines=[],n=1
  c.root.traverse(o=>{
   if(!o.isMesh)return
   lines.push('o '+o.name.replace(/[^a-zA-Z0-9_-]/g,'_'))
   const p=o.geometry.getAttribute('position'),idx=o.geometry.index
   for(let i=0;i<p.count;i++){o.getVertexPosition(i,v).applyMatrix4(o.matrixWorld);lines.push('v '+v.x+' '+(-v.z)+' '+v.y)}
   const count=idx?idx.count:p.count
   for(let i=0;i<count;i+=3){const b=[0,1,2].map(off=>n+(idx?idx.getX(i+off):i+off));lines.push('f '+b.join(' '))}
   n+=p.count
  })
  writeFileSync(out+'/'+profile+'-'+frame+'.obj',lines.join('\n'))
 }
}
c.dispose();a.dispose()
