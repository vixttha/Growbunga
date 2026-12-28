import test from 'node:test'
import assert from 'node:assert/strict'
import { Arena,Fighter } from '../src/game/arena.ts'
import { TouchInput,AttackInputs } from '../src/ui/touch-input.ts'
import { decodeFighter,guessJoints } from '../src/characters/import.ts'
import { makeGlbFixture } from './fixtures/glb-builder.mjs'

test('OT16-02 sparse and inherited joint mappings fail cleanly, valid mapping survives',async()=>{
  const raw=makeGlbFixture('validWeighted').buffer
  const template=await decodeFighter(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength))
  try{
    const valid=guessJoints([...template.names]);assert.equal(template.validate(valid),null)
    const sparse=[...valid];delete sparse[2]
    assert.doesNotThrow(()=>assert.notEqual(template.validate(sparse),null))
    const inherited=[...valid];delete inherited[2];Object.setPrototypeOf(inherited,Object.assign(Object.create(Array.prototype),{2:valid[2]}))
    assert.notEqual(template.validate(inherited),null)
    assert.equal(template.validate(valid),null)
  }finally{template.dispose()}
})
test('RT16-04 immutable aim chooses nearest angular error, independent of enemy iteration',()=>{
  const permutations=a=>a.length===0?[[]]:a.flatMap((v,i)=>permutations(a.filter((_,j)=>i!==j)).map(p=>[v,...p]))
  for(const order of permutations([.4,.7,.9,1])){
    const g=new Arena('Survival',0);g.player.x=g.player.z=0;g.enemies=order.map((a,i)=>new Fighter(i+1,0,2*Math.sin(a),2*Math.cos(a)))
    g.strike(g.player,0,0);g.stepFixed();assert.ok(Math.abs(g.player.attacks[0].angle-.4)<1e-9)
  }
})
test('OT16-01 pointer and attack owner admission bounded and validated',()=>{
  const t=new TouchInput();assert.equal(t.start(NaN,0),false);assert.equal(t.start(1,'unknown'),false)
  for(let i=0;i<16;i++)assert.equal(t.start(i,0),true)
  assert.equal(t.start(16,0),false);t.release(0);assert.equal(t.start(16,0),true)
  const a=new AttackInputs();assert.equal(a.press('arbitrary',0),false);assert.deepEqual([...a.parts()],[])
})
