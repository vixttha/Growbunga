import test from 'node:test'
import assert from 'node:assert/strict'
import { Arena,Fighter } from '../src/game/arena.ts'
const tick=(g,n=1,held=[])=>{for(let i=0;i<n;i++)g.stepFixed(0,0,0,held)}
const setup=(impact=()=>{})=>{const g=new Arena('Survival',0,impact);g.player.x=g.player.z=0;const e=new Fighter(1,0,0,2,100);e.wait=999;e.stun=999;g.enemies=[e];return {g,e}}
test('P16-02 player commands only arm at fixed-step boundary; one chord and no same-tick progress',()=>{
  const {g,e}=setup();g.queueAttack(0,0);g.queueAttack(1,0);assert.equal(g.player.attacks.length,0)
  tick(g);assert.equal(g.player.attacks.length,1);assert.equal(g.player.attacks[0].part,0);assert.equal(g.player.attacks[0].elapsed,0)
  tick(g,7);assert.equal(e.hp,100);tick(g);assert.equal(e.hp,79)
})
test('P16-02 global recovery rejects a held repeat until the legal tick',()=>{
  const {g}=setup();g.queueAttack(0,0);tick(g);tick(g,8);const first=g.player.attacks[0].id
  tick(g,13,[1]);assert.ok(g.player.attacks.every(a=>a.id===first));tick(g,1,[1]);assert.equal(g.player.attacks[0].part,1);assert.notEqual(g.player.attacks[0].id,first)
})
test('BT16-02 presentation failure cannot leave dead combatants, lose score or duplicate reward',()=>{
  const {g,e}=setup(()=>{throw Error('synthetic observer failure')});e.hp=1
  const second=new Fighter(2,0,.3,1.8,1);second.wait=999;second.stun=999;g.enemies.push(second)
  g.queueAttack(0,0);assert.doesNotThrow(()=>tick(g,10));assert.equal(g.player.kills,2);assert.equal(g.enemies.length,0);assert.equal(g.corpses.length,2)
  tick(g,10);assert.equal(g.player.kills,2)
})
test('P16-02 invalid queued commands fail closed and cancel prevents unstarted input',()=>{
  const {g}=setup();assert.equal(g.queueAttack(NaN,0),false);assert.equal(g.queueAttack(0,Infinity),false);assert.equal(g.queueAttack(0,0),true);g.cancelInput();tick(g);assert.equal(g.player.attacks.length,0)
})
