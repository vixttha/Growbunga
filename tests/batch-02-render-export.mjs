import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {Vector3} from 'three';
import {decodeFighter,guessJoints} from '../src/characters/import.ts';
import {Fighter} from '../src/game/arena.ts';
globalThis.self=globalThis;globalThis.createImageBitmap=async()=>({width:1024,height:1024,close(){}});
const a=await decodeFighter(Uint8Array.from(readFileSync('assets/fighters/frank.glb')).buffer),c=a.create(guessJoints(a.names)),f=new Fighter(0,0,0,0),v=new Vector3(),out=process.argv[2];f.facing=0;mkdirSync(out,{recursive:true});
const roles=['A01','A02','K01','K05','FRK04','S09','S05','B03','FRK26','FRK13','FRK29','FRK30','FRK10','FRK06','E13','E21','FRK21','E05','E28','E06'].filter(id=>!process.env.ROLE_ID||process.env.ROLE_ID===id),profiles=[['neutral',[0,0,0,0,0]],['asymmetric',[0,9,0,9,9]]],phases=[.25,.5,.75];
for(const id of roles)for(const [profile,levels] of profiles)for(const phase of phases){f.levels=levels;c.poseMotion(f,{id,phase});c.root.updateMatrixWorld(true);let lines=[],n=1;c.root.traverse(o=>{if(!o.isMesh)return;const p=o.geometry.getAttribute('position'),ix=o.geometry.index;for(let i=0;i<p.count;i++){o.getVertexPosition(i,v).applyMatrix4(o.matrixWorld);lines.push(`v ${v.x} ${-v.z} ${v.y}`)}const count=ix?ix.count:p.count;for(let i=0;i<count;i+=3)lines.push('f '+[0,1,2].map(k=>n+(ix?ix.getX(i+k):i+k)).join(' '));n+=p.count});writeFileSync(`${out}/${id}-${profile}-${phase}.obj`,lines.join('\n'));}
c.dispose();a.dispose();
