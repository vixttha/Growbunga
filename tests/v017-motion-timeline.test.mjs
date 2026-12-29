import test from 'node:test';import assert from 'node:assert/strict';import {Fighter} from '../src/game/arena.ts';const modulePath='../src/characters/motion-timeline.ts'
test('fixed-tick observed direction, transition, hit and terminal state are render-cadence invariant',async()=>{
 const {MotionTimeline}=await import(modulePath);const t=new MotionTimeline();const f=new Fighter(0,0,0,0);f.facing=0
 t.update([f],0);assert.equal(t.selection(f)?.id,'S01')
 t.update([f],.3);assert.equal(t.selection(f)?.id,'M01')
 f.moving=true;f.x=1;t.update([f],1/60);assert.equal(t.selection(f)?.id,'M02')
 for(let i=0;i<20;i++){f.x+=.01;t.update([f],1/60)}
 assert.equal(t.selection(f)?.id,'M05');const before=t.selection(f)
 for(let i=0;i<10;i++){t.update([f],0);assert.deepEqual(t.selection(f),before)}
 t.hit(f.id,0,false);t.update([f],1/60);assert.equal(t.selection(f)?.id,'H01')
 f.attacks=[{part:1,windup:.2,elapsed:.1,landed:false,stomp:false}];t.update([f],1/60);assert.equal(t.selection(f)?.id,'A02')
 f.death={part:1,stomp:false,age:.6,duration:.6,angle:0,startX:0,startZ:0};t.update([f],1/60);assert.equal(t.selection(f)?.id,'S04')
 t.clear();assert.equal(t.selection(f),undefined)
})
