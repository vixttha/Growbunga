import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {Box3} from 'three';
import {decodeFighter,guessJoints} from '../src/characters/import.ts';
import {Arena,Fighter} from '../src/game/arena.ts';
import {MotionTimeline} from '../src/characters/motion-timeline.ts';
import {composeMotion} from '../src/characters/motion-expansion.ts';
import {selectMotion} from '../src/characters/motion-foundation.ts';
globalThis.self=globalThis;
globalThis.createImageBitmap=async()=>({width:1024,height:1024,close(){}});
const asset=await decodeFighter(Uint8Array.from(readFileSync('assets/fighters/frank.glb')).buffer);
const model=asset.create(guessJoints(asset.names)),witnesses=new Map();
const roles=['U02', 'U03', 'U04', 'M14', 'M15', 'E01', 'E02', 'E03', 'E07', 'E12', 'E14', 'E17', 'E18', 'E19', 'E25', 'E26', 'E31', 'E35', 'FRK05', 'FRK09'];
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
const only=process.env.ROLE_ID;
function fixture(session={kind:'live'},signatureContext=false){
 const g=new Arena('Survival',0,()=>{},session),t=new MotionTimeline(),f=g.player;
 f.x=f.z=f.facing=0;for(const e of g.enemies){e.x=10;e.z=10;e.wait=e.stun=99999;}
 const ctx=()=>({mode:g.mode,result:g.result,wave:g.wave,session:g.session.kind,practiceTarget:g.enemies[0]?.id,combatCt:g.combatCt,playerReady:g.playerReady,emoteAllowed:g.playerReady,presentationAllowed:true,motionProfile:'frank',signatureContext,combo:g.combos.snapshot(g.combatCt,f.kills)});
 const tick=()=>{g.stepFixed(0,0,0,[]);t.update(g.visualFighters,1/60,undefined,ctx());const s=t.selection(f);capture(f,s);return s;};
 for(let i=0;i<60;i++)tick();return {g,t,f,ctx,tick};
}
if(!only||only.startsWith('U')){
 const {g,f,tick}=fixture(),sentinel=new Fighter(100,0,12,12,10000);sentinel.wait=sentinel.stun=99999;g.enemies=[sentinel];
 for(const [i,part] of [0,1,2,3,0,1,4,0,1,2,2,2].entries()){
  const enemy=new Fighter(101+i,0,0,1.2,1);enemy.wait=enemy.stun=99999;g.enemies.push(enemy);const before=f.kills;
  assert.ok(g.queueAttack(part,0));for(let j=0;j<175;j++)tick();assert.ok(f.kills>before);
 }
 assert.ok(g.combos.snapshot(g.combatCt,f.kills).abilities.CROWD_BREAKER.unlocked);
 assert.ok(g.combos.snapshot(g.combatCt,f.kills).abilities.BIG_FINALE.unlocked);assert.equal(f.levels[2],4);
}
if(!only||only==='M14'){
 const f=new Fighter(0,0,0,0);
 for(const time of [.3,.74,1.18,1.6])capture(f,selectMotion({facing:f.facing,walk:f.walk,moving:f.moving,time,ready:false,lobby:true,attacks:f.attacks,death:f.death}));
}
if(!only||only==='M15'){const {tick}=fixture();for(let i=0;i<480;i++)tick();}
for(const id of roles.filter(x=>/^E|^FRK/.test(x)&&(!only||x===only))){
 const {g,t,f,ctx,tick}=fixture({kind:'practice',drill:'duel'},id.startsWith('FRK'));
 assert.ok(t.requestEmote(f,id,ctx()),id+' not accepted');for(let i=0;i<240;i++)tick();
 assert.notEqual(t.selection(f).id,id,id+' did not finish');assert.ok(t.requestEmote(f,id,ctx()));
 for(let i=0;i<30;i++)tick();assert.ok(g.queueAttack(0,0));assert.equal(tick().id,'A01',id+' blocked accepted attack');
 for(let i=0;i<80;i++)tick();assert.notEqual(t.selection(f).id,id,id+' replayed after interrupt');
}
for(const id of roles.filter(id=>!only||id===only))test(id+' actual selected cue across growth with no simulation mutation',()=>{
 const r=witnesses.get(id);assert.ok(r&&r.frames>1&&r.samples.length>0,id+' no actual witness');
 if(id.startsWith('U'))assert.ok(r.visible>0,id+' invisible accent');
 for(const sample of r.samples)for(const levels of [[0,0,0,0,0],[0,9,0,9,9],[9,0,9,0,9]]){
  const f=Object.assign(new Fighter(0,0,0,0),structuredClone(sample.f));f.levels=levels;const before=JSON.stringify(f);
  model.poseMotion(f,sample.s);model.root.updateMatrixWorld(true);assert.equal(JSON.stringify(f),before);
  const box=new Box3().setFromObject(model.root,true);assert.ok([...box.min.toArray(),...box.max.toArray()].every(Number.isFinite));
  assert.ok(box.min.y>=-.0091,JSON.stringify({id,levels,phase:sample.s.phase,overlay:sample.s.overlay,floor:box.min.y}));
 }
});
test.after(()=>{if(process.env.ACTUAL_WITNESS_PATH){assert.ok(only);const r=witnesses.get(only);assert.ok(r);writeFileSync(process.env.ACTUAL_WITNESS_PATH,JSON.stringify({role:only,frames:r.frames,visible:r.visible,samples:r.samples}));}model.dispose();asset.dispose();});
