import test from 'node:test';import assert from 'node:assert/strict'
import {Quaternion} from 'three'
import {COMBOS} from '../src/game/combos.ts'
import {Fighter} from '../src/game/arena.ts'
import {composeMotion} from '../src/characters/motion-expansion.ts'
import {sampleMotion} from '../src/characters/motion-foundation.ts'
import {MotionTimeline} from '../src/characters/motion-timeline.ts'
const idOf={J:'A01',K:'A02',Q:'A03',E:'A04',H:'A05'}
function diff(a,b){const q=new Quaternion(),r=new Quaternion();return Math.max(0,...[...new Set([...Object.keys(a),...Object.keys(b)])].map(n=>q.fromArray(a[n]??[0,0,0,1]).angleTo(r.fromArray(b[n]??[0,0,0,1]))))}
test('all 24 tier accents create actual non-owned joint motion during finishing attack',()=>{
 for(const combo of COMBOS){const id=idOf[combo.seq.at(-1)],overlay='C0'+(combo.seq.length-1),base=sampleMotion(id,.5),posed=composeMotion({id,phase:.5,overlay:{id:overlay,phase:.5}})
  for(const n of Object.keys(base))assert.deepEqual(posed[n],base[n],combo.id+' overwrote '+n)
  assert.ok(diff(base,posed)>.025,combo.id+' wholly masked accent')
 }
})
test('fixed-time role changes retain previous pose then reconcile before minimum windup',()=>{
 const t=new MotionTimeline(),f=new Fighter(0,0,0,0)
 for(let i=0;i<100;i++)t.update([f],1/60)
 const prior=t.selection(f),before=composeMotion(prior);assert.equal(prior.id,'M01')
 f.attacks=[{part:0,stomp:false,windup:.13,elapsed:0,landed:false,id:1,angle:0}]
 t.update([f],1/60);const now=t.selection(f);assert.equal(now.id,'A01')
 assert.ok(diff(before,composeMotion(now))<.05,'first attack frame popped from guard')
 t.update([f],0);assert.deepEqual(t.selection(f),now,'zero-time observer advanced blend')
 for(let i=0;i<6;i++){f.attacks[0].elapsed+=1/60;t.update([f],1/60)}
 const end=t.selection(f);assert.ok(diff(composeMotion(end),sampleMotion(end.id,end.phase))<1e-6,'crossfade obscures attack before impact')
})
test('an overlay transition never delays the primary finishing-impact pose',()=>{
 const target={id:'A02',phase:.5,overlay:{id:'C01',phase:.5}}
 const old=sampleMotion('A02',.4),expected=sampleMotion('A02',.5)
 const pose=composeMotion({...target,blend:{from:old,weight:0}})
 for(const [n,q] of Object.entries(expected))assert.deepEqual(pose[n],q,'impact fade altered '+n)
})
