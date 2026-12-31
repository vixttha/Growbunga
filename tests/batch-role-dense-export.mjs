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
const role=process.env.ROLE_ID;if(!role||!/^(?:[A-Z]\d{2}|FRK\d{2})$/.test(role))throw Error('Invalid dense role');const roles=[role],profiles=[['neutral',[0,0,0,0,0]],['asymmetric',[0,9,0,9,9]],['reverse',[9,0,9,0,9]]],phases=Array.from({length:17},(_,i)=>i/16),rows=[];
for(const id of roles)for(const [profile,levels] of profiles)for(const phase of phases){
 f.levels=[...levels];f.death=undefined;c.poseMotion(f,{id,phase});c.root.updateMatrixWorld(true);
 const coordinates=new Float64Array(baseVertex*3);let n=0;
 c.root.traverse(o=>{if(!o.isMesh)return;const p=o.geometry.getAttribute('position');for(let i=0;i<p.count;i++){o.getVertexPosition(i,v).applyMatrix4(o.matrixWorld);coordinates[n++]=v.x;coordinates[n++]=-v.z;coordinates[n++]=v.y;}});
 if(n!==coordinates.length)throw Error('Vertex inventory mismatch');
 const key=[id,profile,phase].join('-');writeFileSync(out+'/'+key+'.f64',Buffer.from(coordinates.buffer));rows.push({role:id,profile,phase,key});
}
writeFileSync(out+'/rows.json',JSON.stringify(rows));console.log('exported dense skin witnesses',rows.length);c.dispose();a.dispose();
