import test from 'node:test';
import assert from 'node:assert/strict';
import { motionRoles, motionSources, motionRevisions, motionSourceForRole } from '../src/characters/motion-foundation.ts';
test('E15 explicit active source preserves original archive and earlier E11 revision, other roles unchanged', () => {
    assert.deepEqual(Object.keys(motionRevisions).filter(id => motionRevisions[id].version === '0.0.2.20' || motionRevisions[id].version === '0.0.2.21'), ['E11', 'E15']);
    const r = motionRevisions.E15, base = motionSources.emote_toe_tap;
    assert.equal(r.version, '0.0.2.21');
    assert.equal(r.originalSource, 'emote_toe_tap');
    assert.equal(motionRoles.E15.source, r.originalSource);
    assert.ok(Object.isFrozen(r) && Object.isFrozen(r.keys) && Object.isFrozen(base));
    assert.deepEqual(base[1], [.2, { RightFoot: [-15, 0, 0], RightLowerLeg: [5, 0, 0], Head: [3, 0, 0], LeftForearm: [-15, 0, 0] }]);
    assert.deepEqual(base[2], [.32, { RightFoot: [4, 0, 0], Head: [0, -3, 0] }]);
    assert.deepEqual(base[5], [.72, { RightFoot: [-13, 0, 0], RightLowerLeg: [5, 0, 0], Head: [0, 5, 0] }]);
    assert.equal(base.length, r.keys.length);
    for (let i = 0; i < base.length; i++) {
        assert.equal(r.keys[i][0], base[i][0]);
        assert.deepEqual(r.keys[i][1], Object.fromEntries(Object.entries(base[i][1]).filter(([joint]) => !/^Right(?:UpperLeg|LowerLeg|Foot|Toe)$/.test(joint))));
    }
    assert.equal(motionSourceForRole('E15'), r.keys);
    assert.equal(motionRevisions.E11.version, '0.0.2.20');
    assert.equal(motionSourceForRole('E11'), motionRevisions.E11.keys);
    for (const [id, role] of Object.entries(motionRoles))
        if (!['E11', 'E15', 'E23', 'E27', 'E32', 'FRK22', 'FRK27'].includes(id))
            assert.equal(motionSourceForRole(id), motionSources[role.source], id);
});
