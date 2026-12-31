import test from 'node:test';
import assert from 'node:assert/strict';
import {Quaternion,Euler} from 'three';
import {sampleMotion} from '../src/characters/motion-foundation.ts';
const at=(id,p,b)=>new Euler().setFromQuaternion(new Quaternion().fromArray(sampleMotion(id,p)[b]??[0,0,0,1]),'XYZ').toArray().slice(0,3).map(x=>x*180/Math.PI);
for(const [id,check] of [
 ['FRK01',()=>at('FRK01',.22,'Head')[1]<-7&&at('FRK01',.5,'Head')[1]>7&&at('FRK01',.22,'LeftHand')[2]>7],
 ['FRK14',()=>at('FRK14',.22,'LeftHand')[0]>9&&at('FRK14',.5,'RightHand')[0]>9&&at('FRK14',.22,'Head')[2]<-3&&at('FRK14',.5,'Head')[2]>3],
 ['FRK15',()=>at('FRK15',.26,'Head')[0]>8&&at('FRK15',.5,'Head')[0]>8&&at('FRK15',.26,'LeftHand')[2]>8&&at('FRK15',.5,'RightHand')[2]<-8],
 ['E36',()=>at('E36',.45,'LeftHand')[1]<-10&&at('E36',.45,'RightHand')[1]>10&&at('E36',.22,'Head')[0]<-2&&at('E36',.67,'Head')[0]>5]
])test(id+' distinct pose intent is visible and the loop/gesture endpoint is preserved',()=>{assert.ok(check());assert.deepEqual(sampleMotion(id,0),sampleMotion(id,1));});
