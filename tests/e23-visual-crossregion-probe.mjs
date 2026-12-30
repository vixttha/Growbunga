import {readFileSync,writeFileSync} from 'node:fs'
import {decodeFighter,guessJoints} from '../src/characters/import.ts'
globalThis.self=globalThis
globalThis.createImageBitmap=async()=>({width:1024,height:1024,close(){}})
const a=await decodeFighter(Uint8Array.from(readFileSync('assets/fighters/frank.glb')).buffer),c=a.create(guessJoints(a.names)),names=['LeftHand','RightHand','LeftFoot','RightFoot'],labels=Object.fromEntries(names.map(n=>[n,[]]))
let offset=0
c.root.traverse(o=>{
 if(!o.isMesh)return
 const p=o.geometry.getAttribute('position'),ix=o.geometry.getAttribute('skinIndex'),wt=o.geometry.getAttribute('skinWeight')
 if(o.isSkinnedMesh&&ix&&wt){
  for(let i=0;i<p.count;i++){
   const weights=[0,0,0,0]
   for(let j=0;j<4;j++){
    const bone=o.skeleton.bones[ix.getComponent(i,j)]?.name
    for(let k=0;k<4;k++)if(bone===names[k]||(k===2&&bone==='LeftToe')||(k===3&&bone==='RightToe'))weights[k]+=wt.getComponent(i,j)
   }
   for(let k=0;k<4;k++)if(weights[k]>.5)labels[names[k]].push(offset+i)
  }
 }
 offset+=p.count
})
writeFileSync(process.argv[2],JSON.stringify({labels,count:offset}))
c.dispose();a.dispose()
