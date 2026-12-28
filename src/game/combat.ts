/** Bounded, match-local input arbitration, expressed in integer centiticks. */
export const TICK_CT = 100
export const CT_PER_SECOND = 6000
export const FOLLOWUP_CT = 4200
export const BUFFER_CT = 900
export type Limb = 0|1|2|3|4
export const validLimb = (n: unknown): n is Limb => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n < 5
export type Command = Readonly<{part:Limb; aim:number; tick:number; deliberate:boolean}>
export const recoveryCt = (part:number) => part < 2 ? 1400 : 2300
export const windupCt = (part:number,level:number) => (part < 2 ? 780 : part < 4 ? 1380 : 1560) + 210 * Math.min(12,level)
export class CombatCommands {
  private edges: Command[] = []
  private pending?: {command:Command; expires:number}
  get hasPending(){return this.edges.length>0||this.pending!==undefined}
  clear(){this.edges=[];this.pending=undefined}
  add(part:unknown, aim:unknown, tick:number){
    if(!validLimb(part)||typeof aim!=='number'||!Number.isFinite(aim)||!Number.isSafeInteger(tick)||tick<0||this.edges.some(c=>c.part===part)||this.edges.length>=5)return false
    this.edges.push(Object.freeze({part,aim:Math.atan2(Math.sin(aim),Math.cos(aim)),tick,deliberate:true}));return true
  }
  choose(now:number, ready:number, windup:boolean, lastHit:number|undefined, held:readonly number[], aim:number){
    const fresh=this.edges;this.edges=[]
    if(this.pending&&this.pending.expires<now)this.pending=undefined
    const chord=fresh.length>1
    let command=fresh[0]
    if(chord && command){command={...command,deliberate:false};this.pending=undefined}
    if(windup||now<ready){
      if(command&&!this.pending){
        const follow=lastHit!==undefined&&!windup&&command.deliberate&&now>=lastHit&&ready<=lastHit+FOLLOWUP_CT
        const expiry=follow?lastHit!+FOLLOWUP_CT:command.tick+BUFFER_CT
        if(ready<=expiry && !windup)this.pending={command,expires:expiry}
      }
      return {command:undefined,chord}
    }
    const pending=this.pending;this.pending=undefined
    if(pending)return {command:pending.command,chord}
    if(command)return {command,chord}
    const part=held.find(validLimb)
    return {command:part!==undefined&&Number.isFinite(aim)?{part,aim,tick:now,deliberate:false}:undefined,chord}
  }
}
