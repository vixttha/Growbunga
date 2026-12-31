import test from 'node:test';
import assert from 'node:assert/strict';
import {Arena,Fighter} from '../src/game/arena.ts';
import {MotionTimeline} from '../src/characters/motion-timeline.ts';
const context=a=>({mode:a.mode,wave:a.wave,session:'preview',combatCt:a.combatCt,presentationAllowed:true,motionProfile:'frank',combo:{lastCombo:null,lastComboAt:0,lastAbility:null,comboCount:0,chain:''}});
function setup(part,count=1){
 const t=new MotionTimeline(),events=[];
 const a=new Arena('Survival',0,e=>{events.push(e);t.observeImpact(e);},{kind:'preview'});
 const f=a.player;
 f.x=f.z=0;f.facing=Math.PI;
 a.enemies=Array.from({length:count},(_,i)=>new Fighter(i+1,0,(i-(count-1)/2)*.65,-1.5,1));
 for(const x of a.enemies)x.wait=x.stun=9999;
 t.update(a.visualFighters,.5,undefined,context(a));
 assert.equal(a.queueAttack(part,Math.PI),true);
 for(let i=0;i<60&&events.length===0;i++){a.stepFixed(0,0,Math.PI);const before=JSON.stringify(f);t.update(a.visualFighters,1/60,undefined,context(a));assert.equal(JSON.stringify(f),before);}
 return {a,f,t,events};
}
for(let part=0;part<5;part++){
 test('G0'+(part+1)+' real committed growth preserves primary attack',()=>{
  const {a,f,t,events}=setup(part);
  assert.equal(f.kills,1);assert.equal(f.levels[part],1);assert.equal(events[0].swingKills,1);assert.equal(events[0].firstInSwing,true);
  assert.equal(t.selection(f).id,'A0'+(part+1));
  assert.equal(t.selection(f).growth?.id,'G0'+(part+1),'missing actual growth cue');
  assert.equal(a.faulted,false);
 });
}
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {decodeFighter,guessJoints} from '../src/characters/import.ts';
import {createCanonicalPose} from '../src/characters/canonical-pose.ts';
globalThis.self=globalThis;
globalThis.createImageBitmap=async()=>({width:1024,height:1024,close(){}});
const bones=['LeftUpperArm','RightUpperArm','LeftUpperLeg','RightUpperLeg','Neck'];
const profiles=[[0,0,0,0,0],[12,4,8,12,4],[0,9,0,9,9],[9,0,9,0,9],[10,10,10,10,10]];
const asset=await decodeFighter(Uint8Array.from(readFileSync('assets/fighters/frank.glb')).buffer);
const c=asset.create(guessJoints(asset.names)),f=new Fighter(0,0,0,0);
for(let part=0;part<5;part++)test('G0'+(part+1)+' actual Frank skin growth interpolates only earning region with exact endpoints',()=>{
 for(const profile of profiles){
  f.levels=[...profile];f.levels[part]=Math.min(11,profile[part])+1;
  const before=JSON.stringify(f),base=f.levels[part]-1,to=f.levels[part];
  const s=(phase)=>{c.poseMotion(f,{id:'G0'+(part+1),phase});c.root.updateMatrixWorld(true);const box=new T.Box3().setFromObject(c.root,true);assert.ok([...box.min.toArray(),...box.max.toArray()].every(Number.isFinite));assert.ok(box.min.y>=-.0091,JSON.stringify({part,profile,phase,y:box.min.y}));assert.equal(JSON.stringify(f),before);return bones.map(n=>c.root.getObjectByName(n).scale.toArray()).flat().concat(c.root.getObjectByName('Head').position.toArray());};
  const a=s(0),b=s(1),m=s(.5);assert.ok(a.some((n,i)=>Math.abs(n-b[i])>.0001),'actual region frozen');assert.ok(m.some((n,i)=>Math.abs(n-a[i])>.0001)&&m.some((n,i)=>Math.abs(n-b[i])>.0001),'missing intermediate pose');
  for(let i=0;i<5;i++)if(i!==part)assert.deepEqual(a.slice(i*3,i*3+3),b.slice(i*3,i*3+3),'unrelated growth');
  assert.ok(m.every((v,i)=>v>=Math.min(a[i],b[i])-1e-8&&v<=Math.max(a[i],b[i])+1e-8));
  f.levels[part]=base;c.poseMotion(f,{id:'G0'+(part+1),phase:1});c.root.updateMatrixWorld(true);
  const end=bones.map(n=>c.root.getObjectByName(n).scale.toArray()).flat().concat(c.root.getObjectByName('Head').position.toArray());assert.deepEqual(end,a);f.levels[part]=to;
 }
});
test('multi-kill receipt aggregates once; duplicate receipt cannot restart cue; zero dt cannot age it',()=>{
 const {a,f,t,events}=setup(1,2);assert.equal(f.kills,2);assert.equal(events.length,2);const cue=t.selection(f).growth;assert.equal(cue.from,0);assert.equal(cue.to,2);
 t.observeImpact(events[0]);t.update(a.visualFighters,0,undefined,context(a));assert.deepEqual(t.selection(f).growth,cue);
 for(let i=0;i<12;i++)t.update(a.visualFighters,1/60,undefined,context(a));assert.equal(t.selection(f).growth,undefined);
 t.observeImpact(events[0]);t.update(a.visualFighters,0,undefined,context(a));assert.equal(t.selection(f).growth,undefined);
});
test('growth cue is suppressed by reduced motion, session reset and terminal state',()=>{
 let x=setup(0);x.t.update(x.a.visualFighters,0,undefined,{...context(x.a),presentationAllowed:false});assert.equal(x.t.selection(x.f).growth,undefined);
 x=setup(2);x.t.clear();x.t.update(x.a.visualFighters,0,undefined,context(x.a));assert.equal(x.t.selection(x.f).growth,undefined);
 x=setup(4);x.f.hp=0;x.f.death={part:4,stomp:false,age:0,duration:.6,angle:0,startX:0,startZ:0};x.t.update(x.a.visualFighters,0,undefined,context(x.a));assert.equal(x.t.selection(x.f).growth,undefined);
});
test('all six exact template skin fixtures support G01–G05 without production admission',async()=>{
 for(let i=1;i<=6;i++){
  const a=await decodeFighter(Uint8Array.from(readFileSync('authoring/template/presets/skin/GB-T0'+i+'/Skin.glb')).buffer),costume=a.create(guessJoints(a.names)),f=new Fighter(0,0,0,0);
  try{
   assert.equal(costume.poseMotion,undefined);costume.pose(f,0);costume.root.updateMatrixWorld(true);
   const rig=costume.root.children[0],model=rig.children[0],joints=[];costume.root.traverse(o=>{if(o.isBone)joints.push(o);});
   const selected=bones.map(n=>joints.find(b=>b.name===n));const canonical=createCanonicalPose(costume.root,rig,model,selected,joints,rig.scale.x);assert.ok(canonical);
   for(let part=0;part<5;part++)for(const level of [1,6,12]){
    f.levels=[...profiles[0]];f.levels[part]=level;
    const measurements=[];
    for(const phase of [0,.25,.5,.75,1]){canonical.prepareGrowth(f.levels,part,level-1,level,phase);costume.root.updateMatrixWorld(true);const box=new T.Box3().setFromObject(costume.root,true);assert.ok(box.min.y>=-.0091);assert.ok([...box.min.toArray(),...box.max.toArray()].every(Number.isFinite));measurements.push(part===4?joints.find(b=>b.name==='Head').position.length():selected[part].scale.length());}
    assert.ok(measurements.at(-1)>measurements[0]);assert.ok(measurements.every((v,j)=>j===0||v>=measurements[j-1]-1e-9));
   }
  }finally{costume.dispose();a.dispose();}
 }
});
test('nonlethal and missed attacks never start growth presentation',()=>{
 for(const target of [{x:0,z:-1.5,hp:100},{x:10,z:10,hp:1}]){
  const timeline=new MotionTimeline(),a=new Arena('Survival',0,e=>timeline.observeImpact(e),{kind:'preview'}),f=a.player;
  f.x=f.z=0;f.facing=Math.PI;const enemy=new Fighter(1,0,target.x,target.z,target.hp);enemy.wait=enemy.stun=9999;a.enemies=[enemy];timeline.update(a.visualFighters,.5,undefined,context(a));assert.equal(a.queueAttack(0,Math.PI),true);
  for(let i=0;i<50;i++){a.stepFixed(0,0,Math.PI);timeline.update(a.visualFighters,1/60,undefined,context(a));assert.equal(timeline.selection(f).growth,undefined);}
  assert.equal(f.kills,0);assert.equal(f.levels[0],0);
 }
});
test('actual growth survives a same-tick wave transition and practice target replacement, without replaying stale events',()=>{
 for(const kind of ['live','practice']){
  const timeline=new MotionTimeline(),events=[],a=new Arena('Survival',0,e=>{events.push(e);timeline.observeImpact(e);},{kind}),f=a.player;
  f.x=f.z=0;f.facing=Math.PI;const enemy=new Fighter(1,0,0,-1.5,1);enemy.wait=enemy.stun=9999;a.enemies=[enemy];
  const ctx=()=>({...context(a),session:kind,practiceTarget:kind==='practice'?a.enemies[0]?.id:undefined});
  timeline.update(a.visualFighters,.5,undefined,ctx());assert.equal(a.queueAttack(0,Math.PI),true);
  for(let i=0;i<60&&events.length===0;i++){a.stepFixed(0,0,Math.PI);timeline.update(a.visualFighters,1/60,undefined,ctx());}
  assert.equal(f.kills,1);assert.equal(timeline.selection(f).growth?.id,'G01');
 }
});
test.after(()=>{c.dispose();asset.dispose();});
