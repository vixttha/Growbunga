import test from 'node:test';import assert from 'node:assert/strict'
import {Arena,Fighter} from '../src/game/arena.ts'
import {MotionTimeline} from '../src/characters/motion-timeline.ts'
import {composeMotion} from '../src/characters/motion-expansion.ts'
const context=g=>({wave:g.wave,session:g.session.kind,combatCt:g.combatCt,playerReady:g.playerReady,emoteAllowed:true,practiceTarget:g.enemies[0]?.id,combo:g.combos.snapshot(g.combatCt,g.player.kills)})
const fixture=()=>{const t=new MotionTimeline(),events=[],g=new Arena('Survival',0,e=>{events.push(e);t.observeImpact?.(e)},{kind:'practice',drill:'duel'}),v=new Fighter(20,0,0,1.2,1000);g.player.x=g.player.z=0;g.player.facing=0;v.wait=99999;g.enemies=[v];const tick=()=>{g.stepFixed(0,0,0,[]);t.update(g.visualFighters,1/60,undefined,context(g));return t.selection(v)};for(let i=0;i<60;i++)tick();return {g,t,v,tick,events}}
for(const [facing,role] of [[Math.PI,'H08'],[0,'H09'],[Math.PI/2,'H10'],[-Math.PI/2,'H11']])test('real impact direction adds non-destructive brace '+role,()=>{
 const {g,t,v,tick,events}=fixture();v.facing=facing;assert.ok(g.queueAttack(0,0));const seen=[];for(let i=0;i<65;i++)seen.push(tick())
 assert.equal(events.length,1);assert.equal(events[0].target.facing,facing);assert.ok(Object.isFrozen(events[0].target))
 const s=seen.find(s=>s.id==='H01'&&s.overlay?.id===role&&s.overlay.phase>.15&&s.overlay.phase<.85);assert.ok(s,'missing directional overlay')
 const base=composeMotion({...s,overlay:undefined,blend:undefined}),combined=composeMotion({...s,blend:undefined});for(const [n,q] of Object.entries(base))assert.deepEqual(combined[n],q,n)
 assert.ok(Object.keys(combined).some(n=>!Object.hasOwn(base,n)&&Math.abs(combined[n][3])<.9999),'no visible supplemental brace')
 assert.equal(t.selection(v).overlay,undefined)
})
test('stun release waits for real stun and recoil end then settles once',()=>{
 const {g,v,tick}=fixture();assert.ok(g.queueAttack(0,0));let stunned=false,settled=false
 for(let i=0;i<80;i++){const s=tick();if(v.stun>0){stunned=true;assert.notEqual(s.id,'H12')}if(s.id==='H12'){assert.ok(stunned);assert.equal(v.stun,0);settled=true}}
 assert.ok(settled);assert.notEqual(tick().id,'H12')
})
test('low-health quiet loop derives from HP and never overrides an actual attack',()=>{
 const {g,t,tick}=fixture();g.player.hp=g.player.maxHP*.25;const hp=g.player.hp;for(let i=0;i<20;i++)tick();assert.equal(t.selection(g.player).id,'H13');assert.equal(g.player.hp,hp)
 assert.ok(g.queueAttack(0,0));tick();assert.equal(t.selection(g.player).id,'A01');g.player.hp=g.player.maxHP;for(let i=0;i<75;i++)tick();assert.notEqual(t.selection(g.player).id,'H13')
})
test('A09 role and original source pack are unchanged',async()=>{
 const {motionRoles,motionSources}=await import('../src/characters/motion-foundation.ts'),{createHash}=await import('node:crypto')
 const roles=Object.fromEntries(Object.entries(motionRoles).filter(([id])=>!id.startsWith('FRK')&&!/^H(?:0[89]|1[0-3])$/.test(id)&&!/^S(?:08|09|10|11)$/.test(id)&&!/^U0[1-4]$/.test(id))),names=new Set(Object.values(roles).map(r=>r.source)),sources=Object.fromEntries(Object.entries(motionSources).filter(([id])=>names.has(id)))
 assert.equal(Object.keys(roles).length,106);assert.equal(Object.keys(sources).length,79);assert.equal(createHash('sha256').update(JSON.stringify({roles,sources})).digest('hex'),'efac419acae21031e75b6955a21415790ac71f5910d89f1f68ecb68dff2226ad')
})
test('directional additions are forbidden over attacks, KO, and non-hit roles',()=>{
 for(const id of ['A01','K01','M01','H12','H13','S03','FRK03'])assert.deepEqual(composeMotion({id,phase:.5,overlay:{id:'H08',phase:.5}}),composeMotion({id,phase:.5}))
})
test('each directional overlay supplements all original hits without changing written tracks',()=>{
 for(let i=1;i<=7;i++)for(let j=8;j<=11;j++){const id='H'+String(i).padStart(2,'0'),overlay='H'+String(j).padStart(2,'0'),base=composeMotion({id,phase:.32}),p=composeMotion({id,phase:.32,overlay:{id:overlay,phase:.32}});for(const [n,q] of Object.entries(base))assert.deepEqual(p[n],q);assert.ok(Object.keys(p).some(n=>!Object.hasOwn(base,n)&&Math.abs(p[n][3])<.9999),id+' '+overlay)}
})
