// Staged next-milestone red witness; not part of the A08 candidate.
import test from 'node:test';import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.ts'
import {MotionTimeline} from '../src/characters/motion-timeline.ts'
const context=g=>({wave:g.wave,session:g.session.kind,combatCt:g.combatCt,playerReady:g.playerReady,emoteAllowed:true,practiceTarget:g.enemies[0]?.id,combo:g.combos.snapshot(g.combatCt,g.player.kills)})
const fixture=()=>{const g=new Arena('Survival',0,()=>{},{kind:'practice',drill:'duel'}),t=new MotionTimeline();g.player.x=g.player.z=0;g.player.facing=0;for(const e of g.enemies){e.x=10;e.z=10}const tick=(x=0,z=0)=>{g.stepFixed(x,z,0,[]);t.update(g.visualFighters,1/60,undefined,context(g));return t.selection(g.player)};for(let i=0;i<60;i++)tick();return {g,t,tick}}
for(const [from,to,role,steady] of [[[0,1],[1,0],'M18','M05'],[[0,1],[-1,0],'M19','M06'],[[0,-1],[1,0],'M20','M05'],[[0,-1],[-1,0],'M21','M06']])test('actual fixed-step displacement direction transition '+role,()=>{
 const {g,t,tick}=fixture()
 for(let i=0;i<20;i++)tick(...from)
 const s=tick(...to);assert.equal(s.id,role)
 const before=t.selection(g.player);for(let i=0;i<20;i++)t.update(g.visualFighters,0,undefined,context(g));assert.deepEqual(t.selection(g.player),before)
 for(let i=0;i<30;i++)tick(...to);assert.equal(t.selection(g.player).id,steady)
 assert.notEqual(tick(...to).id,role,'transition must not replay on unchanged displacement')
})
for(const [first,second,role] of [[1,0,'M16'],[0,1,'M17']])test('actual accepted opposite-limb recovery switches guard lead '+role,()=>{
 const {g,tick}=fixture(),seen=[]
 const strike=part=>{assert.ok(g.queueAttack(part,0));for(let i=0;i<65;i++)seen.push(tick().id)}
 strike(first);assert.ok(!seen.includes(role),'initial lead does not count as switch');seen.length=0
 strike(second);assert.ok(seen.includes(role),role+' missing')
 assert.ok(!seen.slice(-15).includes(role),'guard switch must end')
})

test('interrupted and zero-time movement cannot replay a stale direction-change role',()=>{
 const {g,t,tick}=fixture()
 for(let i=0;i<20;i++)tick(0,1)
 assert.equal(tick(1,0).id,'M18')
 assert.equal(tick(0,-1).id,'M04')
 assert.equal(tick(-1,0).id,'M21')
 t.hit(g.player.id,0,false)
 assert.equal(tick(-1,0).id,'H01')
 for(let i=0;i<40;i++)tick(-1,0)
 assert.equal(t.selection(g.player).id,'M06')
})
test('no guard switch after interrupted recovery or same-side attacks',()=>{
 const {g,t,tick}=fixture(),seen=[]
 const advance=()=>{for(let i=0;i<70;i++)seen.push(tick().id)}
 assert.ok(g.queueAttack(0,0));advance()
 assert.ok(g.queueAttack(2,0));advance()
 assert.ok(!seen.includes('M16')&&!seen.includes('M17'))
 assert.ok(g.queueAttack(1,0));tick()
 t.hit(g.player.id,0,false);advance()
 assert.ok(!seen.includes('M17'))
})
test('all 100 earlier shared role definitions and all 76 source curves remain byte-identical',async()=>{
 const {motionRoles,motionSources}=await import('../src/characters/motion-foundation.ts')
 const {createHash}=await import('node:crypto')
 const roles=Object.fromEntries(Object.entries(motionRoles).filter(([id])=>!id.startsWith('FRK')&&!/^M(?:1[6-9]|2[01])$/.test(id)&&!/^H(?:0[89]|1[0-3])$/.test(id)&&!/^S(?:08|09|10|11)$/.test(id)&&!/^U0[1-4]$/.test(id)))
 const names=new Set(Object.values(roles).map(r=>r.source)),sources=Object.fromEntries(Object.entries(motionSources).filter(([id])=>names.has(id)))
 assert.equal(Object.keys(roles).length,100);assert.equal(Object.keys(sources).length,76)
 assert.equal(createHash('sha256').update(JSON.stringify({roles,sources})).digest('hex'),'3bc678f52740a3419ccdbfe1a350f4585f16ad4ec2793dc2340b8657ff882f47')
})
