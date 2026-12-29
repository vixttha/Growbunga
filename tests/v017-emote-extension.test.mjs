import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Fighter} from '../src/game/arena.ts'
import {motionRoles,motionSources,sampleMotion} from '../src/characters/motion-foundation.ts'
import {MotionTimeline,emoteDuration} from '../src/characters/motion-timeline.ts'
import {emotes} from '../src/ui/emotes.ts'
const rows=readFileSync(new URL('../authoring/template/role-registry.csv',import.meta.url),'utf8').split(/\r?\n/).map(x=>x.split(','))
const planned=rows.filter(r=>r[1]==='shared'&&r[2]==='150'&&/^E\d\d$/.test(r[0]))
test('locked 12 remaining shared emotes have unique authored motion, duration and selectable label',()=>{
 assert.equal(planned.length,12)
 const traces=new Set(Array.from({length:24},(_,i)=>JSON.stringify(Array.from({length:17},(_,j)=>sampleMotion('E'+String(i+1).padStart(2,'0'),j/16)))))
 for(const [id,,,name] of planned){
  const role=motionRoles[id];assert.ok(role,id+' absent')
  assert.equal(role.method,'authored');assert.equal(role.mode,'O')
  assert.ok(Object.hasOwn(motionSources,role.source));assert.ok(emoteDuration[id]>=1&&emoteDuration[id]<=2.5,id)
  assert.equal(emotes.find(e=>e[0]===id)?.[1],name)
  const samples=Array.from({length:17},(_,i)=>sampleMotion(id,i/16))
  assert.ok(samples.some(p=>Object.values(p).some(q=>Math.abs(q[3])<.995)),id)
  for(const p of samples)for(const q of Object.values(p))assert.ok(q.every(Number.isFinite)&&Math.abs(Math.hypot(...q)-1)<1e-6,id)
  assert.ok(Object.values(samples[0]).every(q=>Math.abs(q[3])>1-1e-8),id+' non-neutral start')
  assert.ok(Object.values(samples.at(-1)).every(q=>Math.abs(q[3])>1-1e-8),id+' non-neutral finish')
  const trace=JSON.stringify(samples);assert.ok(!traces.has(trace),id+' duplicate');traces.add(trace)
 }
 assert.equal(traces.size,36)
})
test('new manual emotes are reachable, cancel on attack, and do not depend on Frank profile',()=>{
 const ctx={wave:1,session:'practice',combatCt:0,playerReady:true,emoteAllowed:true,motionProfile:'shared',combo:{lastCombo:null,lastComboAt:0,lastAbility:null,comboCount:0,chain:''}}
 for(const [id] of planned){
  const f=new Fighter(0,0,0,0),t=new MotionTimeline()
  for(let i=0;i<60;i++)t.update([f],1/60,undefined,ctx)
  assert.equal(t.requestEmote(f,id,ctx),true,id)
  t.update([f],1/60,undefined,ctx);assert.equal(t.selection(f).id,id)
  f.attacks=[{part:0,windup:.13,elapsed:0,landed:false,stomp:false,id:1,angle:0}]
  t.update([f],1/60,undefined,ctx);assert.equal(t.selection(f).id,'A01',id)
 }
})
