import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as T from 'three';
import { decodeFighter, guessJoints } from '../src/characters/import.ts';
import { Arena } from '../src/game/arena.ts';
import { MotionTimeline } from '../src/characters/motion-timeline.ts';
globalThis.self = globalThis;
globalThis.createImageBitmap = async () => ({ width: 1024, height: 1024, close() { } });
const a = await decodeFighter(Uint8Array.from(readFileSync('assets/fighters/frank.glb')).buffer), c = a.create(guessJoints(a.names)), skins = [], v = new T.Vector3();
c.root.traverse(o => { if (!o.isSkinnedMesh)
    return; const ix = o.geometry.getAttribute('skinIndex'), wt = o.geometry.getAttribute('skinWeight'), ids = [[], []]; for (let i = 0; i < ix.count; i++)
    for (let k = 0; k < 2; k++) {
        let w = 0;
        const side = k ? 'Right' : 'Left';
        for (let j = 0; j < 4; j++)
            if ([side + 'Foot', side + 'Toe'].includes(o.skeleton.bones[ix.getComponent(i, j)]?.name))
                w += wt.getComponent(i, j);
        if (w > .5)
            ids[k].push(i);
    } skins.push({ o, ids }); });
function actual(mode, levels, interrupt = false) {
    const g = new Arena(mode, 0), t = new MotionTimeline(), f = g.player;
    f.x = f.z = f.facing = 0;
    f.levels = [...levels];
    for (const e of g.enemies) {
        e.x = e.z = 12;
        e.wait = e.stun = 99999;
    }
    const rows = [];
    for (let i = 0; i < 40; i++) {
        if (interrupt && i === 6)
            g.queueAttack(0, 0);
        g.stepFixed(0, 0, 0, []);
        const combo = g.combos.snapshot(g.combatCt, f.kills);
        t.update(g.visualFighters, 1 / 60, undefined, { wave: g.wave, mode, session: 'live', combatCt: g.combatCt, motionProfile: 'frank', signatureContext: true, presentationAllowed: true, combo });
        const m = t.selection(f);
        const before = JSON.stringify(f);
        c.poseMotion(f, m);
        assert.equal(JSON.stringify(f), before);
        c.root.updateMatrixWorld(true);
        const feet = [Infinity, Infinity];
        for (const { o, ids } of skins)
            for (let k = 0; k < 2; k++)
                for (const j of ids[k])
                    feet[k] = Math.min(feet[k], o.getVertexPosition(j, v).applyMatrix4(o.matrixWorld).y);
        rows.push({ tick: i, id: m.id, phase: m.phase, x: f.x, z: f.z, feet, ground: new T.Box3().setFromObject(c.root, true).min.y });
    }
    return rows;
}
try {
    for (const mode of ['Survival', 'Height Race'])
        for (const levels of [[0, 0, 0, 0, 0], [12, 4, 8, 12, 4], [4, 12, 12, 8, 4]]) {
            test('FRK02 ' + mode + ' visibly transfers support and preserves spawn authority ' + levels, () => {
                const rows = actual(mode, levels), p = rows.filter(x => x.id === 'FRK02');
                assert.equal(p.length, 15);
                assert.ok(rows.every(x => x.x === 0 && x.z === 0));
                assert.equal(rows[15].id, 'FRK01');
                assert.ok(p.every(x => Math.min(...x.feet) <= .035 && x.ground >= -.0091));
                const minimum = levels.some(Boolean) ? .005 : .015, lifts = [0, 1].map(k => Math.max(...p.map(x => x.feet[k])) - p[0].feet[k]);
                assert.ok(lifts.every(x => x >= minimum), JSON.stringify({ mode, levels, lifts, minimum }));
                const peaks = [0, 1].map(k => p.findIndex(x => x.feet[k] === Math.max(...p.map(y => y.feet[k]))));
                assert.ok(Math.abs(peaks[0] - peaks[1]) >= 2, 'steps must alternate');
            });
            test('FRK02 ' + mode + ' accepted attack interrupts unchanged ' + levels, () => { const p = actual(mode, levels, true); assert.equal(p.filter(x => x.id === 'FRK02').length, 6); assert.equal(p[6].id, 'A01'); assert.ok(p.every(x => x.x === 0 && x.z === 0)); });
        }
    for (const levels of [[0, 0, 0, 0, 0], [12, 4, 8, 12, 4], [4, 12, 12, 8, 4]])
        test('FRK13 boss spawn is not FRK02 ' + levels, () => { const p = actual('Boss Fight', levels); assert.equal(p.filter(x => x.id === 'FRK02').length, 0); assert.equal(p.filter(x => x.id === 'FRK13').length, 39); assert.ok(p.every(x => x.x === 0 && x.z === 0)); });
}
finally {
    test.after(() => { c.dispose(); a.dispose(); });
}
