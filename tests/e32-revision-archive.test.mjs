import test from 'node:test';
import assert from 'node:assert/strict';
import {motionRoles,motionSources,motionRevisions,motionSourceForRole} from '../src/characters/motion-foundation.ts';
test('E32 active parade preserves the frozen archive and prior four role revisions',()=>{
 assert.deepEqual(Object.keys(motionRevisions).filter(id=>['0.0.2.20','0.0.2.21','0.0.2.22','0.0.2.23','0.0.2.24'].includes(motionRevisions[id].version)),['E11','E15','E23','E27','E32']);
 const r=motionRevisions.E32,base=motionSources.emote_parade_turn;
 assert.equal(r.version,'0.0.2.24');assert.equal(r.originalSource,'emote_parade_turn');assert.equal(motionRoles.E32.source,r.originalSource);
 assert.ok(Object.isFrozen(r)&&Object.isFrozen(r.keys)&&Object.isFrozen(base));
 assert.deepEqual(base[1],[.2,{LeftUpperLeg:[-13,0,4],LeftLowerLeg:[22,0,0],RightUpperArm:[-22,0,-10],Chest:[0,-9,0]}]);
 assert.deepEqual(base[2],[.42,{RightUpperLeg:[-16,0,-4],RightLowerLeg:[24,0,0],LeftUpperArm:[-22,0,10],Chest:[0,12,0],Head:[0,11,0]}]);
 assert.equal(base.length,r.keys.length);
 for(let i=0;i<base.length;i++){assert.equal(r.keys[i][0],base[i][0]);assert.deepEqual(r.keys[i][1],Object.fromEntries(Object.entries(base[i][1]).filter(([joint])=>!/^(?:Left|Right)(?:UpperLeg|LowerLeg|Foot|Toe)$/.test(joint))))}
 assert.equal(motionSourceForRole('E32'),r.keys);
 for(const [id,v] of [['E11','0.0.2.20'],['E15','0.0.2.21'],['E23','0.0.2.22'],['E27','0.0.2.23']]){assert.equal(motionRevisions[id].version,v);assert.equal(motionSourceForRole(id),motionRevisions[id].keys)}
 for(const [id,role] of Object.entries(motionRoles))if(!['E11','E15','E23','E27','E32','FRK22','FRK27'].includes(id))assert.equal(motionSourceForRole(id),motionSources[role.source],id);
});
