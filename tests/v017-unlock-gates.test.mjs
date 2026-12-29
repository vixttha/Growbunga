import test from 'node:test';import assert from 'node:assert/strict'
import {Arena,Fighter} from '../src/game/arena.ts'
import {MotionTimeline} from '../src/characters/motion-timeline.ts'
const roles={MOMENTUM:'U01',CROWD_BREAKER:'U02',BIG_FINALE:'U03'}
function fixture(session={kind:'live'}){
 const g=new Arena('Survival',0,()=>{},session),t=new MotionTimeline();g.player.x=g.player.z=0;g.player.facing=0
 let id=100;const target=(hp,x=0,z=1.2)=>{const f=new Fighter(id++,0,x,z,hp);f.wait=99999;f.stun=99999;return f}
 const sentinel=target(10000,12,12);g.enemies=[sentinel]
 const context=()=>({mode:g.mode,result:g.result,wave:g.wave,session:g.session.kind,combatCt:g.combatCt,playerReady:g.playerReady,emoteAllowed:true,presentationAllowed:true,combo:g.combos.snapshot(g.combatCt,g.player.kills)})
 const tick=()=>{g.stepFixed(0,0,0,[]);t.update(g.visualFighters,1/60,undefined,context());return t.selection(g.player)}
 for(let i=0;i<60;i++)tick()
 const strike=part=>{g.enemies.push(target(1));const old=g.player.kills;assert.ok(g.queueAttack(part,0));const seen=[];for(let i=0;i<175;i++)seen.push(tick());assert.ok(g.player.kills>old);return seen}
 return {g,t,context,tick,strike,target}
}
test('A12 three earned ability unlock edges produce exactly one bounded cue each',()=>{
 const {g,strike,tick}=fixture(),all=[]
 for(const part of [0,1,2,3,0,1,4,0,1,2])all.push(...strike(part))
 const state=g.combos.snapshot(g.combatCt,g.player.kills)
 for(const [ability,role] of Object.entries(roles)){assert.equal(state.abilities[ability].unlocked,true);const phases=all.filter(s=>s.overlay?.id===role);assert.ok(phases.length>1,role);assert.ok(phases.every(s=>!s.id.startsWith('A')&&!s.id.startsWith('K')&&!s.id.startsWith('H')),role);const starts=phases.filter((s,i)=>i===0||s.overlay.phase<phases[i-1].overlay.phase);assert.equal(starts.length,1,role)}
 for(let i=0;i<100;i++)assert.ok(!Object.values(roles).includes(tick().overlay?.id))
})
test('A12 actual first fourth earned foot level triggers stomp readiness once, not every stomp',()=>{
 const {g,strike}=fixture()
 let seen=[];for(let level=1;level<=5;level++){const rows=strike(2);assert.equal(g.player.levels[2],level);if(level===4)assert.ok(rows.some(s=>s.overlay?.id==='U04'));else assert.ok(!rows.some(s=>s.overlay?.id==='U04'));seen.push(...rows)}
 assert.ok(seen.filter(s=>s.overlay?.id==='U04').every(s=>s.id==='M01'))
})
test('A12 prior 116 shared role bytes and 88 sources remain unchanged',async()=>{
 const {motionRoles,motionSources}=await import('../src/characters/motion-foundation.ts'),{createHash}=await import('node:crypto')
 const roles=Object.fromEntries(Object.entries(motionRoles).filter(([id])=>!id.startsWith('FRK')&&!/^U0[1-4]$/.test(id))),names=new Set(Object.values(roles).map(r=>r.source)),sources=Object.fromEntries(Object.entries(motionSources).filter(([id])=>names.has(id)))
 assert.equal(Object.keys(roles).length,116);assert.equal(Object.keys(sources).length,88)
 assert.equal(createHash('sha256').update(JSON.stringify({roles,sources})).digest('hex'),'f4c041ab6e53eee64c203df662bfbf4324342af74f60c77725788b7b53a2cd90')
})
test('A12 four distinct authored cues preserve guard tracks and cannot override combat, hit, or KO',async()=>{
 const {composeMotion}=await import('../src/characters/motion-expansion.ts'),{sampleMotion}=await import('../src/characters/motion-foundation.ts')
 const base=composeMotion({id:'M01',phase:.5}),traces=new Set()
 for(const id of ['U01','U02','U03','U04']){
  const p=composeMotion({id:'M01',phase:.5,overlay:{id,phase:.5}})
  for(const [bone,q] of Object.entries(base))assert.deepEqual(p[bone],q)
  assert.notDeepEqual(p,base);traces.add(JSON.stringify([.25,.5,.75].map(t=>sampleMotion(id,t))))
  for(const role of ['A01','A03','A05','H01','K01','FRK01','S03','S08'])assert.deepEqual(composeMotion({id:role,phase:.5,overlay:{id,phase:.5}}),composeMotion({id:role,phase:.5}))
 }
 assert.equal(traces.size,4)
})
test('A12 initially earned thresholds cannot replay on a fresh timeline, practice or reduced motion',()=>{
 const {g,strike,context}=fixture()
 for(const part of [0,1,2,3,0,1,4,0,1,2,2,2])strike(part)
 const snapshot=context();assert.ok(Object.values(snapshot.combo.abilities).every(a=>a.unlocked));assert.ok(g.player.levels[2]>=4)
 const t=new MotionTimeline()
 for(const patch of [{},{session:'practice'},{presentationAllowed:false},{motionProfile:'frank'},{}]){
  const ctx={...snapshot,...patch}
  for(let i=0;i<100;i++){t.update(g.visualFighters,1/60,undefined,ctx);assert.ok(!t.selection(g.player).overlay?.id.startsWith('U'))}
 }
})
test('A12 simultaneous observed edges are bounded, deterministic, and interrupted by accepted attacks',()=>{
 const {g,strike,context}=fixture(),t=new MotionTimeline(),baseline=context()
 t.update(g.visualFighters,1/60,undefined,baseline)
 for(const part of [0,1,2,3,0,1,4,0,1,2,2,2])strike(part)
 // Observe actual final snapshot after missing intermediate observations.
 const rows=[]
 for(let i=0;i<220;i++){t.update(g.visualFighters,1/60,undefined,context());rows.push(t.selection(g.player).overlay?.id)}
 const starts=rows.filter((r,i)=>r?.startsWith('U')&&r!==rows[i-1])
 assert.deepEqual(starts,['U01','U02','U03','U04'])
 const fresh=new MotionTimeline();fresh.update(g.visualFighters,1/60,undefined,baseline)
 for(let i=0;i<30;i++)fresh.update(g.visualFighters,1/60,undefined,context())
 assert.equal(fresh.selection(g.player).overlay?.id,'U01')
 assert.ok(g.queueAttack(0,0));g.stepFixed(0,0,0,[])
 fresh.update(g.visualFighters,1/60,undefined,context());assert.ok(!fresh.selection(g.player).overlay?.id.startsWith('U'))
 for(let i=0;i<180;i++){g.stepFixed(0,0,0,[]);fresh.update(g.visualFighters,1/60,undefined,context());assert.ok(!fresh.selection(g.player).overlay?.id.startsWith('U'))}
})
