import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Arena} from '../src/game/arena.ts'
import {MotionTimeline,emoteDuration} from '../src/characters/motion-timeline.ts'
import {motionRoles,motionSources,sampleMotion} from '../src/characters/motion-foundation.ts'
import {isSignatureEmote,requireMotionProfile} from '../src/characters/signature-sources.ts'
import {frankEmotes,emotes} from '../src/ui/emotes.ts'
const registry=readFileSync(new URL('../authoring/template/role-registry.csv',import.meta.url),'utf8').split(/\r?\n/).map(x=>x.split(','))
const first=Number(24),last=Number(30)
const chosen=registry.filter(r=>/^FRK\d\d$/.test(r[0])&&Number(r[0].slice(3))>=first&&Number(r[0].slice(3))<=last)
assert.equal(chosen.length,last-first+1)
const phases=[0,.125,.25,.375,.5,.625,.75,.875,1]
const trace=id=>JSON.stringify(phases.map(t=>sampleMotion(id,t)))
function fixture(profile='frank'){
 const g=new Arena('Survival',0,()=>{},{kind:'practice',drill:'duel'}),t=new MotionTimeline()
 g.player.x=g.player.z=g.player.facing=0
 for(const e of g.enemies){e.x=e.z=12;e.wait=e.stun=99999}
 const c=(patch={})=>({mode:g.mode,result:g.result,wave:g.wave,session:g.session.kind,combatCt:g.combatCt,playerReady:g.playerReady,emoteAllowed:true,presentationAllowed:true,motionProfile:profile,signatureContext:false,combo:g.combos.snapshot(g.combatCt,g.player.kills),...patch})
 const tick=(patch={})=>{g.stepFixed(0,0,0,[]);t.update(g.visualFighters,1/60,undefined,c(patch));return t.selection(g.player)}
 for(let i=0;i<60;i++)tick()
 return {g,t,c,tick}
}
const snap=g=>({player:g.player,enemies:g.enemies,corpses:g.corpses,time:g.time,combatTick:g.combatTick,wave:g.wave,result:g.result,combos:g.combos.snapshot(g.combatCt,g.player.kills)})
for(const row of chosen){
 const [id,, ,name,kind]=row
 test(id+' '+name+' is a unique authored manual role, never a recycled shared or Frank role',()=>{
  assert.equal(kind,'manual emote');assert.equal(isSignatureEmote(id),true)
  const role=motionRoles[id];assert.equal(role.method,'authored');assert.ok(Object.hasOwn(motionSources,role.source))
  assert.match(role.source,/^frank_/)
  assert.ok(Number.isFinite(emoteDuration[id])&&emoteDuration[id]>=.5&&emoteDuration[id]<=2.5)
  const samples=phases.map(t=>sampleMotion(id,t))
  for(const p of samples)for(const q of Object.values(p))assert.ok(q.every(Number.isFinite)&&Math.abs(Math.hypot(...q)-1)<1e-6,id)
  assert.ok(new Set(samples.map(p=>JSON.stringify(p))).size>=4,'distinct phase poses')
  const myTrace=trace(id)
  for(const other of Object.keys(motionRoles))if(other!==id&&motionRoles[other].method!=='procedural')assert.notEqual(trace(other),myTrace,'identical to '+other)
  assert.deepEqual(frankEmotes.filter(x=>x[0]===id),[[id,name,'Frank signatures']])
  assert.ok(!emotes.some(x=>x[0]===id))
  assert.throws(()=>requireMotionProfile({id,phase:.5},'shared'),/Frank signature/)
 })
 test(id+' is available on qualified Frank only; finish and attack interrupt do not mutate actual gameplay',()=>{
  const a=fixture(),b=fixture('shared')
  assert.equal(b.t.requestEmote(b.g.player,id,b.c()),false)
  assert.equal(a.t.requestEmote(a.g.player,id,a.c({emoteAllowed:false})),false)
  assert.equal(a.t.requestEmote(a.g.player,id,a.c()),true)
  const before=snap(a.g);assert.deepEqual(before,snap(b.g))
  const seen=[]
  for(let i=0;i<180;i++){
   const state=a.tick();b.tick();seen.push(state.id);assert.deepEqual(snap(a.g),snap(b.g))
  }
  assert.ok(seen.includes(id));assert.notEqual(seen.at(-1),id)
  assert.equal(a.t.requestEmote(a.g.player,id,a.c()),true)
  a.tick();b.tick()
  assert.ok(a.g.queueAttack(0,0));assert.ok(b.g.queueAttack(0,0))
  assert.equal(a.tick().id,'A01');b.tick();assert.deepEqual(snap(a.g),snap(b.g))
 })
}
test('manual signature UI contains no duplicate IDs, contextual FRK13–16 never appear',()=>{
 const ids=frankEmotes.map(x=>x[0])
 assert.equal(new Set(ids).size,ids.length)
 for(const id of ['FRK01','FRK02','FRK03','FRK04','FRK13','FRK14','FRK15','FRK16'])assert.ok(!ids.includes(id),id)
 for(const [id,, ,name,kind] of chosen){assert.equal(kind,'manual emote');assert.ok(frankEmotes.some(x=>x[0]===id&&x[1]===name),id)}
})

test('A15 preserves exact qualified-candidate A14 registry and source payload',async()=>{const {createHash}=await import('node:crypto');const roles=Object.fromEntries(Object.entries(motionRoles).filter(([id])=>!/^FRK(?:2[4-9]|30)$/.test(id))),used=new Set(Object.values(roles).map(r=>r.source)),sources=Object.fromEntries(Object.entries(motionSources).filter(([id])=>used.has(id)));assert.equal(Object.keys(roles).length,143);assert.equal(Object.keys(sources).length,115);assert.equal(createHash('sha256').update(JSON.stringify({roles,sources})).digest('hex'),'eb8080c3d4c0f5c5a0a081a1f6814ec1d36982191ec13746ed7e7dedb9ab9af7')})
