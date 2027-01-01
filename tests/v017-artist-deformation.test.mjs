import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs'
import {Vector3} from 'three';import {decodeFighter,guessJoints} from '../src/characters/import.ts';import {Fighter,moveStats} from '../src/game/arena.ts'
globalThis.self=globalThis;globalThis.createImageBitmap=async()=>({width:1024,height:1024,close(){}})
function points(o){const p=new Float64Array(o.geometry.getAttribute('position').count*3),v=new Vector3();for(let i=0;i<p.length/3;i++){o.getVertexPosition(i,v).applyMatrix4(o.matrixWorld);v.toArray(p,i*3)}return p}
function len(p,i,j){return Math.hypot(p[i*3]-p[j*3],p[i*3+1]-p[j*3+1],p[i*3+2]-p[j*3+2])}
test('Frank actual finish, guard, victory and attack-state deformations stay within calibrated high-strain envelope',async()=>{
 const asset=await decodeFighter(Uint8Array.from(readFileSync('assets/fighters/frank.glb')).buffer),c=asset.create(guessJoints(asset.names)),f=new Fighter(0,0,0,0)
 f.facing=0;c.pose(f,0);c.root.updateMatrixWorld(true);const meshes=[]
 c.root.traverse(o=>{if(!o.isSkinnedMesh)return;const p=points(o),idx=o.geometry.index,edges=new Map();for(let n=0;n<idx.count;n+=3){const q=[idx.getX(n),idx.getX(n+1),idx.getX(n+2)];for(let k=0;k<3;k++){let i=q[k],j=q[(k+1)%3];if(i>j)[i,j]=[j,i];const l=len(p,i,j);if(l>1e-5)edges.set(i+','+j,[i,j,l])}}meshes.push({o,edges:[...edges.values()]})})
 try{assert.ok(c.poseMotion,'exact reviewed canonical asset must qualify for motion');
 const worst=[]
 for(const id of ['M01','M03','M04','M05','M06','A01','A02','A03','A04','A05','S03','K06','B02','B03',...Array.from({length:36},(_,i)=>'E'+String(i+1).padStart(2,'0')),...Array.from({length:30},(_,i)=>'FRK'+String(i+1).padStart(2,'0'))])for(const phase of [.25,.5,.75,1]){f.attacks=[];if(/^A0[1-5]$/.test(id)){const part=Number(id.slice(1))-1,stat=moveStats(part,0,false);f.attacks=[{...stat,part,angle:0,elapsed:phase>=.5?stat.windup+(phase-.5)*2*.23:phase*2*stat.windup,landed:phase>=.5}]}
 c.poseMotion(f,{id,phase});c.root.updateMatrixWorld(true);let max=0,stretch=0,compress=0,ratios=[]
 for(const {o,edges} of meshes){const p=points(o);for(const [i,j,l] of edges){const r=len(p,i,j)/l;max=Math.max(max,r);stretch+=r>2;compress+=r<.5;ratios.push(r)}}ratios.sort((a,b)=>a-b);const p99=ratios[Math.floor(ratios.length*.99)];
 worst.push({id,phase,max,stretch,compress,p99});
 }
 const failures=worst.filter(r=>r.max>4||r.stretch>100||r.p99>1.65);
 assert.equal(failures.length,0,JSON.stringify(failures));
 }finally{c.dispose();asset.dispose()}
})
test('Frank artist repair changes only exact skin buffers, preserves original geometry UV and texture bytes',async()=>{
 const {createHash}=await import('node:crypto'),b=readFileSync('assets/fighters/frank.glb'),r=JSON.parse(readFileSync('authoring/frank/artist-repair-receipt.json')),m=JSON.parse(readFileSync('authoring/frank/asset-manifest.json')),delta=JSON.parse(readFileSync('authoring/frank/artist-weight-delta.json'));const hash=x=>createHash('sha256').update(x).digest('hex');assert.equal(hash(b),r.runtimeSha256);assert.equal(hash(b),m.runtimeSha256);assert.equal(delta.repairedRuntimeSha256,m.runtimeSha256);assert.equal(delta.changedVertexCount,2417);assert.equal(r.sourceSha256,m.sourceSha256)
 const n=b.readUInt32LE(12),d=JSON.parse(b.subarray(20,20+n).toString()),start=n+28,ranges=[]
 for(const x of d.meshes)for(const p of x.primitives)for(const k of ['JOINTS_0','WEIGHTS_0']){const a=d.accessors[p.attributes[k]],v=d.bufferViews[a.bufferView],s=start+(v.byteOffset??0);ranges.push([s,s+v.byteLength])}
 ranges.sort((a,b)=>a[0]-b[0]);assert.deepEqual(ranges,r.skinBufferRanges);const unchanged=[];let prev=0;for(const [s,e]of ranges){unchanged.push(b.subarray(prev,s));prev=e}unchanged.push(b.subarray(prev));assert.equal(hash(Buffer.concat(unchanged)),r.nonSkinSha256)
})
