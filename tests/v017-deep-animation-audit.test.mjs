import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Vector3,Box3} from 'three'
import {decodeFighter,guessJoints} from '../src/characters/import.ts'
import {Fighter,moveStats} from '../src/game/arena.ts'
globalThis.self=globalThis
globalThis.createImageBitmap=async()=>({width:1024,height:1024,close(){}})
const profiles=[[0,0,0,0,0],[12,4,8,12,4],[12,12,12,12,12],[0,12,0,12,12],[12,0,12,0,0]]
const open=async()=>{const asset=await decodeFighter(Uint8Array.from(readFileSync('assets/fighters/frank.glb')).buffer),costume=asset.create(guessJoints(asset.names));assert.equal(costume.motionProfile,'frank');return {asset,costume}}
const fighter=()=>{const f=new Fighter(0,0,0,0);f.facing=0;return f}
function points(o){const p=new Float64Array(o.geometry.getAttribute('position').count*3),v=new Vector3();for(let i=0;i<p.length/3;i++){o.getVertexPosition(i,v).applyMatrix4(o.matrixWorld);v.toArray(p,i*3)}return p}
const len=(p,i,j)=>Math.hypot(p[i*3]-p[j*3],p[i*3+1]-p[j*3+1],p[i*3+2]-p[j*3+2])
function reference(c,f){c.pose(f,0);c.root.updateMatrixWorld(true);const meshes=[]
 c.root.traverse(o=>{if(!o.isSkinnedMesh)return;const p=points(o),idx=o.geometry.index,edges=new Map();for(let n=0;n<idx.count;n+=3){const q=[idx.getX(n),idx.getX(n+1),idx.getX(n+2)];for(let k=0;k<3;k++){let i=q[k],j=q[(k+1)%3];if(i>j)[i,j]=[j,i];const l=len(p,i,j);if(l>1e-5)edges.set(i+','+j,[i,j,l])}}meshes.push({o,edges:[...edges.values()]})})
 return meshes
}
function strain(meshes){let max=0,over2=0,ratios=[];for(const {o,edges} of meshes){const p=points(o);for(const [i,j,l] of edges){const r=len(p,i,j)/l;max=Math.max(max,r);over2+=r>2;ratios.push(r)}}ratios.sort((a,b)=>a-b);return {max,over2,p99:ratios[Math.floor(ratios.length*.99)]}}
test('real Frank knockout root transformations do not bury mesh through floor',async()=>{
 const {asset,costume:c}=await open(),f=fighter(),box=new Box3(),fail=[]
 try{for(const levels of profiles)for(let n=1;n<=7;n++)for(const phase of [.25,.4375,.625,.6875,.875,1]){
  const id='K0'+n,part=n>=6?n-4:n-1;f.levels=[...levels];f.hp=0;f.death={part,angle:0,stomp:n>=6,age:phase*.6,duration:.6,startX:0,startZ:0}
  const before=JSON.stringify(f);c.poseMotion(f,{id:phase===1?'S04':id,phase,holdSource:phase===1?id:undefined});assert.equal(JSON.stringify(f),before);c.root.updateMatrixWorld(true);const min=box.setFromObject(c.root,true).min.y
  if(min<-.01)fail.push({levels,id,phase,min})
 }assert.deepEqual(fail,[],JSON.stringify(fail.slice(0,5)))}finally{c.dispose();asset.dispose()}
})
test('actual Frank attack and celebration skin strain stays bounded at extreme growth',async()=>{
 const {asset,costume:c}=await open(),f=fighter(),fail=[]
 try{for(const levels of profiles){f.levels=[...levels];f.attacks=[];const meshes=reference(c,f);for(const id of ['A01','A02','A03','A04','A05','A06','A07','S03','S08','E01','E09','FRK03','FRK24'])for(const phase of [.375,.5,.625,.75]){
  f.attacks=[];if(id.startsWith('A')){const n=Number(id.slice(1)),part=n>=6?n-4:n-1,stat=moveStats(part,levels[part]);f.attacks=[{...stat,part,stomp:n>=6,angle:0,elapsed:phase<.5?stat.windup*phase*2:stat.windup+(phase-.5)*2*.23,landed:phase>=.5}]}
  const before=JSON.stringify(f);c.poseMotion(f,{id,phase});assert.equal(JSON.stringify(f),before);c.root.updateMatrixWorld(true);const r=strain(meshes)
  if(r.max>4||r.over2>100||r.p99>1.65)fail.push({levels,id,phase,...r})
 }}assert.deepEqual(fail,[],JSON.stringify(fail.sort((a,b)=>b.max-a.max).slice(0,5)))}finally{c.dispose();asset.dispose()}
})
test('growth of the opposite arm must not erase the un-grown punching arm performance',async()=>{
 const {asset,costume:c}=await open(),f=fighter(),hand=c.root.getObjectByName('LeftHand')
 try{const forward=[]
 for(const levels of [[0,0,0,0,0],[0,12,0,0,0]]){
  f.levels=[...levels];f.attacks=[];c.pose(f,0);c.root.updateMatrixWorld(true);const from=hand.getWorldPosition(new Vector3())
  const stat=moveStats(0,0);f.attacks=[{...stat,part:0,angle:0,elapsed:stat.windup,landed:true}];c.poseMotion(f,{id:'A01',phase:.5});c.root.updateMatrixWorld(true);forward.push(hand.getWorldPosition(new Vector3()).z-from.z)
 }
 assert.ok(forward[0]>.2);assert.ok(forward[1]>=.85*forward[0],JSON.stringify(forward))
 }finally{c.dispose();asset.dispose()}
})
test('small-arm victory gesture remains readable when the other arm grows',async()=>{
 const {asset,costume:c}=await open(),f=fighter(),hand=c.root.getObjectByName('LeftHand')
 try{const rises=[];for(const levels of [[0,0,0,0,0],[0,12,0,0,0]]){
  f.levels=[...levels];c.pose(f,0);c.root.updateMatrixWorld(true);const from=hand.getWorldPosition(new Vector3())
  c.poseMotion(f,{id:'S03',phase:.5});c.root.updateMatrixWorld(true);rises.push(hand.getWorldPosition(new Vector3()).y-from.y)
 }
 assert.ok(rises[0]>.4);assert.ok(rises[1]>=.75*rises[0],JSON.stringify(rises))
 }finally{c.dispose();asset.dispose()}
})
test('intermediate growth does not turn compressed neutral seams into excessive absolute stretch',async()=>{
 const {asset,costume:c}=await open(),f=fighter()
 try{const neutral=reference(c,f)
 for(const levels of [[3,3,3,3,3],[6,0,6,0,6],[0,9,0,9,9]]){
  f.levels=[...levels];f.attacks=[];const grown=reference(c,f)
  // Some standing grown seams compress below half their original length.
  // Check actual extension against BOTH references, never interpret a near-
  // collapsed denominator as proof the rendered edge is huge. The strict
  // same-growth envelope remains a separate regression above.
  const baseline=grown.map(({o,edges},k)=>{const source=new Map(neutral[k].edges.map(([i,j,l])=>[i+','+j,l]));return {o,edges:edges.map(([i,j,l])=>[i,j,Math.max(l,source.get(i+','+j)??0)])}})
  for(const id of ['A01','A02','S03','E09','FRK03','FRK24'])for(const phase of [.375,.5,.625]){
   f.attacks=[];if(id==='A01'||id==='A02'){const part=Number(id.slice(1))-1,stat=moveStats(part,levels[part]);f.attacks=[{...stat,part,angle:0,elapsed:phase<.5?stat.windup*phase*2:stat.windup+(phase-.5)*2*.23,landed:phase>=.5}]}
   c.poseMotion(f,{id,phase});c.root.updateMatrixWorld(true);const r=strain(baseline)
   assert.ok(r.max<=4&&r.over2<=100&&r.p99<=1.65,JSON.stringify({levels,id,phase,...r}))
  }
 }
 }finally{c.dispose();asset.dispose()}
})
