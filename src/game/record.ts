type StorageLike={getItem(k:string):string|null;setItem(k:string,v:string):void}
const key='growbunga-record-v2',legacy='growbunga-record'
const canonical=(n:number)=>Number.isSafeInteger(n)&&(n===0||(n>=180&&(n-180)%21===0))
export function parseRecord(raw:unknown):number|null{
 if(typeof raw!=='string'||raw.length>64||! /^(0|[1-9][0-9]*)$/.test(raw)||/\s/.test(raw))return null
 const n=Number(raw);return canonical(n)?n:null
}
export function parseLegacyRecord(raw:unknown):number|null{
 if(typeof raw!=='string'||raw.length>64||! /^(0|[1-9][0-9]*)(\.[0-9]+)?$/.test(raw)||/\s/.test(raw))return null
 const cm=Number(raw)*100,n=Math.round(cm);return Number.isFinite(cm)&&Math.abs(cm-n)<=1e-6&&canonical(n)?n:null
}
export class RecordStore{
 best=0;sessionOnly=false
 constructor(private readonly storage:()=>StorageLike){this.read()}
 private read(){try{const s=this.storage();this.best=Math.max(this.best,parseRecord(s.getItem(key))??0,parseLegacyRecord(s.getItem(legacy))??0)}catch{this.sessionOnly=true}}
 commit(kills:number,session:'live'|'practice'|'preview',mode:string){
  if(session!=='live'||mode!=='Survival'||!Number.isSafeInteger(kills)||kills<=0)return false
  const cm=180+21*kills;if(!canonical(cm))return false
  this.read();if(cm<=this.best)return false
  this.best=cm;try{this.storage().setItem(key,String(cm))}catch{this.sessionOnly=true}
  return true
 }
}
