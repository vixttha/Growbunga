import { FOLLOWUP_CT, validLimb } from './combat.ts'
export type Ability = 'MOMENTUM'|'CROWD_BREAKER'|'BIG_FINALE'
export type Combo = Readonly<{id:string;name:string;seq:string;effect:Ability|'NONE'}>
export const COMBOS: readonly Combo[] = Object.freeze(([
  {"id": "B01", "name": "Double Bun", "seq": "JK", "effect": "NONE"},
  {"id": "B02", "name": "Double Bun (mirror)", "seq": "KJ", "effect": "NONE"},
  {"id": "B03", "name": "Cross Checkout", "seq": "JE", "effect": "NONE"},
  {"id": "B04", "name": "Cross Checkout (mirror)", "seq": "KQ", "effect": "NONE"},
  {"id": "B05", "name": "Shoe Receipt", "seq": "QJ", "effect": "NONE"},
  {"id": "B06", "name": "Shoe Receipt (mirror)", "seq": "EK", "effect": "NONE"},
  {"id": "B07", "name": "Bonk & Bag", "seq": "HJ", "effect": "NONE"},
  {"id": "B08", "name": "Bonk & Bag (mirror)", "seq": "HK", "effect": "NONE"},
  {"id": "I01", "name": "Bun, Sole, Bonk", "seq": "JQH", "effect": "MOMENTUM"},
  {"id": "I02", "name": "Bun, Sole, Bonk (mirror)", "seq": "KEH", "effect": "MOMENTUM"},
  {"id": "I03", "name": "Cross-Counter Crunch", "seq": "QKH", "effect": "MOMENTUM"},
  {"id": "I04", "name": "Cross-Counter Crunch (mirror)", "seq": "EJH", "effect": "MOMENTUM"},
  {"id": "I05", "name": "Shopkeeper Shuffle", "seq": "HQK", "effect": "MOMENTUM"},
  {"id": "I06", "name": "Shopkeeper Shuffle (mirror)", "seq": "HEJ", "effect": "MOMENTUM"},
  {"id": "I07", "name": "Bonk & Boot", "seq": "JHE", "effect": "MOMENTUM"},
  {"id": "I08", "name": "Bonk & Boot (mirror)", "seq": "KHQ", "effect": "MOMENTUM"},
  {"id": "A01", "name": "Rush Hour Receipt", "seq": "JKQH", "effect": "BIG_FINALE"},
  {"id": "A02", "name": "Rush Hour Receipt (mirror)", "seq": "KJEH", "effect": "BIG_FINALE"},
  {"id": "A03", "name": "Four-Stop Express", "seq": "QEJH", "effect": "BIG_FINALE"},
  {"id": "A04", "name": "Four-Stop Express (mirror)", "seq": "EQKH", "effect": "BIG_FINALE"},
  {"id": "A05", "name": "Lost Package", "seq": "HJQK", "effect": "BIG_FINALE"},
  {"id": "A06", "name": "Lost Package (mirror)", "seq": "HKEJ", "effect": "BIG_FINALE"},
  {"id": "A07", "name": "Sidewalk Shuffle", "seq": "JEKQ", "effect": "CROWD_BREAKER"},
  {"id": "A08", "name": "Sidewalk Shuffle (mirror)", "seq": "KQJE", "effect": "CROWD_BREAKER"},
] satisfies Combo[]).map(row=>Object.freeze(row)))
const catalog=new Map(COMBOS.map(row=>[row.seq,row]))
const prefixes=new Set(COMBOS.flatMap(row=>[...row.seq].map((_,i)=>row.seq.slice(0,i+1)).filter(s=>s.length<row.seq.length)))
export function classifyCombo(seq:string){return {row:catalog.get(seq),prefix:prefixes.has(seq)}}
const family=(part:number)=>part<2?0:part<4?1:2
export function damageFor(part:number,level:number,history:readonly number[]){
 if(!validLimb(part)||!Number.isSafeInteger(level)||level<0)throw Error('Invalid player damage input')
 const h=history.slice(-4),exact=Math.min(3,h.filter(x=>x===part).length)
 let streak=0;for(let i=h.length-1;i>=0&&family(h[i])===family(part);i--)streak++
 const fp=part===4?100:streak>=3?70:streak===2?85:100
 const percent=Math.max(4000,[100,80,60,45][exact]*fp)
 return Math.floor(((2*[21,21,24,24,28][part]+5*Math.min(12,level))*percent+10000)/20000)
}
export const ABILITY_REQUIREMENTS=Object.freeze({MOMENTUM:Object.freeze({kills:3,limbs:3}),CROWD_BREAKER:Object.freeze({kills:6,limbs:4}),BIG_FINALE:Object.freeze({kills:10,limbs:5})})
export function abilityUnlocked(effect:Ability,kills:number,mask:number){const r=ABILITY_REQUIREMENTS[effect];return !!r&&kills>=r.kills&&[0,1,2,3,4].filter(i=>mask&(1<<i)).length>=r.limbs}
export const ABILITY_COOLDOWN_CT=18000
export const finaleBonus=(damage:number)=>Math.min(8,Math.floor(damage/5))
type Hit = Readonly<{id:number;part:number;start:number;impact:number;target:number;wave:number;deliberate:boolean}>
type Link=Readonly<{wave:number;target:number;impact:number;ownKO:boolean;visited:readonly number[];seq:string}>
type Plan=Readonly<{hit:Hit;seq:string;row?:Combo;prefix:boolean;visited:readonly number[];effect?:Ability}>
/** Match-owned combination state. Preview is pure; only the real first landed swing commits. */
export class ComboState {
 private link?:Link
 private lastAttack=0
 private history:number[]=[]
 private mask=0
 private cooldown:Record<Ability,number>={MOMENTUM:0,CROWD_BREAKER:0,BIG_FINALE:0}
 private latest:string|null=null
 private latestAt=0
 private effect:Ability|null=null
 private count=0
 clearChain(){this.link=undefined}
 /** Only a freshly constructed practice session may seed the visible trial diversity. */
 seedPractice(mask:number){if(this.lastAttack===0&&Number.isInteger(mask)&&mask>=0&&mask<=31)this.mask=mask}
 invalidateTarget(id:number){if(this.link?.target===id&&!this.link.ownKO)this.clearChain()}
 preferred(start:number,wave:number){const l=this.link;return l&&l.wave===wave&&!l.ownKO&&start>=l.impact&&start<=l.impact+FOLLOWUP_CT?l.target:undefined}
 damage(part:number,level:number){return damageFor(part,level,this.history)}
 prepare(hit:Hit,kills:number):Plan|undefined{
  if(!Number.isSafeInteger(hit.id)||hit.id<=this.lastAttack||!validLimb(hit.part))return
  const l=this.link, letter='JKQEH'[hit.part]
  let continuation=!!l&&hit.deliberate&&l.wave===hit.wave&&hit.start>=l.impact&&hit.start<=l.impact+FOLLOWUP_CT&&
    (l.ownKO?l.visited.length<4&&hit.target!==l.target&&!l.visited.includes(hit.target):l.target===hit.target)
  let seq=hit.deliberate?(continuation?l!.seq+letter:letter):''
  let classified=classifyCombo(seq)
  if(!classified.row&&!classified.prefix&&continuation){continuation=false;seq=letter;classified=classifyCombo(seq)}
  const visited=continuation?[...new Set([...l!.visited,hit.target])]:[hit.target]
  const row=classified.row, effect=row?.effect
  return Object.freeze({hit,seq,row,prefix:classified.prefix,visited:Object.freeze(visited),effect:effect&&effect!=='NONE'&&abilityUnlocked(effect,kills,this.mask)&&hit.impact>=this.cooldown[effect]?effect:undefined})
 }
 commit(plan:Plan,ownKO:boolean,used?:Ability){
  const h=plan.hit;if(h.id<=this.lastAttack)return false
  this.lastAttack=h.id;this.history.push(h.part);if(this.history.length>4)this.history.shift();this.mask|=1<<h.part
  if(plan.row){this.latest=plan.row.id;this.latestAt=h.impact;this.effect=null;this.count++}
  if(used&&used===plan.effect){this.cooldown[used]=h.impact+ABILITY_COOLDOWN_CT;this.effect=used}
  this.link=plan.prefix?Object.freeze({wave:h.wave,target:h.target,impact:h.impact,ownKO,visited:plan.visited,seq:plan.seq}):undefined
  return true
 }
 miss(id:number){if(Number.isSafeInteger(id)&&id>this.lastAttack){this.lastAttack=id;this.clearChain()}}
 snapshot(now:number,kills:number){return Object.freeze({lastCombo:this.latest,lastComboAt:this.latestAt,lastAbility:this.effect,comboCount:this.count,chain:this.link?.seq??'',lastLanded:Object.freeze([...this.history]),distinctMask:this.mask,abilities:Object.freeze(Object.fromEntries((Object.keys(ABILITY_REQUIREMENTS) as Ability[]).map(a=>[a,Object.freeze({unlocked:abilityUnlocked(a,kills,this.mask),remainingCt:Math.max(0,this.cooldown[a]-now)})])))})}
}
