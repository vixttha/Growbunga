import type {Fighter} from '../game/arena.ts'
import {selectMotion,type MotionSelection,type MotionSnapshot} from './motion-foundation.ts'
type Transition=NonNullable<MotionSnapshot['transition']>['kind']
type Direction=NonNullable<MotionSnapshot['direction']>
type Entry={x:number;z:number;facing:number;moving:boolean;direction:Direction;transition:Transition;start:number;wonAt?:number;selection:MotionSelection}
/** Presentation observer. Advances only on the existing fixed update path;
 * draw, device refresh, or zero-time viewport reconciliation cannot age it.
 * Lifecycle is match scoped and entries are culled against actual fighters. */
export class MotionTimeline {
 private time=0
 private entries=new Map<Fighter,Entry>()
 private hits=new Map<number,{part:number;stomp:boolean;at:number}>()
 clear(){this.time=0;this.entries.clear();this.hits.clear()}
 hit(id:number,part:number,stomp:boolean){
  if(!Number.isInteger(id)||!Number.isInteger(part)||part<0||part>4)return
  this.hits.set(id,{part,stomp,at:this.time})
 }
 selection(f:Fighter){return this.entries.get(f)?.selection}
 update(fighters:readonly Fighter[],dt:number,winner?:Fighter){
  if(!Number.isFinite(dt)||dt<0)return
  this.time+=Math.min(dt,.5)
  const now=this.time,live=new Set(fighters),ids=new Set(fighters.map(f=>f.id))
  for(const f of this.entries.keys())if(!live.has(f))this.entries.delete(f)
  for(const [id,h] of this.hits)if(!ids.has(id)||now-h.at>=.25)this.hits.delete(id)
  for(const f of fighters){
   let e=this.entries.get(f)
   if(!e){e={x:f.x,z:f.z,facing:f.facing,moving:false,direction:'forward',transition:'spawn',start:now,selection:{id:'S01',phase:0}};this.entries.set(f,e)}
   if(dt>0){
    if(f.moving!==e.moving){e.transition=f.moving?'start':'stop';e.start=now}
    const dx=f.x-e.x,dz=f.z-e.z
    if(f.moving&&Math.hypot(dx,dz)>1e-7){const forward=dx*Math.sin(f.facing)+dz*Math.cos(f.facing),side=dx*Math.cos(f.facing)-dz*Math.sin(f.facing);e.direction=Math.abs(side)>Math.abs(forward)?(side>0?'left':'right'):(forward>=0?'forward':'back')}
    const yaw=Math.atan2(Math.sin(f.facing-e.facing),Math.cos(f.facing-e.facing))
    if(!f.moving&&Math.abs(yaw)>.15&&now-e.start>=.22){e.transition=yaw<0?'turnLeft':'turnRight';e.start=now}
    e.x=f.x;e.z=f.z;e.facing=f.facing;e.moving=f.moving
   }
   if(winner===f&&e.wonAt===undefined)e.wonAt=now
   const hit=this.hits.get(f.id),phase=(now-e.start)/(e.transition==='spawn'?.25:.22)
   e.selection=selectMotion({facing:f.facing,walk:f.walk,moving:f.moving,time:e.wonAt===undefined?now:now-e.wonAt,direction:e.direction,attacks:f.attacks,death:f.death,win:winner===f,hit:hit?{part:hit.part,stomp:hit.stomp,phase:(now-hit.at)/.25}:undefined,transition:{kind:e.transition,phase}})
  }
 }
}
