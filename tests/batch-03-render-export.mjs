import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {Vector3} from 'three';
import {decodeFighter,guessJoints} from '../src/characters/import.ts';
import {Fighter} from '../src/game/arena.ts';
globalThis.self=globalThis;globalThis.createImageBitmap=async()=>({width:1024,height:1024,close(){}});
const a=await decodeFighter(Uint8Array.from(readFileSync('assets/fighters/frank.glb')).buffer),c=a.create(guessJoints(a.names)),f=new Fighter(0,0,0,0),v=new Vector3(),out=process.argv[2];f.facing=0;mkdirSync(out,{recursive:true});
// Fixed triangle groups derived from actual dominant skin weights, never from
// posed bounding boxes. Record the same face IDs for baseline and candidate.
const regionFaces=[[],[],[],[]];let baseVertex=0;
c.root.traverse(o=>{if(!o.isMesh)return;const pos=o.geometry.getAttribute('position'),ix=o.geometry.index,skin=o.geometry.getAttribute('skinIndex'),weights=o.geometry.getAttribute('skinWeight');const groups=[];
 for(let i=0;i<pos.count;i++){const totals=[0,0,0,0];if(o.isSkinnedMesh&&skin&&weights)for(let k=0;k<4;k++){const name=o.skeleton.bones[skin.getComponent(i,k)]?.name,g=name==='LeftHand'?0:name==='RightHand'?1:name==='LeftFoot'||name==='LeftToe'?2:name==='RightFoot'||name==='RightToe'?3:-1;if(g>=0)totals[g]+=weights.getComponent(i,k);}groups.push(totals.findIndex(x=>x>.5));}
 const count=ix?ix.count:pos.count;for(let i=0;i<count;i+=3){const face=[0,1,2].map(k=>ix?ix.getX(i+k):i+k),g=groups[face[0]];if(g>=0&&face.every(v=>groups[v]===g))regionFaces[g].push(face.map(v=>v+baseVertex));}baseVertex+=pos.count;
});
writeFileSync(out+'/regions.json',JSON.stringify(regionFaces));
const roles=['G01', 'G02', 'G03', 'G04', 'G05', 'M01', 'FRK01', 'FRK14', 'FRK15', 'E36', 'FRK18', 'K02', 'K03', 'K04', 'K06', 'K07', 'S04', 'A03', 'A04', 'A05'].filter(id=>!process.env.ROLE_ID||process.env.ROLE_ID===id),profiles=[['neutral',[0,0,0,0,0]],['asymmetric',[0,9,0,9,9]]],phases=[.25,.5,.75];
for(const id of roles)for(const [profile,levels] of profiles)for(const phase of phases){f.levels=[...levels];const gp=/^G0[1-5]$/.test(id)?Number(id.slice(1))-1:-1;if(gp>=0)f.levels[gp]=Math.min(12,f.levels[gp]+1);const ko=/^K0[1-7]$/.test(id)||id==='S04';f.death=ko?{part:id==='S04'?4:id==='K02'?1:id==='K03'||id==='K06'?2:id==='K04'||id==='K07'?3:4,stomp:id==='K06'||id==='K07',age:.6*(id==='S04'?1:phase),duration:.6,angle:0,startX:0,startZ:0}:undefined;c.poseMotion(f,{id,phase:id==='S04'?1:phase,...(id==='S04'?{holdSource:'K05'}:{})});c.root.updateMatrixWorld(true);let lines=[],n=1;c.root.traverse(o=>{if(!o.isMesh)return;const p=o.geometry.getAttribute('position'),ix=o.geometry.index;for(let i=0;i<p.count;i++){o.getVertexPosition(i,v).applyMatrix4(o.matrixWorld);lines.push(`v ${v.x} ${-v.z} ${v.y}`);}const count=ix?ix.count:p.count;for(let i=0;i<count;i+=3)lines.push('f '+[0,1,2].map(k=>n+(ix?ix.getX(i+k):i+k)).join(' '));n+=p.count;});writeFileSync(`${out}/${id}-${profile}-${phase}.obj`,lines.join('\n'));}
c.dispose();a.dispose();
