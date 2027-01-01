import test from 'node:test';
import assert from 'node:assert/strict';
import {motionRoles,motionSources,motionRevisions,motionSourceForRole} from '../src/characters/motion-foundation.ts';
import {assertRevisionArchive} from './revision-archive-guard.mjs';

test('exact approved archive and role revisions pass',()=>assertRevisionArchive());
test('rejects an unapproved revision even if its source is otherwise valid',()=>{
    const extra={...motionRevisions,M01:{version:'0.0.2.47',originalSource:motionRoles.M01.source,keys:motionSourceForRole('M01')}};
    assert.throws(()=>assertRevisionArchive(motionRoles,motionSources,extra),/exact approved revision IDs/);
});
test('rejects a missing approved revision',()=>{
    const missing={...motionRevisions};
    delete missing.S03;
    assert.throws(()=>assertRevisionArchive(motionRoles,motionSources,missing),/exact approved revision IDs/);
});
test('rejects mutation of previously approved key payload',()=>{
    const changed=structuredClone(motionRevisions);
    changed.E11.keys[3][1].LeftFoot[0]+=1;
    assert.throws(()=>assertRevisionArchive(motionRoles,motionSources,changed,id=>changed[id]?.keys??motionSourceForRole(id)),/E11 exact approved keys/);
});
test('rejects mutated original source and registry, including unrelated roles',()=>{
    const changed=structuredClone(motionSources);
    changed[motionRoles.S03.source][1][0]+=.001;
    assert.throws(()=>assertRevisionArchive(motionRoles,changed),/immutable source archive/);
    const roles=structuredClone(motionRoles);
    roles.M01.source=motionRoles.S03.source;
    assert.throws(()=>assertRevisionArchive(roles),/immutable role registry/);
});
test('rejects an active source that resolves to wrong keys despite valid receipt',()=>{
    assert.throws(()=>assertRevisionArchive(motionRoles,motionSources,motionRevisions,id=>id==='S03'?motionSources[motionRoles.S03.source]:motionSourceForRole(id)),/S03 active source identity/);
});
