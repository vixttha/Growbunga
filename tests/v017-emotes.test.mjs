// A05 test-first contract; locked semantic IDs, actual authored source and interruption safety.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Fighter} from '../src/game/arena.ts';
import {motionRoles,motionSources,sampleMotion} from '../src/characters/motion-foundation.ts';
import {MotionTimeline} from '../src/characters/motion-timeline.ts';
const ids=Array.from({length:36},(_,i)=>'E'+String(i+1).padStart(2,'0'));
const first64=readFileSync(new URL('../authoring/template/role-registry.csv',import.meta.url),'utf8').split(/\r?\n/).map(x=>x.split(',')).filter(x=>x[1]==='shared'&&x[2]==='100'&&!/^E\d\d$/.test(x[0])).map(x=>x[0]);
assert.equal(first64.length,64);
const context=(ready=true,session='practice')=>({wave:1,session,combatCt:0,playerReady:ready,emoteAllowed:ready,combo:{lastCombo:null,lastComboAt:0,lastAbility:null,comboCount:0,chain:''}});
function fixture(){const f=new Fighter(0,0,0,0),t=new MotionTimeline();for(let i=0;i<60;i++)t.update([f],1/60,undefined,context());return {f,t}}
test('A05 keeps 64 roles and adds exactly 36 distinct original authored emotes',()=>{
 assert.deepEqual(Object.keys(motionRoles).filter(id=>!id.startsWith('FRK')&&!/^S(?:08|09|10|11)$/.test(id)&&!/^U0[1-4]$/.test(id)).sort(),[...first64,...ids,...Array.from({length:6},(_,i)=>'M'+String(16+i)),...Array.from({length:6},(_,i)=>'H'+String(8+i).padStart(2,'0'))].sort());
 const traces=new Set();
 for(const id of ids){
  const role=motionRoles[id]; assert.equal(role?.method,'authored',id);
  assert.equal(role?.mode,'O',id);assert.ok(Object.hasOwn(motionSources,role.source),id);
  const samples=Array.from({length:17},(_,i)=>sampleMotion(id,i/16));
  for(const pose of samples)for(const q of Object.values(pose))assert.ok(q.length===4&&q.every(Number.isFinite)&&Math.abs(Math.hypot(...q)-1)<1e-6,id);
  const moving=samples.some(pose=>Object.values(pose).some(q=>Math.abs(q[3])<.995));
  assert.ok(moving,id+' must have real motion');
  const trace=JSON.stringify(samples);assert.ok(!traces.has(trace),id+' duplicate choreography');traces.add(trace);
 }
 assert.equal(traces.size,36);
});
test('A05 permits selection only for an eligible player, valid emote ID and safe state',()=>{
 const {f,t}=fixture();
 assert.equal(t.requestEmote(f,'NOT_A_ROLE',context()),false);
 assert.equal(t.requestEmote(f,'A01',context()),false);
 assert.equal(t.requestEmote(f,'E01',context(false)),false);
 assert.equal(t.requestEmote(new Fighter(1,0,0,0),'E01',context()),false);
 assert.equal(t.requestEmote(f,'E01',context()),true);
 t.update([f],1/60,undefined,context());assert.equal(t.selection(f).id,'E01');
});
test('A05 emote must not age on zero-time renderer reconciliation and must end',()=>{
 const {f,t}=fixture();assert.equal(t.requestEmote(f,'E03',context()),true);t.update([f],1/60,undefined,context());
 const first=t.selection(f);
 for(let i=0;i<25;i++)t.update([f],0,undefined,context());
 assert.deepEqual(t.selection(f),first);
 for(let i=0;i<600;i++)t.update([f],1/60,undefined,context());
 assert.notEqual(t.selection(f).id,'E03');
});
for(const [reason,act] of [
 ['move',({f})=>{f.moving=true;f.x+=.1}],
 ['attack',({f})=>{f.attacks=[{part:0,windup:.13,elapsed:0,landed:false,stomp:false,id:1,angle:0}]}],
 ['hit',({f,t})=>t.hit(f.id,0,false)],
 ['stun',({f})=>{f.stun=1}],
 ['KO',({f})=>{f.hp=0;f.death={part:1,stomp:false,age:0,duration:.6,angle:0,startX:0,startZ:0}}],
 ['explicit cancel',({f,t})=>t.cancelEmote(f)]
]){
 test('A05 cancels for '+reason+' and never resumes automatically',()=>{
  const q=fixture(),{f,t}=q;
  assert.equal(t.requestEmote(f,'E02',context()),true);t.update([f],1/60,undefined,context());assert.equal(t.selection(f).id,'E02');
  act(q);t.update([f],1/60,undefined,context());assert.notEqual(t.selection(f).id,'E02');
  for(let i=0;i<40;i++)t.update([f],1/60,undefined,context());
  assert.notEqual(t.selection(f).id,'E02');
 });
}
test('A05 cancels when pending attack/recovery, state exit, reset or fighter replacement makes playback ineligible',()=>{
 const {f,t}=fixture();assert.equal(t.requestEmote(f,'E04',context()),true);t.update([f],1/60,undefined,context());
 t.update([f],1/60,undefined,context(false));assert.notEqual(t.selection(f).id,'E04');
 t.clear();assert.equal(t.selection(f),undefined);
 const next=new Fighter(0,0,0,0);t.update([next],1/60,undefined,context());assert.notEqual(t.selection(next).id,'E04');
});
test('A05 actual Arena simulation is identical with and without voluntary emote playback',async()=>{
 const {Arena}=await import('../src/game/arena.ts');const a=new Arena('Survival',0,()=>{},{kind:'practice',drill:'duel'}),b=new Arena('Survival',0,()=>{},{kind:'practice',drill:'duel'}),ta=new MotionTimeline(),tb=new MotionTimeline();
 const tick=(g,t,move=0)=>{g.stepFixed(move,0,0,[]);t.update(g.visualFighters,1/60,undefined,{...context(g.playerReady),combatCt:g.combatCt,practiceTarget:g.enemies[0]?.id,combo:g.combos.snapshot(g.combatCt,g.player.kills)})};
 const snap=g=>({player:g.player,enemies:g.enemies,corpses:g.corpses,time:g.time,combatTick:g.combatTick,wave:g.wave,result:g.result,combos:g.combos.snapshot(g.combatCt,g.player.kills)});
 for(let i=0;i<60;i++){tick(a,ta);tick(b,tb)}
 for(const id of ids){assert.ok(ta.requestEmote(a.player,id,context(a.playerReady)),id);for(let i=0;i<180;i++){tick(a,ta);tick(b,tb);assert.deepEqual(snap(a),snap(b),id)}}
 assert.ok(ta.requestEmote(a.player,'E01',context(a.playerReady)));tick(a,ta);tick(b,tb);assert.ok(a.queueAttack(0,0));assert.ok(b.queueAttack(0,0));tick(a,ta);tick(b,tb);assert.equal(ta.selection(a.player).id,'A01');assert.deepEqual(snap(a),snap(b));
});
test('A05 aiming in place is not a movement command and does not cancel emotes',()=>{
 const {f,t}=fixture();assert.equal(t.requestEmote(f,'E01',context()),true);
 // Same exact failure family as real browser: UI click moves the aim before the next tick.
 f.facing+=1.2;t.update([f],1/60,undefined,context());
 assert.equal(t.selection(f).id,'E01');
 t.cancelEmote(f);t.update([f],1/60,undefined,context());
 assert.equal(t.requestEmote(f,'E02',context()),true,'turn-only state must be eligible');
 t.update([f],1/60,undefined,context());assert.equal(t.selection(f).id,'E02');
});
