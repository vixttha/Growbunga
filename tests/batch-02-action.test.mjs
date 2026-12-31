import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import * as T from 'three';import {decodeFighter,guessJoints} from '../src/characters/import.ts';import {Arena,Fighter} from '../src/game/arena.ts';import {MotionTimeline} from '../src/characters/motion-timeline.ts';
globalThis.self=globalThis;globalThis.createImageBitmap=async()=>({width:1024,height:1024,close(){}});
const profiles=[[0,0,0,0,0],[12,4,8,12,4],[0,9,0,9,9],[9,0,9,0,9],[12,12,12,12,12]];
const asset=await decodeFighter(Uint8Array.from(readFileSync('assets/fighters/frank.glb')).buffer);
const costume=asset.create(guessJoints(asset.names));const box=new T.Box3();
const fixture={wave:0,session:'preview',combatCt:0,presentationAllowed:true,motionProfile:'frank',combo:{lastCombo:null,lastComboAt:0,lastAbility:null,comboCount:0,chain:''}};
const skin=()=>{costume.root.updateMatrixWorld(true);const b=box.setFromObject(costume.root,true);assert.ok([...b.min.toArray(),...b.max.toArray()].every(Number.isFinite));assert.ok(b.min.y>=-.0091,'actual floor '+b.min.y);return costume.root.matrixWorld.elements.slice()};
for(const [id,part] of [['A01',0],['A02',1]])test(id+' real accepted attack: visible formation, impact and recovery remain authoritative',()=>{
 for(const levels of profiles){
  const arena=new Arena('Survival',0,()=>{},{kind:'preview'}),f=arena.player,t=new MotionTimeline();f.levels=[...levels];f.x=0;f.z=0;f.facing=0;t.update([f],.4,undefined,fixture);assert.equal(arena.queueAttack(part,0),true);
  const hands=[];let active=0,landed=0;
  for(let i=0;i<60;i++){arena.step(1/60,0,0,0);t.update([f],1/60,undefined,{...fixture,combatCt:arena.combatCt});const sel=t.selection(f);if(sel?.id!==id)continue;active++;landed+=Number(f.attacks.some(a=>a.part===part&&a.landed));const before=JSON.stringify(f);costume.poseMotion(f,sel);skin();assert.equal(JSON.stringify(f),before);const bone=costume.root.getObjectByName(part?'RightHand':'LeftHand');hands.push(bone.getWorldPosition(new T.Vector3()));}
  assert.ok(active>=5&&landed>0);assert.ok(hands.some(p=>p.distanceTo(hands[0])>.025),'visible arm failed to move');assert.equal(f.kills,0);assert.equal(f.levels[part],levels[part]);
 }
});
for(const [id,part,signatureContext] of [['K01',0,false],['K05',4,false],['FRK04',4,true]])test(id+' actual defeat state, floor and terminal hold across growth and directions',()=>{
 for(const levels of profiles)for(const angle of [0,Math.PI/2,Math.PI,Math.PI*1.5]){
  const f=new Fighter(0,0,0,0),t=new MotionTimeline();f.levels=[...levels];f.facing=0;const context={...fixture,signatureContext};t.update([f],.4,undefined,context);f.death={part,stomp:false,age:0,duration:.6,angle,startX:0,startZ:0};
  const poses=[];for(let i=0;i<=12;i++){f.death.age=.6*i/12;t.update([f],1/60,undefined,context);const s=t.selection(f);assert.equal(s.id,i===12?'S04':id);if(i===12)assert.equal(s.holdSource,id);const before=JSON.stringify(f);costume.poseMotion(f,s);assert.equal(JSON.stringify(f),before);poses.push(JSON.stringify(skin()));}
  assert.ok(new Set(poses).size>=10,'frozen death animation');
 }
});
test.after(()=>{costume.dispose();asset.dispose()});
