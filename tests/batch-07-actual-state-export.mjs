import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {Vector3} from 'three';
import assert from 'node:assert/strict';
import {decodeFighter,guessJoints} from '../src/characters/import.ts';
import {Fighter} from '../src/game/arena.ts';

globalThis.self=globalThis;globalThis.createImageBitmap=async()=>({width:1024,height:1024,close(){}});
const raw=Uint8Array.from(readFileSync('assets/fighters/frank.glb')).buffer;
const a=await decodeFighter(raw),c=a.create(guessJoints(a.names)),v=new Vector3(),out=process.argv[2];mkdirSync(out,{recursive:true});
const regionFaces=[[],[],[],[]];let baseVertex=0;c.root.traverse(o=>{if(!o.isMesh)return;const pos=o.geometry.getAttribute('position'),ix=o.geometry.index,skin=o.geometry.getAttribute('skinIndex'),weights=o.geometry.getAttribute('skinWeight');const groups=[];for(let i=0;i<pos.count;i++){const totals=[0,0,0,0];if(o.isSkinnedMesh&&skin&&weights)for(let k=0;k<4;k++){const name=o.skeleton.bones[skin.getComponent(i,k)]?.name,g=name==='LeftHand'?0:name==='RightHand'?1:name==='LeftFoot'||name==='LeftToe'?2:name==='RightFoot'||name==='RightToe'?3:-1;if(g>=0)totals[g]+=weights.getComponent(i,k);}groups.push(totals.findIndex(x=>x>.5));}const count=ix?ix.count:pos.count;for(let i=0;i<count;i+=3){const face=[0,1,2].map(k=>ix?ix.getX(i+k):i+k),g=groups[face[0]];if(g>=0&&face.every(v=>groups[v]===g))regionFaces[g].push(face.map(v=>v+baseVertex));}baseVertex+=pos.count;});writeFileSync(out+'/regions.json',JSON.stringify(regionFaces));

const witness=JSON.parse(readFileSync(process.argv[3],'utf8'));assert.ok(witness.role&&witness.samples.length>0&&witness.samples.length<=3);
const rows=[];
for(const [profile,levels] of [['neutral',[0,0,0,0,0]],['asymmetric',[0,9,0,9,9]],['reverse',[9,0,9,0,9]]])for(const [i,r] of witness.samples.entries()){
 const f=Object.assign(new Fighter(0,0,0,0),structuredClone(r.f));f.levels=levels;f.x=f.z=0;
 assert.ok(r.s.id===witness.role||r.s.overlay?.id===witness.role);
 const before=JSON.stringify(f);c.poseMotion(f,r.s);c.root.updateMatrixWorld(true);assert.equal(JSON.stringify(f),before);
 const key=witness.role+'-'+profile+'-'+i;let lines=[],n=1;
 c.root.traverse(o=>{if(!o.isMesh)return;const p=o.geometry.getAttribute('position'),ix=o.geometry.index;for(let j=0;j<p.count;j++){o.getVertexPosition(j,v).applyMatrix4(o.matrixWorld);lines.push('v '+v.x+' '+(-v.z)+' '+v.y);}const count=ix?ix.count:p.count;for(let j=0;j<count;j+=3){lines.push('f '+[0,1,2].map(k=>n+(ix?ix.getX(j+k):j+k)).join(' '));}n+=p.count;});
 writeFileSync(out+'/'+key+'.obj',lines.join('\n'));rows.push({role:witness.role,profile,index:i,primary:r.s.id,overlay:r.s.overlay??null,phase:r.s.phase,key});
}
writeFileSync(out+'/actual-states.json',JSON.stringify(rows));c.dispose();a.dispose();
