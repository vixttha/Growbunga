import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Vector3} from 'three';
import {decodeFighter,guessJoints} from '../src/characters/import.ts';
import {Fighter} from '../src/game/arena.ts';
import {applyFrozenStrainReference} from './frozen-strain-reference.mjs';
globalThis.self=globalThis;
globalThis.createImageBitmap=async()=>({width:1024,height:1024,close(){}});
// First twenty celebration/emote/signature roles with prior director strain flags.
const roles=['U02', 'U03', 'U04', 'M14', 'M15', 'E01', 'E02', 'E03', 'E07', 'E12', 'E14', 'E17', 'E18', 'E19', 'E25', 'E26', 'E31', 'E35', 'FRK05', 'FRK09'];
const profiles=[[0,0,0,0,0],[12,4,8,12,4],[12,12,12,12,12],[12,0,0,0,0],[0,12,0,0,0],[0,0,0,0,12],[3,3,3,3,3],[0,9,0,9,9]];
const phases=Array.from({length:17},(_,i)=>i/16);
const vec=new Vector3();
const points=o=>{const p=new Float64Array(o.geometry.getAttribute('position').count*3);for(let i=0;i<p.length/3;i++)o.getVertexPosition(i,vec).applyMatrix4(o.matrixWorld).toArray(p,i*3);return p;};
const length=(p,i,j)=>Math.hypot(p[3*i]-p[3*j],p[3*i+1]-p[3*j+1],p[3*i+2]-p[3*j+2]);
const asset=await decodeFighter(Uint8Array.from(readFileSync('assets/fighters/frank.glb')).buffer), c=asset.create(guessJoints(asset.names)), f=new Fighter(0,0,0,0);f.facing=0;
const meshes=[];c.root.traverse(o=>{if(!o.isSkinnedMesh)return;const ix=o.geometry.index,edges=new Map();for(let n=0;n<ix.count;n+=3){const q=[ix.getX(n),ix.getX(n+1),ix.getX(n+2)];for(let k=0;k<3;k++){let a=q[k],b=q[(k+1)%3];if(a>b)[a,b]=[b,a];edges.set(a+','+b,[a,b]);}}meshes.push({o,edges:[...edges.values()]});});
const refs=profiles.map(levels=>{f.levels=levels;c.poseMotion(f,{id:'M01',phase:0});c.root.updateMatrixWorld(true);const original=[];c.root.traverse(o=>original.push({o,p:o.position.clone(),q:o.quaternion.clone(),s:o.scale.clone()}));applyFrozenStrainReference(c.root,levels);const result=meshes.map(({o,edges})=>{const p=points(o);return {o,edges:edges.map(([a,b])=>[a,b,length(p,a,b)]).filter(e=>e[2]>1e-5)};});original.forEach(({o,p,q,s})=>{o.position.copy(p);o.quaternion.copy(q);o.scale.copy(s);});c.root.updateMatrixWorld(true);return result;});
for(const id of roles)test(`${id} dense same-growth skin envelope`,()=>{
 const failures=[];
 for(const [n,levels] of profiles.entries())for(const phase of phases){f.levels=levels;c.poseMotion(f,{id,phase:id==='S04'?1:phase,...(id==='S04'?{holdSource:'K05'}:{})});c.root.updateMatrixWorld(true);let maximum=0,stretch=0,rank=0,count=0;
 for(const {o,edges} of refs[n]){const p=points(o);for(const [a,b,d] of edges){const r=length(p,a,b)/d;maximum=Math.max(maximum,r);stretch+=r>2;rank+=r<=1.65;count++;}}
 if(maximum>4||stretch>100||rank<Math.floor(count*.99)+1)failures.push({levels,phase,maximum,stretch,p99Pass:rank>=Math.floor(count*.99)+1});
 }
 assert.equal(failures.length,0,JSON.stringify({role:id,failures}));
});
test.after(()=>{c.dispose();asset.dispose();});
