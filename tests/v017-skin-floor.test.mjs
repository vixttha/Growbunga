import test from 'node:test';import assert from 'node:assert/strict';import * as T from 'three';import {readFileSync} from 'node:fs';import {decodeFighter,guessJoints} from '../src/characters/import.ts';import {Fighter,moveStats} from '../src/game/arena.ts'
const path='../src/characters/skin-floor.ts';globalThis.self=globalThis;globalThis.createImageBitmap=async()=>({width:1024,height:1024,close(){}})
const exact=(m,ids)=>{const point=new T.Vector3();let min=Infinity;for(const i of ids??Array.from({length:m.geometry.getAttribute('position').count},(_,i)=>i))min=Math.min(min,m.getVertexPosition(i,point).applyMatrix4(m.matrixWorld).y);return min}
test('actual Frank and neutral fast skin floor matches exact Three.js vertex projection under growth and attack',async()=>{
 const {createSkinFloorProbe}=await import(path)
 for(const file of ['assets/fighters/frank.glb','authoring/template/Growbunga-Master-Rig.glb']){
  const a=await decodeFighter(Uint8Array.from(readFileSync(file)).buffer),c=a.create(guessJoints(a.names));const f=new Fighter(0,0,1,2);let m;c.root.traverse(o=>{if(o instanceof T.SkinnedMesh&&!m)m=o});assert.ok(m);const probe=createSkinFloorProbe(m);const ids=Uint32Array.from({length:37},(_,i)=>i*13)
  try{for(const levels of [[0,0,0,0,0],[12,4,8,12,4],[0,12,12,0,12]]){f.levels=levels;for(let i=0;i<5;i++){const s=moveStats(i,levels[i]);f.attacks=[{...s,part:i,angle:f.facing+.8,elapsed:s.windup,landed:true}];c.pose(f,0);c.root.updateMatrixWorld(true);assert.ok(Math.abs(probe.minimumY()-exact(m))<1e-7,file);assert.ok(Math.abs(probe.minimumY(ids)-exact(m,ids))<1e-7,file)}}
   const v=m.skeleton.boneInverses[0].elements[3];m.skeleton.boneInverses[0].elements[3]=.01;c.root.updateMatrixWorld(true);assert.ok(Math.abs(probe.minimumY()-exact(m))<1e-7,'non-affine fallback');m.skeleton.boneInverses[0].elements[3]=v
  }finally{c.dispose();a.dispose()}
 }
})
