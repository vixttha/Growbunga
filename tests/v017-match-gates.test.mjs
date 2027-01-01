import test from 'node:test';import assert from 'node:assert/strict';
import {Arena,Fighter} from '../src/game/arena.ts';
import {MotionTimeline} from '../src/characters/motion-timeline.ts';
const fixture=mode=>{const g=new Arena(mode,0),t=new MotionTimeline();g.player.x=0;g.player.z=0;
 const ctx=()=>({mode:g.mode,result:g.result,wave:g.wave,session:g.session.kind,combatCt:g.combatCt,playerReady:g.playerReady,emoteAllowed:true,combo:g.combos.snapshot(g.combatCt,g.player.kills)})
 const tick=()=>{if(g.result)g.stepVisuals(1/60);else g.stepFixed(0,0,0,[]);t.update(g.visualFighters,1/60,g.result==='win'?g.player:undefined,ctx());return t.selection(g.player)}
 for(const e of g.enemies){e.x=10;e.z=10;e.wait=99999}for(let i=0;i<60;i++)tick();return {g,t,ctx,tick}
};
for(const [mode,expected] of [['Boss Fight','S08'],['Height Race','S09']])test('actual match result selects '+expected,()=>{
 const {g,tick}=fixture(mode)
 if(mode==='Boss Fight'){for(let i=0;i<3;i++){g.enemies=[];g.spawn();tick()}assert.equal(g.wave,4);assert.ok(g.enemies[0].boss);g.enemies[0].x=0;g.enemies[0].z=1.2;g.enemies[0].hp=1;g.enemies[0].wait=99999}
 else {g.player.kills=20;g.enemies=[new Fighter(100,0,0,1.2,1)];g.enemies[0].wait=99999}
 assert.ok(g.queueAttack(0,0));const seen=[];for(let i=0;i<180;i++)seen.push(tick().id);assert.equal(g.result,'win');assert.ok(seen.includes(expected));assert.ok(!seen.includes(mode==='Boss Fight'?'S09':'S08'))
});
test('actual survival wave five milestone is a bounded presentation only',()=>{
 const {g,tick}=fixture('Survival');const before=g.player.kills;for(let i=0;i<4;i++){g.enemies=[];g.spawn();tick()}
 assert.equal(g.wave,5);const seen=[];for(let i=0;i<95;i++)seen.push(tick());assert.equal(g.player.kills,before);assert.ok(seen.some(s=>s.overlay?.id==='S10'));assert.ok(!seen.slice(-20).some(s=>s.overlay?.id==='S10'))
});
test('retry selection on real living end state is cosmetic and cannot replay per held selection',()=>{
 const {g,t,ctx,tick}=fixture('Height Race');g.player.kills=20;g.enemies=[new Fighter(100,0,0,1.2,1)];g.enemies[0].wait=99999;assert.ok(g.queueAttack(0,0));for(let i=0;i<180;i++)tick();assert.equal(g.result,'win');const before=[g.time,g.player.kills,g.player.hp,g.result]
 assert.equal(t.requestRetryGesture?.(g.player,ctx()),true);const seen=[];for(let i=0;i<90;i++)seen.push(tick().id);assert.ok(seen.includes('S11'));assert.notEqual(seen.at(-1),'S11');assert.deepEqual([g.time,g.player.kills,g.player.hp,g.result],before)
});
test('A11 old 112 shared roles and 84 sources are immutable',async()=>{
 const {motionRoles,motionSources}=await import('../src/characters/motion-foundation.ts'),{createHash}=await import('node:crypto')
 const roles=Object.fromEntries(Object.entries(motionRoles).filter(([id])=>!id.startsWith('FRK')&&!/^S(?:08|09|10|11)$/.test(id)&&!/^U0[1-4]$/.test(id))),names=new Set(Object.values(roles).map(r=>r.source)),sources=Object.fromEntries(Object.entries(motionSources).filter(([id])=>names.has(id)))
 assert.equal(Object.keys(roles).length,112);assert.equal(Object.keys(sources).length,84);assert.equal(createHash('sha256').update(JSON.stringify({roles,sources})).digest('hex'),'9bc72b42ccc90b3ccf425f8c2ce2660b8a08fd119e47b7fec12bc4eac9b616f2')
})
test('A11 milestone actually contributes head tracks on guard and is forbidden over other roles',async()=>{
 const {composeMotion}=await import('../src/characters/motion-expansion.ts')
 const base=composeMotion({id:'M01',phase:.5}),p=composeMotion({id:'M01',phase:.5,overlay:{id:'S10',phase:.5}})
 for(const [bone,q] of Object.entries(base))assert.deepEqual(p[bone],q)
 assert.ok(Math.abs(p.Head[3])<.9999)
 for(const id of ['A01','FRK01','S03','S08','H01','K01','FRK03'])assert.deepEqual(composeMotion({id,phase:.5,overlay:{id:'S10',phase:.5}}),composeMotion({id,phase:.5}))
})
test('A11 actual wave threshold queued accent is cancelled by accepted attack, not replayed',()=>{
 const {g,tick}=fixture('Survival');for(let i=0;i<4;i++){g.enemies=[];g.spawn();tick()}
 assert.ok(g.queueAttack(0,0));const seen=[];for(let i=0;i<100;i++)seen.push(tick());assert.ok(!seen.some(s=>s.overlay?.id==='S10'))
})
test('A11 real living winner preserves Frank signature first and retry is one-shot',()=>{
 const {g,t,ctx,tick}=fixture('Height Race');g.player.kills=20;g.enemies=[new Fighter(100,0,0,1.2,1)];g.enemies[0].wait=99999
 assert.ok(g.queueAttack(0,0));const seen=[]
 const c=()=>({...ctx(),motionProfile:'frank',signatureContext:true})
 for(let i=0;i<180;i++){if(g.result)g.stepVisuals(1/60);else g.stepFixed(0,0,0,[]);t.update(g.visualFighters,1/60,g.result==='win'?g.player:undefined,c());seen.push(t.selection(g.player).id)}
 assert.equal(g.result,'win');assert.ok(seen.indexOf('FRK03')>=0);assert.ok(seen.indexOf('S09')>seen.indexOf('FRK03'))
 assert.equal(t.requestRetryGesture(g.player,{...c(),emoteAllowed:false}),false)
 assert.equal(t.requestRetryGesture(g.player,{...c(),presentationAllowed:false}),false)
 assert.equal(t.requestRetryGesture(g.player,c()),true);assert.equal(t.requestRetryGesture(g.player,c()),false)
 for(let i=0;i<90;i++)tick();assert.equal(t.requestRetryGesture(g.player,c()),false)
 t.clear();assert.equal(t.requestRetryGesture(g.player,c()),false)
})
test('A11 retry rejects a real terminal knockout and live nonwinner',()=>{
 const {g,t,ctx,tick}=fixture('Survival');assert.equal(t.requestRetryGesture(g.player,ctx()),false)
 g.player.hp=0;g.player.death={part:4,stomp:false,age:.5,duration:.5,angle:0,startX:0,startZ:0};g.result='loss'
 tick();assert.equal(t.requestRetryGesture(g.player,ctx()),false);assert.equal(t.selection(g.player).id,'S04')
})
