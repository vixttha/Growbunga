import * as T from 'three'
import {createSkinFloorProbe} from './skin-floor.ts'
import {thanksLut} from './thanks-lut.ts'
import {hugLut} from './hug-lut.ts'

/** Only byte-identical reviewed authoring fixtures are eligible for this
 * first canonical pose adapter. Structural validity is not a motion receipt.
 * Other custom imports retain the existing five-region fallback.
 */
import type {MotionProfile} from './signature-sources.ts'
import {FORWARD_LEFT_TURN_DISTANCE,forwardLeftTurnDistance,type MotionSnapshot} from './motion-foundation.ts'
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

export function createCanonicalPose(root:T.Group,rig:T.Group,model:T.Object3D,roots:T.Bone[],joints:T.Bone[],baseScale:number,profile?:MotionProfile){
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
  const lateralGap=new WeakMap<Stance,number>()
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
  // Growth is a presentation-only interpolation between two qualified
  // stances. Compute at most two integer endpoints per level change; never
  // populate the bounded cache with a new fractional key on every frame.
  function prepareGrowth(raw:readonly number[],part:number,from:number,to:number,phase:number){
    if(!Number.isInteger(part)||part<0||part>=5||!Number.isFinite(phase)||!Number.isSafeInteger(from)||!Number.isSafeInteger(to)||from<0||from>=to||raw[part]!==to||cap(from)===cap(to)){prepare(raw);return}
    const x=Math.max(0,Math.min(1,phase)),w=x*x*(3-2*x)
    if(w>=1){prepare(raw);return}
    const prior=[...raw];prior[part]=from;prepare(prior)
    if(w<=0||!active)return
    const a=active;prepare(raw)
    if(!active)return
    const b=active
    active={quats:a.quats.map((q,i)=>q.clone().slerp(b.quats[i],w).normalize()),scales:a.scales.map((v,i)=>v.clone().lerp(b.scales[i],w)),headPosition:a.headPosition.clone().lerp(b.headPosition,w),rigHeight:a.rigHeight+(b.rigHeight-a.rigHeight)*w}
    restore(active)
    const floor=minimumGroundY()
    if(Number.isFinite(floor)&&floor<LIMIT){active.rigHeight+=LIMIT-floor;rig.position.y=active.rigHeight}
  }
  // A short, grounded kicker can otherwise become visually static when
  // the opposing leg dominates the large-body stance. Preserve the primary
  // swing and add a bounded horizontal ankle sweep only on the active leg.
  function kickAccent(part:number,phase:number){
    if(!active||(part!==2&&part!==3)||!Number.isFinite(phase))return
    const i=part-2,hip=roots[part],p=Math.max(0,Math.min(1,phase)),w=Math.sin(Math.PI*p)**2
    if(w<1e-6)return
    const start=hip.quaternion.clone(),direction=sides[i]|| (i===0?1:-1)
    const apply=(t:number)=>{hip.quaternion.copy(start);globalTurn(hip,up,-direction*.24*w*t);root.updateMatrixWorld(true)}
    apply(1)
    if(minimumGroundY()<-.0091){let lo=0,hi=1;for(let k=0;k<7;k++){const mid=(lo+hi)/2;apply(mid);if(minimumGroundY()>=-.0091)lo=mid;else hi=mid}apply(lo)}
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

  // This solver is invoked only by M03. Its targets are actual shoe-space
  // positions in the canonical stance, not arbitrary Euler swing angles.
  const gaitFootQ=feet.map(()=>new T.Quaternion())
  const gaitAnkle=feet.map(()=>new T.Vector3())
  const gaitHip=new T.Vector3(),gaitKnee=new T.Vector3(),gaitEnd=new T.Vector3()
  const gaitTarget=new T.Vector3(),gaitDirection=new T.Vector3(),gaitBend=new T.Vector3()
  const gaitJoint=new T.Vector3(),gaitFrom=new T.Vector3(),gaitTo=new T.Vector3()
  const gaitDelta=new T.Quaternion(),gaitParent=new T.Quaternion()
  const gaitBones=[roots[2],roots[3],...lowerLegs,...feet]
  const gaitIncoming=gaitBones.map(()=>new T.Quaternion())
  function aimBone(b:T.Bone,from:T.Vector3,to:T.Vector3){
    if(from.lengthSq()<1e-12||to.lengthSq()<1e-12)return
    gaitDelta.setFromUnitVectors(from.normalize(),to.normalize())
    b.parent!.getWorldQuaternion(gaitParent)
    b.quaternion.premultiply(gaitParent.clone().invert().multiply(gaitDelta).multiply(gaitParent)).normalize()
  }
  function walkForward(phase:number,amount:number,levels:readonly number[],lateral=false,diagonal=false,diagonalRight=false,diagonalBack=false,startKnee=false,startProgress=1){
    if(!active||!Number.isFinite(phase)||!Number.isFinite(amount))return
    const weight=Math.max(0,Math.min(1,amount))
    const gain=startKnee?startProgress*startProgress*(3-2*startProgress):1
    const growthBias=startKnee?Math.min(1,Math.max(cap(levels[2]),cap(levels[3]))/2):0
    const strideGain=1-.10*growthBias
    if(weight<=1e-8||gain<=1e-8)return
    gaitBones.forEach((b,i)=>gaitIncoming[i].copy(b.quaternion))
    const incomingHeight=rig.position.y
    // Start from the exact neutral growth stance and preserve skin and scales.
    for(let i=0;i<2;i++){
      roots[i+2].quaternion.copy(active.quats[i+2])
      lowerLegs[i].quaternion.copy(active.quats[i+7])
      feet[i].quaternion.copy(active.quats[i+9])
    }
    rig.position.y=active.rigHeight
    root.updateMatrixWorld(true)
    feet.forEach((foot,i)=>{foot.getWorldPosition(gaitAnkle[i]);foot.getWorldQuaternion(gaitFootQ[i])})
    const stretch=1+.08*Math.min(cap(levels[2]),cap(levels[3]))
    let widen=0
    if(lateral||diagonal||startKnee){
      let gap=lateralGap.get(active)
      if(gap===undefined){
        const ranges=[[Infinity,-Infinity],[Infinity,-Infinity]]
        const v=new T.Vector3()
        model.traverse(o=>{
          if(!(o instanceof T.SkinnedMesh))return
          const ix=o.geometry.getAttribute('skinIndex'),wt=o.geometry.getAttribute('skinWeight')
          if(!ix||!wt)return
          for(let j=0;j<ix.count;j++){
            for(let k=0;k<2;k++){
              const side=k?'Right':'Left'
              let influence=0
              for(let m=0;m<4;m++){
                const name=o.skeleton.bones[ix.getComponent(j,m)]?.name
                if(name===side+'Foot'||name===side+'Toe')influence+=wt.getComponent(j,m)
              }
              if(influence>.5){const x=o.getVertexPosition(j,v).applyMatrix4(o.matrixWorld).x;ranges[k][0]=Math.min(ranges[k][0],x);ranges[k][1]=Math.max(ranges[k][1],x)}
            }
          }
        })
        ranges.sort((a,b)=>a[0]-b[0]);gap=ranges[1][0]-ranges[0][1]
        if(!Number.isFinite(gap))gap=0
        lateralGap.set(active,gap)
      }
      widen=lateral||diagonal?Math.max(0,((diagonal?.32/Math.SQRT2:.28)+.025-gap)/2):Math.max(0,(.025-gap)/2)*Math.sin(Math.PI*startProgress)
      if(startKnee)widen+=.033*growthBias
    }
    const crouch=(diagonal?.018:startKnee?.018+((lateral?.09:.073)-.018)*gain:lateral?.09:.065)*stretch*gain
    // Some extreme growth stances already place gloves close to the floor.
    // Limit pelvis lowering to the clearance available outside the feet.
    const clear=Math.max(0,Math.min(minY(0),minY(1),minY(4))+.004)
    rig.position.y-=Math.min(crouch,clear)
    const solve=(i:number,target:T.Vector3)=>{
      const hip=roots[i+2],shin=lowerLegs[i],foot=feet[i]
      hip.quaternion.copy(active!.quats[i+2]);shin.quaternion.copy(active!.quats[i+7]);foot.quaternion.copy(active!.quats[i+9])
      root.updateMatrixWorld(true)
      hip.getWorldPosition(gaitHip);shin.getWorldPosition(gaitKnee);foot.getWorldPosition(gaitEnd)
      const upper=gaitHip.distanceTo(gaitKnee),lower=gaitKnee.distanceTo(gaitEnd)
      gaitDirection.copy(target).sub(gaitHip)
      if(!Number.isFinite(upper+lower)||Math.min(upper,lower)<1e-6)return
      const distance=Math.max(Math.abs(upper-lower)+.0001,Math.min(upper+lower-.0001,gaitDirection.length()))
      gaitDirection.normalize()
      // The canonical knee flexes forward. Use its stable positive forward
      // plane rather than a singular near-straight rest axis.
      if(diagonal||startKnee){
        // Preserve the growth stance anatomical knee plane before projecting
        // it onto the new ankle target, minimizing relative ankle rotation.
        const axis=gaitEnd.clone().sub(gaitHip).normalize()
        gaitBend.copy(gaitKnee).sub(gaitHip)
        gaitBend.addScaledVector(axis,-gaitBend.dot(axis))
        if(gaitBend.lengthSq()<1e-8)gaitBend.copy(zAxis)
        gaitBend.addScaledVector(gaitDirection,-gaitBend.dot(gaitDirection))
      }else gaitBend.copy(zAxis).addScaledVector(gaitDirection,-zAxis.dot(gaitDirection))
      if(gaitBend.lengthSq()<1e-8)gaitBend.copy(xAxis).addScaledVector(gaitDirection,-xAxis.dot(gaitDirection))
      gaitBend.normalize()
      const along=(upper*upper-lower*lower+distance*distance)/(2*distance)
      gaitJoint.copy(gaitHip).addScaledVector(gaitDirection,along).addScaledVector(gaitBend,Math.sqrt(Math.max(0,upper*upper-along*along)))
      gaitTarget.copy(gaitHip).addScaledVector(gaitDirection,distance)
      aimBone(hip,gaitFrom.copy(gaitKnee).sub(gaitHip),gaitTo.copy(gaitJoint).sub(gaitHip))
      root.updateMatrixWorld(true)
      shin.getWorldPosition(gaitKnee);foot.getWorldPosition(gaitEnd)
      aimBone(shin,gaitFrom.copy(gaitEnd).sub(gaitKnee),gaitTo.copy(gaitTarget).sub(gaitKnee))
      root.updateMatrixWorld(true)
      foot.parent!.getWorldQuaternion(gaitParent).invert()
      foot.quaternion.copy(gaitParent).multiply(gaitFootQ[i]).normalize()
      if(startKnee)foot.quaternion.slerp(active!.quats[i+9],.65*growthBias).normalize()
    }
    const target=new T.Vector3()
    for(let i=0;i<2;i++){
      const p=((phase+i*.5)%1+1)%1
      const swing=p>=.5,s=swing?(p-.5)*2:p*2
      // Half a cycle planted; the other half advances with zero endpoint
      // lift and matching endpoint velocity. The stance travel opposes root travel.
      const z=(swing?(-1-2*s+12*s*s-8*s*s*s):(1-2*s))*.18*stretch
      const lift = swing ? (diagonal||startKnee?.038:.07)*stretch*Math.sin(Math.PI*s)**2*gain : 0
      target.copy(gaitAnkle[i])
      if(diagonal){
        const d=(swing?(-1-2*s+12*s*s-8*s*s*s):(1-2*s))*.16/Math.SQRT2
        target.x+=((diagonalRight?-d:d)*strideGain+legSides[i]*widen)*gain
        target.z+=(diagonalBack?-d:d)*gain*strideGain
      }else if(lateral){
        const x=(swing?(-1-2*s+12*s*s-8*s*s*s):(1-2*s))*.14
        target.x+=(x*strideGain+legSides[i]*widen)*gain
      }else{target.z+=z*gain*strideGain;target.x+=legSides[i]*widen*gain}
      target.y+=lift
      solve(i,target)
      // Solve for actual skinned shoe contact; an ankle proxy alone cannot
      // tell us whether the sole penetrates or floats above the ground.
      for(let k=0;k<3;k++){
        const error=lift-minY(i+2)
        if(Math.abs(error)<.002)break
        target.y+=error
        solve(i,target)
      }
    }
    if(weight<1){
      gaitBones.forEach((b,i)=>b.quaternion.slerp(gaitIncoming[i],1-weight))
      rig.position.y=incomingHeight+(rig.position.y-incomingHeight)*weight
    }
    // Absolute safety for extreme asymmetric/surface cases; never move the
    // authoritative fighter. Only the presentation root may shift.
    const ground=minimumGroundY()
    if(ground<-.008)rig.position.y+=-ground-.008
  }
  // M04 uses the same calibrated contact solver with reversed local travel;
  // its authored torso and guard remain independent of M03.
  const walkBackward=(phase:number,amount:number,levels:readonly number[])=>walkForward(-phase,amount,levels)
  const walkStrafeLeft=(phase:number,amount:number,levels:readonly number[])=>walkForward(phase,amount,levels,true)
  const walkStrafeRight=(phase:number,amount:number,levels:readonly number[])=>walkStrafeLeft(-phase,amount,levels)
  // M10 uses a fixed .64m diagonal stride matching its projected travel clock.
  const walkDiagonalForwardLeft=(phase:number,amount:number,levels:readonly number[])=>walkForward(phase,amount,levels,false,true)

  // M11 reverses only lateral travel, preserving the forward stance stride.
  const walkDiagonalForwardRight=(phase:number,amount:number,levels:readonly number[])=>walkForward(phase,amount,levels,false,true,true)

  // M12 reverses the forward axis only for backward-left travel.
  const walkDiagonalBackwardLeft=(phase:number,amount:number,levels:readonly number[])=>walkForward(phase,amount,levels,false,true,false,true)

  // M13 reverses both axes, preserving backward-right phase and support.
  const walkDiagonalBackwardRight=(phase:number,amount:number,levels:readonly number[])=>walkForward(phase,amount,levels,false,true,true,true)

  // M02 uses a single bounded initial step, ending at the selected gait's
  // phase-zero plant. The authored upper-body preparation is retained.
  const walkStart=(phase:number,amount:number,levels:readonly number[],direction:NonNullable<MotionSnapshot['direction']>='forward')=>{
    if(!Number.isFinite(phase)||!Number.isFinite(amount))return
    const p=Math.max(0,Math.min(1,phase))
    const phase0=p===1?0:.5+.5*p,w=amount
    if(direction==='forwardLeft')walkForward(phase0,w,levels,false,true,false,false,true,p)
    else if(direction==='forwardRight')walkForward(phase0,w,levels,false,true,true,false,true,p)
    else if(direction==='backLeft')walkForward(phase0,w,levels,false,true,false,true,true,p)
    else if(direction==='backRight')walkForward(phase0,w,levels,false,true,true,true,true,p)
    else if(direction==='left'||direction==='right')walkForward(direction==='right'?-phase0:phase0,w,levels,true,false,false,false,true,p)
    else walkForward(direction==='back'?-phase0:phase0,w,levels,false,false,false,false,true,p)
  }

  // M09 reconstructs the incoming directional shoe placement on demand.
  // A stop is a sequential two-foot settle at the unchanged simulation root.
  // The callback is deterministic, not a cache of the last rendered frame.
  const walkStop=(phase:number,amount:number,levels:readonly number[],direction:NonNullable<MotionSnapshot['direction']>='forward',sampleFrom?:()=>void,stationarySide?:0|1,style?:'weighIn'|'march'|'balance'|'parade'|'shuffle'|'festival')=>{
    if(!active||!Number.isFinite(phase)||!Number.isFinite(amount))return
    const p=Math.max(0,Math.min(1,phase)),weight=Math.max(0,Math.min(1,amount))
    if(weight<=1e-8||p>=1)return
    const smooth=(n:number)=>{const t=Math.max(0,Math.min(1,n));return t*t*(3-2*t)}
    const current=joints.map(b=>b.quaternion.clone()),currentHeight=rig.position.y
    const incoming=gaitBones.map(b=>b.quaternion.clone())
    if(sampleFrom)sampleFrom();else walkStart(1,1,levels,direction)
    root.updateMatrixWorld(true)
    const prior=gaitBones.map(b=>b.quaternion.clone()),priorHeight=rig.position.y
    const from=feet.map(b=>b.getWorldPosition(new T.Vector3())),fromQ=feet.map(b=>b.getWorldQuaternion(new T.Quaternion()))
    const fromFloor=feet.map((_,i)=>minY(i+2))
    joints.forEach((b,i)=>b.quaternion.copy(current[i]))
    rig.position.y=currentHeight
    if(p<=1e-8){
      gaitBones.forEach((b,i)=>b.quaternion.copy(incoming[i]).slerp(prior[i],weight))
      rig.position.y=currentHeight+(priorHeight-currentHeight)*weight
      return
    }
    for(let i=0;i<2;i++){
      roots[i+2].quaternion.copy(active.quats[i+2])
      lowerLegs[i].quaternion.copy(active.quats[i+7])
      feet[i].quaternion.copy(active.quats[i+9])
    }
    rig.position.y=active.rigHeight
    root.updateMatrixWorld(true)
    const neutral=gaitBones.map(b=>b.quaternion.clone())
    const to=feet.map(b=>b.getWorldPosition(new T.Vector3())),toQ=feet.map(b=>b.getWorldQuaternion(new T.Quaternion()))
    const toFloor=feet.map((_,i)=>minY(i+2))
    // First settle the shoe already in flight; if both are planted, choose
    // the larger remaining displacement. The other remains the support.
    const first=stationarySide??(Math.abs(fromFloor[0]-fromFloor[1])>.004
      ? (fromFloor[0]>fromFloor[1]?0:1)
      : (from[0].distanceToSquared(to[0])>=from[1].distanceToSquared(to[1])?0:1))
    // Finish the pelvis settle with the first foot, so that shoe can then
    // remain exactly at the canonical endpoint while the other foot moves.
    rig.position.y=priorHeight+(active.rigHeight-priorHeight)*smooth((p-.22)/.22)
    const bias=Math.min(1,Math.max(cap(levels[2]),cap(levels[3]))/2)
    for(let i=0;i<2;i++){
      const raw=Math.max(0,Math.min(1,i===first?p/.44:(p-.56)/.44)),t=smooth(raw)
      const hip=roots[i+2],shin=lowerLegs[i],foot=feet[i],indices=[i,i+2,i+4]
      const seed=indices.map(j=>prior[j].clone().slerp(neutral[j],t))
      hip.quaternion.copy(seed[0]);shin.quaternion.copy(seed[1]);foot.quaternion.copy(seed[2])
      root.updateMatrixWorld(true)
      if(raw>=1-1e-8)continue
      const lift=(style==='balance'?.045-.013*bias:style==='march'?.050-.017*bias:style==='parade'?.046-.014*bias:style==='shuffle'?.046-.012*bias:style==='festival'?.048-.012*bias:style==='weighIn'?.046-.015*bias:stationarySide===undefined?.055:.040-.015*bias)*Math.sin(Math.PI*raw)**1.4
      const target=from[i].clone().lerp(to[i],t);target.y+=lift
      // A widened moving-foot arc keeps grown toe boxes from squeezing across the other shoe.
      if(stationarySide===undefined)target.x+=legSides[i]*bias*(.045*Math.sin(Math.PI*raw)**2+.010*Math.sin(Math.PI*p)**2)
      else{
        const outward=new T.Vector3(legSides[i],0,0).applyQuaternion(root.getWorldQuaternion(new T.Quaternion()));outward.y=0;outward.normalize()
        target.addScaledVector(outward,(style==='shuffle'?.060-.018*bias:style==='festival'?.018*bias:.030*bias)*Math.sin(Math.PI*raw)**2)
        if(style==='weighIn'||style==='festival'){
          const forward=new T.Vector3(0,0,1).applyQuaternion(root.getWorldQuaternion(new T.Quaternion()));forward.y=0;forward.normalize()
          target.addScaledVector(forward,(style==='festival'?.052-.015*bias:.018*(1-.5*bias))*Math.sin(Math.PI*raw)**2)
        }
      }
      const desiredFloor=fromFloor[i]+(toFloor[i]-fromFloor[i])*t+lift
      const targetQ=fromQ[i].clone().slerp(toQ[i],t)
      const solve=()=>{
        hip.quaternion.copy(seed[0]);shin.quaternion.copy(seed[1]);foot.quaternion.copy(seed[2])
        root.updateMatrixWorld(true)
        hip.getWorldPosition(gaitHip);shin.getWorldPosition(gaitKnee);foot.getWorldPosition(gaitEnd)
        if(gaitEnd.distanceTo(target)<1e-5)return
        const upper=gaitHip.distanceTo(gaitKnee),lower=gaitKnee.distanceTo(gaitEnd)
        gaitDirection.copy(target).sub(gaitHip)
        if(!Number.isFinite(upper+lower)||Math.min(upper,lower)<1e-6||gaitDirection.lengthSq()<1e-12)return
        const distance=Math.max(Math.abs(upper-lower)+.0001,Math.min(upper+lower-.0001,gaitDirection.length()))
        gaitDirection.normalize()
        const axis=gaitEnd.clone().sub(gaitHip).normalize()
        gaitBend.copy(gaitKnee).sub(gaitHip).addScaledVector(axis,-gaitKnee.clone().sub(gaitHip).dot(axis))
        if(gaitBend.lengthSq()<1e-8)gaitBend.copy(zAxis)
        gaitBend.addScaledVector(gaitDirection,-gaitBend.dot(gaitDirection))
        if(gaitBend.lengthSq()<1e-8)gaitBend.copy(xAxis).addScaledVector(gaitDirection,-xAxis.dot(gaitDirection))
        gaitBend.normalize()
        const along=(upper*upper-lower*lower+distance*distance)/(2*distance)
        gaitJoint.copy(gaitHip).addScaledVector(gaitDirection,along).addScaledVector(gaitBend,Math.sqrt(Math.max(0,upper*upper-along*along)))
        gaitTarget.copy(gaitHip).addScaledVector(gaitDirection,distance)
        aimBone(hip,gaitFrom.copy(gaitKnee).sub(gaitHip),gaitTo.copy(gaitJoint).sub(gaitHip))
        root.updateMatrixWorld(true);shin.getWorldPosition(gaitKnee);foot.getWorldPosition(gaitEnd)
        aimBone(shin,gaitFrom.copy(gaitEnd).sub(gaitKnee),gaitTo.copy(gaitTarget).sub(gaitKnee))
        root.updateMatrixWorld(true)
        foot.parent!.getWorldQuaternion(gaitParent).invert()
        foot.quaternion.copy(gaitParent).multiply(targetQ).normalize()
        // The growth stance keeps ankle-relative deformation bounded.
        foot.quaternion.slerp(seed[2],bias).normalize()
        if(stationarySide!==undefined&&bias>0){
          root.updateMatrixWorld(true)
          const world=foot.getWorldQuaternion(new T.Quaternion()),angle=targetQ.angleTo(world)
          if(angle>.26){world.slerp(targetQ,1-.26/angle);foot.parent!.getWorldQuaternion(gaitParent).invert();foot.quaternion.copy(gaitParent).multiply(world).normalize()}
        }
      }
      solve()
      for(let k=0;k<3;k++){
        const error=desiredFloor-minY(i+2)
        if(Math.abs(error)<.002)break
        target.y+=error;solve()
      }
      // Avoid a nearly straight IK knee changing its bend plane on the last
      // two planted frames. The actual neutral joint endpoint is already safe.
      const settle=smooth((raw-.78)/.22)
      if(settle>0){hip.quaternion.slerp(neutral[indices[0]],settle);shin.quaternion.slerp(neutral[indices[1]],settle);foot.quaternion.slerp(neutral[indices[2]],settle)}
    }
    if(weight<1){
      gaitBones.forEach((b,i)=>b.quaternion.slerp(incoming[i],1-weight))
      rig.position.y=currentHeight+(rig.position.y-currentHeight)*weight
    }
    // The first shoe's last settling frames may briefly outrun the
    // reachable incoming support as the pelvis rises. Correct the visual
    // pelvis only within measured non-leg clearance, never move the actor.
    const supported=Math.min(minY(2),minY(3))
    if(supported>.02){
      const clearance=Math.max(0,Math.min(minY(0),minY(1),minY(4))+.008)
      rig.position.y-=Math.min(supported-.02,clearance)
    }
    const ground=minimumGroundY()
    if(ground<-.008)rig.position.y+=-ground-.008
  }

  // M07: the actual aim direction snaps immediately. A small alternating
  // foot lift restores the visible stationary support without moving the actor.
  const walkStationaryLeft=(phase:number,amount:number,levels:readonly number[])=>{
    if(!active)return
    walkStop(phase,amount,levels,'left',()=>{
      for(let i=0;i<2;i++){
        roots[i+2].quaternion.copy(active!.quats[i+2])
        lowerLegs[i].quaternion.copy(active!.quats[i+7])
        feet[i].quaternion.copy(active!.quats[i+9])
      }
      rig.position.y=active!.rigHeight
    },0)
  }

  // M08: stationary right turn uses the same calibrated support solver with
  // a right-leading step, preserving the independent M07 left-turn path.
  const walkStationaryRight=(phase:number,amount:number,levels:readonly number[])=>{
    if(!active)return
    walkStop(phase,amount,levels,'right',()=>{
      for(let i=0;i<2;i++){
        roots[i+2].quaternion.copy(active!.quats[i+2])
        lowerLegs[i].quaternion.copy(active!.quats[i+7])
        feet[i].quaternion.copy(active!.quats[i+9])
      }
      rig.position.y=active!.rigHeight
    },1)
  }

  // FRK02: preserve the authored weigh-in upper-body acting and add a
  // short alternating, in-place toe-placement step on the grounded rig.
  const weighInWalk=(phase:number,amount:number,levels:readonly number[])=>{
    if(!active)return
    walkStop(phase,amount,levels,'forward',()=>{
      for(let i=0;i<2;i++){
        roots[i+2].quaternion.copy(active!.quats[i+2])
        lowerLegs[i].quaternion.copy(active!.quats[i+7])
        feet[i].quaternion.copy(active!.quats[i+9])
      }
      rig.position.y=active!.rigHeight
    },0,'weighIn')
  }

  // E23: march in place on four authored arm-pump beats. Two calibrated
  // alternating support cycles leave the actor root and the other shoe planted.
  const marchInPlace=(phase:number,amount:number,levels:readonly number[])=>{
    if(!active||!Number.isFinite(phase)||!Number.isFinite(amount))return
    const p=Math.max(0,Math.min(1,phase))
    const knots=p<=.46?[[0,0],[.19,.22],[.28,.5],[.37,.78],[.46,1]]:[[.46,0],[.55,.22],[.64,.5],[.73,.78],[1,1]]
    const i=knots.findIndex((k,index)=>index<knots.length-1&&p>=k[0]&&p<=knots[index+1][0])
    if(i<0)return
    const a=knots[i],b=knots[i+1],mapped=a[1]+(b[1]-a[1])*(p-a[0])/(b[0]-a[0])
    walkStop(mapped,amount,levels,'left',()=>{
      for(let j=0;j<2;j++){roots[j+2].quaternion.copy(active!.quats[j+2]);lowerLegs[j].quaternion.copy(active!.quats[j+7]);feet[j].quaternion.copy(active!.quats[j+9])}
      rig.position.y=active!.rigHeight
    },0,'march')
    // Giant gloves may overlap the same-side shoe during this emote's
    // raised-foot beats. Open only the grown shoulder in this role, fading
    // to its original pose at entry/exit; never alter other motion roles.
    const smooth=(x:number)=>{const t=Math.max(0,Math.min(1,x));return t*t*(3-2*t)}
    const envelope=smooth(p/.12)*smooth((1-p)/.12)*Math.max(0,Math.min(1,amount))
    for(let j=0;j<2;j++){
      const growth=smooth((cap(levels[j])-4)/8),angle=.33*growth*envelope
      if(angle>1e-8){root.updateMatrixWorld(true);globalTurn(roots[j],zAxis,sides[j]*angle)}
    }
  }

  // E32: four short, distinctly timed steps under the original torso and
  // head turn cues. The opposite shoe and the authoritative root stay planted.
  const paradeSteps=(phase:number,amount:number,levels:readonly number[])=>{
    if(!active||!Number.isFinite(phase)||!Number.isFinite(amount))return
    const p=Math.max(0,Math.min(1,phase))
    // Explicit double-support dwell separates the two cycles: a 1% phase
    // sample on either side of the center must be an actual plant, not a
    // near-zero IK solve that snaps a grown ankle into an alternate bend.
    if(p<.505||p>.525){
      const knots=p<.505?[[0,0],[.20,.22],[.31,.5],[.42,.78],[.505,1]]:[[.525,0],[.61,.22],[.705,.5],[.80,.78],[1,1]]
      const i=knots.findIndex((k,index)=>index<knots.length-1&&p>=k[0]&&p<=knots[index+1][0])
      if(i>=0){
        const a=knots[i],b=knots[i+1],mapped=a[1]+(b[1]-a[1])*(p-a[0])/(b[0]-a[0])
        walkStop(mapped,amount,levels,'left',()=>{
          for(let j=0;j<2;j++){roots[j+2].quaternion.copy(active!.quats[j+2]);lowerLegs[j].quaternion.copy(active!.quats[j+7]);feet[j].quaternion.copy(active!.quats[j+9])}
          rig.position.y=active!.rigHeight
        },0,'parade')
      }
    }
    // Open only the grown shoulders during the active parade. This avoids
    // the observed giant glove/sneaker intersections without a neutral offset.
    const smooth=(x:number)=>{const t=Math.max(0,Math.min(1,x));return t*t*(3-2*t)}
    const envelope=smooth(p/.12)*smooth((1-p)/.14)*Math.max(0,Math.min(1,amount))
    for(let j=0;j<2;j++){
      const angle=.38*smooth((cap(levels[j])-4)/8)*envelope
      if(angle>1e-8){root.updateMatrixWorld(true);globalTurn(roots[j],zAxis,sides[j]*angle)}
    }
  }

  // FRK22: two outward sneaker lifts at the authored shuffle beats.
  // The other shoe remains planted and the simulation root never moves.
  const bunSideShuffle=(phase:number,amount:number,levels:readonly number[])=>{
    if(!active||!Number.isFinite(phase)||!Number.isFinite(amount))return
    const p=Math.max(0,Math.min(1,phase))
    const knots=[[0,0],[.18,.22],[.39,.44],[.43,.56],[.58,.78],[.80,1],[1,1]]
    const i=knots.findIndex((k,index)=>index<knots.length-1&&p>=k[0]&&p<=knots[index+1][0])
    if(i>=0){
      const a=knots[i],b=knots[i+1],mapped=a[1]+(b[1]-a[1])*(p-a[0])/(b[0]-a[0])
      walkStop(mapped,amount,levels,'left',()=>{
        for(let j=0;j<2;j++){roots[j+2].quaternion.copy(active!.quats[j+2]);lowerLegs[j].quaternion.copy(active!.quats[j+7]);feet[j].quaternion.copy(active!.quats[j+9])}
        rig.position.y=active!.rigHeight
      },0,'shuffle')
    }
    // Preserve the original expressive upper body. Open only shoulders
    // whose giant gloves need extra sneaker clearance during the shuffle.
    const smooth=(x:number)=>{const t=Math.max(0,Math.min(1,x));return t*t*(3-2*t)}
    const envelope=smooth(p/.12)*smooth((1-p)/.14)*Math.max(0,Math.min(1,amount))
    for(let j=0;j<2;j++){
      const angle=.38*smooth((cap(levels[j])-4)/8)*envelope
      if(angle>1e-8){root.updateMatrixWorld(true);globalTurn(roots[j],zAxis,sides[j]*angle)}
    }
  }

  // FRK27: two short forward festival steps, with a double-support dwell
  // at each return; unlike FRK22, the primary arc is forward, not lateral.
  const festivalFootwork=(phase:number,amount:number,levels:readonly number[])=>{
    if(!active||!Number.isFinite(phase)||!Number.isFinite(amount))return
    const p=Math.max(0,Math.min(1,phase))
    const knots=[[0,0],[.15,.22],[.31,.44],[.35,.56],[.50,.78],[.69,1],[1,1]]
    const i=knots.findIndex((k,index)=>index<knots.length-1&&p>=k[0]&&p<=knots[index+1][0])
    if(i>=0){
      const a=knots[i],b=knots[i+1],mapped=a[1]+(b[1]-a[1])*(p-a[0])/(b[0]-a[0])
      walkStop(mapped,amount,levels,'forward',()=>{
        for(let j=0;j<2;j++){roots[j+2].quaternion.copy(active!.quats[j+2]);lowerLegs[j].quaternion.copy(active!.quats[j+7]);feet[j].quaternion.copy(active!.quats[j+9])}
        rig.position.y=active!.rigHeight
      },0,'festival')
    }
    // Retain authored arm and head beats, providing a growth-only
    // clearance margin for giant gloves. No authoritative root translation.
    const smooth=(x:number)=>{const t=Math.max(0,Math.min(1,x));return t*t*(3-2*t)}
    const envelope=smooth(p/.12)*smooth((1-p)/.14)*Math.max(0,Math.min(1,amount))
    for(let j=0;j<2;j++){
      const angle=.42*smooth((cap(levels[j])-4)/8)*envelope
      if(angle>1e-8){root.updateMatrixWorld(true);globalTurn(roots[j],zAxis,sides[j]*angle)}
    }
  }

  // E27: keep one shoe raised for a sustained balance, then settle it
  // onto the original plant. The opposite foot and authoritative root stay put.
  const balanceHold=(phase:number,amount:number,levels:readonly number[])=>{
    if(!active||!Number.isFinite(phase)||!Number.isFinite(amount))return
    const p=Math.max(0,Math.min(1,phase)),smooth=(x:number)=>{const t=Math.max(0,Math.min(1,x));return t*t*(3-2*t)}
    const mapped=p<=.22?.22*smooth(p/.22):p<=.76?.22:.22+.22*smooth((p-.76)/.24)
    walkStop(mapped,amount,levels,'left',()=>{
      for(let j=0;j<2;j++){roots[j+2].quaternion.copy(active!.quats[j+2]);lowerLegs[j].quaternion.copy(active!.quats[j+7]);feet[j].quaternion.copy(active!.quats[j+9])}
      rig.position.y=active!.rigHeight
    },0,'balance')
    // The balancing arm's existing expressive spread nearly clears giant
    // shoes; a small same-side growth-only shoulder margin prevents overlap.
    const envelope=smooth(p/.15)*smooth((1-p)/.15)*Math.max(0,Math.min(1,amount))
    for(let j=0;j<2;j++){
      const angle=.19*smooth((cap(levels[j])-4)/8)*envelope
      if(angle>1e-8){root.updateMatrixWorld(true);globalTurn(roots[j],zAxis,sides[j]*angle)}
    }
  }

  // E15: anchor the weighted heel of the right shoe on the grown rest
  // support. The authored source owns the upper-body acting; this isolated
  // mechanical layer supplies the three toe taps without moving the actor.
  let toeTapSamples:{heel:Sample[];toe:Sample[]}|undefined
  const tapV=new T.Vector3()
  function tapCentroid(samples:Sample[]){
    root.updateMatrixWorld(true);const center=new T.Vector3();let n=0
    for(const {mesh,vertices} of samples)for(const i of vertices){center.add(mesh.getVertexPosition(i,tapV).applyMatrix4(mesh.matrixWorld));n++}
    return n?center.divideScalar(n):feet[1].getWorldPosition(center)
  }
  function sampleTapSole(levels:readonly number[]){
    if(toeTapSamples)return
    // Pick vertex identities on the original neutral rest pose, not whichever
    // asymmetric growth or active motion first happens to use this fighter.
    const incoming=joints.map(b=>b.quaternion.clone()),savedRoot=root.position.clone(),savedRotation=root.quaternion.clone(),savedScale=root.scale.clone(),savedRig=rig.position.clone(),savedRigScale=rig.scale.clone()
    prepare([0,0,0,0,0]);root.updateMatrixWorld(true)
    const candidates:{mesh:T.SkinnedMesh;id:number;y:number;z:number}[]=[]
    model.traverse(o=>{
      if(!(o instanceof T.SkinnedMesh))return
      const ix=o.geometry.getAttribute('skinIndex'),wt=o.geometry.getAttribute('skinWeight')
      if(!ix||!wt)return
      for(let i=0;i<ix.count;i++){
        let w=0;for(let k=0;k<4;k++)if(['RightFoot','RightToe'].includes(o.skeleton.bones[ix.getComponent(i,k)]?.name))w+=wt.getComponent(i,k)
        if(w>.5){o.getVertexPosition(i,tapV).applyMatrix4(o.matrixWorld);candidates.push({mesh:o,id:i,y:tapV.y,z:tapV.z})}
      }
    })
    const lowY=Math.min(...candidates.map(v=>v.y)),low=candidates.filter(v=>v.y<=lowY+.025),lo=Math.min(...low.map(v=>v.z)),hi=Math.max(...low.map(v=>v.z))
    const collect=(items:typeof candidates)=>{const byMesh=new Map<T.SkinnedMesh,number[]>();for(const v of items){const ids=byMesh.get(v.mesh)??[];ids.push(v.id);byMesh.set(v.mesh,ids)}return [...byMesh].map(([mesh,ids])=>({mesh,vertices:Uint32Array.from(ids)}))}
    toeTapSamples={heel:collect(low.filter(v=>v.z<lo+(hi-lo)*.25)),toe:collect(low.filter(v=>v.z>hi-(hi-lo)*.25))}
    prepare(levels);joints.forEach((b,i)=>b.quaternion.copy(incoming[i]));root.position.copy(savedRoot);root.quaternion.copy(savedRotation);root.scale.copy(savedScale);rig.position.copy(savedRig);rig.scale.copy(savedRigScale);root.updateMatrixWorld(true)
  }
  function toeTap(phase:number,amount:number,levels:readonly number[]){
    if(!active||!Number.isFinite(phase)||!Number.isFinite(amount))return
    const weight=Math.max(0,Math.min(1,amount)),p=Math.max(0,Math.min(1,phase))
    if(weight<=1e-8)return
    sampleTapSole(levels)
    if(!toeTapSamples?.heel.length||!toeTapSamples.toe.length)return
    const hip=roots[3],shin=lowerLegs[1],foot=feet[1],incoming=[hip.quaternion.clone(),shin.quaternion.clone(),foot.quaternion.clone()]
    const seed=[active.quats[3],active.quats[8],active.quats[10]]
    hip.quaternion.copy(seed[0]);shin.quaternion.copy(seed[1]);foot.quaternion.copy(seed[2]);root.updateMatrixWorld(true)
    const heel=tapCentroid(toeTapSamples.heel),toe=tapCentroid(toeTapSamples.toe),restAnkle=foot.getWorldPosition(new T.Vector3()),baseQ=foot.getWorldQuaternion(new T.Quaternion())
    const length=Math.hypot(toe.x-heel.x,toe.z-heel.z)
    if(!Number.isFinite(length)||length<.015){hip.quaternion.copy(incoming[0]);shin.quaternion.copy(incoming[1]);foot.quaternion.copy(incoming[2]);return}
    const smooth=(x:number)=>{const t=Math.max(0,Math.min(1,x));return t*t*(3-2*t)}
    const beat=p<=.32?smooth(p<=.2?p/.2:(.32-p)/.12):p<=.58?smooth(p<=.46?(p-.32)/.14:(.58-p)/.12):smooth(p<=.72?(p-.58)/.14:(1-p)/.28)
    const grown=cap(levels[3])/12,clearance=profile==='frank'?.028+.002*grown:.023+.014*grown
    const angle=Math.min(.24,Math.asin(Math.min(.9,clearance/length)))*beat*weight
    const targetQ=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0).applyQuaternion(root.getWorldQuaternion(new T.Quaternion())),-angle).multiply(baseQ).normalize()
    const target=restAnkle.clone()
    foot.parent!.getWorldQuaternion(gaitParent).invert();foot.quaternion.copy(gaitParent).multiply(targetQ).normalize();root.updateMatrixWorld(true)
    target.add(heel.clone().sub(tapCentroid(toeTapSamples.heel)))
    const rigHeight=rig.position.y,leftHip=roots[2],leftShin=lowerLegs[0],leftFoot=feet[0],leftSeed=[leftHip.quaternion.clone(),leftShin.quaternion.clone(),leftFoot.quaternion.clone()],leftAnkle=leftFoot.getWorldPosition(new T.Vector3()),leftQ=leftFoot.getWorldQuaternion(new T.Quaternion())
    const solve=(index:number,goal:T.Vector3,orientation:T.Quaternion,base:readonly T.Quaternion[])=>{
      const upperLeg=roots[index+2],lowerLeg=lowerLegs[index],shoe=feet[index]
      upperLeg.quaternion.copy(base[0]);lowerLeg.quaternion.copy(base[1]);shoe.quaternion.copy(base[2]);root.updateMatrixWorld(true)
      upperLeg.getWorldPosition(gaitHip);lowerLeg.getWorldPosition(gaitKnee);shoe.getWorldPosition(gaitEnd)
      const upper=gaitHip.distanceTo(gaitKnee),lower=gaitKnee.distanceTo(gaitEnd)
      gaitDirection.copy(goal).sub(gaitHip)
      if(!Number.isFinite(upper+lower)||Math.min(upper,lower)<1e-6||gaitDirection.lengthSq()<1e-12)return
      const distance=Math.max(Math.abs(upper-lower)+.0001,Math.min(upper+lower-.0001,gaitDirection.length()));gaitDirection.normalize()
      const line=gaitEnd.clone().sub(gaitHip).normalize();gaitBend.copy(gaitKnee).sub(gaitHip).addScaledVector(line,-gaitKnee.clone().sub(gaitHip).dot(line))
      if(gaitBend.lengthSq()<1e-8)gaitBend.copy(zAxis)
      gaitBend.addScaledVector(gaitDirection,-gaitBend.dot(gaitDirection));if(gaitBend.lengthSq()<1e-8)gaitBend.copy(xAxis).addScaledVector(gaitDirection,-xAxis.dot(gaitDirection));gaitBend.normalize()
      const along=(upper*upper-lower*lower+distance*distance)/(2*distance);gaitJoint.copy(gaitHip).addScaledVector(gaitDirection,along).addScaledVector(gaitBend,Math.sqrt(Math.max(0,upper*upper-along*along)));gaitTarget.copy(gaitHip).addScaledVector(gaitDirection,distance)
      if(gaitEnd.distanceTo(goal)>1e-6){aimBone(upperLeg,gaitFrom.copy(gaitKnee).sub(gaitHip),gaitTo.copy(gaitJoint).sub(gaitHip));root.updateMatrixWorld(true);lowerLeg.getWorldPosition(gaitKnee);shoe.getWorldPosition(gaitEnd);aimBone(lowerLeg,gaitFrom.copy(gaitEnd).sub(gaitKnee),gaitTo.copy(gaitTarget).sub(gaitKnee));root.updateMatrixWorld(true)}
      shoe.parent!.getWorldQuaternion(gaitParent).invert();shoe.quaternion.copy(gaitParent).multiply(orientation).normalize();root.updateMatrixWorld(true)
    }
    if(angle>1e-7){
      solve(1,target,targetQ,seed)
      for(let k=0;k<5;k++){
        const error=heel.clone().sub(tapCentroid(toeTapSamples.heel));if(error.length()<.0005)break
        target.add(error)
        // A straighter template's right leg may not reach down to a fixed
        // heel at this angle. Lower only the visual pelvis within measured
        // non-leg clearance, then hold the opposite ankle in world space.
        if(error.y<-.003){const room=Math.max(0,Math.min(minY(0),minY(1),minY(4))+.007),drop=Math.min(-error.y,room,.035);if(drop>.0001){rig.position.y-=drop;solve(0,leftAnkle,leftQ,leftSeed)}}
        solve(1,target,targetQ,seed)
      }
    }else{hip.quaternion.copy(seed[0]);shin.quaternion.copy(seed[1]);foot.quaternion.copy(seed[2])}
    // The anchored heel must never punch through the measured floor. If a
    // pathological input violates the contact envelope, retain the rest leg.
    if(minimumGroundY()<-.009&&rig.position.y<rigHeight-1e-6){rig.position.y=rigHeight;leftHip.quaternion.copy(leftSeed[0]);leftShin.quaternion.copy(leftSeed[1]);leftFoot.quaternion.copy(leftSeed[2]);solve(1,target,targetQ,seed)}
    if(minY(3)<-.009){const q0=hip.quaternion.clone(),q1=shin.quaternion.clone(),q2=foot.quaternion.clone();let lo=0,hi=1;for(let i=0;i<8;i++){const t=(lo+hi)/2;hip.quaternion.copy(seed[0]).slerp(q0,t);shin.quaternion.copy(seed[1]).slerp(q1,t);foot.quaternion.copy(seed[2]).slerp(q2,t);if(minY(3)>=-.009)lo=t;else hi=t}hip.quaternion.copy(seed[0]).slerp(q0,lo);shin.quaternion.copy(seed[1]).slerp(q1,lo);foot.quaternion.copy(seed[2]).slerp(q2,lo)}
  }

  // M18/M19: translation-driven direction-specific cross-step.
  let turnSoles:Sample[][]|undefined
  const soleV=new T.Vector3()
  function turnSoleCentroid(i:number){
    if(!turnSoles){
      const candidates:[{mesh:T.SkinnedMesh;id:number;y:number}[],{mesh:T.SkinnedMesh;id:number;y:number}[]]=[[],[]]
      model.traverse(o=>{
        if(!(o instanceof T.SkinnedMesh))return
        const ix=o.geometry.getAttribute('skinIndex'),wt=o.geometry.getAttribute('skinWeight')
        if(!ix||!wt)return
        for(let j=0;j<ix.count;j++)for(let k=0;k<2;k++){
          const side=k?'Right':'Left';let w=0
          for(let l=0;l<4;l++){const name=o.skeleton.bones[ix.getComponent(j,l)]?.name;if(name===side+'Foot'||name===side+'Toe')w+=wt.getComponent(j,l)}
          if(w>.5)candidates[k].push({mesh:o,id:j,y:soleV.fromBufferAttribute(o.geometry.getAttribute('position'),j).applyMatrix4(o.matrixWorld).y})
        }
      })
      turnSoles=candidates.map(list=>{
        const low=Math.min(...list.map(x=>x.y)),byMesh=new Map<T.SkinnedMesh,number[]>()
        for(const item of list){if(item.y>low+.015)continue;const ids=byMesh.get(item.mesh)??[];ids.push(item.id);byMesh.set(item.mesh,ids)}
        return [...byMesh].map(([mesh,ids])=>({mesh,vertices:Uint32Array.from(ids)}))
      })
    }
    root.updateMatrixWorld(true)
    const center=new T.Vector3();let count=0
    for(const {mesh,vertices} of turnSoles[i])for(const j of vertices){center.add(mesh.getVertexPosition(j,soleV).applyMatrix4(mesh.matrixWorld));count++}
    return count?center.divideScalar(count):feet[i].getWorldPosition(center)
  }
  const walkForwardTurn=(phase:number,amount:number,levels:readonly number[],sampleFrom: (()=>void)|undefined,sign:1|-1,back=false)=>{
    if(!active||!Number.isFinite(phase)||!Number.isFinite(amount))return
    const p=Math.max(0,Math.min(1,phase)),weight=Math.max(0,Math.min(1,amount))
    if(weight<=1e-8)return
    const smooth=(n:number)=>{const t=Math.max(0,Math.min(1,n));return t*t*(3-2*t)}
    const current=joints.map(b=>b.quaternion.clone()),currentHeight=rig.position.y
    const incoming=gaitBones.map(b=>b.quaternion.clone())
    const bias=Math.min(1,Math.max(cap(levels[2]),cap(levels[3]))/2)
    if((sign===-1||back)&&!turnSoles)turnSoleCentroid(0)
    if(sampleFrom)sampleFrom()
    else if(bias===0)walkStart(1,1,levels,back?'back':'forward')
    else {
      for(let i=0;i<2;i++){
        roots[i+2].quaternion.copy(active.quats[i+2])
        lowerLegs[i].quaternion.copy(active.quats[i+7])
        feet[i].quaternion.copy(active.quats[i+9])
      }
      rig.position.y=active.rigHeight
      if(back)walkBackward(0,.16,levels);else walkForward(0,.16,levels)
    }
    root.updateMatrixWorld(true)
    const prior=gaitBones.map(b=>b.quaternion.clone()),priorHeight=rig.position.y
    const from=feet.map(b=>b.getWorldPosition(new T.Vector3())),fromQ=feet.map(b=>b.getWorldQuaternion(new T.Quaternion()))
    const fromFloor=feet.map((_,i)=>minY(i+2))
    const fromSole=(sign===-1||back)&&Math.max(cap(levels[2]),cap(levels[3]))>=5&&sampleFrom?feet.map((_,i)=>turnSoleCentroid(i)):undefined
    joints.forEach((b,i)=>b.quaternion.copy(current[i]))
    rig.position.y=currentHeight
    if(p<=1e-8){
      gaitBones.forEach((b,i)=>b.quaternion.copy(incoming[i]).slerp(prior[i],weight))
      rig.position.y=currentHeight+(priorHeight-currentHeight)*weight
      return
    }
    for(let i=0;i<2;i++){
      roots[i+2].quaternion.copy(active.quats[i+2])
      lowerLegs[i].quaternion.copy(active.quats[i+7])
      feet[i].quaternion.copy(active.quats[i+9])
    }
    rig.position.y=active.rigHeight
    root.updateMatrixWorld(true)
    // Destination uses the calibrated lateral stance. The neutral model
    // reaches a real M05 phase-zero or half-cycle plant; grown legs use
    // a shallow lateral stance, retaining the original sole orientation.
    const support=Math.abs(fromFloor[0]-fromFloor[1])>.004?(fromFloor[0]<fromFloor[1]?0:1):(sign*from[0].x>sign*from[1].x?0:1)
    const endPhase=sign===1?(support===0?0:.5):(support===0?.5:0)
    const flatQ=feet.map(b=>b.getWorldQuaternion(new T.Quaternion()))
    if(sign===1)walkStrafeLeft(endPhase,bias===0?1:.20,levels)
    else walkStrafeRight(endPhase,bias===0?1:.20,levels)
    root.updateMatrixWorld(true)
    const neutral=gaitBones.map(b=>b.quaternion.clone()),destinationHeight=rig.position.y
    const to=feet.map(b=>b.getWorldPosition(new T.Vector3())),toQ=feet.map(b=>b.getWorldQuaternion(new T.Quaternion()))
    const toFloor=feet.map((_,i)=>minY(i+2))
    const toSole=(sign===-1||back)&&Math.max(cap(levels[2]),cap(levels[3]))>=5&&sampleFrom?feet.map((_,i)=>turnSoleCentroid(i)):undefined
    if(p>=1-1e-8){
      joints.forEach((b,i)=>b.quaternion.copy(current[i]))
      gaitBones.forEach((b,i)=>b.quaternion.copy(incoming[i]).slerp(neutral[i],weight))
      rig.position.y=currentHeight+(destinationHeight-currentHeight)*weight
      return
    }
    joints.forEach((b,i)=>b.quaternion.copy(current[i]))
    // Choose the already-grounded support, with a stable tie-break. The
    // second shoe is placed at its final lateral plant plus the remaining
    // root travel, so its world-space anchor does not skate after landing.
    const distance=sampleFrom?forwardLeftTurnDistance(levels):FORWARD_LEFT_TURN_DISTANCE*(1-.68*bias)*(sign===-1&&bias>0?.5:1),transfer=(sign===-1||back)&&Math.max(cap(levels[2]),cap(levels[3]))>=5&&sampleFrom?.65:.5,half=distance*transfer
    rig.position.y=priorHeight+(destinationHeight-priorHeight)*smooth(bias>0?p*2:p)
    for(let i=0;i<2;i++){
      const firstSupport=i===support
      const raw=Math.max(0,Math.min(1,firstSupport?(p-transfer)/(1-transfer):p/transfer)),t=smooth(raw)
      const hip=roots[i+2],shin=lowerLegs[i],foot=feet[i],indices=[i,i+2,i+4]
      const seed=indices.map(j=>prior[j].clone().slerp(neutral[j],bias>0?t:smooth(p)))
      hip.quaternion.copy(seed[0]);shin.quaternion.copy(seed[1]);foot.quaternion.copy(seed[2])
      root.updateMatrixWorld(true)
      const lift=.042*Math.sin(Math.PI*raw)**2
      const target=firstSupport
        ? from[i].clone().addScaledVector(xAxis,-sign*half*Math.min(1,p/transfer)).lerp(to[i],t)
        : from[i].clone().lerp(to[i].clone().addScaledVector(xAxis,sign*half),t).addScaledVector(xAxis,-sign*distance*Math.max(0,p-transfer))
      target.y+=lift
      target.x+=legSides[i]*(bias*.012*Math.sin(Math.PI*raw)**2+(!sampleFrom ? (.055+.025*bias+(sign===-1?.025:0))*Math.sin(Math.PI*p)**2+.055*bias*Math.sin(Math.PI*p)*(1-Math.sin(Math.PI*p)) : 0))
      const desiredFloor=fromFloor[i]+(toFloor[i]-fromFloor[i])*t+lift
      const targetQ=fromQ[i].clone().slerp(toQ[i],t).slerp(flatQ[i],bias*Math.sin(Math.PI*p))
      const solve=()=>{
        hip.quaternion.copy(seed[0]);shin.quaternion.copy(seed[1]);foot.quaternion.copy(seed[2])
        root.updateMatrixWorld(true)
        hip.getWorldPosition(gaitHip);shin.getWorldPosition(gaitKnee);foot.getWorldPosition(gaitEnd)
        if(gaitEnd.distanceTo(target)<1e-5)return
        const upper=gaitHip.distanceTo(gaitKnee),lower=gaitKnee.distanceTo(gaitEnd)
        gaitDirection.copy(target).sub(gaitHip)
        if(!Number.isFinite(upper+lower)||Math.min(upper,lower)<1e-6||gaitDirection.lengthSq()<1e-12)return
        const distance=Math.max(Math.abs(upper-lower)+.0001,Math.min(upper+lower-.0001,gaitDirection.length()))
        gaitDirection.normalize()
        const axis=gaitEnd.clone().sub(gaitHip).normalize()
        gaitBend.copy(gaitKnee).sub(gaitHip).addScaledVector(axis,-gaitKnee.clone().sub(gaitHip).dot(axis))
        if(gaitBend.lengthSq()<1e-8)gaitBend.copy(zAxis)
        gaitBend.addScaledVector(gaitDirection,-gaitBend.dot(gaitDirection))
        if(gaitBend.lengthSq()<1e-8)gaitBend.copy(xAxis).addScaledVector(gaitDirection,-xAxis.dot(gaitDirection))
        gaitBend.normalize()
        const along=(upper*upper-lower*lower+distance*distance)/(2*distance)
        gaitJoint.copy(gaitHip).addScaledVector(gaitDirection,along).addScaledVector(gaitBend,Math.sqrt(Math.max(0,upper*upper-along*along)))
        gaitTarget.copy(gaitHip).addScaledVector(gaitDirection,distance)
        aimBone(hip,gaitFrom.copy(gaitKnee).sub(gaitHip),gaitTo.copy(gaitJoint).sub(gaitHip))
        root.updateMatrixWorld(true);shin.getWorldPosition(gaitKnee);foot.getWorldPosition(gaitEnd)
        aimBone(shin,gaitFrom.copy(gaitEnd).sub(gaitKnee),gaitTo.copy(gaitTarget).sub(gaitKnee))
        root.updateMatrixWorld(true)
        foot.parent!.getWorldQuaternion(gaitParent).invert()
        foot.quaternion.copy(gaitParent).multiply(targetQ).normalize()
        // The growth stance keeps ankle-relative deformation bounded.
        foot.quaternion.slerp(seed[2],.65*bias).normalize()
        if(bias>0){
          root.updateMatrixWorld(true)
          const world=foot.getWorldQuaternion(new T.Quaternion()),angle=flatQ[i].angleTo(world)
          if(angle>.30){world.slerp(flatQ[i],1-.30/angle);foot.parent!.getWorldQuaternion(gaitParent).invert();foot.quaternion.copy(gaitParent).multiply(world).normalize()}
          if(sign===-1&&sampleFrom&&cap(levels[i+2])>0&&Math.max(cap(levels[2]),cap(levels[3]))<10){const limit=Math.max(cap(levels[2]),cap(levels[3]))<5?.18:.25;const relative=seed[2].angleTo(foot.quaternion);if(relative>limit)foot.quaternion.slerp(seed[2],1-limit/relative).normalize()}
        }
      }
      solve()
      for(let k=0;k<3;k++){
        const error=desiredFloor-minY(i+2)
        if(Math.abs(error)<.002)break
        target.y+=error;solve()
      }
      const anchorWeight=firstSupport?1-smooth((p-transfer)/(1-transfer)):smooth((p-transfer*.35)/(transfer*.65))
      if(fromSole&&toSole&&anchorWeight>1e-5){
        const anchor=firstSupport?fromSole[i].clone().addScaledVector(xAxis,-sign*distance*p):toSole[i].clone().addScaledVector(xAxis,sign*distance*(1-p))
        for(let k=0;k<4;k++){
          const actual=turnSoleCentroid(i),dx=(anchor.x-actual.x)*anchorWeight,dz=(anchor.z-actual.z)*anchorWeight
          if(Math.hypot(dx,dz)<.004)break
          target.x+=Math.max(-.06,Math.min(.06,dx));target.z+=Math.max(-.06,Math.min(.06,dz));target.y+=Math.max(-.04,Math.min(.04,desiredFloor-minY(i+2)));solve()
        }
      }
      // Avoid a nearly straight IK knee changing its bend plane on the last
      // two planted frames. The actual neutral joint endpoint is already safe.
      const settle=firstSupport?smooth((raw-.87)/.13):0
      if(settle>0){hip.quaternion.slerp(neutral[indices[0]],settle);shin.quaternion.slerp(neutral[indices[1]],settle);foot.quaternion.slerp(neutral[indices[2]],settle)}
    }
    if(sign===-1&&sampleFrom&&bias>0){
      const growth=Math.max(cap(levels[2]),cap(levels[3]))
      if(cap(levels[3])>cap(levels[2])&&((!back&&growth<=1)||growth>=5&&growth<10)){
        // Preserve the entry ankle's local skin deformation while the leg
        // translates, then ease to the validated destination orientation.
        const settle=smooth((p-.80)/.20)
        roots[3].quaternion.slerp(prior[1],.55*(1-settle));lowerLegs[1].quaternion.slerp(prior[3],.55*(1-settle))
        feet[1].quaternion.copy(prior[5]).slerp(neutral[5],settle)
      }
    }
    if(back&&sampleFrom&&bias>0&&Math.max(cap(levels[2]),cap(levels[3]))<=1){
      const settle=smooth((p-.80)/.20)
      for(let i=0;i<2;i++)if(cap(levels[i+2])>cap(levels[3-i])){
        const hold=sign===-1?.42:.55
        roots[i+2].quaternion.slerp(prior[i],hold*(1-settle));lowerLegs[i].quaternion.slerp(prior[i+2],hold*(1-settle))
        feet[i].quaternion.copy(prior[i+4]).slerp(neutral[i+4],settle)
        root.updateMatrixWorld(true)
        const world=feet[i].getWorldQuaternion(new T.Quaternion()),angle=flatQ[i].angleTo(world)
        if(angle>.27){world.slerp(flatQ[i],1-.27/angle);feet[i].parent!.getWorldQuaternion(gaitParent).invert();feet[i].quaternion.copy(gaitParent).multiply(world).normalize()}
      }
    }
    if(weight<1){
      gaitBones.forEach((b,i)=>b.quaternion.slerp(incoming[i],1-weight))
      rig.position.y=currentHeight+(rig.position.y-currentHeight)*weight
    }
    // The first shoe's last settling frames may briefly outrun the
    // reachable incoming support as the pelvis rises. Correct the visual
    // pelvis only within measured non-leg clearance, never move the actor.
    const supported=Math.min(minY(2),minY(3))
    if(supported>.02){
      const clearance=Math.max(0,Math.min(minY(0),minY(1),minY(4))+.008)
      rig.position.y-=Math.min(supported-.02,clearance)
    }
    const ground=minimumGroundY()
    if(ground<-.008)rig.position.y+=-ground-.008
  }

  const walkForwardToLeft=(phase:number,amount:number,levels:readonly number[],sampleFrom?:()=>void)=>walkForwardTurn(phase,amount,levels,sampleFrom,1)
  const walkForwardToRight=(phase:number,amount:number,levels:readonly number[],sampleFrom?:()=>void)=>walkForwardTurn(phase,amount,levels,sampleFrom,-1)

  const walkBackwardToLeft=(phase:number,amount:number,levels:readonly number[],sampleFrom?:()=>void)=>walkForwardTurn(phase,amount,levels,sampleFrom,1,true)

  const walkBackwardToRight=(phase:number,amount:number,levels:readonly number[],sampleFrom?:()=>void)=>walkForwardTurn(phase,amount,levels,sampleFrom,-1,true)

  // Role-local E08 contact calibration. Absolute peak rotations are derived
  // once from the authored clap beat and actual grown glove skin, then cached
  // per neutral growth stance. No new geometry, hit authority or source edits.
  const clapBones=[roots[0],roots[1],...forearms]
  const clapCache=new WeakMap<Stance,T.Quaternion[]>()
  const applauseCache=new WeakMap<Stance,T.Quaternion[]>()
  let handSamples:Sample[][]|undefined
  const handVertex=new T.Vector3()
  function handInner(i:number){
    if(!handSamples){
      handSamples=[[],[]]
      model.traverse(o=>{
        if(!(o instanceof T.SkinnedMesh))return
        const ix=o.geometry.getAttribute('skinIndex'),wt=o.geometry.getAttribute('skinWeight')
        if(!ix||!wt)return
        for(let k=0;k<2;k++){
          const ids:number[]=[]
          for(let j=0;j<ix.count;j++){
            let w=0
            for(let m=0;m<4;m++)if(o.skeleton.bones[ix.getComponent(j,m)]===ends[k])w+=wt.getComponent(j,m)
            if(w>.5)ids.push(j)
          }
          if(ids.length)handSamples![k].push({mesh:o,vertices:Uint32Array.from(ids)})
        }
      })
    }
    const side=sides[i],best=new T.Vector3(side*Infinity,0,0)
    for(const {mesh,vertices} of handSamples[i]){
      const j=probes.get(mesh)!.extremeX(vertices,side)
      if(j<0)continue
      mesh.getVertexPosition(j,handVertex).applyMatrix4(mesh.matrixWorld)
      if(side*handVertex.x<side*best.x)best.copy(handVertex)
    }
    return best
  }
  const pos=(b:T.Bone)=>b.getWorldPosition(new T.Vector3())
  function armSolve(i:number,target:T.Vector3,poleMode=0){
    const a=roots[i],e=forearms[i],h=ends[i],A=pos(a),E=pos(e),H=pos(h)
    const l=A.distanceTo(E),m=E.distanceTo(H),dir=target.clone().sub(A)
    if(Math.min(l,m)<1e-6||dir.lengthSq()<1e-12)return
    const d=Math.max(Math.abs(l-m)+.001,Math.min(l+m-.001,dir.length()))
    dir.normalize()
    // Bend in the original elbow plane; do not arbitrarily twist the wrist.
    const pole=poleMode===1?new T.Vector3(sides[i],-.6,.1):poleMode===2?new T.Vector3(sides[i]*.6,-.9,-.4):E.clone().sub(A);pole.addScaledVector(dir,-pole.dot(dir))
    if(pole.lengthSq()<1e-8){pole.set(sides[i],-.65,.15);pole.addScaledVector(dir,-pole.dot(dir))}
    pole.normalize()
    const along=(l*l-m*m+d*d)/(2*d)
    const mid=A.clone().addScaledVector(dir,along).addScaledVector(pole,Math.sqrt(Math.max(0,l*l-along*along)))
    const goal=A.clone().addScaledVector(dir,d)
    aimBone(a,E.sub(A),mid.sub(A))
    root.updateMatrixWorld(true)
    aimBone(e,pos(h).sub(pos(e)),goal.sub(pos(e)))
    root.updateMatrixWorld(true)
  }
  function clap(phase:number,amount:number,levels:readonly number[],peak?:()=>void,polite=false){
    if(!active||!Number.isFinite(phase)||!Number.isFinite(amount))return
    const p=Math.max(0,Math.min(1,phase))
    const ramp=(t:number)=>{const a=Math.max(0,Math.min(1,t));return a*a*(3-2*a)}
    // The validated mechanical glove-contact pose is reusable, but
    // applause has three quick, individually separated taps and its own
    // authored head/torso performance rather than the two slow beats.
    const envelope=polite
      ? p<.29?ramp((p-.18)/.11):p<.4?ramp((.4-p)/.11):p<.51?ramp((p-.4)/.11):p<.62?ramp((.62-p)/.11):p<.73?ramp((p-.62)/.11):ramp((1-p)/.27)
      : p<.35?ramp((p-.18)/.17):p<.57?ramp((.57-p)/.22):p<.75?ramp((p-.57)/.18):ramp((1-p)/.25)
    const weight=Math.max(0,Math.min(1,amount))*envelope
    if(weight<1e-7)return
    const contactCache=polite?applauseCache:clapCache
    let target=contactCache.get(active)
    if(!target&&peak){
      const incoming=joints.map(b=>b.quaternion.clone())
      peak();root.updateMatrixWorld(true)
      const peakQ=clapBones.map(b=>b.quaternion.clone())
      const restorePeak=()=>{clapBones.forEach((b,i)=>b.quaternion.copy(peakQ[i]));root.updateMatrixWorld(true)}
      const diff=cap(levels[0])-cap(levels[1])
      const left=sides[0]>0?0:1,right=1-left
      const gap=()=>handInner(left).x-handInner(right).x
      // The exact Frank skin has measured elbow/shoulder seam
      // exceptions to the default target at particular integer arm sizes.
      // These three deterministic contact presets were selected by exhaustive
      // 13x13 arm-growth contact and strain replay; neutral template fixtures
      // still use the generic geometry-based solver.
      const l=cap(levels[0]),r=cap(levels[1]),key=l*13+r
      const lowClap=profile==='frank'&&[9, 22, 23, 35, 36, 48, 49, 62, 64, 75, 76, 77, 89, 90, 102, 103, 114, 115, 116, 128, 129, 140, 141, 142, 155, 167].includes(key)
      const highClap=profile==='frank'&&(key===10||key===88)
      const compactClap=profile==='frank'&&(key===8||key===156||key===157)
      if(Math.abs(diff)<.5&&!lowClap&&!highClap&&!compactClap){
        // Equal arm lengths: just swing shoulders inward, preserving elbows
        // and wrist orientation relative to the arm. This substantially
        // reduces deformation strain versus forcing both wrists to a point.
        // Evaluate the rigid shoulder swing on sampled actual peak vertices
        // first, then verify the real skinned result. Mixed-weight seam
        // vertices are accounted for by the exact fallback.
        handInner(0);handInner(1)
        const pivots=roots.slice(0,2).map(pos)
        const points=handSamples!.map(samples=>samples.flatMap(({mesh,vertices})=>Array.from(vertices,j=>mesh.getVertexPosition(j,new T.Vector3()).applyMatrix4(mesh.matrixWorld))))
        const projected=(angle:number)=>{
          const extremum=points.map((ps,i)=>{
            const pivot=pivots[i],c=Math.cos(angle),v=Math.sin(-sides[i]*angle)
            let min=Infinity;for(const p of ps)min=Math.min(min,sides[i]*(pivot.x+c*(p.x-pivot.x)+v*(p.z-pivot.z)))
            return min
          })
          return extremum[0]+extremum[1]
        }
        const yaw=(angle:number)=>{restorePeak();for(let i=0;i<2;i++)globalTurn(roots[i],up,-sides[i]*angle);root.updateMatrixWorld(true)}
        let lo=0,hi=1.4
        for(let n=0;n<15;n++){const mid=(lo+hi)*.5;if(projected(mid)>=.006)lo=mid;else hi=mid}
        yaw(lo)
        if(gap()<.003||gap()>.012){
          lo=0;hi=1.4
          for(let n=0;n<15;n++){const mid=(lo+hi)*.5;yaw(mid);if(gap()>=.006)lo=mid;else hi=mid}
          yaw(lo)
        }
      }else{
        const width=pos(roots[0]).distanceTo(pos(roots[1])),scale=width/.685
        const center=pos(roots[0]).add(pos(roots[1])).multiplyScalar(.5)
        const [x,y,z,reach]=lowClap?[.035,.30,.55,.02]:highClap?[.029,.25,.62,.01]:compactClap?[.02,.10,.55,.015]:[.029,.14,.62,0]
        const centerX=center.x-x*diff*scale
        const baseY=center.y-y*scale,baseZ=(z+reach*Math.min(l,r))*scale
        // A shorter template may need the contact target closer to the
        // shoulders. Ordered bounded fallback, evaluated on actual skin.
        let best=Infinity,bestQ=peakQ
        for(const [dy,dz] of [[0,0],[.05,-.07],[.1,-.14],[.15,-.21]]){
          restorePeak()
          const point=new T.Vector3(centerX,baseY+dy*scale,baseZ+dz*scale)
          for(let iter=0;iter<8;iter++)for(let i=0;i<2;i++){
            const inner=handInner(i)
            if(!Number.isFinite(inner.x))continue
            const desired=point.clone().add(new T.Vector3(sides[i]*.003,0,0))
            armSolve(i,pos(ends[i]).add(desired.sub(inner)))
          }
          const a=handInner(left),b=handInner(right),separation=a.x-b.x
          const score=a.distanceTo(b)+Math.max(0,-separation)*5+Math.max(0,-.009-minimumGroundY())*10
          if(score<best){best=score;bestQ=clapBones.map(b=>b.quaternion.clone())}
          if(separation>=0&&a.distanceTo(b)<.02&&minimumGroundY()>=-.009)break
        }
        clapBones.forEach((b,i)=>b.quaternion.copy(bestQ[i]));root.updateMatrixWorld(true)
      }
      target=clapBones.map(b=>b.quaternion.clone());contactCache.set(active,target)
      joints.forEach((b,i)=>b.quaternion.copy(incoming[i]));root.updateMatrixWorld(true)
    }
    if(!target)return
    const base=clapBones.map(b=>b.quaternion.clone())
    const apply=(w:number)=>{clapBones.forEach((b,i)=>b.quaternion.copy(base[i]).slerp(target![i],w));root.updateMatrixWorld(true)}
    apply(weight)
    // Only reduce the correction if it violates the established floor or
    // hand-plane limit; do not silently move the character's root.
    if(minimumGroundY()<-.009||handInner(sides[0]>0?0:1).x-handInner(sides[0]>0?1:0).x<-.003){
      let lo=0,hi=weight
      for(let n=0;n<8;n++){const mid=(lo+hi)*.5;apply(mid);if(minimumGroundY()>=-.009&&handInner(sides[0]>0?0:1).x-handInner(sides[0]>0?1:0).x>=-.003)lo=mid;else hi=mid}
      apply(lo)
    }
  }
  const applause=(phase:number,amount:number,levels:readonly number[],peak?:()=>void)=>clap(phase,amount,levels,peak,true)
  // The E04 thank-you pose targets the actual front-of-chest surface, not
  // a fixed world point. Cache the bounded two-bone correction per stance.
  const thanksCache=new WeakMap<Stance,T.Quaternion[]|null>()
  const thanksNormal=new WeakMap<Stance,T.Vector3>()
  const chestBone=get('Chest'),spineBone=get('Spine')
  let chestSamples:Sample[]|undefined
  function chestPoints(){
    if(!chestSamples){chestSamples=[];model.traverse(o=>{if(!(o instanceof T.SkinnedMesh))return
      const ix=o.geometry.getAttribute('skinIndex'),wt=o.geometry.getAttribute('skinWeight');if(!ix||!wt)return
      const vertices:number[]=[];for(let j=0;j<ix.count;j++){let w=0;for(let k=0;k<4;k++){const b=o.skeleton.bones[ix.getComponent(j,k)];if(b===chestBone||b===spineBone)w+=wt.getComponent(j,k)}if(w>.5)vertices.push(j)}
      if(vertices.length)chestSamples!.push({mesh:o,vertices:Uint32Array.from(vertices)})})}
    return chestSamples.flatMap(({mesh,vertices})=>Array.from(vertices,j=>mesh.getVertexPosition(j,new T.Vector3()).applyMatrix4(mesh.matrixWorld)))
  }
  function chestPointAt(index:number){for(const {mesh,vertices} of chestSamples!){if(index<vertices.length)return mesh.getVertexPosition(vertices[index],new T.Vector3()).applyMatrix4(mesh.matrixWorld);index-=vertices.length}throw Error('Invalid chest surface witness')}
  function chestMaxProjection(normal:T.Vector3){let max=-Infinity;for(const {mesh,vertices} of chestSamples!){const j=probes.get(mesh)!.extremeProjection(vertices,normal,-1);if(j>=0)max=Math.max(max,mesh.getVertexPosition(j,handVertex).applyMatrix4(mesh.matrixWorld).dot(normal))}return max}
  function handExtreme(i:number,normal:T.Vector3){let min=Infinity,best=new T.Vector3();for(const {mesh,vertices} of handSamples![i]){const j=probes.get(mesh)!.extremeProjection(vertices,normal,1);if(j<0)continue;mesh.getVertexPosition(j,handVertex).applyMatrix4(mesh.matrixWorld);const value=handVertex.dot(normal);if(value<min){min=value;best=handVertex.clone()}}return best}
  // Exact same-growth shoulder skin envelope, measured once during a
  // contact calibration. Bounds are unchanged from the director gate.
  let contactEdges:{mesh:T.SkinnedMesh;edges:[number,number][]}[]|undefined
  const skinPositions=(mesh:T.SkinnedMesh)=>{const p=new Float64Array(mesh.geometry.getAttribute('position').count*3);for(let i=0;i<p.length/3;i++)mesh.getVertexPosition(i,handVertex).applyMatrix4(mesh.matrixWorld).toArray(p,i*3);return p}
  const edgeLength=(p:Float64Array,i:number,j:number)=>Math.hypot(p[i*3]-p[j*3],p[i*3+1]-p[j*3+1],p[i*3+2]-p[j*3+2])
  function strainReference(){if(!contactEdges){contactEdges=[];model.traverse(o=>{if(!(o instanceof T.SkinnedMesh)||!o.geometry.index)return;const index=o.geometry.index,m=new Map<string,[number,number]>();for(let n=0;n<index.count;n+=3){const t=[index.getX(n),index.getX(n+1),index.getX(n+2)];for(let k=0;k<3;k++){let a=t[k],b=t[(k+1)%3];if(a>b)[a,b]=[b,a];m.set(a+','+b,[a,b])}}contactEdges!.push({mesh:o,edges:[...m.values()]})})}return contactEdges.map(({mesh,edges})=>{const p=skinPositions(mesh);return {mesh,edges:edges.map(([a,b])=>[a,b,edgeLength(p,a,b)] as const).filter(x=>x[2]>1e-5)}})}
  function strainPass(refs:ReturnType<typeof strainReference>){let count=0,stretch=0,rank=0;for(const {mesh,edges} of refs){const p=skinPositions(mesh);for(const [a,b,d] of edges){const ratio=edgeLength(p,a,b)/d;if(!Number.isFinite(ratio)||ratio>4)return false;stretch+=Number(ratio>2);if(stretch>100)return false;rank+=Number(ratio<=1.65);count++}}return rank>=Math.floor(count*.99)+1}
  function thanks(phase:number,amount:number,levels:readonly number[],peak?:()=>void,baseline?:()=>void){
    if(!active||!Number.isFinite(phase)||!Number.isFinite(amount))return
    const p=Math.max(0,Math.min(1,phase)),ramp=(t:number)=>{const a=Math.max(0,Math.min(1,t));return a*a*(3-2*a)}
    const weight=Math.max(0,Math.min(1,amount))*(p<.48?ramp((p-.12)/.36):ramp((.88-p)/.40))
    if(weight<1e-7)return
    const bones=[roots[0],forearms[0],chestBone];let target=thanksCache.get(active)
    if(profile==='frank'&&!thanksCache.has(active)&&peak&&baseline){
      const incoming=joints.map(b=>b.quaternion.clone()),key=[cap(levels[0]),cap(levels[1]),Math.max(...levels.map(cap))].join(','),distance=(w:readonly number[])=>Math.abs(w[0]-cap(levels[2]))+Math.abs(w[1]-cap(levels[3]))+Math.abs(w[2]-cap(levels[4])),candidates=(thanksLut[key]??[]).map(c=>({c,distance:Math.min(...c[2].map(distance))})).sort((a,b)=>a.distance-b.distance)
      // Known offline witnesses avoid recomputing the heavy skin audit in a
      // frame. For an unseen stance, prove the envelope once, then cache.
      let reference:ReturnType<typeof strainReference>|undefined
      if(!candidates.some(x=>x.distance===0)){baseline();root.updateMatrixWorld(true);reference=strainReference()}
      peak();root.updateMatrixWorld(true);const authored=joints.map(b=>b.quaternion.clone());handInner(0);chestPoints()
      let selected:T.Quaternion[]|null=null
      for(const {c:[quats,d],distance:match} of candidates){if(match!==0&&!reference)continue;
        joints.forEach((b,i)=>b.quaternion.copy(authored[i]));bones.forEach((b,i)=>b.quaternion.fromArray(quats[i]));root.updateMatrixWorld(true)
        const normal=new T.Vector3(...d).normalize(),gap=handExtreme(0,normal).dot(normal)-chestMaxProjection(normal)
        if(gap<-.005||gap>.025||minimumGroundY()<-.0091||(match!==0&&reference&&!strainPass(reference)))continue
        // True sampled skin near-contact, not just a projected plane gap.
        const all=chestPoints(),box=new T.Box3().setFromPoints(all),size=box.getSize(new T.Vector3()),front=all.filter(v=>v.z>box.min.z+size.z*.55&&v.y>box.min.y+size.y*.20&&v.y<box.min.y+size.y*.95)
        let near=false;search:for(const {mesh,vertices} of handSamples![0])for(const i of vertices){mesh.getVertexPosition(i,handVertex).applyMatrix4(mesh.matrixWorld);for(const b of front)if(handVertex.distanceToSquared(b)<=.025*.025){near=true;break search}}
        if(!near)continue
        selected=bones.map(b=>b.quaternion.clone());thanksNormal.set(active,normal);break
      }
      target=selected;thanksCache.set(active,selected);joints.forEach((b,i)=>b.quaternion.copy(incoming[i]));root.updateMatrixWorld(true)
    }
    if(profile!=='frank'&&!thanksCache.has(active)&&peak){
      const incoming=joints.map(b=>b.quaternion.clone());let reference:ReturnType<typeof strainReference>|undefined;if(baseline){baseline();root.updateMatrixWorld(true);reference=strainReference()}peak();root.updateMatrixWorld(true)
      const authored=joints.map(b=>b.quaternion.clone());handInner(0)
      const l=cap(levels[0]),r=cap(levels[1]),primary=l>=9?[[0,2,0],[0,2,.12],[.25,1,0],[.5,2,0]]:r>=9?(l<2?[[1,1,0],[.75,1,0],[.5,2,0],[0,2,0]]:[[.75,1,0],[1,1,0],[.5,2,0],[0,2,0]]):[[.75,2,0],[.5,2,0],[1,1,0],[0,2,0]]
      const extras=[0,.25,.5,.75,1].flatMap(d=>[2,1,0].flatMap(p=>[0,.12,-.12].map(t=>[d,p,t])))
      // Mid/large-arm seam calibration uses an oblique lower chest plane and
      // turns the torso toward the presenting glove rather than folding the
      // enlarged shoulder across its compressed neutral seam.
      const oblique=l===5||l===6?[[.5,r>=10?0:2,0,1,0,0],[.5,0,0,1,0,0],[.5,2,.12,1,0,0],[0,0,0,1,-.5,.24]]:l>=7&&l<=11?[[0,0,0,1,-.5,.24],[.25,2,-.12,1,0,0],[.25,0,0,1,-.5,.24],[.5,2,0,1,0,0]]:l===12?[[0,2,-.12,1,0,0],[0,2,0,1,-.5,-.24]]:[]
      const obliqueFallback=l>=5?[0,.25,.5].flatMap(d=>[-.5,-.2,.2,.5].flatMap(v=>[.24,-.24].flatMap(y=>[0,2,1].map(p=>[d,p,0,1,v,y])))):[]
      const choices=[...oblique,...[...primary,...extras.filter(x=>!primary.some(y=>x.every((v,i)=>v===y[i])))].flatMap((x,i)=>i<primary.length?[[...x,0,0,0],[...x,1,0,0]]:[[...x,1,0,0]]),...obliqueFallback]
      let bestQ:T.Quaternion[]|undefined
      for(const [direction,pole,tilt,dynamic,vertical,yaw] of choices){
        joints.forEach((b,i)=>b.quaternion.copy(authored[i]));globalTurn(chestBone,xAxis,tilt);globalTurn(chestBone,up,yaw);root.updateMatrixWorld(true)
        const all=chestPoints(),box=new T.Box3().setFromPoints(all),size=box.getSize(new T.Vector3()),front=all.filter(v=>v.z>box.min.z+size.z*.6&&v.y>box.min.y+size.y*.25&&v.y<box.min.y+size.y*.92)
        if(!front.length)continue
        const normal=new T.Vector3(direction,vertical,1).normalize(),extreme=(vs:T.Vector3[],sign:number)=>vs.reduce((a,b)=>sign*a.dot(normal)>sign*b.dot(normal)?a:b),surface=extreme(front,1),surfaceIndex=all.indexOf(surface),point=surface.clone().addScaledVector(normal,Math.max(.005,extreme(all,1).dot(normal)-surface.dot(normal)+.005))
        const livePoint=()=>{const p=chestPointAt(surfaceIndex);return p.addScaledVector(normal,Math.max(.005,chestMaxProjection(normal)-p.dot(normal)+.005))}
        const seed=[roots[0].quaternion.clone(),forearms[0].quaternion.clone()],goal=pos(ends[0]).add(point.clone().sub(handExtreme(0,normal)))
        for(let i=0;i<16;i++){roots[0].quaternion.copy(seed[0]);forearms[0].quaternion.copy(seed[1]);root.updateMatrixWorld(true);armSolve(0,goal,pole);const error=(dynamic?livePoint():point.clone()).sub(handExtreme(0,normal));if(error.length()<.003)break;goal.addScaledVector(error,.7)}
        const pointOnHand=handExtreme(0,normal),gap=pointOnHand.dot(normal)-chestMaxProjection(normal),nearest=pointOnHand.distanceTo(chestPointAt(surfaceIndex)),ground=minimumGroundY()
        if(nearest<=.025&&gap>=-.005&&ground>=-.0091&&(!reference||strainPass(reference))){bestQ=bones.map(b=>b.quaternion.clone());thanksNormal.set(active,normal.clone());break}
      }
      target=bestQ??null;thanksCache.set(active,target)
      joints.forEach((b,i)=>b.quaternion.copy(incoming[i]));root.updateMatrixWorld(true)
    }
    if(!target)return
    const base=bones.map(b=>b.quaternion.clone()),apply=(w:number)=>{bones.forEach((b,i)=>b.quaternion.copy(base[i]).slerp(target![i],w));root.updateMatrixWorld(true)}
    const safe=()=>minimumGroundY()>=-.0091&&[thanksNormal.get(active!),...[0,.25,.5,.75,1].map(x=>new T.Vector3(x,0,1).normalize())].some(n=>!!n&&handExtreme(0,n).dot(n)-chestMaxProjection(n)>=-.005)
    apply(weight);if(!safe()){let lo=0,hi=weight;for(let i=0;i<8;i++){const m=(lo+hi)/2;apply(m);if(safe())lo=m;else hi=m}apply(lo)}
  }
  // Neutral arms wrap the bun with real calibrated side contact. Enlarged
  // arms retain the authored reach-and-release (a deliberate failed self-hug),
  // rather than forcing a physically impossible arm fold through the body.
  function hug(phase:number,amount:number,levels:readonly number[]){
    if(profile!=='frank'||cap(levels[0])!==0||cap(levels[1])!==0||!Number.isFinite(phase)||!Number.isFinite(amount))return
    const target=hugLut[String(Math.max(...levels.map(cap)))];if(!target)return
    const p=Math.max(0,Math.min(1,phase)),ramp=(t:number)=>{const a=Math.max(0,Math.min(1,t));return a*a*(3-2*a)},w=Math.max(0,Math.min(1,amount))*(p<.46?ramp((p-.1)/.36):ramp((.94-p)/.48));if(w<1e-7)return
    const base=clapBones.map(b=>b.quaternion.clone()),apply=(a:number)=>{clapBones.forEach((b,i)=>b.quaternion.copy(base[i]).slerp(new T.Quaternion().fromArray(target[i]),a));root.updateMatrixWorld(true)}
    const safe=()=>minimumGroundY()>=-.0091&&handInner(sides[0]>0?0:1).x-handInner(sides[0]>0?1:0).x>=-.003
    apply(w);if(!safe()){let lo=0,hi=w;for(let i=0;i<8;i++){const m=(lo+hi)/2;apply(m);if(safe())lo=m;else hi=m}apply(lo)}
  }
  // FRK19 keeps the calibrated glove contact closed during a pair of
  // alternating wrist rolls. The authored head performance is retained.
  function polish(phase:number,amount:number,levels:readonly number[],peak?:()=>void){
    if(!Number.isFinite(phase)||!Number.isFinite(amount))return
    const p=Math.max(0,Math.min(1,phase)),ramp=(t:number)=>{const a=Math.max(0,Math.min(1,t));return a*a*(3-2*a)}
    const envelope=p<.34?ramp((p-.12)/.22):p<=.76?1:ramp((.96-p)/.20),w=Math.max(0,Math.min(1,amount))*envelope
    if(w<1e-7)return
    clap(.35,w,levels,peak)
    const right=sides[0]<0?0:1,left=1-right,hand=ends[right],start=hand.quaternion.clone(),direction=pos(hand).sub(pos(forearms[right])).normalize(),roll=.20*Math.sin((p-.34)*Math.PI*4/.42)*w
    const apply=(factor:number)=>{hand.quaternion.copy(start);globalTurn(hand,direction,roll*factor);root.updateMatrixWorld(true)}
    apply(1)
    const gap=()=>handInner(left).x-handInner(right).x
    if(gap()<-.003||gap()>.012||minimumGroundY()<-.0091){let lo=0,hi=1;for(let i=0;i<8;i++){const m=(lo+hi)/2;apply(m);if(gap()>=-.003&&gap()<=.012&&minimumGroundY()>=-.0091)lo=m;else hi=m}apply(lo)}
  }

  // Use exact skin projections to apply only the minimum necessary
  // shoulder clearance to the specific gesture; unaffected arms stay put.
  let shoeSamples:Sample[][]|undefined
  function shoeRegions(){if(!shoeSamples){shoeSamples=[[],[]];model.traverse(o=>{if(!(o instanceof T.SkinnedMesh))return;const ix=o.geometry.getAttribute('skinIndex'),wt=o.geometry.getAttribute('skinWeight');if(!ix||!wt)return;for(let k=0;k<2;k++){const foot=feet[k],toe=named.get((k===0?'Left':'Right')+'Toe'),ids:number[]=[];for(let j=0;j<ix.count;j++){let w=0;for(let m=0;m<4;m++){const b=o.skeleton.bones[ix.getComponent(j,m)];if(b===foot||b===toe)w+=wt.getComponent(j,m)}if(w>.5)ids.push(j)}if(ids.length)shoeSamples![k].push({mesh:o,vertices:Uint32Array.from(ids)})}})}return shoeSamples}
  function regionIntervals(samples:Sample[],directions:readonly T.Vector3[]){const out=directions.map(()=>[Infinity,-Infinity] as [number,number]);for(const {mesh,vertices} of samples){const rows=probes.get(mesh)!.projectionIntervals(vertices,directions);rows.forEach(([lo,hi],i)=>{out[i][0]=Math.min(out[i][0],lo);out[i][1]=Math.max(out[i][1],hi)})}return out}
  // FRK17: calibrated sneaker-lace mime. Prepare the supporting step,
  // raise the other shoe, reach and release before lowering it. Grown
  // limbs use the authored attempted reach plus measured clearance.
  function sneakerMime(phase:number,amount:number,levels:readonly number[]){
    if(!active||profile!=='frank'||!Number.isFinite(phase)||!Number.isFinite(amount))return;
    if(Math.max(...levels.map(cap))>0){gestureClearance('FRK17',.5,amount,levels);return;}
    const p=Math.max(0,Math.min(1,phase)),ease=(x:number)=>{const t=Math.max(0,Math.min(1,x));return t*t*(3-2*t)},gain=Math.max(0,Math.min(1,amount));
    const w=gain*(p<.38?ease((p-.20)/.18):p<=.66?1:ease((.78-p)/.12)),reach=gain*(p<.46?ease((p-.38)/.08):p<=.57?1:ease((.65-p)/.08)),support=gain*(p<.21?ease((p-.04)/.17):p<=.78?1:ease((.97-p)/.19));
    if(Math.max(w,support)<1e-7)return;
    const targets:Record<string,number[]>={"Spine":[0.21561599586216235,0.018863955312791742,0.08508980364211076,0.9725809060610187],"Chest":[0.22707626303437323,0,0,0.9738769792773337],"Head":[0.18559432981246526,0,0,0.9826264522907278],"LeftUpperLeg":[-0.8691693008539528,-0.06629104960010067,0.014535555937891523,-0.48983562631718036],"LeftLowerLeg":[-0.2883003422186746,-0.05223335476404473,-0.045661903513515276,0.9550233399735376],"RightUpperLeg":[-0.9915249186547599,-0.08876849298811575,0.09086621841404144,0.027236385414044124],"RightFoot":[-0.4178701498148344,0.004552458011990783,0.1426594159592389,0.8972246675487393],"LeftUpperArm":[-0.8820506571209042,-0.277520179005252,-0.18259479558411798,-0.3341082596151559],"LeftForearm":[-0.06310007951667065,-0.14112843594464222,0.38147111541361156,0.9113621303509949]};
    const bones=Object.keys(targets).map(get),base=bones.map(b=>b.quaternion.clone()),shin=lowerLegs[1],shinBase=shin.quaternion.clone(),leftFoot=feet[0],leftBase=leftFoot.quaternion.clone(),leftWorld=leftFoot.getWorldQuaternion(new T.Quaternion());
    bones.forEach(b=>b.quaternion.slerp(new T.Quaternion().fromArray(targets[b.name]),b.name==='RightUpperLeg'||b.name==='RightFoot'?support:b.name==='LeftUpperArm'||b.name==='LeftForearm'?reach:w));root.updateMatrixWorld(true);
    const release=p>.57&&p<.65?Math.sin(Math.PI*(p-.57)/.08)*.45*gain:0;
    if(release>1e-6){globalTurn(roots[0],zAxis.clone().applyQuaternion(root.getWorldQuaternion(new T.Quaternion())),sides[0]*release);root.updateMatrixWorld(true);}
    const natural=leftFoot.getWorldQuaternion(new T.Quaternion()),footBlend=ease(w/.45);leftWorld.slerp(natural,footBlend);leftFoot.parent!.getWorldQuaternion(gaitParent).invert();leftFoot.quaternion.copy(gaitParent).multiply(leftWorld).normalize();root.updateMatrixWorld(true);
    // Step the supporting shoe during the double-support phase, then hold it.
    const travel=p<.21?Math.max(0,Math.min(1,(p-.04)/.17)):p>.78?Math.max(0,Math.min(1,(p-.78)/.19)):0;
    const lift=Math.sin(Math.PI*travel)*.52*gain;
    if(lift>1e-6){const direction=xAxis.clone().applyQuaternion(root.getWorldQuaternion(new T.Quaternion()));globalTurn(shin,direction,-lift);root.updateMatrixWorld(true);globalTurn(feet[1],direction,lift);root.updateMatrixWorld(true);}
    if(minimumGroundY()<-.0091){bones.forEach((b,i)=>b.quaternion.copy(base[i]));shin.quaternion.copy(shinBase);leftFoot.quaternion.copy(leftBase);root.updateMatrixWorld(true);}
  }
  function snackMime(phase:number,amount:number,levels:readonly number[]){
    if(profile!=='frank'||!Number.isFinite(phase)||!Number.isFinite(amount)||Math.max(...levels.map(cap))>0)return;
    const p=Math.max(0,Math.min(1,phase)),ease=(x:number)=>{const t=Math.max(0,Math.min(1,x));return t*t*(3-2*t)},gain=Math.max(0,Math.min(1,amount));
    const w=gain*(p<.38?ease((p-.12)/.26):p<.55?ease((.55-p)/.17):p<.75?ease((p-.55)/.20):ease((.98-p)/.23));
    if(w<1e-7)return;
    const targets:Record<string,number[]>={"Spine":[0.026176948307873156,0,0,0.9996573249755575],"Chest":[0.06104853953485688,0,0,0.9981347984218671],"Head":[0.12918237713692668,0,0,0.9916208516551339],"RightUpperArm":[-0.6668233167444794,0.1373858519547608,0.5875901569415241,-0.43727519869527415],"RightForearm":[-0.5609332149388904,0.2853921560758868,0.29286961313832294,0.7198143061435267]};
    const bones=Object.keys(targets).map(get),base=bones.map(b=>b.quaternion.clone());
    bones.forEach(b=>b.quaternion.slerp(new T.Quaternion().fromArray(targets[b.name]),w));root.updateMatrixWorld(true);
    if(minimumGroundY()<-.0091){bones.forEach((b,i)=>b.quaternion.copy(base[i]));root.updateMatrixWorld(true);}
  }
  function gestureClearance(id:string,phase:number,amount:number,levels:readonly number[],skipArm?:number){
    if(!active||!Number.isFinite(phase)||!Number.isFinite(amount)||Math.max(...levels.map(cap))===0)return
    const p=Math.max(0,Math.min(1,phase)),smooth=(x:number)=>{const t=Math.max(0,Math.min(1,x));return t*t*(3-2*t)},e=smooth(p/.10)*smooth((1-p)/.10)*Math.max(0,Math.min(1,amount));if(e<1e-7)return
    handInner(0);const shoes=shoeRegions(),axes=[xAxis,up,zAxis,new T.Vector3(1,1,0).normalize(),new T.Vector3(1,-1,0).normalize(),new T.Vector3(1,0,1).normalize(),new T.Vector3(1,0,-1).normalize(),new T.Vector3(0,1,1).normalize(),new T.Vector3(0,1,-1).normalize()],fixed=shoes.map(samples=>regionIntervals(samples,axes))
    for(let j=0;j<2;j++){
      if((id==='E04'&&j===0)||j===skipArm)continue
      const separation=()=>{const h=regionIntervals(handSamples![j],axes);return fixed.map(s=>{let best=-Infinity,direction=xAxis;for(let k=0;k<axes.length;k++){const [lo,hi]=h[k],a=lo-s[k][1],b=s[k][0]-hi;if(a>best){best=a;direction=axes[k]}if(b>best){best=b;direction=axes[k].clone().negate()}}return {gap:best,direction}}).sort((a,b)=>a.gap-b.gap)[0]}
      let sep=separation();if(sep.gap>=.006)continue
      const arm=roots[j],elbow=forearms[j],limit=(id==='A03'||id==='A04'||id==='S04'||id==='G03'||id==='E12'||id==='E07'?.78:id==='H01'?.62:id==='A06'||id==='A07'||id==='batch05-actual-overlay'?.95:.54)*Math.max(.2,smooth((cap(levels[j])-3)/9))*e;let remaining=limit
      for(let iter=0;iter<(id==='A03'||id==='A04'||id==='S04'||id==='G03'||id==='E12'||id==='E07'||id==='H01'||id==='A06'||id==='A07'||id==='batch05-actual-overlay'?6:3)&&remaining>1e-5&&sep.gap<.006;iter++){
        const glove=pos(ends[j]),candidates=[{bone:elbow,cost:.7},{bone:arm,cost:1}].map(x=>{const lever=glove.clone().sub(pos(x.bone)),cross=lever.clone().cross(sep.direction),derivative=cross.length();return {...x,axis:cross.normalize(),amount:derivative<1e-5?Infinity:Math.min(remaining,Math.asin(Math.min(.95,(.009-sep.gap)/derivative)))}}).sort((a,b)=>a.amount*a.cost-b.amount*b.cost)
        const before=[arm.quaternion.clone(),elbow.quaternion.clone()];let accepted=false
        for(const {bone,axis,amount} of candidates){if(!Number.isFinite(amount)||axis.lengthSq()<1e-8)continue;arm.quaternion.copy(before[0]);elbow.quaternion.copy(before[1]);globalTurn(bone,axis,amount);root.updateMatrixWorld(true);const next=separation();if(next.gap>sep.gap&&minimumGroundY()>=-.0091){sep=next;remaining-=amount;accepted=true;break}}
        if(!accepted){arm.quaternion.copy(before[0]);elbow.quaternion.copy(before[1]);root.updateMatrixWorld(true);break}
      }
    }
  }
  return {prepare,prepareGrowth,kickAccent,clampContact,minimumGroundY,walkForward,walkBackward,walkStrafeLeft,walkStrafeRight,walkDiagonalForwardLeft,walkDiagonalForwardRight,walkDiagonalBackwardLeft,walkDiagonalBackwardRight,walkStart,walkStop,walkStationaryLeft,walkStationaryRight,weighInWalk,marchInPlace,balanceHold,paradeSteps,bunSideShuffle,festivalFootwork,toeTap,walkForwardToLeft,walkForwardToRight,walkBackwardToLeft,walkBackwardToRight,clap,applause,thanks,polish,hug,sneakerMime,snackMime,gestureClearance}
}
