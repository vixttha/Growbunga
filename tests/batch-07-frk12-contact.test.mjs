import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {decodeFighter,guessJoints} from '../src/characters/import.ts';
import {Fighter} from '../src/game/arena.ts';
globalThis.self=globalThis;globalThis.createImageBitmap=async()=>({width:1024,height:1024,close(){}});
const a=await decodeFighter(Uint8Array.from(readFileSync('assets/fighters/frank.glb')).buffer),c=a.create(guessJoints(a.names)),f=new Fighter(0,0,0,0);
const groups=[[],[]];c.root.traverse(o=>{if(!o.isSkinnedMesh)return;const ix=o.geometry.getAttribute('skinIndex'),wt=o.geometry.getAttribute('skinWeight');for(let i=0;i<ix.count;i++){let hand=0,head=0;for(let j=0;j<4;j++){const name=o.skeleton.bones[ix.getComponent(i,j)]?.name,w=wt.getComponent(i,j);if(name==='RightHand')hand+=w;if(name==='Head'||name==='Neck')head+=w;}if(hand>.5)groups[0].push({o,i});if(head>.5)groups[1].push({o,i});}});
f.facing=0;const positions=g=>g.map(({o,i})=>o.getVertexPosition(i,new T.Vector3()).applyMatrix4(o.matrixWorld));
function measure(p){c.poseMotion(f,{id:'FRK12',phase:p});c.root.updateMatrixWorld(true);const glove=positions(groups[0]),head=positions(groups[1]),desired=c.root.getObjectByName('Head').getWorldPosition(new T.Vector3()).add(new T.Vector3(0,.025,.175)),mouth=head.reduce((a,b)=>a.distanceToSquared(desired)<b.distanceToSquared(desired)?a:b);let min=Infinity;for(const a of glove)for(const b of head)min=Math.min(min,a.distanceTo(b));return {mouthGap:Math.min(...glove.map(v=>v.distanceTo(mouth))),headGap:min,floor:new T.Box3().setFromObject(c.root,true).min.y};}
test('FRK12 two distinct snack mime bites approach lower face and withdraw safely',()=>{
 assert.ok(groups.every(g=>g.length>100));const before=JSON.stringify(f);
 for(const p of [.38,.75]){const row=measure(p);assert.ok(row.mouthGap>=.025&&row.mouthGap<=.085&&row.headGap>=.015&&row.headGap<=.09,JSON.stringify({p,...row}));}
 for(const p of [0,.12,.55,.98,1])assert.ok(measure(p).mouthGap>.40,p+' missing withdrawal');
 for(const p of [0,.12,.25,.38,.46,.55,.65,.75,.85,.98,1])assert.ok(measure(p).floor>=-.0091);
 assert.equal(JSON.stringify(f),before);
});
test('FRK12 reduced motion retains safe noncontact alternative',()=>{
 const normal=measure(.38);const old=globalThis.window;
 try{globalThis.window={matchMedia:()=>({matches:true})};const reduced=measure(.38);assert.ok(reduced.mouthGap>normal.mouthGap+.05);assert.ok(reduced.headGap>.015&&reduced.floor>=-.0091);}finally{if(old===undefined)delete globalThis.window;else globalThis.window=old;}
});
test.after(()=>{c.dispose();a.dispose();});
