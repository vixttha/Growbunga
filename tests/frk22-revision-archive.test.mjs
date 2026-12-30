import test from 'node:test';
import assert from 'node:assert/strict';
import {motionRoles,motionSources,motionRevisions,motionSourceForRole} from '../src/characters/motion-foundation.ts';
test('FRK22 isolated shuffle preserves the original signature archive and five prior revisions',()=>{
 assert.deepEqual(Object.keys(motionRevisions).filter(id=>['0.0.2.20','0.0.2.21','0.0.2.22','0.0.2.23','0.0.2.24','0.0.2.25'].includes(motionRevisions[id].version)),['E11','E15','E23','E27','E32','FRK22']);
 const r=motionRevisions.FRK22,base=motionSources.frank_bun_side_shuffle;
 assert.equal(r.version,'0.0.2.25');assert.equal(r.originalSource,'frank_bun_side_shuffle');assert.equal(motionRoles.FRK22.source,r.originalSource);
 assert.ok(Object.isFrozen(r)&&Object.isFrozen(r.keys)&&Object.isFrozen(base));
 assert.deepEqual(base[1],[.18,{Chest:[0,0,6],LeftUpperLeg:[-8,0,5],LeftLowerLeg:[11,0,0],RightUpperArm:[-18,0,-18],RightForearm:[-32,0,0]}]);
 assert.deepEqual(base[3],[.58,{Chest:[0,0,-6],RightUpperLeg:[-8,0,-5],RightLowerLeg:[11,0,0],LeftUpperArm:[-18,0,18],LeftForearm:[-32,0,0]}]);
 assert.equal(base.length,r.keys.length);
 for(let i=0;i<base.length;i++){assert.equal(r.keys[i][0],base[i][0]);assert.deepEqual(r.keys[i][1],Object.fromEntries(Object.entries(base[i][1]).filter(([joint])=>!/^(?:Left|Right)(?:UpperLeg|LowerLeg|Foot|Toe)$/.test(joint))))}
 for(const [id,v] of [['E11','0.0.2.20'],['E15','0.0.2.21'],['E23','0.0.2.22'],['E27','0.0.2.23'],['E32','0.0.2.24'],['FRK22','0.0.2.25']]){assert.equal(motionRevisions[id].version,v);assert.equal(motionSourceForRole(id),motionRevisions[id].keys)}
 for(const [id,role] of Object.entries(motionRoles))if(!['E11','E15','E23','E27','E32','FRK22','FRK27'].includes(id))assert.equal(motionSourceForRole(id),motionSources[role.source],id);
});
