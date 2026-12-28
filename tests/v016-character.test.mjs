import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { Arena, Fighter, roster } from '../src/game/arena.ts'
import { createMascot } from '../src/characters/mascot.ts'
import { AssetManager } from '../src/characters/assets.ts'

test('Clackodile has a stable built-in identity and original recognizable geometry', () => {
  assert.equal(roster[3], 'Clackodile')
  const m = new AssetManager()
  assert.equal(m.name(3), 'Clackodile')
  const costume = createMascot(3, true)
  const required = ['Clackodile_Muzzle','Clackodile_Typewriter','Clackodile_Paper','Clackodile_Tail']
  for (const name of required) assert.ok(costume.root.getObjectByName(name), name)
  const f = new Fighter(0,3,0,0)
  for (const level of [0, 4, 12, 30]) {
    for (let part=0; part<5; part++) {
      f.levels.fill(0); f.levels[part]=level
      costume.pose(f,0)
      const b = new T.Box3().setFromObject(costume.root,true)
      assert.ok([...b.min.toArray(),...b.max.toArray()].every(Number.isFinite))
      assert.ok(b.min.y >= -0.01)
    }
  }
})
test('all fighters use identical mechanics in all three modes', () => {
  for (const mode of ['Survival','Boss Fight','Height Race']) {
    const snapshot = model => {
      const a = new Arena(mode,model)
      for(let i=0;i<600;i++) {
        if (i%35===0) a.queueAttack(Math.floor(i/35)%5,Math.PI)
        a.stepFixed(0,0,Math.PI)
      }
      const p=a.player
      return { hp:p.hp, kills:p.kills, levels:p.levels, size:p.size, enemies:a.enemies.map(e=>[e.id,e.hp,e.x,e.z]), result:a.result }
    }
    assert.deepEqual(snapshot(3),snapshot(0))
  }
})

test('Clackodile actual original GLB passes the unmodified production importer', async () => {
  const { exportClackodile } = await import('../scripts/export-clackodile.mjs')
  const {decodeFighter,guessJoints} = await import('../src/characters/import.ts')
  const bytes=await exportClackodile()
  const loaded=await decodeFighter(bytes)
  const map=guessJoints(loaded.names)
  assert.equal(loaded.validate(map),null)
  const costume=loaded.create(map)
  try{
    for(let part=0;part<5;part++){
      const f=new Fighter(0,3,0,0)
      f.levels[part]=12
      costume.pose(f,0)
      const bounds=new T.Box3().setFromObject(costume.root,true)
      assert.ok([...bounds.min.toArray(),...bounds.max.toArray()].every(Number.isFinite))
    }
  }finally{costume.dispose();loaded.dispose()}
})

test('Clackodile export has repeatable bytes and canonical float32 material colors', async () => {
  const { exportClackodile } = await import('../scripts/export-clackodile.mjs')
  const a=Buffer.from(await exportClackodile()),b=Buffer.from(await exportClackodile())
  assert.deepEqual(a,b)
  const jsonLength=a.readUInt32LE(12)
  const document=JSON.parse(a.subarray(20,20+jsonLength).toString('utf8'))
  for(const material of document.materials)for(const channel of material.pbrMetallicRoughness.baseColorFactor)
    assert.equal(channel,Math.fround(channel))
})
