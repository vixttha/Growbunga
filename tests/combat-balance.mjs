// Predeclared deterministic paired live-mode exercise. No NPC/HP/KO mutations.
// Variants 20–31 exploratory; 32–39 holdout, after a distinct initial 0–19 tanking trial. No random or real-time inputs.
import {writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import * as candidate from '../src/game/arena.ts'
const baselinePath=process.argv[2]
if(!baselinePath)throw new Error('Usage: node --experimental-transform-types tests/combat-balance.mjs BASELINE_DIRECTORY [report.json]')
const baseline=await import(pathToFileURL(resolve(baselinePath,'src/game/arena.ts')).href)
const chains={head:[4],left:[0],right:[1],leftFoot:[2],rightFoot:[3],arms:[0,1],feet:[2,3],cross:[0,3,1,2],rotation:[0,2,1,3,4],named:[0,2,4,1,3,4,0,1,2,4,1,3,0,2],low:[0,1,2,3,4]}
const modes=['Survival','Boss Fight','Height Race']
const median=a=>{const s=[...a].sort((x,y)=>x-y);return (s[Math.floor((s.length-1)/2)]+s[Math.floor(s.length/2)])/2}
const rows=[]
function run(api,mode,variant,policy){
 const effects={},a=new api.Arena(mode,api===candidate?3:0)
 let lastEffectCt=-1
 const p=a.player;const theta=variant*2.399963229728653
 // Same initial input state/position; NPC positions and decisions remain native.
 p.x+=Math.cos(theta)*Math.min(1.8,(variant%5)*.43)
 p.z+=Math.sin(theta)*Math.min(1.8,(variant%5)*.43)
 let tick=0,issued=0,last=-100,hit=0
 const seq=chains[policy]
 for(;tick<(mode==='Survival'?5400:10800)&&!a.result;tick++){
  const target=a.enemies.filter(e=>e.alive).sort((x,y)=>api.distance(p,x)-api.distance(p,y)||x.id-y.id)[0]
  if(!target){api===candidate?a.stepFixed():a.step(1/60);continue}
  const angle=api.heading(p,target),d=api.distance(p,target)
  let part=seq[issued%seq.length]
  if(policy==='rotation') {
   // Prefer unused reachable limb, stable cyclic tie-break; same rule on both engines.
   const choices=[...seq.slice(issued%5),...seq.slice(0,issued%5)]
   part=choices.find(k=>api.moveStats(k,p.levels[k]).reach>d+.1)??choices[0]
  }
  const stats=api.moveStats(part,p.levels[part]), desired=Math.min(2.0,stats.reach*.73)
  const approach=d>desired+.2?1:d<desired-.24?-1:0
  const strafe=Math.sin(variant*0.7+Math.floor(tick/90)*.9)*.26
  let x=Math.sin(angle)*approach+Math.cos(angle)*strafe
  let z=Math.cos(angle)*approach-Math.sin(angle)*strafe
  // Use the real boss telegraph (both versions). Circle perpendicular to its
  // captured attack direction rather than tanking every hit. For ordinary
  // opponents keep the identical general approach policy.
  const telegraph=target.boss&&target.attacks.find(v=>!v.landed)
  if(telegraph){
   const side=api.difference(api.heading(target,p),telegraph.angle)>=0?1:-1
   if(telegraph.stomp){x=-Math.sin(angle);z=-Math.cos(angle)}
   else {x=Math.cos(telegraph.angle)*side;z=-Math.sin(telegraph.angle)*side}
  }
  const ready=api===candidate?a.playerReady:!p.attacks.some(v=>!v.landed)&&p.cooldown[part]<=0
  if(ready&&d<stats.reach-.1&&tick-last>=(policy==='low'?60:1)){
   if(api===candidate){if(a.queueAttack(part,angle)){issued++;last=tick}}
   else {a.strike(p,part,angle);issued++;last=tick}
  }
  const before=p.kills
  api===candidate?a.stepFixed(x,z,angle):a.step(1/60,x,z,angle)
  if(p.kills>before)hit+=p.kills-before
  if(api===candidate){
    const state=a.combos.snapshot(a.combatCt,p.kills)
    if(state.lastAbility&&state.lastComboAt!==lastEffectCt){effects[state.lastAbility]=(effects[state.lastAbility]??0)+1;lastEffectCt=state.lastComboAt}
  }
 }
 assert.ok(!a.faulted,'candidate faulted')
 assert.equal(hit,p.kills)
 return {mode,variant,split:variant<32?'exploratory':'holdout',policy,kos:p.kills,hp:p.hp,outcome:a.result??'horizon',ticks:tick,issued,efficiency:issued?p.kills/issued:0,effects,combo:a.combos?.snapshot(a.combatCt,p.kills)??null}
}
for(const mode of modes)for(let variant=20;variant<40;variant++)for(const policy of Object.keys(chains)){
 for(const [version,api] of [['baseline',baseline],['candidate',candidate]])rows.push({version,...run(api,mode,variant,policy)})
}
const summaries=[]
for(const mode of modes)for(const split of ['exploratory','holdout'])for(const version of ['baseline','candidate'])for(const policy of Object.keys(chains)){
 const group=rows.filter(r=>r.mode===mode&&r.split===split&&r.version===version&&r.policy===policy)
 summaries.push({mode,split,version,policy,medianKOs:median(group.map(r=>r.kos)),medianHP:median(group.map(r=>r.hp)),wins:group.filter(r=>r.outcome==='win').length,losses:group.filter(r=>r.outcome==='loss').length,medianTicks:median(group.map(r=>r.ticks)),medianEfficiency:median(group.map(r=>r.efficiency))})
}
const gate=[]
for(const mode of modes){
 const data=summaries.filter(r=>r.mode===mode&&r.split==='holdout'&&r.version==='candidate')
 const head=data.find(r=>r.policy==='head'),mixed=data.find(r=>r.policy==='rotation')
 const ratio=head.medianKOs>0?mixed.medianKOs/head.medianKOs:null
 gate.push({mode,head:head.medianKOs,mixed:mixed.medianKOs,ratio,pass:ratio===null?mixed.medianKOs>0:ratio>=1.15})
}
const report={schema:1,scenarios:60,policies:Object.keys(chains),rows,summaries,gate}
assert.ok(gate.every(r=>r.pass),'Mixed rotation did not exceed head-only KO median by 15%')
assert.ok(summaries.some(r=>r.version==='candidate'&&r.mode==='Boss Fight'&&r.split==='holdout'&&r.policy==='named'&&r.wins>0),'No named strategy boss wins')
assert.ok(summaries.some(r=>r.version==='candidate'&&r.mode==='Height Race'&&r.split==='holdout'&&r.policy==='named'&&r.wins>0),'No named strategy race wins')
writeFileSync(process.argv[3]??'combat-balance-report.json',JSON.stringify(report,null,2))
console.log(JSON.stringify(summaries.filter(r=>r.split==='holdout'&&['head','cross','rotation','named','low'].includes(r.policy)),null,2))
