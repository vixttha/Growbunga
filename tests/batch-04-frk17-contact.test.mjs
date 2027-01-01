import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {decodeFighter,guessJoints} from '../src/characters/import.ts';
import {Fighter} from '../src/game/arena.ts';
globalThis.self=globalThis;globalThis.createImageBitmap=async()=>({width:1024,height:1024,close(){}});
const a=await decodeFighter(Uint8Array.from(readFileSync('assets/fighters/frank.glb')).buffer),c=a.create(guessJoints(a.names)),f=new Fighter(0,0,0,0);f.facing=0;
const groups=[[],[],[],[]],meshes=[];c.root.traverse(o=>{if(!o.isSkinnedMesh)return;meshes.push(o);const ix=o.geometry.getAttribute('skinIndex'),wt=o.geometry.getAttribute('skinWeight');for(let i=0;i<ix.count;i++){const g=[0,0,0,0];for(let j=0;j<4;j++){const n=o.skeleton.bones[ix.getComponent(i,j)]?.name,k=n==='LeftHand'?0:n==='RightHand'?1:n==='LeftFoot'||n==='LeftToe'?2:n==='RightFoot'||n==='RightToe'?3:-1;if(k>=0)g[k]+=wt.getComponent(i,j);}for(let k=0;k<4;k++)if(g[k]>.5)groups[k].push({o,i});}});
const points=g=>g.map(({o,i})=>o.getVertexPosition(i,new T.Vector3()).applyMatrix4(o.matrixWorld));
function pose(p){const before=JSON.stringify(f);c.poseMotion(f,{id:'FRK17',phase:p});c.root.updateMatrixWorld(true);assert.equal(JSON.stringify(f),before);assert.ok(new T.Box3().setFromObject(c.root,true).min.y>=-.0091);return groups.map(points);}
const floor=p=>Math.min(...p.map(v=>v.y));
const sole=p=>p.filter(v=>v.y<floor(p)+.025);
const center=p=>p.reduce((s,v)=>s.add(v),new T.Vector3()).divideScalar(p.length);
function centroid(){const v=new T.Vector3(),p=new T.Vector3();let count=0;for(const o of meshes)for(let i=0;i<o.geometry.getAttribute('position').count;i++){p.add(o.getVertexPosition(i,v).applyMatrix4(o.matrixWorld));count++;}return p.divideScalar(count);}
test('FRK17 real shoe lace reach, supported step, planted hold, and reset',()=>{
 f.levels=[0,0,0,0,0];const neutral=pose(0),lace=1176;assert.ok(neutral[2].length>lace);assert.ok(Math.min(...neutral[0].map(v=>v.distanceTo(neutral[2][lace])))>.25);
 let supportAnchor=null,stepLift=0,shoeLift=0;
 for(let i=0;i<=32;i++){const p=i/32,g=pose(p);stepLift=Math.max(stepLift,floor(g[3]));shoeLift=Math.max(shoeLift,floor(g[2]));
  if(p>=.21875&&p<=.75){const s=sole(g[3]),anchor=center(s),b=new T.Box3().setFromPoints(s);if(!supportAnchor)supportAnchor=anchor.clone();assert.ok(anchor.distanceTo(supportAnchor)<.002,JSON.stringify({p,drift:anchor.distanceTo(supportAnchor)}));assert.ok(Math.abs(floor(g[3]))<.01);if(floor(g[2])>.03){const visualCenter=centroid();assert.ok(visualCenter.x>=b.min.x-.005&&visualCenter.x<=b.max.x+.005&&visualCenter.z>=b.min.z-.005&&visualCenter.z<=b.max.z+.005);}}
  if(p===.5){const gap=Math.min(...g[0].map(v=>v.distanceTo(g[2][lace])));assert.ok(gap<.06,JSON.stringify({gap}));}
 }
 assert.ok(stepLift>.02&&shoeLift>.28);const end=pose(1);assert.ok(center(neutral[3]).distanceTo(center(end[3]))<1e-8);
});
test('FRK17 growth fallback and reduced-motion are bounded and do not claim impossible contact',()=>{
 for(const levels of [[3,3,3,3,3],[0,9,0,9,9],[9,0,9,0,9],[12,12,12,12,12]]){f.levels=levels;for(let i=0;i<=16;i++)pose(i/16);}
 f.levels=[0,0,0,0,0];const prev=globalThis.window;globalThis.window={matchMedia:()=>({matches:true})};try{for(let i=0;i<=24;i++)pose(i/24);}finally{if(prev===undefined)delete globalThis.window;else globalThis.window=prev;}
});
test.after(()=>{c.dispose();a.dispose();});
