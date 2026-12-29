import * as T from 'three'
import {decodeFighter, guessJoints} from '../src/characters/import.ts'
import {Fighter} from '../src/game/arena.ts'
declare global { interface Window { probeFrank: (data:number[])=>Promise<unknown> } }
window.probeFrank=async raw=>{
 const asset=await decodeFighter(Uint8Array.from(raw).buffer)
 const mapping=guessJoints(asset.names)
 const c=asset.create(mapping)
 const out=[]
 try {
  for(let p=0;p<5;p++)for(const level of [0,4,8,12]){
   const f=new Fighter(0,0,0,0)
   f.levels[p]=level
   c.pose(f,0);c.root.updateMatrixWorld(true)
   const b=new T.Box3().setFromObject(c.root,true)
   out.push({p,level,min:b.min.toArray(),max:b.max.toArray()})
  }
 }finally{c.dispose?.();asset.dispose()}
 return out
}
