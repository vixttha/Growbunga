import { readFileSync, writeFileSync } from 'node:fs';
import { decodeFighter, guessJoints } from '../src/characters/import.ts';
globalThis.self = globalThis;
globalThis.createImageBitmap = async () => ({width:1024,height:1024,close(){}});
const a=await decodeFighter(Uint8Array.from(readFileSync('assets/fighters/frank.glb')).buffer), c=a.create(guessJoints(a.names));
const groups=[[],[],[],[]],names=['LeftHand','RightHand','LeftFoot','RightFoot'];let offset=0;
c.root.traverse(o=>{
 if(!o.isMesh)return;
 const count=o.geometry.getAttribute('position').count, ix=o.geometry.getAttribute('skinIndex'),wt=o.geometry.getAttribute('skinWeight');
 if(o.isSkinnedMesh&&ix&&wt)for(let i=0;i<count;i++){
  const w=[0,0,0,0];
  for(let j=0;j<4;j++){const b=o.skeleton.bones[ix.getComponent(i,j)]?.name;for(let k=0;k<4;k++)if(b===names[k]||(k===2&&b==='LeftToe')||(k===3&&b==='RightToe'))w[k]+=wt.getComponent(i,j)}
  for(let k=0;k<4;k++)if(w[k]>.5)groups[k].push(offset+i);
 }
 offset+=count;
});
writeFileSync(process.argv[2],JSON.stringify({count:offset,names,groups}));c.dispose();a.dispose();
