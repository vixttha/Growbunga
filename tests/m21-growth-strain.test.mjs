import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {decodeFighter,guessJoints} from '../src/characters/import.ts'
import {Arena,Fighter} from '../src/game/arena.ts'
import {MotionTimeline} from '../src/characters/motion-timeline.ts'
globalThis.self=globalThis;globalThis.createImageBitmap=async()=>({width:1024,height:1024,close(){}})

for(const order of ['dynamic-first','static-first'])test('M21 actual skin strain: backward-to-right leg-growth grid and phased turn '+order,async()=>{
 const asset=await decodeFighter(Uint8Array.from(readFileSync('assets/fighters/frank.glb')).buffer),c=asset.create(guessJoints(asset.names)),f=new Fighter(0,0,0,0);f.facing=0;f.moving=false
 const meshes=[],v=new T.Vector3()
 c.root.traverse(o=>{
  if(!o.isSkinnedMesh)return
  const ix=o.geometry.getAttribute('skinIndex'),wt=o.geometry.getAttribute('skinWeight'),feet=[[],[]]
  for(let i=0;i<ix.count;i++)for(let k=0;k<2;k++){
   const side=k?'Right':'Left';let weight=0
   for(let j=0;j<4;j++)if(o.skeleton.bones[ix.getComponent(i,j)]?.name===side+'Foot'||o.skeleton.bones[ix.getComponent(i,j)]?.name===side+'Toe')weight+=wt.getComponent(i,j)
   if(weight>.5)feet[k].push(i)
  }
  const idx=o.geometry.index,edges=new Map()
  for(let n=0;n<idx.count;n+=3){
   const tri=[idx.getX(n),idx.getX(n+1),idx.getX(n+2)]
   for(let k=0;k<3;k++){let i=tri[k],j=tri[(k+1)%3];if(i>j)[i,j]=[j,i];edges.set(i+','+j,[i,j])}
  }
  meshes.push({o,feet,edges:[...edges.values()]})
 })
 function positions(o){const p=new Float64Array(o.geometry.getAttribute('position').count*3);for(let i=0;i<p.length/3;i++){o.getVertexPosition(i,v).applyMatrix4(o.matrixWorld);v.toArray(p,i*3)}return p}
 const edgeLength=(p,i,j)=>Math.hypot(p[i*3]-p[j*3],p[i*3+1]-p[j*3+1],p[i*3+2]-p[j*3+2])
 function run(levels,phases,direction='back'){
  f.levels=levels;f.moving=false;c.poseMotion(f,{id:'M01',phase:0});c.root.updateMatrixWorld(true)
  const refs=meshes.map(({o,feet,edges})=>{const p=positions(o);return{o,feet,edges:edges.map(([i,j])=>[i,j,edgeLength(p,i,j)]).filter(e=>e[2]>1e-5)}})
  const rest=[[],[]];for(const {o,feet} of refs){const p=positions(o);for(let k=0;k<2;k++)for(const j of feet[k])rest[k].push(p[j*3])}
  const restRanges=rest.map(a=>[Math.min(...a),Math.max(...a)]).sort((a,b)=>a[0]-b[0]),restGap=restRanges[1][0]-restRanges[0][1]
  for(const phase of phases){
   f.moving=true;c.poseMotion(f,{id:'M21',phase});c.root.updateMatrixWorld(true)
   let max=0,stretch=0;const ratios=[],pts=[[],[]]
   for(const {o,edges,feet} of refs){
    const p=positions(o)
    for(const [i,j,d] of edges){const q=edgeLength(p,i,j)/d;max=Math.max(max,q);stretch+=q>2;ratios.push(q)}
    for(let k=0;k<2;k++)for(const j of feet[k])pts[k].push([p[j*3],p[j*3+1],p[j*3+2]])
   }
   ratios.sort((a,b)=>a-b);const p99=ratios[Math.floor(ratios.length*.99)]
   assert.ok(max<=4&&stretch<=100&&p99<=1.65,JSON.stringify({levels,phase,direction,max,stretch,p99}))
   const soles=pts.map(a=>Math.min(...a.map(v=>v[1]))),ranges=pts.map(a=>[Math.min(...a.map(v=>v[0])),Math.max(...a.map(v=>v[0]))]).sort((a,b)=>a[0]-b[0])
   const gap=ranges[1][0]-ranges[0][1],floor=new T.Box3().setFromObject(c.root,true).min.y
   assert.ok(floor>=-.0091&&Math.min(...soles)<=.035&&gap>=Math.min(.005,restGap)-.001,JSON.stringify({levels,phase,direction,soles,gap,floor,restGap}))

  }
 }
 try{
  const staticGrid=()=>{
  for(const [a,b,h] of [[0,0,0],[12,4,4],[12,12,12]])for(let l=0;l<=12;l++)for(let r=0;r<=12;r++)run([a,b,l,r,h],[.25,.75])
  for(const direction of ['right'])for(const levels of [[0,0,0,0,0],[12,0,0,0,0],[0,12,0,0,0],[12,12,0,0,0],[0,0,12,0,0],[0,0,0,12,0],[0,0,0,0,12],[12,4,8,12,4],[0,0,12,12,0],[6,12,3,8,12],[12,12,12,12,12]])run(levels,[0,.08,.16,.25,.34,.42,.5,.58,.66,.75,.84,.92,1],direction)
  }
  if(order==='static-first')staticGrid()
  // True direction changes must not worsen any inherited prior gait strain.
  // M03's documented exceptional ankle strain is a separate role.
  for(const levels of [[0,0,0,0,0],[0,0,1,0,0],[0,0,0,1,0],[0,0,2,0,0],[0,0,0,2,0],[0,0,3,0,0],[0,0,0,3,0],[0,0,4,0,0],[0,0,0,4,0],[0,0,2,4,0],[0,0,4,2,0],[0,0,4,4,0],[0,0,0,6,0],[0,0,6,0,0],[0,0,4,8,0],[0,0,8,4,0],[0,0,0,12,0],[0,0,12,0,0],[12,4,8,12,4],[4,12,12,8,4],[6,12,3,8,12],[12,12,12,12,12]]){
   f.levels=levels;f.moving=false;c.poseMotion(f,{id:'M01',phase:0});c.root.updateMatrixWorld(true)
   const refs=meshes.map(({o,edges})=>{const p=positions(o);return{o,edges:edges.map(([i,j])=>[i,j,edgeLength(p,i,j)]).filter(e=>e[2]>1e-5)}})
   function strain(){
    let max=0,stretch=0;const ratios=[]
    for(const {o,edges} of refs){const p=positions(o);for(const [i,j,d] of edges){const q=edgeLength(p,i,j)/d;max=Math.max(max,q);stretch+=q>2;ratios.push(q)}}
    ratios.sort((a,b)=>a-b);return{max,stretch,p99:ratios[Math.floor(ratios.length*.99)]}
   }
   for(const ticks of [16,30]){
    const a=new Arena('Survival',0),t=new MotionTimeline(),actor=a.player
    actor.x=actor.z=0;actor.facing=0;actor.levels=[...levels]
    const enemy=new Fighter(100,0,-12,-12,100000);enemy.stun=enemy.wait=9999;a.enemies=[enemy]
    const ctx=()=>({wave:a.wave,mode:'Survival',session:'live',combatCt:a.combatCt,motionProfile:'frank',signatureContext:true,combo:a.combos.snapshot(a.combatCt,actor.kills)})
    t.update(a.visualFighters,0,undefined,ctx())
    const step=(x,z)=>{a.stepFixed(x,z,0,[]);t.update(a.visualFighters,1/60,undefined,ctx());return t.selection(actor)}
    let s;for(let i=0;i<ticks;i++)s=step(0,-1)
    c.poseMotion(actor,s);c.root.updateMatrixWorld(true);const prior=strain()
    let count=0
    for(let i=0;i<24;i++){
     s=step(-1,0);if(s.id!=='M21')break
     count++;c.poseMotion(actor,s);c.root.updateMatrixWorld(true);const q=strain()
     assert.ok(q.max<=Math.max(4,prior.max)+.04&&q.stretch<=Math.max(100,prior.stretch)+2&&q.p99<=Math.max(1.65,prior.p99)+.01,JSON.stringify({levels,ticks,i,prior,q}))
    }
    assert.ok(count>0&&count<24,'actual turn must settle')
   }
  }
  if(order==='dynamic-first')staticGrid()
 }finally{c.dispose();asset.dispose()}
})
