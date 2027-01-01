// Evidence validation, not a runtime admission authority. Test rows come
// from the real offline browser rendering exact neutral creator fixtures.
const phases=[0,.25,.5,.75,1]
const base=[0,0,0,0,0],mixed=[12,4,8,12,4]
const key=(id,phase,levels)=>JSON.stringify([id,phase,levels])
export function verifyTemplateWitness(rows,ids){
 if(!Array.isArray(ids)||ids.length!==120||new Set(ids).size!==120||ids.some(id=>!/^([AMHKGSTBCEU])\d\d$/.test(id)))throw Error('Unexpected shared role registry')
 if(!Array.isArray(rows)||rows.length!==1175)throw Error('Template case count must be 1175')
 const expected=new Set(),groups=new Map()
 for(const id of ids){
  const growth=id.startsWith('G')?Number(id.slice(1))-1:-1
  for(const level of growth>=0?[base]:[base,mixed])for(const phase of phases){
   const lv=[...level];if(growth>=0)lv[growth]=Math.round(phase*12)
   expected.add(key(id,phase,lv))
  }
 }
 if(expected.size!==1175)throw Error('Unexpected role matrix size')
 for(const row of rows){
  const {id,phase,levels,min,max,quats,pixelHash,foreground,poseMs}=row??{}
  if(!ids.includes(id))throw Error('Unexpected role '+id)
  const k=key(id,phase,levels)
  if(!expected.delete(k))throw Error('Duplicate or wrong matrix case '+k)
  if(!Array.isArray(min)||min.length!==3||!Array.isArray(max)||max.length!==3||![...min,...max].every(Number.isFinite)||min.some((v,i)=>v>max[i])||min[1]<-.01)throw Error('Invalid posed bounds or floor '+id)
  if(!Array.isArray(quats)||quats.length!==21||quats.some(q=>!Array.isArray(q)||q.length!==4||!q.every(Number.isFinite)||Math.abs(Math.hypot(...q)-1)>1e-4))throw Error('Invalid joint witness '+id)
  if(!Number.isInteger(pixelHash)||pixelHash<0||pixelHash>0xffffffff||!Number.isInteger(foreground)||foreground<=20||foreground>192*192||!Number.isFinite(poseMs)||poseMs<0)throw Error('Invalid actual render witness '+id)
  const group=id+':'+(id.startsWith('G')?'growth':levels.join(','))
  const values=groups.get(group)??[];values.push(pixelHash);groups.set(group,values)
 }
 if(expected.size)throw Error('Missing case')
 for(const [g,pixels] of groups){
  if(pixels.length!==5)throw Error('Invalid phase group '+g)
  const hold=g.startsWith('S02:')||g.startsWith('S04:'),distinct=new Set(pixels).size
  if(hold?distinct!==1:distinct<=1)throw Error(hold?'Moving hold '+g:'Frozen rendered role '+g)
 }
 return {roles:120,samples:1175,phaseGroups:groups.size,productionAdmission:'UNQUALIFIED',method:'test-only actual shared role rendering'}
}
