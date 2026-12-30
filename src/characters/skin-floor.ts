import * as T from 'three'

const affine=(m:T.Matrix4)=>{const a=m.elements;return a.every(Number.isFinite)&&Math.abs(a[3])<1e-12&&Math.abs(a[7])<1e-12&&Math.abs(a[11])<1e-12&&Math.abs(a[15]-1)<1e-12}
/** Exact affine Y projection of the same linear blend skinning used by
 * SkinnedMesh.getVertexPosition(). Precompute immutable bind positions and
 * influences; calculate only a Y row per bone, not a 4x4 multiply per vertex
 * per influence. Unsupported transforms/morphing use exact Three fallback.
 * Caller updates the root matrices first. This is not an approximate bound.
 */
export function createSkinFloorProbe(mesh:T.SkinnedMesh){
 const pos=mesh.geometry.getAttribute('position'),idx=mesh.geometry.getAttribute('skinIndex'),wt=mesh.geometry.getAttribute('skinWeight')
 const n=pos.count,bind=mesh.bindMatrix.clone(),point=new T.Vector3()
 const xyz=new Float64Array(n*3),weights=new Float64Array(n*4),indices=new Uint16Array(n*4),rows=new Float64Array(mesh.skeleton.bones.length*4)
 const combined=new T.Matrix4(),post=new T.Matrix4()
 let usable=!!idx&&!!wt&&idx.count===n&&wt.count===n&&affine(bind)&&!(mesh.geometry.morphAttributes.position?.length)&&mesh.skeleton.bones.length<=65536
 if(usable)for(let i=0;i<n;i++){
  point.fromBufferAttribute(pos,i).applyMatrix4(bind);xyz[i*3]=point.x;xyz[i*3+1]=point.y;xyz[i*3+2]=point.z
  for(let k=0;k<4;k++){const w=wt.getComponent(i,k),b=idx.getComponent(i,k);if(!Number.isFinite(w)||w<0||!Number.isInteger(b)||b<0||b>=mesh.skeleton.bones.length){usable=false;break}weights[i*4+k]=w;indices[i*4+k]=b}
 }
 const exact=(ids?:Uint32Array)=>{let min=Infinity;const count=ids?ids.length:n;for(let j=0;j<count;j++){const i=ids?ids[j]:j;const y=mesh.getVertexPosition(i,point).applyMatrix4(mesh.matrixWorld).y;if(!Number.isFinite(y))return -Infinity;if(y<min)min=y}return min}
 function minimumY(ids?:Uint32Array){
  if(!usable||!mesh.bindMatrix.equals(bind)||!affine(mesh.bindMatrixInverse)||!affine(mesh.matrixWorld)||mesh.geometry.getAttribute('position')!==pos||mesh.geometry.getAttribute('skinIndex')!==idx||mesh.geometry.getAttribute('skinWeight')!==wt||mesh.geometry.morphAttributes.position?.length)return exact(ids)
  post.multiplyMatrices(mesh.matrixWorld,mesh.bindMatrixInverse);const p=post.elements
  // Translation of the post transform is applied once after the blend, not
  // weighted per influence. This matches Three even for rounded weights.
  const ux=p[1],uy=p[5],uz=p[9],offset=p[13]
  for(let b=0;b<mesh.skeleton.bones.length;b++){
   const bone=mesh.skeleton.bones[b],inv=mesh.skeleton.boneInverses[b]
   if(!inv||!affine(bone.matrixWorld)||!affine(inv))return exact(ids)
   combined.multiplyMatrices(bone.matrixWorld,inv);const a=combined.elements,j=b*4
   rows[j]=ux*a[0]+uy*a[1]+uz*a[2];rows[j+1]=ux*a[4]+uy*a[5]+uz*a[6];rows[j+2]=ux*a[8]+uy*a[9]+uz*a[10];rows[j+3]=ux*a[12]+uy*a[13]+uz*a[14]
  }
  let min=Infinity;const count=ids?ids.length:n
  for(let j=0;j<count;j++){
   const i=ids?ids[j]:j,b=i*3,k=i*4,x=xyz[b],y=xyz[b+1],z=xyz[b+2];let value=offset
   for(let w=k;w<k+4;w++){const weight=weights[w];if(weight===0)continue;const s=indices[w]*4;value+=weight*(rows[s]*x+rows[s+1]*y+rows[s+2]*z+rows[s+3])}
   if(!Number.isFinite(value))return -Infinity
   if(value<min)min=value
  }
  return min
 }
 // Exact extremal X index for E08 glove contact. Reuse the existing
 // affine skin probe data without changing minimumY's arithmetic.
 function extremeX(ids:Uint32Array,sign:number){
  const fallback=()=>{let min=Infinity,index=-1;for(const i of ids){const x=sign*mesh.getVertexPosition(i,point).applyMatrix4(mesh.matrixWorld).x;if(x<min){min=x;index=i}}return index}
  if(!usable||!mesh.bindMatrix.equals(bind)||!affine(mesh.bindMatrixInverse)||!affine(mesh.matrixWorld)||mesh.geometry.getAttribute('position')!==pos||mesh.geometry.getAttribute('skinIndex')!==idx||mesh.geometry.getAttribute('skinWeight')!==wt||mesh.geometry.morphAttributes.position?.length)return fallback()
  post.multiplyMatrices(mesh.matrixWorld,mesh.bindMatrixInverse);const p=post.elements
  const ux=p[0],uy=p[4],uz=p[8],offset=p[12]
  for(let b=0;b<mesh.skeleton.bones.length;b++){
   const bone=mesh.skeleton.bones[b],inv=mesh.skeleton.boneInverses[b]
   if(!inv||!affine(bone.matrixWorld)||!affine(inv))return fallback()
   combined.multiplyMatrices(bone.matrixWorld,inv);const a=combined.elements,j=b*4
   rows[j]=ux*a[0]+uy*a[1]+uz*a[2];rows[j+1]=ux*a[4]+uy*a[5]+uz*a[6];rows[j+2]=ux*a[8]+uy*a[9]+uz*a[10];rows[j+3]=ux*a[12]+uy*a[13]+uz*a[14]
  }
  let min=Infinity,index=-1
  for(const i of ids){
   const b=i*3,k=i*4,x=xyz[b],y=xyz[b+1],z=xyz[b+2];let value=offset
   for(let w=k;w<k+4;w++){const weight=weights[w];if(weight===0)continue;const j=indices[w]*4;value+=weight*(rows[j]*x+rows[j+1]*y+rows[j+2]*z+rows[j+3])}
   value*=sign
   if(!Number.isFinite(value))return fallback()
   if(value<min){min=value;index=i}
  }
  return index
 }
 // Exact extremal projection for a role-specific oblique contact plane.
 function extremeProjection(ids:Uint32Array,d:T.Vector3,sign:number){
  const fallback=()=>{let min=Infinity,index=-1;for(const i of ids){const value=sign*mesh.getVertexPosition(i,point).applyMatrix4(mesh.matrixWorld).dot(d);if(value<min){min=value;index=i}}return index}
  if(!usable||!mesh.bindMatrix.equals(bind)||!affine(mesh.bindMatrixInverse)||!affine(mesh.matrixWorld)||mesh.geometry.getAttribute('position')!==pos||mesh.geometry.getAttribute('skinIndex')!==idx||mesh.geometry.getAttribute('skinWeight')!==wt||mesh.geometry.morphAttributes.position?.length)return fallback()
  post.multiplyMatrices(mesh.matrixWorld,mesh.bindMatrixInverse);const p=post.elements
  const ux=d.x*p[0]+d.y*p[1]+d.z*p[2],uy=d.x*p[4]+d.y*p[5]+d.z*p[6],uz=d.x*p[8]+d.y*p[9]+d.z*p[10],offset=d.x*p[12]+d.y*p[13]+d.z*p[14]
  for(let b=0;b<mesh.skeleton.bones.length;b++){
   const bone=mesh.skeleton.bones[b],inv=mesh.skeleton.boneInverses[b];if(!inv||!affine(bone.matrixWorld)||!affine(inv))return fallback()
   combined.multiplyMatrices(bone.matrixWorld,inv);const a=combined.elements,j=b*4
   rows[j]=ux*a[0]+uy*a[1]+uz*a[2];rows[j+1]=ux*a[4]+uy*a[5]+uz*a[6];rows[j+2]=ux*a[8]+uy*a[9]+uz*a[10];rows[j+3]=ux*a[12]+uy*a[13]+uz*a[14]
  }
  let min=Infinity,index=-1
  for(const i of ids){const b=i*3,k=i*4,x=xyz[b],y=xyz[b+1],z=xyz[b+2];let value=offset
   for(let w=k;w<k+4;w++){const weight=weights[w];if(weight===0)continue;const j=indices[w]*4;value+=weight*(rows[j]*x+rows[j+1]*y+rows[j+2]*z+rows[j+3])}
   value*=sign;if(!Number.isFinite(value))return fallback();if(value<min){min=value;index=i}
  }return index
 }
 // All requested exact affine projections in a single weighted-vertex
 // pass. This avoids recomputing joint matrices for every separating axis.
 const worldRows=new Float64Array(mesh.skeleton.bones.length*12)
 function projectionIntervals(ids:Uint32Array,directions:readonly T.Vector3[]){
  const out=directions.map(()=>[Infinity,-Infinity] as [number,number]);const add=(x:number,y:number,z:number)=>{for(let j=0;j<directions.length;j++){const d=directions[j],p=d.x*x+d.y*y+d.z*z;out[j][0]=Math.min(out[j][0],p);out[j][1]=Math.max(out[j][1],p)}}
  const fallback=()=>{for(const i of ids){mesh.getVertexPosition(i,point).applyMatrix4(mesh.matrixWorld);add(point.x,point.y,point.z)}return out}
  if(!usable||!mesh.bindMatrix.equals(bind)||!affine(mesh.bindMatrixInverse)||!affine(mesh.matrixWorld)||mesh.geometry.getAttribute('position')!==pos||mesh.geometry.getAttribute('skinIndex')!==idx||mesh.geometry.getAttribute('skinWeight')!==wt||mesh.geometry.morphAttributes.position?.length)return fallback()
  post.multiplyMatrices(mesh.matrixWorld,mesh.bindMatrixInverse);const p=post.elements
  for(let b=0;b<mesh.skeleton.bones.length;b++){const bone=mesh.skeleton.bones[b],inv=mesh.skeleton.boneInverses[b];if(!inv||!affine(bone.matrixWorld)||!affine(inv))return fallback();combined.multiplyMatrices(bone.matrixWorld,inv);const a=combined.elements,j=b*12
   for(let i=0;i<3;i++){const ux=p[i],uy=p[i+4],uz=p[i+8],k=j+4*i;worldRows[k]=ux*a[0]+uy*a[1]+uz*a[2];worldRows[k+1]=ux*a[4]+uy*a[5]+uz*a[6];worldRows[k+2]=ux*a[8]+uy*a[9]+uz*a[10];worldRows[k+3]=ux*a[12]+uy*a[13]+uz*a[14]}}
  for(const i of ids){const b=i*3,k=i*4,x=xyz[b],y=xyz[b+1],z=xyz[b+2];let fx=p[12],fy=p[13],fz=p[14];for(let w=k;w<k+4;w++){const weight=weights[w];if(weight===0)continue;const j=indices[w]*12;fx+=weight*(worldRows[j]*x+worldRows[j+1]*y+worldRows[j+2]*z+worldRows[j+3]);fy+=weight*(worldRows[j+4]*x+worldRows[j+5]*y+worldRows[j+6]*z+worldRows[j+7]);fz+=weight*(worldRows[j+8]*x+worldRows[j+9]*y+worldRows[j+10]*z+worldRows[j+11])}add(fx,fy,fz)}return out
 }
 return {minimumY,extremeX,extremeProjection,projectionIntervals}
}
