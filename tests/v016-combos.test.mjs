import test from 'node:test'
import assert from 'node:assert/strict'
import { Arena,Fighter } from '../src/game/arena.ts'
import { COMBOS, classifyCombo, damageFor, abilityUnlocked, ComboState } from '../src/game/combos.ts'
const letters='JKQEH'
const walk=(p,n,out)=>{if(p)out.push(p);if(n)for(const l of letters)walk(p+l,n-1,out)}
const strings=[];walk('',4,strings)
const ids=new Set(COMBO_EXPECTED())
function COMBO_EXPECTED(){return Array.from({length:24},(_,i)=>['B','I','A'][Math.floor(i/8)]+String(i%8+1).padStart(2,'0'))}
test('P16-04 canonical 24 IDs, 12 mirrors, complete prefix lattice',()=>{
 assert.deepEqual(new Set(COMBOS.map(r=>r.id)),ids)
 const mirror={J:'K',K:'J',Q:'E',E:'Q',H:'H'}
 for(const r of COMBOS){assert.equal(new Set(r.seq).size,r.seq.length);assert.ok(COMBOS.some(x=>x.seq===[...r.seq].map(l=>mirror[l]).join('')&&x.effect===r.effect))}
 const h={invalid:0,prefix:0,terminal:0,both:0}
 for(const s of strings){const r=classifyCombo(s);h[r.row?(r.prefix?'both':'terminal'):(r.prefix?'prefix':'invalid')]++}
 assert.deepEqual(h,{invalid:733,prefix:23,terminal:18,both:6})
})
test('P16-03 actual fatigue arithmetic agrees with independent finite lattice',()=>{
 const base=[21,21,24,24,28],family=i=>i<2?0:i<4?1:2
 let count=0
 for(const h of ['',...strings])for(let part=0;part<5;part++)for(let level=0;level<=12;level++){
  const hist=[...h].map(x=>letters.indexOf(x));const exact=Math.min(3,hist.filter(x=>x===part).length)
  let streak=0;for(const k of [...hist].reverse()){if(family(k)!==family(part))break;streak++}
  const f=part===4?100:streak>=3?70:streak===2?85:100
  const expected=Math.round((base[part]+2.5*level)*Math.max(4000,[100,80,60,45][exact]*f)/10000)
  assert.equal(damageFor(part,level,hist),expected);count++
 }
 assert.equal(count,50765)
})
test('P16-05 thresholds require actual landed limb diversity and match KOs',()=>{
 let count=0
 for(let ko=0;ko<=21;ko++)for(let mask=0;mask<32;mask++)for(const [i,effect] of ['MOMENTUM','CROWD_BREAKER','BIG_FINALE'].entries()){
  const n=[0,1,2,3,4].filter(k=>mask&(1<<k)).length
  assert.equal(abilityUnlocked(effect,ko,mask),ko>=[3,6,10][i]&&n>=[3,4,5][i]);count++
 }
 assert.equal(count,2112)
})
function game(){const g=new Arena('Survival',0);g.player.x=g.player.z=0;let id=20;const target=hp=>{const f=new Fighter(id++,0,0,1.2,hp);f.wait=9999;f.stun=9999;return f};return {g,target}}
function strike(g,part){assert.equal(g.queueAttack(part,0),true);for(let i=0;i<120;i++){g.stepFixed(0,0,0,[]);if(g.playerReady)return}assert.fail('never ready')}
test('P16-04 every canonical recipe genuinely lands on same primary or own-KO relay',()=>{
 for(const model of [0,1,2,3])for(const row of COMBOS)for(const relay of [false,true]){
  const {g,target}=game();g.player.model=model;const sentinel=target(10000);sentinel.x=12;sentinel.z=12;let v=target(relay?1:1000);g.enemies=[v,sentinel]
  for(const c of row.seq){if(!v.alive){v=target(relay?1:1000);g.enemies.push(v)}v.x=0;v.z=1.2;strike(g,letters.indexOf(c))}
  assert.equal(g.combos.snapshot(g.combatCt,g.player.kills).lastCombo,row.id,row.id+' relay='+relay)
 }
})
test('P16-03 head fatigue decreases repeated landed swings and no misses clear history',()=>{
 const {g,target}=game();const v=target(500);g.enemies=[v];strike(g,4);assert.equal(v.hp,472);v.x=0;v.z=1.2;strike(g,4);assert.equal(v.hp,450)
 v.x=12;v.z=12;strike(g,4);v.x=0;v.z=1.2;strike(g,4);assert.equal(v.hp,433)
})

function seed(g,target,n){
 for(let i=0;i<n;i++){const e=target(1);g.enemies.push(e);strike(g,i%5);g.cancelInput()}
 assert.equal(g.player.kills,n)
}
function runUntilImpact(g,part,v){
 v.x=0;v.z=1.2;assert.equal(g.queueAttack(part,0),true)
 for(let i=0;i<85;i++){g.stepFixed(0,0,0);const a=g.player.attacks[0];if(a?.landed)return a}
 assert.fail('impact never occurred')
}
function untilReady(g){for(let i=0;i<100;i++){if(g.playerReady)return i;g.stepFixed(0,0,0)}assert.fail('no recovery')}
test('P16-05 real Momentum, Crowd Breaker and Big Finale effects use preimpact state and one primary',()=>{
 for(const [n,seq,effect] of [[3,'JQH','MOMENTUM'],[6,'JEKQ','CROWD_BREAKER'],[10,'JKQH','BIG_FINALE']]){
  const {g,target}=game();const sentinel=target(10000);sentinel.x=13;sentinel.z=13;g.enemies=[sentinel];seed(g,target,n)
  const v=target(1000);g.enemies.push(v)
  for(const c of seq.slice(0,-1)){v.x=0;v.z=1.2;strike(g,letters.indexOf(c))}
  const limb=letters.indexOf(seq.at(-1)),before=v.hp,ordinary=g.combos.damage(limb,g.player.levels[limb]);let secondary
  if(effect==='BIG_FINALE'){secondary=target(1000);secondary.x=.45;secondary.z=1.8;g.enemies.push(secondary)}
  runUntilImpact(g,limb,v)
  const snap=g.combos.snapshot(g.combatCt,g.player.kills)
  assert.equal(snap.lastAbility,effect,effect);assert.equal(snap.abilities[effect].remainingCt,18000)
  assert.equal(v.hp,before-ordinary-(effect==='BIG_FINALE'?Math.min(8,Math.floor(ordinary/5)):0))
  if(effect==='BIG_FINALE')assert.equal(secondary.hp,1000-ordinary)
  if(effect==='CROWD_BREAKER')assert.ok(v.z>1.7&&v.z<=1.91,`extra displacement ${v.z}`)
  if(effect==='MOMENTUM')assert.equal(untilReady(g),19,'head recovery reduced to 1840 centiticks')
 }
})
test('P16-04 pauses, held repeats, whiffs and expired starts cannot finish named chains',()=>{
 for(const variant of ['pause','held','miss','expire','npc']){
  const {g,target}=game();const v=target(1000),sentinel=target(10000);sentinel.x=13;sentinel.z=13;g.enemies=[v,sentinel]
  strike(g,0);v.x=0;v.z=1.2
  if(variant==='pause')g.cancelInput()
  if(variant==='expire')for(let i=0;i<43;i++)g.stepFixed(0,0,0)
  if(variant==='miss'){v.x=12;v.z=12;strike(g,3);v.x=0;v.z=1.2}
  if(variant==='npc'){g.combos.invalidateTarget(v.id);v.hp=0;const replacement=target(1000);g.enemies=[sentinel,replacement]}
  if(variant==='held'){for(let i=0;i<30;i++)g.stepFixed(0,0,0,[1])}else strike(g,1)
  assert.notEqual(g.combos.snapshot(g.combatCt,g.player.kills).lastCombo,'B01',variant)
 }
})

test('P16-05 production deadline lattice: 26,130 legal starts and exact follow-up boundaries', async()=>{
 const {CombatCommands,windupCt,recoveryCt}=await import('../src/game/combat.ts')
 let checks=0
 for(let part=0;part<5;part++)for(let level=0;level<=12;level++)for(let t=0;t<=200;t++){
   const nominal=t*100+[780,780,1380,1380,1560][part]+210*level
   assert.equal(t*100+windupCt(part,level),nominal)
   const impact=Math.ceil(nominal/100)*100
   for(const momentum of [false,true]){
     const rec=[1400,1400,2300,2300,2300][part]
     assert.equal(recoveryCt(part),rec)
     const deadline=impact+(momentum?Math.max(1000,rec*.8):rec)
     const ready=Math.ceil(deadline/100)*100
     const input=new CombatCommands()
     const following=(part+1)%5
     assert.ok(input.add(following,0,impact))
     assert.equal(input.choose(impact,deadline,false,impact,[],0).command,undefined)
     assert.equal(input.choose(ready-100,deadline,false,impact,[],0).command,undefined)
     assert.equal(input.choose(ready,deadline,false,impact,[],0).command.part,following)
     checks++
   }
 }
 assert.equal(checks,26130)
 for(const d of [4199,4200,4201]){
   const s=new ComboState(),a=s.prepare({id:1,part:0,start:100,impact:1000,target:1,wave:1,deliberate:true},0)
   s.commit(a,false)
   const b=s.prepare({id:2,part:1,start:1000+d,impact:1800+d,target:1,wave:1,deliberate:true},0)
   assert.equal(b.row?.id,d<=4200?'B01':undefined)
 }
})
test('P16-05 every independent effect cooldown uses inclusive exact 17999/18000/18001ct boundary',()=>{
 for(const effect of ['MOMENTUM','CROWD_BREAKER','BIG_FINALE']){
  const row=COMBOS.find(r=>r.effect===effect)
  for(const delta of [17999,18000,18001]){
   const state=new ComboState();state.seedPractice(31)
   let id=0
   function feed(end,consume){
    let plan
    for(const [index,c] of [...row.seq].entries()){
     const impact=end-(row.seq.length-1-index)*2500
     plan=state.prepare({id:++id,part:letters.indexOf(c),start:impact-800,impact,target:1,wave:1,deliberate:true},12)
     state.commit(plan,false,consume&&index===row.seq.length-1?effect:undefined)
    }
    return plan
   }
   assert.equal(feed(10000,true).effect,effect)
   assert.equal(feed(10000+delta,false).effect,delta>=18000?effect:undefined)
  }
 }
})
