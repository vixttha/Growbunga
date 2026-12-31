import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import * as T from 'three';import {decodeFighter,guessJoints} from '../src/characters/import.ts';import {Fighter} from '../src/game/arena.ts';
globalThis.self=globalThis;globalThis.createImageBitmap=async()=>({width:1024,height:1024,close(){}});
test('E06 real neutral Frank facepalm reaches upper front head without interpenetration',async()=>{
 const a=await decodeFighter(Uint8Array.from(readFileSync('assets/fighters/frank.glb')).buffer),c=a.create(guessJoints(a.names)),f=new Fighter(0,0,0,0);f.facing=0;
 const groups={head:[],hand:[]};c.root.traverse(o=>{if(!o.isSkinnedMesh)return;const ix=o.geometry.getAttribute('skinIndex'),wt=o.geometry.getAttribute('skinWeight');for(let i=0;i<ix.count;i++){let h=0,g=0;for(let j=0;j<4;j++){const n=o.skeleton.bones[ix.getComponent(i,j)]?.name,w=wt.getComponent(i,j);if(n==='Head')h+=w;if(n==='RightHand')g+=w}if(h>.5)groups.head.push({o,i});if(g>.5)groups.hand.push({o,i})}});
 const points=g=>g.map(({o,i})=>o.getVertexPosition(i,new T.Vector3()).applyMatrix4(o.matrixWorld));
 try{f.levels=[0,0,0,0,0];const before=JSON.stringify(f);c.poseMotion(f,{id:'E06',phase:.43});c.root.updateMatrixWorld(true);assert.equal(JSON.stringify(f),before);
 const head=points(groups.head),hand=points(groups.hand),hb=new T.Box3().setFromPoints(head),forehead=head.filter(p=>p.y>hb.min.y+(hb.max.y-hb.min.y)*.5&&p.z>hb.min.z+(hb.max.z-hb.min.z)*.7);assert.ok(forehead.length>100&&hand.length>100);let distance=Infinity;for(const p of hand)for(const q of forehead)distance=Math.min(distance,p.distanceToSquared(q));distance=Math.sqrt(distance);
 let gap=-Infinity;for(const x of [-1,-.5,0,.5,1])for(const y of [-.5,0,.5,1])for(const z of [.5,1]){const d=new T.Vector3(x,y,z).normalize();gap=Math.max(gap,Math.min(...hand.map(p=>d.dot(p)))-Math.max(...head.map(p=>d.dot(p))));}assert.ok(distance<=.015&&gap>=-.003,JSON.stringify({distance,gap}));
 }finally{c.dispose();a.dispose();}
});
