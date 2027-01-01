import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {readFileSync} from 'node:fs';
import {decodeFighter,guessJoints} from '../src/characters/import.ts';
import {Fighter} from '../src/game/arena.ts';
globalThis.self=globalThis;
globalThis.createImageBitmap=async()=>({width:1024,height:1024,close(){}});
test('E32 preserves readable alternating torso turn and head cue on four parade beats',async()=>{
 const a=await decodeFighter(Uint8Array.from(readFileSync('assets/fighters/frank.glb')).buffer),c=a.create(guessJoints(a.names)),f=new Fighter(0,0,0,0);
 const bones=new Map();c.root.traverse(o=>{if(o.isBone)bones.set(o.name,o)});
 const pose=(id,phase)=>{const before=JSON.stringify(f);c.poseMotion(f,{id,phase});assert.equal(JSON.stringify(f),before);c.root.updateMatrixWorld(true)};
 const angle=n=>c.root.getWorldQuaternion(new T.Quaternion()).invert().multiply(bones.get(n).getWorldQuaternion(new T.Quaternion()));
 const yaw=(n,rest)=>T.MathUtils.radToDeg(new T.Euler().setFromQuaternion(angle(n).multiply(rest.clone().invert()),'YXZ').y);
 try{
  for(const levels of [[0,0,0,0,0],[12,4,8,12,4],[4,12,12,8,4]]){
   f.levels=levels;f.facing=0;pose('M01',0);
   const chest=angle('Chest'),head=angle('Head'),neutral=levels.every(x=>x===0);
   const result=[.20,.42,.61,.80].map(p=>{pose('E32',p);return [yaw('Chest',chest),yaw('Head',head)]});
   const [left,right,returnLeft,last]=result;
   assert.ok(left[0]<=-(neutral?4.5:3)&&right[0]>=(neutral?6:4)&&returnLeft[0]<=-(neutral?3.5:2.5)&&right[1]>right[0]+1&&last[1]<-1,JSON.stringify({levels,result}));
  }
 }finally{c.dispose();a.dispose();}
});
