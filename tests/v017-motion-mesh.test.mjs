import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {Bone,Box3} from 'three';import {decodeFighter,guessJoints} from '../src/characters/import.ts';import {Fighter} from '../src/game/arena.ts';import {motionRoles} from '../src/characters/motion-foundation.ts'
// CPU skinning proof only. The real original GLB geometry, joints and weights
// are decoded, but image pixels are placeholders in this Node-only test.
// The independent Chromium/WebKit witness renders the real textures.
globalThis.self=globalThis;globalThis.createImageBitmap=async()=>({width:1024,height:1024,close(){}})
for(const asset of ['assets/fighters/frank.glb','authoring/template/Growbunga-Master-Rig.glb'])test(`actual ${asset} all qualified semantic roles finite with grounded skinning`,async()=>{
 const a=await decodeFighter(Uint8Array.from(readFileSync(asset)).buffer),c=a.create(guessJoints(a.names)),f=new Fighter(0,0,0,0);f.facing=0;const bones=[];c.root.traverse(o=>{if(o instanceof Bone)bones.push(o)});const box=new Box3();let count=0
 try{assert.ok(c.poseMotion);for(const id of Object.keys(motionRoles).filter(id=>c.motionProfile==='frank'||!id.startsWith('FRK'))){
  const g=id.startsWith('G')?Number(id.slice(1))-1:-1
  for(const levels of (g>=0?[[0,0,0,0,0]]:[[0,0,0,0,0],[12,4,8,12,4]])){
   const hashes=[]
   for(const phase of [0,.25,.5,.75,1]){f.levels=[...levels];if(g>=0)f.levels[g]=Math.round(phase*12);const before=JSON.stringify(f);c.poseMotion(f,{id,phase:id==='S04'?1:phase,holdSource:id==='S04'?'K05':undefined});assert.equal(JSON.stringify(f),before);c.root.updateMatrixWorld(true);box.setFromObject(c.root,true);assert.ok(box.min.y>=-.01,`${id} ${phase} floor ${box.min.y}`);assert.ok([...box.min.toArray(),...box.max.toArray()].every(Number.isFinite));const q=bones.flatMap(b=>[...b.quaternion.toArray(),...b.scale.toArray(),...b.position.toArray()]);assert.ok(q.every(Number.isFinite));hashes.push(q.map(x=>x.toFixed(4)).join(','));count++}
   if(id==='S02'||id==='S04')assert.equal(new Set(hashes).size,1,id);else assert.ok(new Set(hashes).size>1,'frozen role '+id)
  }
 }assert.equal(count,c.motionProfile==='frank'?1215:1095)}finally{c.dispose();a.dispose()}
})
test('production AssetManager preserves canonical motion capability through leased instances and disposal',async()=>{
 const {AssetManager}=await import('../src/characters/assets.ts');const {makeGlbFixture}=await import('./fixtures/glb-builder.mjs');const m=new AssetManager()
 const draft=await m.prepare(new File([readFileSync('authoring/template/Growbunga-Master-Rig.glb')],'canonical.glb'))
 const registered=m.commit(draft,guessJoints([...draft.names]),'canonical');draft.release()
 const c=m.create(registered.model),f=new Fighter(0,registered.model,0,0)
 assert.equal(typeof c.poseMotion,'function','registry dropped canonical motion capability')
 const bone=c.root.getObjectByName('LeftForearm');const base=bone.quaternion.clone();c.poseMotion(f,{id:'A01',phase:.5});assert.ok(bone.quaternion.angleTo(base)>.01)
 c.dispose();const after=bone.quaternion.clone();c.poseMotion(f,{id:'A01',phase:.25});assert.ok(bone.quaternion.angleTo(after)<1e-6);assert.equal(m.snapshot().instances,0);m.remove(registered.model)
 const legacy=await m.prepare(new File([makeGlbFixture('validWeighted').buffer],'legacy.glb'));const legacyRegistered=m.commit(legacy,guessJoints([...legacy.names]),'legacy');legacy.release();const l=m.create(legacyRegistered.model);assert.equal(l.poseMotion,undefined);l.dispose();m.remove(legacyRegistered.model)
})
