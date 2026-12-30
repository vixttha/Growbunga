import test from 'node:test';
import assert from 'node:assert/strict';
import {motionRoles,motionSources,motionRevisions,motionSourceForRole} from '../src/characters/motion-foundation.ts';
test('FRK27 festival footwork preserves all archived sources and other revisions',()=>{
 assert.deepEqual(Object.keys(motionRevisions).filter(id=>['0.0.2.20','0.0.2.21','0.0.2.22','0.0.2.23','0.0.2.24','0.0.2.25','0.0.2.26'].includes(motionRevisions[id].version)),['E11','E15','E23','E27','E32','FRK22','FRK27']);
 const r=motionRevisions.FRK27,base=motionSources.frank_festival_footwork;
 assert.equal(r.version,'0.0.2.26');assert.equal(r.originalSource,'frank_festival_footwork');assert.equal(motionRoles.FRK27.source,r.originalSource);
 assert.ok(Object.isFrozen(r)&&Object.isFrozen(r.keys)&&Object.isFrozen(base));
 assert.deepEqual(base[1],[.15,{LeftUpperLeg:[-12,0,2],LeftLowerLeg:[19,0,0],RightUpperArm:[-24,0,-16],RightForearm:[-37,0,0],Chest:[-3,5,0]}]);
 assert.deepEqual(base[3],[.5,{RightUpperLeg:[-12,0,-2],RightLowerLeg:[19,0,0],LeftUpperArm:[-24,0,16],LeftForearm:[-37,0,0],Chest:[-3,-5,0]}]);
 assert.equal(base.length,r.keys.length);
 for(let i=0;i<base.length;i++){assert.equal(r.keys[i][0],base[i][0]);assert.deepEqual(r.keys[i][1],Object.fromEntries(Object.entries(base[i][1]).filter(([joint])=>!/^(?:Left|Right)(?:UpperLeg|LowerLeg|Foot|Toe)$/.test(joint))))}
 for(const [id,v] of [['E11','0.0.2.20'],['E15','0.0.2.21'],['E23','0.0.2.22'],['E27','0.0.2.23'],['E32','0.0.2.24'],['FRK22','0.0.2.25'],['FRK27','0.0.2.26']]){assert.equal(motionRevisions[id].version,v);assert.equal(motionSourceForRole(id),motionRevisions[id].keys)}
 for(const [id,role] of Object.entries(motionRoles))if(!Object.hasOwn(motionRevisions,id))assert.equal(motionSourceForRole(id),motionSources[role.source],id);
});
