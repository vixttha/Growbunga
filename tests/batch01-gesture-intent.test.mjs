import test from 'node:test';import assert from 'node:assert/strict';import {Quaternion,Euler} from 'three';import {sampleMotion} from '../src/characters/motion-foundation.ts';
const at=(id,phase,joint)=>{const p=sampleMotion(id,phase);return new Euler().setFromQuaternion(new Quaternion().fromArray(p[joint]??[0,0,0,1]),'XYZ').toArray().slice(0,3).map(x=>x*180/Math.PI)};
const delta=(id,joint,axis,p,q)=>Math.abs(at(id,p,joint)[axis]-at(id,q,joint)[axis]);
const magnitude=(id,joint,axis,p)=>Math.abs(at(id,p,joint)[axis]);
// Each role has a specific, previously absent, readable secondary action.
const checks=[
 ['E10','flex inspection follows alternating biceps',()=>magnitude('E10','Head',2,.47)>=6&&delta('E10','Head',2,.47,.67)>=12],
 ['E20','drumroll wrists alternate on the four beats',()=>delta('E20','LeftHand',0,.18,.32)>=16&&delta('E20','RightHand',0,.18,.32)>=16],
 ['E22','invisible box mime turns both gloves inward',()=>magnitude('E22','LeftHand',1,.44)>=12&&magnitude('E22','RightHand',1,.44)>=12],
 ['E30','umbrella hand angle and opposite rain-check wrist',()=>magnitude('E30','LeftHand',2,.45)>=10&&magnitude('E30','RightHand',0,.68)>=10],
 ['E33','disco point alternates diagonal head tilts',()=>delta('E33','Head',2,.38,.58)>=14],
 ['E34','air guitar distinct right wrist strum and left hand fret',()=>delta('E34','RightHand',0,.36,.52)>=18&&magnitude('E34','LeftHand',2,.36)>=8],
 ['FRK08','sauce dilemma rotates each imagined choice inward',()=>magnitude('FRK08','LeftHand',1,.2)>=12&&magnitude('FRK08','RightHand',1,.39)>=12],
 ['FRK11','tiny trophy hand turns to display the imaginary prize',()=>magnitude('FRK11','LeftHand',2,.46)>=12&&magnitude('FRK11','RightHand',0,.68)>=8],
 ['FRK16','medallion acknowledgement uses separate wrist presentation',()=>magnitude('FRK16','LeftHand',1,.42)>=12&&magnitude('FRK16','RightHand',2,.67)>=10],
 ['FRK20','stretch opens wrists and releases tension on exit',()=>magnitude('FRK20','LeftHand',2,.46)>=10&&magnitude('FRK20','RightHand',2,.46)>=10&&magnitude('FRK20','LeftHand',2,.83)<=4],
 ['FRK28','perfect toast salute holds a tilted wrist then settles',()=>magnitude('FRK28','LeftHand',2,.47)>=12&&magnitude('FRK28','LeftHand',2,.68)>=12&&magnitude('FRK28','LeftHand',2,.84)<5],
 ['B02','Crowd Breaker opens both wrists into outward energy sweep',()=>magnitude('B02','LeftHand',2,.5)>=12&&magnitude('B02','RightHand',2,.5)>=12]
];
for(const [id,description,check] of checks)test(`${id} ${description}`,()=>assert.ok(check()));
