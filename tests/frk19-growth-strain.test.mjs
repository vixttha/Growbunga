import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {decodeFighter,guessJoints} from '../src/characters/import.ts'
import {Fighter} from '../src/game/arena.ts'
globalThis.self=globalThis;globalThis.createImageBitmap=async()=>({width:1024,height:1024,close(){}})

test('FRK19 actual skin contact and strain throughout growth and rubbing strokes',async()=>{
 const asset=await decodeFighter(Uint8Array.from(readFileSync('assets/fighters/frank.glb')).buffer),c=asset.create(guessJoints(asset.names)),f=new Fighter(0,0,0,0);f.facing=0
 const meshes=[],v=new T.Vector3()
 c.root.traverse(o=>{
  if(!o.isSkinnedMesh)return
  const ix=o.geometry.getAttribute('skinIndex'),wt=o.geometry.getAttribute('skinWeight'),hands=[[],[]]
  for(let i=0;i<ix.count;i++)for(let k=0;k<2;k++){
   const name=k?'RightHand':'LeftHand';let weight=0
   for(let j=0;j<4;j++)if(o.skeleton.bones[ix.getComponent(i,j)]?.name===name)weight+=wt.getComponent(i,j)
   if(weight>.5)hands[k].push(i)
  }
  const idx=o.geometry.index,edges=new Map()
  for(let n=0;n<idx.count;n+=3){
   const tri=[idx.getX(n),idx.getX(n+1),idx.getX(n+2)]
   for(let k=0;k<3;k++){let i=tri[k],j=tri[(k+1)%3];if(i>j)[i,j]=[j,i];edges.set(i+','+j,[i,j])}
  }
  meshes.push({o,hands,edges:[...edges.values()]})
 })
 function positions(o){const p=new Float64Array(o.geometry.getAttribute('position').count*3);for(let i=0;i<p.length/3;i++){o.getVertexPosition(i,v).applyMatrix4(o.matrixWorld);v.toArray(p,i*3)}return p}
 const edgeLength=(p,i,j)=>Math.hypot(p[i*3]-p[j*3],p[i*3+1]-p[j*3+1],p[i*3+2]-p[j*3+2])
 function run(levels,phases){
  f.levels=levels;c.poseMotion(f,{id:'M01',phase:0});c.root.updateMatrixWorld(true)
  const refs=meshes.map(({o,hands,edges})=>{const p=positions(o);return{o,hands,edges:edges.map(([i,j])=>[i,j,edgeLength(p,i,j)]).filter(e=>e[2]>1e-5)}})
  for(const phase of phases){
   c.poseMotion(f,{id:'FRK19',phase});c.root.updateMatrixWorld(true)
   let max=0,stretch=0;const ratios=[],pts=[[],[]],contact=[.36,.53,.72].includes(phase)
   for(const {o,edges,hands} of refs){
    const p=positions(o)
    for(const [i,j,d] of edges){const q=edgeLength(p,i,j)/d;max=Math.max(max,q);stretch+=q>2;ratios.push(q)}
    if(contact)for(let k=0;k<2;k++)for(const j of hands[k])pts[k].push([p[j*3],p[j*3+1],p[j*3+2]])
   }
   ratios.sort((a,b)=>a-b);const p99=ratios[Math.floor(ratios.length*.99)]
   assert.ok(max<=4&&stretch<=100&&p99<=1.65,JSON.stringify({levels,phase,max,stretch,p99}))
   if(contact){
    let nearest=Infinity;for(const a of pts[0])for(const b of pts[1])nearest=Math.min(nearest,(a[0]-b[0])**2+(a[1]-b[1])**2+(a[2]-b[2])**2)
    const gap=Math.min(...pts[0].map(p=>p[0]))-Math.max(...pts[1].map(p=>p[0]))
    assert.ok(Math.sqrt(nearest)<=.025&&gap>=-.003,JSON.stringify({levels,phase,nearest:Math.sqrt(nearest),gap}))
   }
  }
 }
 try{
  for(const legs of [[0,0,0],[8,12,4],[12,12,12]])for(let l=Number(process.env.LEFT??0);l<=(process.env.LEFT?Number(process.env.LEFT):12);l++)for(let r=0;r<=12;r++)run([l,r,...legs],[.36,.53,.72])
  if(!process.env.LEFT||process.env.LEFT==='0')for(const levels of [[0,0,0,0,0],[12,0,0,0,0],[0,12,0,0,0],[12,12,0,0,0],[0,0,12,0,0],[0,0,0,12,0],[0,0,0,0,12],[12,4,8,12,4],[0,0,12,12,0],[6,12,3,8,12],[12,12,12,12,12]])run(levels,[.18,.23,.36,.41,.46,.53,.56,.61,.66,.72,.75,.82,.9])
 }finally{c.dispose();asset.dispose()}
})
