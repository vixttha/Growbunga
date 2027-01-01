import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {Box3} from 'three';
import {decodeFighter,guessJoints} from '../src/characters/import.ts';
import {Arena,Fighter} from '../src/game/arena.ts';
import {COMBOS} from '../src/game/combos.ts';
import {MotionTimeline} from '../src/characters/motion-timeline.ts';
import {composeMotion} from '../src/characters/motion-expansion.ts';
globalThis.self=globalThis;
globalThis.createImageBitmap=async()=>({width:1024,height:1024,close(){}});
const asset=await decodeFighter(Uint8Array.from(readFileSync('assets/fighters/frank.glb')).buffer);
const model=asset.create(guessJoints(asset.names)),witnesses=new Map();
const roles=['T01','T02','T03','T04','T05','T06','T07','T08','T09','T10','B01','C01','C02','C03','S06','S07','S08','S10','S11','U01'];
const capture=(f,s)=>{
 if(!s)return;
 const id=roles.includes(s.overlay?.id)?s.overlay.id:s.id;
 if(!roles.includes(id))return;
 const phase=s.overlay?.id===id?s.overlay.phase:s.phase,row=witnesses.get(id)??{frames:0,samples:[],visible:0};row.frames++;
 if(s.overlay?.id===id){
  const primary=composeMotion({...s,overlay:undefined,blend:undefined}),composed=composeMotion({...s,blend:undefined});
  for(const [bone,q] of Object.entries(primary))assert.deepEqual(composed[bone],q,id+' reserved '+bone);
  if(JSON.stringify(primary)!==JSON.stringify(composed))row.visible++;
 }
 if(row.samples.length<3&&phase>=.15+row.samples.length*.22)row.samples.push({f:structuredClone(f),s:structuredClone(s)});
 witnesses.set(id,row);
};
const letters='JKQEH';
function fixture(mode='Survival',session={kind:'live'}){
 const g=new Arena(mode,0,()=>{},session),t=new MotionTimeline(),f=g.player;f.x=f.z=f.facing=0;
 const ctx=()=>({mode:g.mode,result:g.result,wave:g.wave,session:g.session.kind,practiceTarget:g.enemies[0]?.id,combatCt:g.combatCt,playerReady:g.playerReady,emoteAllowed:true,presentationAllowed:true,combo:g.combos.snapshot(g.combatCt,f.kills)});
 const tick=()=>{if(g.result)g.stepVisuals(1/60);else g.stepFixed(0,0,0,[]);t.update(g.visualFighters,1/60,g.result==='win'?f:undefined,ctx());const s=t.selection(f);capture(f,s);return s;};
 return {g,t,f,ctx,tick};
}
const only=process.env.ROLE_ID;
if(!only||/^[TBC]/.test(only)){
 for(const recipe of COMBOS){
  const {g,tick}=fixture(),victim=new Fighter(20,0,0,1.2,1000),sentinel=new Fighter(21,0,12,12,10000);
  victim.wait=victim.stun=sentinel.wait=sentinel.stun=9999;g.enemies=[victim,sentinel];
  for(const c of recipe.seq){victim.x=0;victim.z=1.2;assert.ok(g.queueAttack(letters.indexOf(c),0));for(let i=0;i<120;i++){tick();if(g.playerReady)break;}}
  assert.equal(g.combos.snapshot(g.combatCt,g.player.kills).lastCombo,recipe.id);
 }
 const {g,f,tick}=fixture('Survival',{kind:'practice',drill:'duel',trialKills:3});
 for(const c of 'JQH'){g.enemies[0].x=0;g.enemies[0].z=1.2;assert.ok(g.queueAttack(letters.indexOf(c),0));for(let i=0;i<120;i++){tick();if(g.playerReady)break;}}
 assert.equal(g.combos.snapshot(g.combatCt,f.kills).lastAbility,'MOMENTUM');
}
if(!only||/^S/.test(only)){
 const {g,tick}=fixture();for(let i=0;i<60;i++)tick();for(let i=0;i<4;i++){g.enemies=[];g.spawn();tick();}for(let i=0;i<110;i++)tick();assert.equal(g.wave,5);
 const p=fixture('Survival',{kind:'practice',drill:'relay'});for(let i=0;i<60;i++)p.tick();const id=p.g.enemies[0].id;p.g.enemies[0].x=0;p.g.enemies[0].z=1.2;assert.ok(p.g.queueAttack(0,0));for(let i=0;i<150;i++)p.tick();assert.notEqual(p.g.enemies[0].id,id);
 for(const mode of ['Boss Fight','Height Race']){
  const x=fixture(mode);for(const e of x.g.enemies){e.x=10;e.z=10;e.wait=99999;}for(let i=0;i<60;i++)x.tick();
  if(mode==='Boss Fight'){for(let i=0;i<3;i++){x.g.enemies=[];x.g.spawn();x.tick();}assert.ok(x.g.enemies[0].boss);x.g.enemies[0].x=0;x.g.enemies[0].z=1.2;x.g.enemies[0].hp=1;x.g.enemies[0].wait=99999;}
  else{x.f.kills=20;x.g.enemies=[new Fighter(100,0,0,1.2,1)];x.g.enemies[0].wait=99999;}
  assert.ok(x.g.queueAttack(0,0));for(let i=0;i<180;i++)x.tick();assert.equal(x.g.result,'win');
  if(mode==='Height Race'){assert.ok(x.t.requestRetryGesture(x.f,x.ctx()));for(let i=0;i<90;i++)x.tick();}
 }
}
if(!only||only==='U01'){
 const {g,f,tick}=fixture();const sentinel=new Fighter(100,0,12,12,10000);sentinel.wait=sentinel.stun=99999;g.enemies=[sentinel];for(let i=0;i<60;i++)tick();
 for(const [i,part] of [0,1,2].entries()){const enemy=new Fighter(101+i,0,0,1.2,1);enemy.wait=enemy.stun=99999;g.enemies.push(enemy);assert.ok(g.queueAttack(part,0));for(let j=0;j<175;j++)tick();}
 assert.ok(g.combos.snapshot(g.combatCt,f.kills).abilities.MOMENTUM.unlocked);
}
for(const id of roles.filter(id=>!only||id===only))test(id+' accepted actual Arena cue and posed skin across growth',()=>{
 const r=witnesses.get(id);assert.ok(r&&r.frames>1&&r.samples.length>0,id+' no actual witness');
 if(/^[TBC]|^S10$|^U01$/.test(id))assert.ok(r.visible>0,id+' invisible accent');
 for(const sample of r.samples)for(const levels of [[0,0,0,0,0],[0,9,0,9,9],[9,0,9,0,9]]){
  const f=Object.assign(new Fighter(0,0,0,0),structuredClone(sample.f));f.levels=levels;const before=JSON.stringify(f);
  model.poseMotion(f,sample.s);model.root.updateMatrixWorld(true);assert.equal(JSON.stringify(f),before);
  const box=new Box3().setFromObject(model.root,true);assert.ok([...box.min.toArray(),...box.max.toArray()].every(Number.isFinite));
  assert.ok(box.min.y>=-.0091,JSON.stringify({id,levels,phase:sample.s.phase,overlay:sample.s.overlay,floor:box.min.y}));
 }
});
test.after(()=>{if(process.env.ACTUAL_WITNESS_PATH){assert.ok(only);const r=witnesses.get(only);assert.ok(r);writeFileSync(process.env.ACTUAL_WITNESS_PATH,JSON.stringify({role:only,frames:r.frames,visible:r.visible,samples:r.samples}));}model.dispose();asset.dispose();});
