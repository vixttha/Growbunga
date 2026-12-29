import * as T from 'three'
import {createSkinFloorProbe} from './skin-floor.ts'

/** Only byte-identical reviewed authoring fixtures are eligible for this
 * first canonical pose adapter. Structural validity is not a motion receipt.
 * Other custom imports retain the existing five-region fallback.
 */
import type {MotionProfile} from './signature-sources.ts'
const scopedAssets = new Map<number,{sha:string;profile:MotionProfile}>([
  [5756128,{sha:'6e0726501a1a994b3bb629cfb0278bb8e8f1e1ef5fa1bad64bc1da26b606968b',profile:'frank'}],
  [421208,{sha:'e02fb2e5c36c6e731a082e9cc07e3a878eabf5acbb4772840e8a70808f0b8727',profile:'shared'}],
])
export const mayUseCanonicalPose=(length:number)=>scopedAssets.has(length)
export async function canonicalMotionProfile(data:ArrayBuffer):Promise<MotionProfile|undefined> {
  const expected=scopedAssets.get(data.byteLength)
  if(!expected||!globalThis.crypto?.subtle)return undefined
  try {
    const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',data))
    return Array.from(digest,b=>b.toString(16).padStart(2,'0')).join('')===expected.sha?expected.profile:undefined
  } catch { return undefined }
}
export const isCanonicalFixture=async(data:ArrayBuffer)=>!!await canonicalMotionProfile(data)
const rootNames=['LeftUpperArm','RightUpperArm','LeftUpperLeg','RightUpperLeg','Neck']
const xAxis=new T.Vector3(1,0,0), zAxis=new T.Vector3(0,0,1), up=new T.Vector3(0,1,0)
const LIMIT=-0.005
const cap=(n:number)=>Number.isFinite(n)?Math.min(12,Math.max(0,n)):0
type Sample={mesh:T.SkinnedMesh;vertices:Uint32Array}
type Stance={quats:T.Quaternion[];scales:T.Vector3[];headPosition:T.Vector3;rigHeight:number}

export function createCanonicalPose(root:T.Group,rig:T.Group,model:T.Object3D,roots:T.Bone[],joints:T.Bone[],baseScale:number){
  if(!rootNames.every((name,i)=>roots[i]?.name===name))return undefined
  const named=new Map(joints.map(b=>[b.name,b]))
  function get(n:string) {const joint=named.get(n);if(!joint)throw new Error('Canonical rig missing '+n);return joint}
  const forearms=[get('LeftForearm'),get('RightForearm')]
  const lowerLegs=[get('LeftLowerLeg'),get('RightLowerLeg')]
  const feet=[get('LeftFoot'),get('RightFoot')]
  const head=get('Head')
  const ends=[get('LeftHand'),get('RightHand'),...feet,head]
  const controlled=[...roots,...forearms,...lowerLegs,...feet]
  const rest=controlled.map(b=>b.quaternion.clone()),scales=controlled.map(b=>b.scale.clone())
  const restHead=head.position.clone()
  const headUp=up.clone().applyMatrix3(new T.Matrix3().setFromMatrix4(head.parent!.matrixWorld).invert())
  const headSpan=head.getWorldPosition(new T.Vector3()).distanceTo(roots[4].getWorldPosition(new T.Vector3()))
  const footWorld=feet.map(b=>b.getWorldQuaternion(new T.Quaternion()))
  const sides=roots.slice(0,2).map(b=>Math.sign(b.getWorldPosition(new T.Vector3()).x)||1)
  const legSides=roots.slice(2,4).map(b=>Math.sign(b.getWorldPosition(new T.Vector3()).x)||1)
  const sets=roots.map(b=>{const s=new Set<T.Object3D>();b.traverse(o=>s.add(o));return s})
  const regions:Sample[][]=roots.map(()=>[])
  const probes=new Map<T.SkinnedMesh,ReturnType<typeof createSkinFloorProbe>>()
  let fullSkin=true
  const fallbackBounds=new T.Box3()
  model.traverse(o=>{
    if(!(o instanceof T.SkinnedMesh)){if(o instanceof T.Mesh)fullSkin=false;return}
    probes.set(o,createSkinFloorProbe(o))
    const idx=o.geometry.getAttribute('skinIndex'),wt=o.geometry.getAttribute('skinWeight')
    if(!idx||!wt)return
    const lists:number[][]=roots.map(()=>[])
    const regionOf=o.skeleton.bones.map(b=>sets.findIndex(set=>set.has(b)))
    for(let i=0;i<idx.count;i++){
      let visited=0
      for(let k=0;k<4;k++){
        if(wt.getComponent(i,k)<=0)continue
        const r=regionOf[idx.getComponent(i,k)]
        if(r>=0 && !(visited&(1<<r))){lists[r].push(i);visited|=1<<r}
      }
    }
    lists.forEach((list,i)=>{if(list.length)regions[i].push({mesh:o,vertices:Uint32Array.from(list)})})
  })
  const axis=new T.Vector3(),q=new T.Quaternion(),parentQ=new T.Quaternion()
  function minY(i:number) {
    root.updateMatrixWorld(true)
    let min=Infinity
    for(const {mesh,vertices} of regions[i])min=Math.min(min,probes.get(mesh)!.minimumY(vertices))
    return min
  }
  function minimumGroundY(){
    root.updateMatrixWorld(true)
    if(!fullSkin||!probes.size)return fallbackBounds.setFromObject(model,true).min.y
    let min=Infinity;for(const p of probes.values())min=Math.min(min,p.minimumY());return min
  }
  function globalTurn(b:T.Bone,worldAxis:T.Vector3,angle:number) {
    b.parent!.getWorldQuaternion(parentQ).invert()
    axis.copy(worldAxis).applyQuaternion(parentQ).normalize()
    b.quaternion.premultiply(q.setFromAxisAngle(axis,angle))
  }
  function armGuard(i:number,t:number) {
    const a=roots[i],fore=forearms[i]
    a.quaternion.copy(rest[i]);fore.quaternion.copy(rest[5+i])
    root.updateMatrixWorld(true)
    // Shoulder opens slightly while elbow bends into a boxing guard. The
    // uniform subtree scale preserves the volume of the hand and upper arm.
    globalTurn(a,zAxis,sides[i]*0.55*t)
    root.updateMatrixWorld(true)
    globalTurn(fore,xAxis,-1.9*t)
  }
  function legStance(i:number,t:number) {
    const leg=roots[i+2],shin=lowerLegs[i],foot=feet[i]
    leg.quaternion.copy(rest[i+2]);shin.quaternion.copy(rest[7+i]);foot.quaternion.copy(rest[9+i])
    root.updateMatrixWorld(true)
    // Open the longer leg into a wide stance, preserving its local volume.
    // Counter-rotate the sole to keep the shoe upright.
    globalTurn(leg,zAxis,legSides[i]*1.53*t)
    root.updateMatrixWorld(true)
    globalTurn(shin,zAxis,-legSides[i]*0.2*t)
    root.updateMatrixWorld(true)
    foot.parent!.getWorldQuaternion(parentQ).invert()
    foot.quaternion.copy(parentQ).multiply(footWorld[i]).normalize()
  }
  function fit(i:number,apply:(t:number)=>void) {
    if(minY(i)>=LIMIT)return
    // Find the first feasible interval rather than assuming height is globally
    // monotonic through arbitrary joint angles.
    let lo=0,hi=0,found=false
    for(let k=1;k<=16;k++){
      hi=k/16;apply(hi)
      if(minY(i)>=LIMIT){found=true;break}
      lo=hi
    }
    if(!found){apply(0);return}
    for(let k=0;k<8;k++){
      const mid=(lo+hi)/2;apply(mid)
      if(minY(i)>=LIMIT)hi=mid;else lo=mid
    }
    apply(hi)
  }
  let active:Stance|undefined
  const cache=new Map<string,Stance>()
  function restore(a:Stance) {
    controlled.forEach((b,i)=>{b.quaternion.copy(a.quats[i]);b.scale.copy(a.scales[i])})
    head.position.copy(a.headPosition);rig.position.y=a.rigHeight
  }
  function prepare(raw:readonly number[]) {
    root.position.set(0,0,0);root.rotation.set(0,0,0);root.scale.setScalar(1)
    rig.scale.setScalar(baseScale);rig.position.set(0,0,0)
    const levels=raw.map(cap),key=levels.join(',')
    const prior=cache.get(key)
    if(prior){active=prior;restore(prior);return}
    controlled.forEach((b,i)=>{b.quaternion.copy(rest[i]);b.scale.copy(scales[i])})
    head.position.copy(restHead).addScaledVector(headUp,headSpan*levels[4]*0.08)
    // A uniform regional subtree scale avoids shear and thin stretched seams.
    for(let i=0;i<4;i++)roots[i].scale.multiplyScalar(1+levels[i]*(i<2?0.105:0.08))
    // Pelvis rise only depends on BOTH leg regions growing, not either arm.
    const left=minY(2),right=minY(3)
    if(levels[2]>0&&levels[3]>0)rig.position.y=Math.max(0,-Math.max(left,right))
    for(let i=0;i<2;i++)fit(i+2,t=>legStance(i,t))
    for(let i=0;i<2;i++)fit(i,t=>armGuard(i,t))
    active={quats:controlled.map(b=>b.quaternion.clone()),scales:controlled.map(b=>b.scale.clone()),headPosition:head.position.clone(),rigHeight:rig.position.y}
    if(cache.size>=32)cache.delete(cache.keys().next().value!)
    cache.set(key,active)
  }
  const requested=roots.map(()=>new T.Quaternion())
  const endpoint=new T.Vector3(),socket=new T.Vector3()
  function clampContact(attacks:readonly {part:number;angle:number;landed:boolean}[],facing:number) {
    if(!active)return
    roots.forEach((bone,i)=>{
      const base=active!.quats[i]
      if(bone.quaternion.angleTo(base)<1e-6||minY(i)>=LIMIT)return
      requested[i].copy(bone.quaternion)
      bone.quaternion.copy(base)
      if(minY(i)<LIMIT)return
      let lo=0,hi=1
      for(let k=0;k<6;k++){
        const t=(lo+hi)*0.5;bone.quaternion.copy(base).slerp(requested[i],t)
        if(minY(i)>=LIMIT)lo=t;else hi=t
      }
      bone.quaternion.copy(base).slerp(requested[i],lo)
      const a=attacks.find(a=>a.part===i)
      // If vertical rotation has no legal floor clearance at all, preserve a
      // visible horizontal sweep toward the captured authoritative aim. This
      // is not another attack and cannot create a hit, duration, or reach.
      if(a&&bone.quaternion.angleTo(base)<0.02){
        root.updateMatrixWorld(true)
        ends[i].getWorldPosition(endpoint);bone.getWorldPosition(socket)
        const current=Math.atan2(endpoint.x-socket.x,endpoint.z-socket.z)
        const target=a.angle-facing+(a.landed?0:Math.PI)
        const error=Math.atan2(Math.sin(target-current),Math.cos(target-current))
        const magnitude=Math.min(0.5,Math.max(0.06,requested[i].angleTo(base)*0.55))
        const turn=Math.sign(Math.abs(error)>0.04?error:(i%2===0?1:-1))*Math.min(Math.max(Math.abs(error),0.06),magnitude)
        globalTurn(bone,up,turn)
        if(minY(i)<LIMIT)bone.quaternion.copy(base)
      }
    })
  }
  return {prepare,clampContact,minimumGroundY}
}
