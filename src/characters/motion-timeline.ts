import type {Fighter,Impact,Mode} from '../game/arena.ts'
import {classifyCombo,COMBOS,type Ability} from '../game/combos.ts'
import {FOLLOWUP_CT} from '../game/combat.ts'
import {selectMotion,forwardLeftTurnDistance,motionShoulderGuard,clearanceRole,growthRoleIds,type GrowthCue,type ShoulderGuard,type ClearanceExit,type MotionSelection,type MotionSnapshot,type MotionPose,type StopSource,type GaitSource} from './motion-foundation.ts'
import {selectLink,composeMotion} from './motion-expansion.ts'
import {emoteRoleSources} from './emote-sources.ts'
import {isSignatureEmote,selectSignatureMotion,type MotionProfile} from './signature-sources.ts'
type Transition=NonNullable<MotionSnapshot['transition']>['kind']
type Direction=NonNullable<MotionSnapshot['direction']>
type Accent={id:string;at:number;duration:number;attackId?:number}
type Eligible={id:number;part:number;impact:number;wave:number;chain:string}
type Entry={growth?:Omit<GrowthCue,'phase'>&{at:number};lastGrowthKills?:number;leftYaw?:number;leftYawAt?:number;rightYaw?:number;rightYawAt?:number;turnPhase?:number;turnFrom?:GaitSource;startPhase?:number;stopFrom?:StopSource;walkPhase?:number;walkAmount?:number;walkProfile?:MotionProfile;x:number;z:number;facing:number;moving:boolean;direction:Direction;transition:Transition;start:number;idleAt:number;practiceQuietAt?:number;wonAt?:number;selection:MotionSelection;attackId?:number;lastLandedId?:number;eligible?:Eligible;link?:Accent;combo?:Accent;ability?:Accent;fade?:{from:MotionPose;shoulderGuard?:ShoulderGuard;clearanceExit?:ClearanceExit;at:number;duration:number;stopExit?:NonNullable<MotionSelection['stopExit']>;startExit?:NonNullable<MotionSelection['startExit']>;turnExit?:NonNullable<MotionSelection['turnExit']>;stationaryExit?:NonNullable<MotionSelection['stationaryExit']>;weighInExit?:NonNullable<MotionSelection['weighInExit']>;marchExit?:NonNullable<MotionSelection['marchExit']>;balanceExit?:NonNullable<MotionSelection['balanceExit']>;paradeExit?:NonNullable<MotionSelection['paradeExit']>;shuffleExit?:NonNullable<MotionSelection['shuffleExit']>;festivalExit?:NonNullable<MotionSelection['festivalExit']>;walkExit?:Readonly<{phase:number;weight:number;lateral?:true;diagonal?:true;diagonalRight?:true;diagonalBackLeft?:true;diagonalBackRight?:true}>;clapExit?:Readonly<{phase:number;weight:number}>;applauseExit?:Readonly<{phase:number;weight:number}>;gestureExit?:NonNullable<MotionSelection['gestureExit']>};token?:string;emote?:Accent;lead?:'left'|'right';recoverySide?:'left'|'right';recoveryAttackId?:number;previousStun?:number;releasePending?:boolean;releaseAt?:number;milestoneAt?:number;milestonePending?:boolean;retryAt?:number;unlockMask?:number;unlockProfile?:MotionProfile;unlockAttackId?:number;unlockQueue?:string[];unlockCue?:Accent}
export type MotionContext=Readonly<{mode?:Mode;result?:'win'|'loss'|null;wave:number;session:'live'|'practice'|'preview';combatCt:number;practiceTarget?:number;playerReady?:boolean;emoteAllowed?:boolean;presentationAllowed?:boolean;motionProfile?:MotionProfile;signatureContext?:boolean;profileFor?:(fighter:Fighter)=>MotionProfile|undefined;combo:Readonly<{lastCombo:string|null;lastComboAt:number;lastAbility:Ability|null;comboCount:number;chain:string;abilities?:Readonly<Partial<Record<Ability,Readonly<{unlocked:boolean}>>>>}>}>
const letters='JKQEH'
const directionTransitions=new Set<Transition>(['forwardToLeft','forwardToRight','backToLeft','backToRight'])
const guardTransitions=new Set<Transition>(['guardLeft','guardRight'])
const quietRoles=new Set(['M01','M07','M08','M14','M15','S02','FRK01','H13','FRK14','FRK15'])
export const emoteDuration:Readonly<Record<string,number>>=Object.freeze({E01:1.8,E02:1.5,E03:1.7,E04:1.5,E05:1.7,E06:1.7,E07:1.5,E08:2.5,E09:1.7,E10:1.8,E11:2.0,E12:1.8,E13:1.9,E14:1.8,E15:2.0,E16:1.5,E17:1.9,E18:1.7,E19:1.7,E20:1.9,E21:1.9,E22:2.0,E23:2.0,E24:1.9,E25:1.8,E26:2.1,E27:2.2,E28:2.0,E29:2.2,E30:2.0,E31:2.1,E32:2.2,E33:2.0,E34:2.2,E35:2.1,E36:2.4,FRK05:2.0,FRK06:2.0,FRK07:1.8,FRK08:2.0,FRK09:1.9,FRK10:1.8,FRK11:1.9,FRK12:2.1,FRK17:2.2,FRK18:2.0,FRK19:2.1,FRK20:2.0,FRK21:2.0,FRK22:2.1,FRK23:2.2,FRK24:1.9,FRK25:2.1,FRK26:1.8,FRK27:2.3,FRK28:2.0,FRK29:2.2,FRK30:2.2})
const emoteEligible=(f:Fighter,c:MotionContext|undefined)=>!!c&&c.playerReady===true&&c.emoteAllowed===true&&f.player&&f.alive&&!f.moving&&!f.attacks.length&&!f.death&&f.stun<=0
const profileOf=(f:Fighter,c?:MotionContext)=>c?.profileFor?c.profileFor(f):f.player?c?.motionProfile:undefined
const unlockIds=['U01','U02','U03','U04'] as const
const unlockAbilities:readonly Ability[]=['MOMENTUM','CROWD_BREAKER','BIG_FINALE']
const roleByAbility:Record<Ability,string>={MOMENTUM:'B01',CROWD_BREAKER:'B02',BIG_FINALE:'B03'}
export function localDirection(dx:number,dz:number,facing:number):Direction{
 const forward=dx*Math.sin(facing)+dz*Math.cos(facing),side=dx*Math.cos(facing)-dz*Math.sin(facing)
 const diagonal=Math.min(Math.abs(forward),Math.abs(side))>.41421356237309503*Math.max(Math.abs(forward),Math.abs(side))
 if(diagonal)return forward>=0?(side>0?'forwardLeft':'forwardRight'):(side>0?'backLeft':'backRight')
 return Math.abs(side)>Math.abs(forward)?(side>0?'left':'right'):(forward>=0?'forward':'back')
}
/** Presentation observer. Advances only on the existing fixed update path;
 * draw, device refresh, or zero-time viewport reconciliation cannot age it.
 * No writes to authoritative Fighter/ComboState/Arena. */
export class MotionTimeline {
 private time=0
 private entries=new Map<Fighter,Entry>()
 private hits=new Map<number,{part:number;stomp:boolean;at:number;directional?:string}>()
 private previousWave?:number
 private previousSession?:MotionContext['session']
 private previousMode?:Mode
 private previousPracticeTarget?:number
 private previousComboCount=0
 clear(){this.time=0;this.entries.clear();this.hits.clear();this.previousWave=undefined;this.previousSession=undefined;this.previousMode=undefined;this.previousPracticeTarget=undefined;this.previousComboCount=0}
 hit(id:number,part:number,stomp:boolean){
  if(!Number.isInteger(id)||!Number.isInteger(part)||part<0||part>4)return
  this.hits.set(id,{part,stomp,at:this.time})
 }
 observeImpact(e:Impact){
  // One immutable receipt per affected victim; only the first in a swing
  // carries the single visual growth transition. Gameplay already committed.
  if(e.firstInSwing&&Number.isSafeInteger(e.swingKills)&&e.swingKills>0&&Number.isInteger(e.part)&&e.part>=0&&e.part<5){
   const to=e.attacker.levels[e.part],from=to-e.swingKills
   if(Number.isSafeInteger(to)&&from>=0&&Number.isSafeInteger(e.attacker.kills)){
    for(const [fighter,entry] of this.entries)if(fighter.id===e.attacker.id&&fighter.player===e.attacker.player&&fighter.levels[e.part]===to&&fighter.kills===e.attacker.kills){
     if((entry.lastGrowthKills??-1)<e.attacker.kills){entry.lastGrowthKills=e.attacker.kills
      if(from<12)entry.growth={id:growthRoleIds[e.part],part:e.part,from,to,at:this.time}
     }
     break
    }
   }
  }
  if(e.killed)return
  this.hit(e.target.id,e.part,e.stomp)
  const h=this.hits.get(e.target.id)
  if(!h||!Number.isFinite(e.target.facing))return
  let dx=e.attacker.x-e.target.x,dz=e.attacker.z-e.target.z
  if(Math.hypot(dx,dz)<1e-7){dx=-Math.sin(e.angle);dz=-Math.cos(e.angle)}
  if(!Number.isFinite(dx)||!Number.isFinite(dz))return
  const forward=dx*Math.sin(e.target.facing)+dz*Math.cos(e.target.facing),side=dx*Math.cos(e.target.facing)-dz*Math.sin(e.target.facing)
  h.directional=Math.abs(side)>Math.abs(forward)?side>0?'H10':'H11':forward>=0?'H08':'H09'
 }
 selection(f:Fighter){return this.entries.get(f)?.selection}
 requestEmote(f:Fighter,id:string,context:MotionContext){
  const e=this.entries.get(f);if(!e||!(Object.hasOwn(emoteRoleSources,id)||(isSignatureEmote(id)&&profileOf(f,context)==='frank'))||!emoteEligible(f,context)||this.hits.has(f.id)||e.wonAt!==undefined||e.emote||!quietRoles.has(e.selection.id)||e.selection.overlay)return false
  e.emote={id,at:this.time,duration:emoteDuration[id]};return true
 }
 requestRetryGesture(f:Fighter,context:MotionContext){
  const e=this.entries.get(f)
  if(!e||!f.player||!f.alive||f.death||context.session!=='live'||context.result!=='win'||context.presentationAllowed===false||context.emoteAllowed!==true||e.wonAt===undefined||e.retryAt!==undefined)return false
  e.retryAt=this.time;return true
 }
 cancelEmote(f?:Fighter){if(f){const e=this.entries.get(f);if(e)e.emote=undefined}else for(const e of this.entries.values())e.emote=undefined}
 update(fighters:readonly Fighter[],dt:number,winner?:Fighter,context?:MotionContext){
  if(!Number.isFinite(dt)||dt<0)return
  this.time+=Math.min(dt,.5)
  const now=this.time,live=new Set(fighters),ids=new Set(fighters.map(f=>f.id))
  for(const f of this.entries.keys())if(!live.has(f))this.entries.delete(f)
  for(const [id,h] of this.hits)if(!ids.has(id)||now-h.at>=.25)this.hits.delete(id)
  const sameSession=context?.session===this.previousSession&&context?.mode===this.previousMode
  const waveChanged=context?.session==='live'&&sameSession&&this.previousWave!==undefined&&context.wave>this.previousWave
  const practiceReset=context?.session==='practice'&&this.previousPracticeTarget!==undefined&&context.practiceTarget!==undefined&&context.practiceTarget!==this.previousPracticeTarget
  const comboEdge=context&&context.combo.comboCount>this.previousComboCount&&context.combo.lastComboAt<=context.combatCt
  for(const f of fighters){
   let e=this.entries.get(f)
   if(!e){e={x:f.x,z:f.z,facing:f.facing,moving:false,direction:'forward',transition:f.boss?'boss':'spawn',start:now,idleAt:now,selection:{id:'S01',phase:0}};this.entries.set(f,e)}
   let travel=0,lateralTravel=0,turnStarted=false
   if(dt>0){
    if(f.moving!==e.moving){
     e.transition=f.moving?'start':'stop';e.start=now;e.startPhase=undefined
     if(f.moving)e.stopFrom=undefined
     else if(profileOf(f,context)){
      const prior=e.selection
      e.stopFrom={id:prior.id,phase:prior.phase,amount:(prior.startExit&&prior.id!=='M02'?1:prior.blend?.weight??1)*(prior.walkAmount??1),pose:composeMotion(prior),startDirection:prior.startDirection,startExit:prior.startExit,walkExit:prior.walkExit,...(prior.turnFrom?{turnFrom:prior.turnFrom}:{})}
     }
    }
    const dx=f.x-e.x,dz=f.z-e.z
    travel=dx*Math.sin(f.facing)+dz*Math.cos(f.facing)
    lateralTravel=dx*Math.cos(f.facing)-dz*Math.sin(f.facing)
    if(f.moving&&Math.hypot(dx,dz)>1e-7){
     const previous=e.direction,next=localDirection(dx,dz,f.facing)
     // No motion from camera changes or a direction inferred from zero displacement.
     if(e.moving&&previous!==next){
      if(directionTransitions.has(e.transition))e.transition='settled'
      if(!f.attacks.length&&!f.death&&!this.hits.has(f.id)&&f.stun<=0&&winner!==f){
       if(previous==='forward'&&(next==='left'||next==='right')){e.transition=next==='left'?'forwardToLeft':'forwardToRight';e.start=now
        if(profileOf(f,context)){
         const prior=e.selection;turnStarted=true
         // A full-weight outgoing right turn is already the visible support
         // pose. Resume its original source and phase rather than nesting it.
         if(next==='right'&&prior.turnExit?.right&&!prior.turnExit.back&&prior.turnExit.weight>=1-1e-8){e.turnPhase=prior.turnExit.phase;e.turnFrom=prior.turnExit.from}
         else{
          const preserveExit=next==='right'||prior.turnExit?.back===true
          let depth=0,edge=preserveExit?prior.turnExit:undefined
          while(edge&&depth<4){depth++;edge=edge.from?.priorTurnExit}
          if(edge){e.transition='settled';e.turnPhase=undefined;e.turnFrom=undefined}
          else{e.turnPhase=0;e.turnFrom={id:prior.id,phase:prior.phase,amount:(prior.startExit&&prior.id!=='M02'?1:prior.blend?.weight??1)*(prior.walkAmount??1),pose:composeMotion(prior),startDirection:prior.startDirection,startExit:prior.startExit,walkExit:prior.walkExit,...(preserveExit&&prior.turnExit?{priorTurnExit:prior.turnExit}:{})}}
         }
        }
       }
       if(previous==='back'&&(next==='left'||next==='right')){e.transition=next==='left'?'backToLeft':'backToRight';e.start=now
        if(profileOf(f,context)){
         const prior=e.selection;turnStarted=true
         if(prior.turnExit?.back&&!!prior.turnExit.right===(next==='right')&&prior.turnExit.weight>=1-1e-8){e.turnPhase=prior.turnExit.phase;e.turnFrom=prior.turnExit.from}
         else{
          let depth=0,edge=prior.turnExit
          while(edge&&depth<4){depth++;edge=edge.from?.priorTurnExit}
          if(edge){e.transition='settled';e.turnPhase=undefined;e.turnFrom=undefined}
          else{e.turnPhase=0;e.turnFrom={id:prior.id,phase:prior.phase,amount:(prior.startExit&&prior.id!=='M02'?1:prior.blend?.weight??1)*(prior.walkAmount??1),pose:composeMotion(prior),startDirection:prior.startDirection,startExit:prior.startExit,walkExit:prior.walkExit,...(prior.turnExit?{priorTurnExit:prior.turnExit}:{})}}
         }
        }
       }
      }
     }
     e.direction=next
    }
    const yaw=Math.atan2(Math.sin(f.facing-e.facing),Math.cos(f.facing-e.facing))
    if(!profileOf(f,context)){
     if(!f.moving&&Math.abs(yaw)>.15&&now-e.start>=.22){e.transition=yaw<0?'turnLeft':'turnRight';e.start=now;e.idleAt=now}
    }else{
     const eligible=sameSession&&!waveChanged&&!practiceReset&&!f.moving&&!f.attacks.length&&!this.hits.has(f.id)&&!f.death&&f.alive&&f.stun<=0&&winner!==f&&!e.emote
     if(!eligible){
      e.leftYaw=undefined;e.leftYawAt=undefined;e.rightYaw=undefined;e.rightYawAt=undefined
      if(e.transition==='turnLeft'||e.transition==='turnRight')e.transition='settled'
      else if(!f.moving&&yaw>.15&&now-e.start>=.22){e.transition='turnRight';e.start=now;e.idleAt=now}
     }else if(yaw< -1e-6){
      e.rightYaw=0;e.rightYawAt=undefined
      if(now-(e.leftYawAt??-Infinity)>.25)e.leftYaw=0
      e.leftYaw=Math.min(.3,(e.leftYaw??0)-yaw);e.leftYawAt=now
      if(e.leftYaw>.15&&(now-e.start>=.22||e.transition==='turnRight')){
       e.transition='turnLeft';e.start=now;e.idleAt=now;e.leftYaw=0
      }
     }else if(yaw>1e-6){
      e.leftYaw=0;e.leftYawAt=undefined
      // Recognize real gradual rightward aim without changing simulation.
      if(now-(e.rightYawAt??-Infinity)>.25)e.rightYaw=0
      e.rightYaw=Math.min(.3,(e.rightYaw??0)+yaw);e.rightYawAt=now
      if(e.rightYaw>.15&&(now-e.start>=.22||e.transition==='turnLeft')){
       e.transition='turnRight';e.start=now;e.idleAt=now;e.rightYaw=0
      }
     }else{
      if(now-(e.leftYawAt??-Infinity)>.25){e.leftYaw=undefined;e.leftYawAt=undefined}
      if(now-(e.rightYawAt??-Infinity)>.25){e.rightYaw=undefined;e.rightYawAt=undefined}
     }
    }
    e.x=f.x;e.z=f.z;e.facing=f.facing;e.moving=f.moving
   }
   if(f.player&&waveChanged){e.transition='wave';e.start=now;e.eligible=undefined;e.link=undefined;e.milestoneAt=undefined;e.milestonePending=context?.mode==='Survival'&&context.wave%5===0}
   if(f.player&&practiceReset){e.transition='practice';e.start=now;e.eligible=undefined;e.link=undefined}
   if(winner===f&&e.wonAt===undefined)e.wonAt=now
   const hit=this.hits.get(f.id),a=f.attacks[0]
   if(!sameSession||context?.session!=='live'||context.mode!=='Survival'||context.presentationAllowed===false||context.result||a||hit||f.moving||!f.alive||f.death||f.stun>0||winner===f||e.emote){e.milestoneAt=undefined;e.milestonePending=false}
   if(e.milestonePending&&now-e.start>=.42&&e.transition==='wave'){e.milestonePending=false;e.milestoneAt=now}
   if(dt>0&&f.player){
    // Committed unlock edges only. Initial/practice observations seed the mask,
    // never invent an award. A new accepted attack interrupts the old cue.
    const abilities=context?.combo.abilities,profile=profileOf(f,context)
    const mask=abilities?unlockAbilities.reduce((bits,id,i)=>bits|(abilities[id]?.unlocked?1<<i:0),0)|(f.levels[2]>=4||f.levels[3]>=4?8:0):undefined
    const freshAttack=a?.id!==undefined&&a.id!==e.unlockAttackId
    const cancelled=!sameSession||context?.session!=='live'||context.presentationAllowed===false||context.result||waveChanged||practiceReset||hit||f.moving||!f.alive||f.death||f.stun>0||winner===f||e.unlockProfile!==profile||e.emote
    if(cancelled||freshAttack){e.unlockQueue=[];e.unlockCue=undefined}
    if(!cancelled&&mask!==undefined&&e.unlockMask!==undefined){
     const added=mask&~e.unlockMask
     for(let i=0;i<unlockIds.length;i++)if(added&(1<<i)){const queue=e.unlockQueue??(e.unlockQueue=[]);if(!queue.includes(unlockIds[i])&&queue.length<4)queue.push(unlockIds[i])}
    }
    e.unlockMask=mask;e.unlockProfile=profile;e.unlockAttackId=a?.id
   }
   if(dt>0){
    if(a||f.moving||f.death||winner===f||!f.alive||waveChanged||practiceReset){e.releasePending=false;e.releaseAt=undefined}
    else if(f.stun>0){e.releasePending=false;e.releaseAt=undefined}
    else if((e.previousStun??0)>0){e.releasePending=true;e.releaseAt=undefined}
    if(hit&&now-hit.at<dt+1e-7&&(e.previousStun??0)<=0){e.releasePending=false;e.releaseAt=undefined}
    if(e.releasePending&&!hit&&!a&&!f.moving&&!f.death&&winner!==f&&f.alive&&f.stun<=0){e.releasePending=false;e.releaseAt=now}
    e.previousStun=f.stun
    // Attack identity comes from the accepted simulation, not the requested key.
    // Interruption discards recovery; no queued cosmetic event survives a KO/hit.
    if(hit||f.death||winner===f||f.stun>0||!f.alive||waveChanged||practiceReset){
     e.recoverySide=undefined;if(a&&Number.isSafeInteger(a.id))e.recoveryAttackId=a.id
     if(directionTransitions.has(e.transition)||guardTransitions.has(e.transition))e.transition='settled'
    }else if(a){
     if(directionTransitions.has(e.transition)||guardTransitions.has(e.transition))e.transition='settled'
     if(Number.isSafeInteger(a.id)&&a.id!==e.recoveryAttackId){
      e.recoveryAttackId=a.id
      e.recoverySide=a.part===0||a.part===2?'left':a.part===1||a.part===3?'right':undefined
     }
    }else if(e.recoverySide){
     const side=e.recoverySide;e.recoverySide=undefined
     if(!f.moving){
      if(e.lead&&e.lead!==side){e.transition=side==='left'?'guardLeft':'guardRight';e.start=now}
      e.lead=side
     }
    }
   }
   if(f.moving||a||hit||f.death||winner===f)e.idleAt=now
   if(f.player&&context){
    if(comboEdge){const row=COMBOS.find(x=>x.id===context.combo.lastCombo);if(row){e.combo={id:row.seq.length===2?'C01':row.seq.length===3?'C02':'C03',at:now,duration:.40};if(context.combo.lastAbility)e.ability={id:roleByAbility[context.combo.lastAbility],at:now,duration:.22};else e.ability=undefined}}
    if(a?.id!==undefined&&Number.isSafeInteger(a.id)&&a.id!==e.attackId){
     const prev=e.eligible;const start=a.startCt
     e.link=undefined;e.attackId=a.id
     if(prev&&a.deliberate&&!a.landed&&start!==undefined&&start>=prev.impact&&start<=prev.impact+FOLLOWUP_CT&&prev.id<a.id&&prev.wave===context.wave&&context.combo.chain===prev.chain){
      const legal=classifyCombo(prev.chain+letters[a.part]),id=selectLink(prev.part,a.part)
      if(id&&(legal.prefix||legal.row))e.link={id,at:now,duration:.18,attackId:a.id}
     }
    }
    if(a?.id!==undefined&&a.landed&&a.id!==e.lastLandedId){
     e.lastLandedId=a.id
     if(a.deliberate&&context.combo.chain.endsWith(letters[a.part])&&context.combo.chain.length>0)e.eligible={id:a.id,part:a.part,impact:context.combatCt,wave:context.wave,chain:context.combo.chain}
     else e.eligible=undefined
    }
    if(e.eligible&&(context.combatCt>e.eligible.impact+FOLLOWUP_CT||context.wave!==e.eligible.wave||context.combo.chain!==e.eligible.chain))e.eligible=undefined
   }
   const frankContext=f.player&&profileOf(f,context)==='frank'&&context?.signatureContext===true&&context.presentationAllowed!==false
   const practiceQuiet=frankContext&&context?.session==='practice'&&f.alive&&!f.death&&!f.moving&&!a&&!hit&&f.stun<=0&&winner!==f&&!e.emote&&context.playerReady===true
   if(dt>0){
    if(!practiceQuiet||!sameSession||practiceReset)e.practiceQuietAt=undefined
    if(practiceQuiet&&e.practiceQuietAt===undefined)e.practiceQuietAt=now
   }
   const captain=frankContext&&context?.session==='live'&&context.mode==='Boss Fight'
   if(captain&&e.transition==='spawn'&&(a||hit||f.moving||f.stun>0||f.death||!f.alive))e.transition='settled'
   const duration=e.transition==='spawn'?(captain ? .65 : .25):e.transition==='boss'?.65:e.transition==='wave'||e.transition==='practice'?.42:.22
   const walkProfile=profileOf(f,context)
   let phase=(now-e.start)/duration
   if(e.transition==='start'&&walkProfile){
    if(!sameSession||waveChanged||practiceReset||e.startPhase===undefined)e.startPhase=0
    else if(dt>0&&e.startPhase<1){
     const moved=Math.hypot(travel,lateralTravel)
     if(Number.isFinite(moved)&&moved<=Math.min(dt,.5)*12)e.startPhase=Math.min(1,e.startPhase+moved/.64)
    }
    phase=e.startPhase
   }
   if((e.transition==='forwardToLeft'||e.transition==='forwardToRight'||e.transition==='backToLeft'||e.transition==='backToRight')&&walkProfile){
    const directedTurn=e.transition==='forwardToRight'||e.transition==='backToRight'?-lateralTravel:lateralTravel
    if(!sameSession||waveChanged||practiceReset){e.transition='settled';e.turnPhase=undefined;e.turnFrom=undefined}
    else if(!turnStarted&&dt>0&&directedTurn>1e-7&&directedTurn<=Math.min(dt,.5)*12)e.turnPhase=Math.min(1,(e.turnPhase??0)+directedTurn/forwardLeftTurnDistance(f.levels))
    if(e.transition==='forwardToLeft'||e.transition==='forwardToRight'||e.transition==='backToLeft'||e.transition==='backToRight')phase=e.turnPhase??0
   }
   const quiet=now-e.idleAt,curious=quiet>=4?(quiet-4)%8:Infinity
   let primary=selectMotion({facing:f.facing,walk:f.walk,moving:f.moving,time:e.wonAt===undefined?now:now-e.wonAt,direction:e.direction,attacks:f.attacks,death:f.death,win:winner===f,hit:hit?{part:hit.part,stomp:hit.stomp,phase:(now-hit.at)/.25}:undefined,transition:{kind:e.transition,phase},curiousPhase:curious<.65?curious/.65:undefined})
   if(!a&&!hit&&!f.moving&&!f.death&&winner!==f&&f.alive&&f.stun<=0){
    if(e.releaseAt!==undefined&&now-e.releaseAt<.35)primary={id:'H12',phase:Math.max(0,(now-e.releaseAt)/.35)}
    else if(quietRoles.has(primary.id)&&f.maxHP>0&&f.hp/f.maxHP<=.25)primary={id:'H13',phase:now/1.8}
   }
   primary=selectSignatureMotion(primary,profileOf(f,context),context?.signatureContext===true)
   // M03/M04 are presentation-only and follow actual directional translation, not
   // Fighter.walk (which advances even when the arena clamps movement).
   if(primary.id==='M02'&&walkProfile)primary={...primary,startDirection:e.direction}
   if((primary.id==='M18'||primary.id==='M19'||primary.id==='M20'||primary.id==='M21')&&walkProfile)primary={...primary,turnFrom:e.turnFrom}
   if(primary.id==='M09'&&walkProfile)primary={...primary,stopDirection:e.direction,stopFrom:e.stopFrom}
   if((primary.id==='M03'||primary.id==='M04'||primary.id==='M05'||primary.id==='M06'||primary.id==='M10'||primary.id==='M11'||primary.id==='M12'||primary.id==='M13')&&walkProfile){
    const directedTravel = primary.id==='M13' ? (-lateralTravel-travel)/Math.SQRT2 : primary.id==='M12' ? (lateralTravel-travel)/Math.SQRT2 : primary.id==='M11' ? (travel-lateralTravel)/Math.SQRT2 : primary.id==='M10' ? (travel+lateralTravel)/Math.SQRT2 : primary.id==='M06' ? -lateralTravel : primary.id==='M05' ? lateralTravel : primary.id==='M04' ? -travel : travel
    if(e.walkPhase===undefined||e.walkProfile!==walkProfile||!sameSession||waveChanged||practiceReset||e.selection.id!==primary.id){e.walkPhase=0;e.walkAmount=0}
    else if(dt>0&&(!Number.isFinite(directedTravel)||Math.abs(directedTravel)>Math.min(dt,.5)*12)){e.walkPhase=0;e.walkAmount=0}
    else if(dt>0&&directedTravel>1e-7){
     const stride=(primary.id==='M10'||primary.id==='M11'||primary.id==='M12'||primary.id==='M13') ? .64 : (primary.id==='M05'||primary.id==='M06') ? .56 : .72*(1+.08*Math.min(12,Math.max(0,Math.min(f.levels[2],f.levels[3]))))
     e.walkPhase=(e.walkPhase+directedTravel/stride)%1
     e.walkAmount=Math.min(1,(e.walkAmount??0)+dt*10)
    }else if(dt>0)e.walkAmount=Math.max(0,(e.walkAmount??0)-dt*10)
    e.walkProfile=walkProfile
    primary={...primary,phase:e.walkPhase,walkAmount:e.walkAmount??0}
   }else if(dt>0){e.walkPhase=undefined;e.walkProfile=undefined;e.walkAmount=undefined}

   if(frankContext){
    if(primary.id==='FRK02'&&captain)primary={...primary,id:'FRK13'}
    else if(primary.id==='FRK01'&&practiceQuiet&&e.practiceQuietAt!==undefined&&now-e.practiceQuietAt>=2)primary={id:'FRK14',phase:(now-e.practiceQuietAt-2)/1.8}
    else if(primary.id==='H13')primary={...primary,id:'FRK15'}
   }
   if(winner===f&&f.alive&&!f.death&&context?.session==='live'&&context.result==='win'&&context.presentationAllowed!==false&&e.wonAt!==undefined&&(primary.id==='S03'||primary.id==='FRK03')){
    const delay=profileOf(f,context)==='frank'&&context.signatureContext===true?1.2:0
    const id=context.mode==='Boss Fight'?'S08':context.mode==='Height Race'?'S09':undefined
    const medallion=frankContext&&context.mode==='Height Race' ? .65 : 0
    if(medallion&&now-e.wonAt>=delay&&now-e.wonAt<delay+medallion)primary={id:'FRK16',phase:Math.max(0,(now-e.wonAt-delay)/medallion)}
    else if(id&&now-e.wonAt>=delay+medallion)primary={id,phase:Math.min(1,(now-e.wonAt-delay-medallion)/1.2)}
    if(e.retryAt!==undefined&&context.emoteAllowed===true&&now-e.retryAt<.85)primary={id:'S11',phase:Math.max(0,(now-e.retryAt)/.85)}
   }
   if(f.death||winner===f||(/^H(?:0[1-9]|1[012])$/.test(primary.id))){e.link=undefined;e.ability=undefined;e.combo=undefined}
   const active=(x:Accent|undefined)=>!!x&&now-x.at<x.duration
   if(!active(e.ability))e.ability=undefined;if(!active(e.combo))e.combo=undefined;if(!active(e.link)||a?.id!==e.link?.attackId)e.link=undefined
   const accent=e.ability??e.combo??e.link
   if(e.emote){const m=e.emote;if(!emoteEligible(f,context)||(isSignatureEmote(m.id)&&profileOf(f,context)!=='frank')||hit||winner===f||waveChanged||practiceReset||accent||!quietRoles.has(primary.id)||now-m.at>=m.duration)e.emote=undefined
    else primary={id:m.id,phase:Math.max(0,(now-m.at)/m.duration)}
   }
   // Cues may wait for the earning swing and its cosmetic accents. The
   // simulation selects the attack first; nothing here can mask hit authority.
   if(e.unlockCue&&!active(e.unlockCue))e.unlockCue=undefined
   if(dt>0&&!a&&!hit&&!accent&&!e.emote&&!e.milestonePending&&(e.milestoneAt===undefined||now-e.milestoneAt>=.65)&&quietRoles.has(primary.id)&&!e.unlockCue&&e.unlockQueue?.length){
    const id=e.unlockQueue.shift()!;e.unlockCue={id,at:now,duration:.65}
   }
   const unlocked=!!e.unlockCue&&context?.session==='live'&&context.presentationAllowed!==false&&!context.result&&e.unlockProfile===profileOf(f,context)&&!a&&!hit&&!accent&&!e.emote&&!f.moving&&f.alive&&!f.death&&f.stun<=0&&quietRoles.has(primary.id)
   if(unlocked)primary={id:'M01',phase:now/1.8}
   const milestone=e.milestoneAt!==undefined&&now-e.milestoneAt<.65&&!accent&&!e.emote&&quietRoles.has(primary.id)
   if(milestone)primary={id:'M01',phase:now/1.8}
   const target=milestone?{...primary,overlay:{id:'S10',phase:Math.max(0,(now-e.milestoneAt!)/.65)}}:unlocked?{...primary,overlay:{id:e.unlockCue!.id,phase:Math.max(0,(now-e.unlockCue!.at)/e.unlockCue!.duration)}}:hit?.directional&&/^H0[1-7]$/.test(primary.id)?{...primary,overlay:{id:hit.directional,phase:primary.phase}}:accent?{...primary,overlay:{id:accent.id,phase:Math.max(0,(now-accent.at)/accent.duration)}}:primary
   const token=target.id+':'+(target.holdSource??'')+':'+(target.overlay?.id??'')
   // One bounded visual fade, rebase interrupted transitions on the exact
   // previously composed pose. New attacks finish fading before impact.
   if(e.token!==undefined&&token!==e.token){
    const startToGait=e.selection.id==='M02'&&/^(M0[3-6]|M1[0-3])$/.test(target.id)&&!!walkProfile
    const duration=a&&!a.landed?Math.min(.075,Math.max(0,a.windup-a.elapsed)*.5):startToGait?.15:.075
    const priorWalk=e.selection.id==='M03'||e.selection.id==='M04'||e.selection.id==='M05'||e.selection.id==='M06'||e.selection.id==='M10'||e.selection.id==='M11'||e.selection.id==='M12'||e.selection.id==='M13'
    const targetWalk=target.id==='M03'||target.id==='M04'||target.id==='M05'||target.id==='M06'||target.id==='M10'||target.id==='M11'||target.id==='M12'||target.id==='M13'
    const walkExit=walkProfile&&!f.death
      ? (priorWalk&&target.id!==e.selection.id
        ? {phase:(e.selection.id==='M04'||e.selection.id==='M06') ? -e.selection.phase : e.selection.phase,weight:(e.selection.blend?.weight??1)*(e.selection.walkAmount??1),...((e.selection.id==='M05'||e.selection.id==='M06')?{lateral:true as const}:e.selection.id==='M10'?{diagonal:true as const}:e.selection.id==='M11'?{diagonalRight:true as const}:e.selection.id==='M12'?{diagonalBackLeft:true as const}:e.selection.id==='M13'?{diagonalBackRight:true as const}:{})}
        : (!targetWalk ? e.selection.walkExit : undefined))
      : undefined
    const turnExit=walkProfile&&!f.death&&target.id!=='M09'
      ? (e.selection.id==='M18'||e.selection.id==='M19'||e.selection.id==='M20'||e.selection.id==='M21')&&target.id!==e.selection.id
        ? {phase:e.selection.phase,weight:1,from:e.selection.turnFrom,...(e.selection.id==='M19'?{right:true as const}:e.selection.id==='M20'?{back:true as const}:e.selection.id==='M21'?{back:true as const,right:true as const}:{})}
        : target.id!=='M18'&&target.id!=='M19'&&target.id!=='M20'&&target.id!=='M21'?e.selection.turnExit:undefined
      : undefined
    const stationaryExit=walkProfile&&!f.death
      ? (e.selection.id==='M07'||e.selection.id==='M08')&&target.id!==e.selection.id
        // On immediate alternating turns the still-visible outgoing step can
        // outweigh a new turn at phase zero; retain its exact side and phase.
        ? (e.selection.stationaryExit&&(target.id==='M07'||target.id==='M08')&&e.selection.phase<.10&&e.selection.stationaryExit.weight>Math.max(e.selection.blend?.weight??1,Math.min(1,e.selection.phase/.10))
          ? e.selection.stationaryExit
          : {phase:e.selection.phase,weight:Math.max(e.selection.blend?.weight??1,Math.min(1,e.selection.phase/.10)),...(e.selection.id==='M08'?{right:true as const}:{})})
        : e.selection.stationaryExit
      : undefined
    const weighInExit=walkProfile&&!f.death
      ? e.selection.id==='FRK02'&&target.id!=='FRK02'
        ? {phase:e.selection.phase,weight:Math.max(e.selection.blend?.weight??1,Math.min(1,e.selection.phase/.10))}
        : target.id!=='FRK02'?e.selection.weighInExit:undefined
      : undefined
    const marchExit=walkProfile&&!f.death
      ? e.selection.id==='E23'&&target.id!=='E23'
        ? {phase:e.selection.phase,weight:Math.max(e.selection.blend?.weight??1,Math.min(1,e.selection.phase/.10))}
        : target.id!=='E23'?e.selection.marchExit:undefined
      : undefined
    const balanceExit=walkProfile&&!f.death
      ? e.selection.id==='E27'&&target.id!=='E27'
        ? {phase:e.selection.phase,weight:Math.max(e.selection.blend?.weight??1,Math.min(1,e.selection.phase/.10))}
        : target.id!=='E27'?e.selection.balanceExit:undefined
      : undefined
    const paradeExit=walkProfile&&!f.death
      ? e.selection.id==='E32'&&target.id!=='E32'
        ? {phase:e.selection.phase,weight:Math.max(e.selection.blend?.weight??1,Math.min(1,e.selection.phase/.10))}
        : target.id!=='E32'?e.selection.paradeExit:undefined
      : undefined
    const shuffleExit=walkProfile&&!f.death
      ? e.selection.id==='FRK22'&&target.id!=='FRK22'
        ? {phase:e.selection.phase,weight:Math.max(e.selection.blend?.weight??1,Math.min(1,e.selection.phase/.10))}
        : target.id!=='FRK22'?e.selection.shuffleExit:undefined
      : undefined
    const festivalExit=walkProfile&&!f.death
      ? e.selection.id==='FRK27'&&target.id!=='FRK27'
        ? {phase:e.selection.phase,weight:Math.max(e.selection.blend?.weight??1,Math.min(1,e.selection.phase/.10))}
        : target.id!=='FRK27'?e.selection.festivalExit:undefined
      : undefined
    const startExit=walkProfile&&!f.death
      ? e.selection.id==='M02'&&e.selection.startDirection&&target.id!=='M02'
        ? {phase:e.selection.phase,weight:e.selection.blend?.weight??1,direction:e.selection.startDirection}
        : target.id!=='M02'?e.selection.startExit:undefined
      : undefined
    const stopExit=walkProfile&&!f.death
      ? e.selection.id==='M09'&&e.selection.stopDirection&&target.id!=='M09'
        ? {phase:e.selection.phase,weight:1,direction:e.selection.stopDirection,from:e.selection.stopFrom}
        : target.id!=='M09'?e.selection.stopExit:undefined
      : undefined
    const clapExit=walkProfile&&!f.death
      ? e.selection.id==='E08'&&target.id!=='E08'
        ? {phase:e.selection.phase,weight:e.selection.blend?.weight??1}
        : target.id!=='E08'?e.selection.clapExit:undefined
      : undefined
    const applauseExit=walkProfile&&!f.death
      ? e.selection.id==='E29'&&target.id!=='E29'
        ? {phase:e.selection.phase,weight:e.selection.blend?.weight??1}
        : target.id!=='E29'?e.selection.applauseExit:undefined
      : undefined
    const gestureRole:'E04'|'FRK19'|'FRK07'|'FRK17'|'FRK09'|'FRK12'|undefined=e.selection.id==='E04'||e.selection.id==='FRK19'||e.selection.id==='FRK07'||e.selection.id==='FRK17'||e.selection.id==='FRK09'||e.selection.id==='FRK12'?e.selection.id:undefined
    const gestureExit=walkProfile&&!f.death
      ? gestureRole&&target.id!==gestureRole?{id:gestureRole,phase:e.selection.phase,weight:e.selection.blend?.weight??1}
      : target.id!==e.selection.gestureExit?.id?e.selection.gestureExit:undefined
      : undefined
    const guard=motionShoulderGuard(e.selection)
    const clearanceExit=!f.death&&walkProfile
      ? clearanceRole(e.selection.id)&&target.id!==e.selection.id
        ? {id:e.selection.id,phase:e.selection.phase,weight:e.selection.blend?.weight??1}
        : target.id!==e.selection.clearanceExit?.id?e.selection.clearanceExit:undefined
      :undefined
    e.fade=duration>0?{from:composeMotion(e.selection),...(guard.growth||guard.neck||guard.left?{shoulderGuard:guard}:{}),clearanceExit,at:now,duration,stopExit,startExit,turnExit,stationaryExit,weighInExit,marchExit,balanceExit,paradeExit,shuffleExit,festivalExit,walkExit,clapExit,applauseExit,gestureExit}:undefined
   }
   e.token=token
   if(e.fade&&now-e.fade.at>=e.fade.duration)e.fade=undefined
   if(e.fade){
    const fraction=Math.max(0,Math.min(1,(now-e.fade.at)/e.fade.duration))
    const weight=e.fade.startExit?fraction*fraction*(3-2*fraction):fraction
    const walkExit=e.fade.walkExit&&!f.death&&!(a&&a.landed)?{phase:e.fade.walkExit.phase,weight:(1-weight)*e.fade.walkExit.weight,...(e.fade.walkExit.lateral?{lateral:true as const}:e.fade.walkExit.diagonal?{diagonal:true as const}:e.fade.walkExit.diagonalRight?{diagonalRight:true as const}:e.fade.walkExit.diagonalBackLeft?{diagonalBackLeft:true as const}:e.fade.walkExit.diagonalBackRight?{diagonalBackRight:true as const}:{})}:undefined
    const startExit=e.fade.startExit&&!f.death&&!(a&&a.landed)?{phase:e.fade.startExit.phase,weight:(1-weight)*e.fade.startExit.weight,direction:e.fade.startExit.direction}:undefined
    const turnExit=e.fade.turnExit&&!f.death&&!(a&&a.landed)?{...e.fade.turnExit,weight:(1-weight)*e.fade.turnExit.weight}:undefined
    const stationaryExit=e.fade.stationaryExit&&!f.death&&!(a&&a.landed)?{...e.fade.stationaryExit,weight:(1-weight)*e.fade.stationaryExit.weight}:undefined
    const weighInExit=e.fade.weighInExit&&!f.death&&!(a&&a.landed)?{...e.fade.weighInExit,weight:(1-weight)*e.fade.weighInExit.weight}:undefined
    const marchExit=e.fade.marchExit&&!f.death&&!(a&&a.landed)?{...e.fade.marchExit,weight:(1-weight)*e.fade.marchExit.weight}:undefined
    const balanceExit=e.fade.balanceExit&&!f.death&&!(a&&a.landed)?{...e.fade.balanceExit,weight:(1-weight)*e.fade.balanceExit.weight}:undefined
    const paradeExit=e.fade.paradeExit&&!f.death&&!(a&&a.landed)?{...e.fade.paradeExit,weight:(1-weight)*e.fade.paradeExit.weight}:undefined
    const shuffleExit=e.fade.shuffleExit&&!f.death&&!(a&&a.landed)?{...e.fade.shuffleExit,weight:(1-weight)*e.fade.shuffleExit.weight}:undefined
    const festivalExit=e.fade.festivalExit&&!f.death&&!(a&&a.landed)?{...e.fade.festivalExit,weight:(1-weight)*e.fade.festivalExit.weight}:undefined
    const stopExit=e.fade.stopExit&&!f.death&&!(a&&a.landed)?{...e.fade.stopExit,weight:(1-weight)*e.fade.stopExit.weight}:undefined
    const clapExit=e.fade.clapExit&&!f.death&&!(a&&a.landed)?{phase:e.fade.clapExit.phase,weight:(1-weight)*e.fade.clapExit.weight}:undefined
    const applauseExit=e.fade.applauseExit&&!f.death&&!(a&&a.landed)?{phase:e.fade.applauseExit.phase,weight:(1-weight)*e.fade.applauseExit.weight}:undefined
    const gestureExit=e.fade.gestureExit&&!f.death&&!(a&&a.landed)?{...e.fade.gestureExit,weight:(1-weight)*e.fade.gestureExit.weight}:undefined
    const clearanceExit=e.fade.clearanceExit&&!f.death?{...e.fade.clearanceExit,weight:(1-weight)*e.fade.clearanceExit.weight}:undefined
    e.selection={...target,...(clearanceExit?{clearanceExit}:{}),blend:{from:e.fade.from,weight,...(e.fade.shoulderGuard?{shoulderGuard:e.fade.shoulderGuard}:{})},...(walkExit?{walkExit}:{}),...(startExit?{startExit}:{}),...(stopExit?{stopExit}:{}),...(turnExit?{turnExit}:{}),...(stationaryExit?{stationaryExit}:{}),...(weighInExit?{weighInExit}:{}),...(marchExit?{marchExit}:{}),...(balanceExit?{balanceExit}:{}),...(paradeExit?{paradeExit}:{}),...(shuffleExit?{shuffleExit}:{}),...(festivalExit?{festivalExit}:{}),...(clapExit?{clapExit}:{}),...(applauseExit?{applauseExit}:{}),...(gestureExit?{gestureExit}:{})}
   }else e.selection=target
   const g=e.growth
   if(g){
    const phase=Math.max(0,(now-g.at)/.16)
    if(!sameSession||((practiceReset||waveChanged)&&now-g.at>Math.min(dt,.5)+1e-8)||f.death||!f.alive||context?.presentationAllowed===false||!profileOf(f,context)||f.levels[g.part]!==g.to||phase>=1)e.growth=undefined
    else e.selection={...e.selection,growth:{id:g.id,part:g.part,from:g.from,to:g.to,phase}}
   }
  }
  if(context){this.previousWave=context.wave;this.previousSession=context.session;this.previousMode=context.mode;this.previousPracticeTarget=context.practiceTarget;this.previousComboCount=context.combo.comboCount}
 }
}
