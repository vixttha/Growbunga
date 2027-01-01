import { Matrix4, Quaternion, Vector3 } from 'three'
import { validateGlb } from './import.ts'

// Exact names for the first canonical authoring tier. Alternate retargeting is
// a later phase; a valid legacy five-region GLB remains valid in the game.
export const REQUIRED_PARENTS = Object.freeze({
  Hips: null, Spine: 'Hips', Chest: 'Spine', Neck: 'Chest', Head: 'Neck',
  LeftUpperArm: 'Chest', LeftForearm: 'LeftUpperArm', LeftHand: 'LeftForearm',
  RightUpperArm: 'Chest', RightForearm: 'RightUpperArm', RightHand: 'RightForearm',
  LeftUpperLeg: 'Hips', LeftLowerLeg: 'LeftUpperLeg', LeftFoot: 'LeftLowerLeg',
  RightUpperLeg: 'Hips', RightLowerLeg: 'RightUpperLeg', RightFoot: 'RightLowerLeg',
} as const)
export const OPTIONAL_PARENTS = Object.freeze({
  LeftShoulder:'Chest', RightShoulder:'Chest', LeftToe:'LeftFoot', RightToe:'RightFoot',
} as const)
type Node = {name?:string;children?:number[];skin?:number;mesh?:number;scale?:number[];matrix?:number[];translation?:number[];rotation?:number[]}
type Accessor={bufferView:number;byteOffset?:number;componentType:number;count:number;type:string}
type Document={nodes:Node[];skins:{joints:number[];inverseBindMatrices?:number}[];meshes:{primitives:{attributes:Record<string,number>}[]}[];accessors:Accessor[];bufferViews:{byteOffset?:number;byteStride?:number}[]}
const fail=(why:string):never=>{throw new Error('Master rig: '+why)}
/** Separate authoring qualification, NOT a change to public GLB admission. */
export function validateMasterRig(data:ArrayBuffer) {
  const g=validateGlb(data) as unknown as Document
  if(g.skins?.length!==1)fail('exactly one skin required')
  const skin=g.skins[0]
  if(skin.inverseBindMatrices===undefined)fail('explicit inverse bind matrices required')
  const parent=new Map<number,number>()
  g.nodes.forEach((n,i)=>n.children?.forEach(c=>parent.set(c,i)))
  const roleNames=new Set([...Object.keys(REQUIRED_PARENTS),...Object.keys(OPTIONAL_PARENTS)])
  const roles=new Map<string,number>()
  for(const i of skin.joints){
    const name=g.nodes[i].name
    if(!name||!roleNames.has(name))fail('unknown canonical skin joint')
    if(roles.has(name!)||g.nodes.filter(n=>n.name===name).length!==1)fail('duplicate role '+name)
    roles.set(name!,i)
  }
  for(const [role,expected] of Object.entries(REQUIRED_PARENTS)){
    if(!roles.has(role))fail('missing role '+role)
    const p=parent.get(roles.get(role)!)
    const parentName=p===undefined?null:g.nodes[p].name??null
    if(expected===null){
      for(let a=p;a!==undefined;a=parent.get(a))if(skin.joints.includes(a))fail('Hips must be skin root')
    }else{
      const shoulder=role.endsWith('UpperArm')?role.replace('UpperArm','Shoulder'):undefined
      if(parentName!==expected&&!(shoulder&&roles.has(shoulder)&&parentName===shoulder))fail('wrong parent for '+role)
      if(shoulder&&roles.has(shoulder)&&parentName!==shoulder)fail('unused shoulder '+shoulder)
    }
  }
  for(const [role,expected] of Object.entries(OPTIONAL_PARENTS)){
    if(roles.has(role)&&parent.get(roles.get(role)!)!==roles.get(expected))fail('wrong optional parent '+role)
  }
  const view=new DataView(data),binStart=28+view.getUint32(12,true)
  function component(a:Accessor,i:number,k:number){
    const b=g.bufferViews[a.bufferView],w=a.componentType===5121?1:a.componentType===5123?2:4
    const o=binStart+(b.byteOffset??0)+(a.byteOffset??0)+i*(b.byteStride??4*w)+k*w
    if(a.componentType===5121)return view.getUint8(o)
    if(a.componentType===5123)return view.getUint16(o,true)
    if(a.componentType===5126)return view.getFloat32(o,true)
    return fail('unexpected skin attribute encoding')
  }
  // A non-singular inverse bind is not sufficient: at rest each joint
  // times its inverse bind must agree with the actual skinned mesh transform.
  const worldCache=new Map<number,Matrix4>()
  function world(i:number):Matrix4{
    const found=worldCache.get(i)
    if(found)return found
    const node=g.nodes[i]
    const matrix=node.matrix?new Matrix4().fromArray(node.matrix):new Matrix4().compose(
      new Vector3().fromArray(node.translation??[0,0,0]),
      new Quaternion().fromArray(node.rotation??[0,0,0,1]),
      new Vector3().fromArray(node.scale??[1,1,1]),
    )
    const p=parent.get(i)
    if(p!==undefined)matrix.premultiply(world(p))
    if(!matrix.elements.every(Number.isFinite)||matrix.determinant()<=0)fail('canonical rest transform must be finite and right-handed')
    const axes=[0,1,2].map(k=>new Vector3().setFromMatrixColumn(matrix,k))
    const lengths=axes.map(a=>a.length()),min=Math.min(...lengths),max=Math.max(...lengths)
    if(min<=1e-9||max/min>1.0001)fail('nonuniform or near-zero canonical rest scale')
    axes.forEach(a=>a.normalize())
    if(Math.abs(axes[0].dot(axes[1]))>1e-4||Math.abs(axes[0].dot(axes[2]))>1e-4||Math.abs(axes[1].dot(axes[2]))>1e-4)fail('non-orthogonal canonical rest basis')
    worldCache.set(i,matrix)
    return matrix
  }
  const point=(name:string)=>new Vector3().setFromMatrixPosition(world(roles.get(name)!))
  const hips=point('Hips'),head=point('Head'),height=head.y-hips.y
  if(height<=1e-7)fail('head must lie above hips in glTF +Y-up rest')
  // Exact canonical names must match actual actor-relative sides, not merely
  // a pair of mirrored strings. Normalize the threshold to the torso span.
  for(const [side,sign] of [['Left',1],['Right',-1]] as const) {
    for(const region of ['UpperArm','UpperLeg','Foot']) {
      if(sign*(point(side+region).x-hips.x)<=height*1e-5)fail('wrong anatomical side for '+side+region)
    }
    if(point(side+'Foot').y>=hips.y)fail('foot must be below hips')
  }
  const acc=g.accessors[skin.inverseBindMatrices!],ibv=g.bufferViews[acc.bufferView]
  const start=binStart+(ibv.byteOffset??0)+(acc.byteOffset??0)
  const binds=skin.joints.map((joint,k)=>{
    const m=new Matrix4().fromArray(Array.from({length:16},(_,c)=>view.getFloat32(start+k*(ibv.byteStride??64)+4*c,true)))
    return world(joint).clone().multiply(m)
  })
  const weighted=new Set<number>()
  let meshCount=0
  for(const [index,n] of g.nodes.entries()){
    if(n.mesh===undefined)continue
    if(n.skin!==0)fail('unskinned canonical mesh; attachments require separate validation')
    const expected=world(index).elements
    for(const bind of binds)if(bind.elements.some((v,i)=>!Number.isFinite(v)||Math.abs(v-expected[i])>1e-5*Math.max(1,Math.abs(expected[i]))))fail('inverse bind disagrees with mesh rest transform')
    meshCount++
    for(const p of g.meshes[n.mesh].primitives){
      const j=g.accessors[p.attributes.JOINTS_0],w=g.accessors[p.attributes.WEIGHTS_0]
      for(let i=0;i<j.count;i++)for(let k=0;k<4;k++){
        if(component(w,i,k)>0)weighted.add(skin.joints[component(j,i,k)])
      }
    }
  }
  if(!meshCount)fail('no skinned mesh')
  for(const [role,node] of roles)if(!weighted.has(node))fail('no direct positive weights on '+role)
  return Object.freeze({required:17,optional:roles.size-17,roles:Object.freeze(Object.fromEntries(roles)),meshCount})
}
