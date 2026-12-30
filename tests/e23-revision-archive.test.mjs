import test from 'node:test';
import assert from 'node:assert/strict';
import { motionRoles, motionSources, motionRevisions, motionSourceForRole } from '../src/characters/motion-foundation.ts';
test('E23 active choreography leaves all frozen sources and prior E11/E15 overlays intact',()=>{
 assert.deepEqual(Object.keys(motionRevisions).filter(id=>['0.0.2.20','0.0.2.21','0.0.2.22'].includes(motionRevisions[id].version)),['E11','E15','E23']);
 const r=motionRevisions.E23,base=motionSources.emote_march;
 assert.equal(r.version,'0.0.2.22');assert.equal(r.originalSource,'emote_march');assert.equal(motionRoles.E23.source,r.originalSource);
 assert.ok(Object.isFrozen(r)&&Object.isFrozen(r.keys)&&Object.isFrozen(base));
 assert.deepEqual(base[1],[.19,{LeftUpperLeg:[-20,0,0],LeftLowerLeg:[25,0,0],RightUpperArm:[-21,0,-5],RightForearm:[-20,0,0]}]);
 assert.deepEqual(base[2],[.37,{RightUpperLeg:[-20,0,0],RightLowerLeg:[25,0,0],LeftUpperArm:[-21,0,5],LeftForearm:[-20,0,0]}]);
 assert.deepEqual(base[3][0],.55);assert.deepEqual(base[4][0],.73);assert.equal(r.keys.length,base.length);
 for(let i=0;i<base.length;i++){assert.equal(r.keys[i][0],base[i][0]);assert.deepEqual(r.keys[i][1],Object.fromEntries(Object.entries(base[i][1]).filter(([joint])=>!/^(?:Left|Right)(?:UpperLeg|LowerLeg|Foot|Toe)$/.test(joint))))}
 assert.equal(motionSourceForRole('E23'),r.keys);
 for(const [id,v] of [['E11','0.0.2.20'],['E15','0.0.2.21']]){assert.equal(motionRevisions[id].version,v);assert.equal(motionSourceForRole(id),motionRevisions[id].keys)}
 for(const [id,role] of Object.entries(motionRoles))if(!['E11','E15','E23','E27','E32','FRK22','FRK27'].includes(id))assert.equal(motionSourceForRole(id),motionSources[role.source],id);
});
