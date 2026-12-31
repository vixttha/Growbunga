import test from 'node:test';import assert from 'node:assert/strict';import {Quaternion,Euler} from 'three';import {sampleMotion} from '../src/characters/motion-foundation.ts';
const at=(id,p,b)=>new Euler().setFromQuaternion(new Quaternion().fromArray(sampleMotion(id,p)[b]??[0,0,0,1]),'XYZ').toArray().slice(0,3).map(x=>x*180/Math.PI);
const d=(id,a,b,p,q)=>Math.abs(at(id,p,a)[b]-at(id,q,a)[b]);
const m=(id,a,b,p)=>Math.abs(at(id,p,a)[b]);
// A specific secondary action distinguishes each gesture from a similar arm silhouette.
for(const [id,description,check] of [
 ['S09','finish-line race celebration: independent glove presentation then reset',()=>m('S09','LeftHand',2,.5)>=10&&m('S09','LeftHand',2,1)<1],
 ['S05','boss entrance: eyes sweep the arena before settling',()=>d('S05','Head',1,.25,.7)>=18&&m('S05','Head',1,1)<1],
 ['B03','big finale: winding wrists release into broad outward display',()=>d('B03','LeftHand',2,.18,.5)>=20&&d('B03','RightHand',2,.18,.5)>=20],
 ['FRK26','overcooked surprise: recoil wrists flip then relax',()=>d('FRK26','LeftHand',0,.34,.56)>=20&&d('FRK26','RightHand',0,.34,.56)>=20],
 ['FRK13','grill captain commands with emphatic right glove turn',()=>m('FRK13','RightHand',2,.43)>=12&&d('FRK13','RightHand',2,.43,.7)>=10],
 ['FRK29','picnic parade: alternating displayed hands follow marching beats',()=>d('FRK29','LeftHand',2,.18,.39)>=12&&d('FRK29','RightHand',2,.39,.59)>=12],
 ['FRK30','champion reflection: inward contemplation then opening wrists',()=>d('FRK30','LeftHand',1,.43,.68)>=20&&d('FRK30','RightHand',1,.43,.68)>=20],
 ['FRK10','grill sizzle: alternating wrist flicks follow the four sizzle beats',()=>d('FRK10','LeftHand',0,.19,.36)>=20&&d('FRK10','RightHand',0,.36,.53)>=20],
 ['FRK06','glove check: turn left glove then right glove for inspection',()=>m('FRK06','LeftHand',1,.42)>=15&&m('FRK06','RightHand',1,.61)>=15],
 ['E13','robot: rigid wrist locks during each deliberate hold',()=>m('E13','LeftHand',2,.22)>=15&&d('E13','LeftHand',2,.22,.38)<.01&&m('E13','RightHand',2,.52)>=15],
 ['E21','windmill: alternating wrist arcs follow each arm swing',()=>d('E21','LeftHand',0,.2,.6)>=18&&d('E21','RightHand',0,.2,.6)>=18],
 ['FRK21','condiment conveyor: imaginary bottle rotates across hands',()=>m('FRK21','LeftHand',1,.2)>=16&&m('FRK21','RightHand',1,.62)>=16],
 ['E05','shrug: both wrists rotate outward while shoulders rise',()=>m('E05','LeftHand',1,.55)>=16&&m('E05','RightHand',1,.55)>=16],
 ['E28','air high-five: open glove presentation and recoil',()=>m('E28','RightHand',2,.5)>=15&&m('E28','RightHand',2,1)<1]
])test(id+' '+description,()=>assert.ok(check()));
