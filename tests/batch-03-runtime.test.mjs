import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {decodeFighter,guessJoints} from '../src/characters/import.ts';
import {Arena,Fighter} from '../src/game/arena.ts';
import {MotionTimeline} from '../src/characters/motion-timeline.ts';
globalThis.self=globalThis;
globalThis.createImageBitmap=async()=>({width:1024,height:1024,close(){}});
const asset=await decodeFighter(Uint8Array.from(readFileSync('assets/fighters/frank.glb')).buffer);
const c=asset.create(guessJoints(asset.names));
const profiles=[[0,0,0,0,0],[0,9,0,9,9],[9,0,9,0,9],[12,4,8,12,4],[12,12,12,12,12]];
const context=a=>({mode:a.mode,wave:a.wave,session:a.session.kind,combatCt:a.combatCt,presentationAllowed:true,motionProfile:'frank',combo:{lastCombo:null,lastComboAt:0,lastAbility:null,comboCount:0,chain:''}});
function posed(f,s){
 const before=JSON.stringify(f);c.poseMotion(f,s);c.root.updateMatrixWorld(true);const box=new T.Box3().setFromObject(c.root,true);assert.equal(JSON.stringify(f),before);assert.ok([...box.min.toArray(),...box.max.toArray()].every(Number.isFinite));assert.ok(box.min.y>=-.0091,JSON.stringify({id:s.id,phase:s.phase,levels:f.levels,floor:box.min.y}));return box;
}
for(const [id,part] of [['A03',2],['A04',3],['A05',4]])test(id+' actual arena accepted attack and impact across growth profiles',()=>{
 for(const levels of profiles){
  const t=new MotionTimeline(),events=[],a=new Arena('Survival',0,e=>{events.push(e);t.observeImpact(e);},{kind:'preview'}),f=a.player;
  f.x=f.z=0;f.facing=Math.PI;f.levels=[...levels];if(part<4)f.levels[part]=Math.min(3,f.levels[part]);
  const v=new Fighter(1,0,0,-1.7,1);v.wait=v.stun=9999;a.enemies=[v];t.update(a.visualFighters,.5,undefined,context(a));
  assert.equal(a.queueAttack(part,Math.PI),true);
  let active=0,landed=0,growth=0;const points=[];
  for(let i=0;i<90;i++){a.stepFixed(0,0,Math.PI);t.update(a.visualFighters,1/60,undefined,context(a));const s=t.selection(f);if(s?.id!==id)continue;active++;landed+=Number(f.attacks.some(x=>x.landed));growth+=Number(!!s.growth);posed(f,s);points.push(c.root.getObjectByName(part===2?'LeftFoot':part===3?'RightFoot':'Head').getWorldPosition(new T.Vector3()));}
  assert.ok(active>=5&&landed>0);assert.equal(events.filter(e=>e.killed).length,1);assert.ok(points.some(p=>p.distanceTo(points[0])>.025),JSON.stringify({id,levels:f.levels,displacement:Math.max(...points.map(p=>p.distanceTo(points[0])))} ));assert.equal(f.kills,1);assert.equal(a.faulted,false);if(levels[part]<12)assert.ok(growth>0);
 }
});
for(const [id,part,stomp] of [['K02',1,false],['K03',2,false],['K04',3,false],['K06',2,true],['K07',3,true]])test(id+' accepted actual knockout and stable S04 terminal hold',()=>{
 for(const levels of profiles){
  const t=new MotionTimeline(),a=new Arena('Survival',0,e=>t.observeImpact(e),{kind:'preview'}),f=a.player;
  f.x=f.z=0;f.facing=0;f.hp=1;f.levels=[...levels];const npc=new Fighter(1,0,0,-2,100);npc.levels[part]=stomp?4:0;npc.wait=9999;a.enemies=[npc];
  t.update(a.visualFighters,.5,undefined,context(a));a.strike(npc,part,0);for(let i=0;i<90&&!f.death;i++){a.stepFixed(0,0,0);t.update(a.visualFighters,1/60,undefined,context(a));}
  assert.ok(f.death);assert.equal(f.death.part,part);assert.equal(f.death.stomp,stomp);
  const states=[];for(let i=0;i<=12;i++){f.death.age=f.death.duration*i/12;t.update(a.visualFighters,1/60,undefined,context(a));const s=t.selection(f);assert.equal(s.id,i===12?'S04':id);if(i===12)assert.equal(s.holdSource,id);posed(f,s);states.push(JSON.stringify(c.root.matrixWorld.elements));}
  assert.ok(new Set(states).size>=10);const held=JSON.stringify(c.root.matrixWorld.elements);t.update(a.visualFighters,0,undefined,context(a));posed(f,t.selection(f));assert.equal(JSON.stringify(c.root.matrixWorld.elements),held);
 }
});
test('S04 terminal boundary preserves every actual defeated source without abrupt skin displacement',()=>{
 const f=new Fighter(0,0,0,0),vec=new T.Vector3();
 const points=()=>{const p=[];c.root.traverse(o=>{if(o.isSkinnedMesh)for(let i=0;i<o.geometry.getAttribute('position').count;i++)p.push(...o.getVertexPosition(i,vec).applyMatrix4(o.matrixWorld).toArray());});return p;};
 for(const id of ['K01','K02','K03','K04','K05','K06','K07','FRK04'])for(const levels of [[0,0,0,0,0],[0,9,0,9,9],[9,0,9,0,9],[12,12,12,12,12]]){
  f.levels=levels;f.death={part:id==='K01'?0:id==='K02'?1:id==='K03'||id==='K06'?2:id==='K04'||id==='K07'?3:4,stomp:id==='K06'||id==='K07',age:.6,duration:.6,angle:0,startX:0,startZ:0};
  posed(f,{id,phase:1});const a=points();posed(f,{id:'S04',phase:1,holdSource:id});const b=points();let max=0;for(let i=0;i<a.length;i+=3)max=Math.max(max,Math.hypot(a[i]-b[i],a[i+1]-b[i+1],a[i+2]-b[i+2]));
  assert.ok(max<=.01,JSON.stringify({id,levels,max}));
 }
});
test.after(()=>{c.dispose();asset.dispose();});
