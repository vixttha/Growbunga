import test from 'node:test';import assert from 'node:assert/strict';
import {Arena,Fighter} from '../src/game/arena.ts'
import {MotionTimeline} from '../src/characters/motion-timeline.ts'
import {isSignatureEmote} from '../src/characters/signature-sources.ts'
const fixture=(mode,session={kind:'live'},enabled=true)=>{
 const g=new Arena(mode,0,()=>{},session),t=new MotionTimeline();g.player.x=g.player.z=g.player.facing=0
 for(const e of g.enemies){e.x=e.z=12;e.wait=e.stun=99999}
 const c=(patch={})=>({mode:g.mode,result:g.result,wave:g.wave,session:g.session.kind,combatCt:g.combatCt,playerReady:g.playerReady,emoteAllowed:true,presentationAllowed:true,motionProfile:'frank',signatureContext:enabled,combo:g.combos.snapshot(g.combatCt,g.player.kills),...patch})
 const tick=(patch={})=>{if(g.result)g.stepVisuals(1/60);else g.stepFixed(0,0,0,[]);t.update(g.visualFighters,1/60,g.result==='win'?g.player:undefined,c(patch));return t.selection(g.player).id}
 return {g,t,c,tick}
}
test('A13 boss entrance variant is Frank-only, contextual, opt-in and immediately interruptible',()=>{
 const {g,t,tick,c}=fixture('Boss Fight');assert.equal(tick(),'FRK13')
 assert.equal(isSignatureEmote('FRK13'),false);assert.equal(t.requestEmote(g.player,'FRK13',c()),false)
 assert.equal(fixture('Boss Fight',undefined,false).tick(),'S01');assert.equal(fixture('Boss Fight').tick({motionProfile:'shared'}),'S01')
 assert.equal(fixture('Survival').tick(),'FRK02')
 assert.ok(g.queueAttack(0,0));for(let i=0;i<90;i++)assert.notEqual(tick(),'FRK13')
})
test('A13 training idle requires sustained quiet practice and keeps earlier ordinary Frank idle',()=>{
 const {g,t,tick,c}=fixture('Survival',{kind:'practice',drill:'duel'});let roles=[];for(let i=0;i<330;i++)roles.push(tick())
 assert.ok(roles.slice(0,60).includes('FRK01'));assert.ok(roles.includes('FRK14'))
 assert.equal(isSignatureEmote('FRK14'),false)
 if(t.selection(g.player).id==='FRK14')assert.equal(t.requestEmote(g.player,'FRK05',c()),true)
 const live=fixture('Survival');for(let i=0;i<330;i++)assert.notEqual(live.tick(),'FRK14')
})
test('A13 shield pose requires actual low HP and preserves accepted attacks',()=>{
 const {g,tick}=fixture('Survival');for(let i=0;i<60;i++)tick();g.player.hp=g.player.maxHP*.2
 assert.equal(tick(),'FRK15');assert.equal(isSignatureEmote('FRK15'),false)
 assert.ok(g.queueAttack(0,0));assert.match(tick(),/^A/);g.player.hp=g.player.maxHP
 for(let i=0;i<180;i++)assert.notEqual(tick(),'FRK15')
})
test('A13 actual real Height Race win retains FRK03 then new FRK16 then S09, no gameplay mutation',()=>{
 const {g,tick}=fixture('Height Race');g.player.kills=20;g.enemies=[new Fighter(100,0,0,1.2,1)];g.enemies[0].wait=99999
 assert.ok(g.queueAttack(0,0));const rows=[];for(let i=0;i<240;i++)rows.push(tick())
 assert.equal(g.result,'win');assert.ok(rows.indexOf('FRK03')>=0);assert.ok(rows.indexOf('FRK16')>rows.indexOf('FRK03'));assert.ok(rows.indexOf('S09')>rows.indexOf('FRK16'));assert.equal(isSignatureEmote('FRK16'),false)
})

test('A13 shared profiles, opt-out and comfort mode do not receive new contextual signature roles',()=>{
 for(const patch of [{motionProfile:'shared'},{signatureContext:false},{presentationAllowed:false}]){
  const start=fixture('Boss Fight');for(let i=0;i<30;i++)assert.notEqual(start.tick(patch),'FRK13')
  const practice=fixture('Survival',{kind:'practice',drill:'duel'});for(let i=0;i<240;i++)assert.notEqual(practice.tick(patch),'FRK14')
  const low=fixture('Survival');for(let i=0;i<60;i++)low.tick(patch);low.g.player.hp=low.g.player.maxHP*.2
  for(let i=0;i<60;i++)assert.notEqual(low.tick(patch),'FRK15')
  const race=fixture('Height Race');race.g.player.kills=20;race.g.enemies=[new Fighter(100,0,0,1.2,1)];race.g.enemies[0].wait=99999
  assert.ok(race.g.queueAttack(0,0));for(let i=0;i<240;i++)assert.notEqual(race.tick(patch),'FRK16')
  assert.equal(race.g.result,'win')
 }
})
test('A13 training idle restarts its quiet window after replacing the practice target',()=>{
 const {g,t,tick,c}=fixture('Survival',{kind:'practice',drill:'duel'});let seen=false
 for(let i=0;i<210;i++)seen = (tick({practiceTarget:100})==='FRK14') || seen
 assert.ok(seen)
 const first=tick({practiceTarget:101})
 assert.notEqual(first,'FRK14')
 for(let i=0;i<90;i++)assert.notEqual(tick({practiceTarget:101}),'FRK14')
 assert.ok(g.queueAttack(0,0));assert.notEqual(tick({practiceTarget:101}),'FRK14')
 for(let i=0;i<60;i++)assert.notEqual(tick({practiceTarget:101}),'FRK14')
 assert.equal(t.requestEmote(g.player,'FRK14',c()),false)
})

test('A13 presentation parity across all modes and immediate retry override',()=>{
 for(const mode of ['Survival','Boss Fight','Height Race']){
  const a=fixture(mode),b=fixture(mode,undefined,false)
  if(mode==='Height Race')for(const {g} of [a,b]){g.player.kills=20;g.enemies=[new Fighter(100,0,0,1.2,1)];g.enemies[0].wait=99999}
  const snap=g=>({player:g.player,enemies:g.enemies,corpses:g.corpses,time:g.time,combatTick:g.combatTick,wave:g.wave,result:g.result,combos:g.combos.snapshot(g.combatCt,g.player.kills)})
  for(let i=0;i<240;i++){
   if(i===3){assert.equal(a.g.queueAttack(0,0),b.g.queueAttack(0,0))}
   const id=a.tick();b.tick();assert.deepEqual(snap(a.g),snap(b.g))
   if(id==='FRK16'){assert.ok(a.t.requestRetryGesture(a.g.player,a.c()));assert.equal(a.tick(),'S11');b.tick();assert.deepEqual(snap(a.g),snap(b.g));break}
  }
 }
})
