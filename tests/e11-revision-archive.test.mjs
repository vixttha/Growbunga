import test from 'node:test';
import assert from 'node:assert/strict';
import { motionRoles, motionSources, motionRevisions, motionSourceForRole } from '../src/characters/motion-foundation.ts';
test('E11 active revision preserves the immutable original authored registry and all other role source identities', () => {
    assert.deepEqual(Object.keys(motionRevisions).filter(id => motionRevisions[id].version === '0.0.2.20'), ['E11']);
    const r = motionRevisions.E11, base = motionSources.emote_shuffle;
    assert.equal(r.version, '0.0.2.20');
    assert.equal(r.originalSource, 'emote_shuffle');
    assert.equal(motionRoles.E11.source, r.originalSource);
    assert.ok(Object.isFrozen(r) && Object.isFrozen(r.keys) && Object.isFrozen(base));
    assert.equal(base.length, r.keys.length);
    assert.equal(motionSourceForRole('E11'), r.keys);
    assert.deepEqual(base[3], [.53, { LeftUpperLeg: [-10, 0, 4], LeftLowerLeg: [14, 0, 0], LeftFoot: [-6, 0, 0], Chest: [0, 4, 0] }]);
    assert.deepEqual(base[4], [.72, { RightUpperLeg: [-8, 0, -4], RightLowerLeg: [12, 0, 0], RightFoot: [-6, 0, 0], Chest: [0, -4, 0] }]);
    for (let i = 0; i < base.length; i++) {
        assert.equal(base[i][0], r.keys[i][0]);
        if (i !== 3 && i !== 4) {
            assert.deepEqual(r.keys[i], base[i]);
            continue;
        }
        const target = i === 3 ? 'Left' : 'Right';
        const permitted = new Set([target + 'UpperLeg', target + 'LowerLeg', target + 'Foot']);
        for (const k of Object.keys(base[i][1]))
            if (!permitted.has(k))
                assert.deepEqual(r.keys[i][1][k], base[i][1][k]);
        assert.deepEqual(Object.keys(r.keys[i][1]), Object.keys(base[i][1]));
    }
    assert.equal(r.keys[3][1].LeftFoot[0], 8);
    assert.equal(r.keys[4][1].RightFoot[0], 8);
    for (const [id, role] of Object.entries(motionRoles))
        if (id !== 'E11' && id !== 'E15' && id !== 'E23' && id !== 'E27' && id !== 'E32' && id !== 'FRK22' && id !== 'FRK27')
            assert.equal(motionSourceForRole(id), motionSources[role.source], id);
    assert.throws(() => motionSourceForRole('constructor'), /Invalid/);
});
