import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as T from 'three';
import { decodeFighter, guessJoints } from '../src/characters/import.ts';
import { Fighter } from '../src/game/arena.ts';
globalThis.self = globalThis;
globalThis.createImageBitmap = async () => ({ width: 1024, height: 1024, close() { } });
const profiles = [[0, 0, 0, 0, 0], [0, 0, 2, 0, 0], [0, 0, 0, 2, 0], [0, 0, 4, 8, 0], [0, 0, 8, 4, 0], [12, 4, 8, 12, 4], [4, 12, 12, 8, 4], [12, 12, 12, 12, 12]];
async function witness() {
    const asset = await decodeFighter(Uint8Array.from(readFileSync('assets/fighters/frank.glb')).buffer), c = asset.create(guessJoints(asset.names)), f = new Fighter(0, 0, 0, 0), v = new T.Vector3();
    f.facing = 0;
    c.poseMotion(f, { id: 'M01', phase: 0 });
    c.root.updateMatrixWorld(true);
    const lists = [[], []];
    c.root.traverse(o => {
        if (!o.isSkinnedMesh)
            return;
        const ix = o.geometry.getAttribute('skinIndex'), wt = o.geometry.getAttribute('skinWeight');
        for (let i = 0; i < ix.count; i++)
            for (let k = 0; k < 2; k++) {
                let w = 0;
                const side = k ? 'Right' : 'Left';
                for (let j = 0; j < 4; j++)
                    if ([side + 'Foot', side + 'Toe'].includes(o.skeleton.bones[ix.getComponent(i, j)]?.name))
                        w += wt.getComponent(i, j);
                if (w > .5)
                    lists[k].push({ o, i, p: o.getVertexPosition(i, v).applyMatrix4(o.matrixWorld).clone() });
            }
    });
    const groups = lists.map(a => { const y = Math.min(...a.map(x => x.p.y)), low = a.filter(x => x.p.y <= y + .025), lo = Math.min(...low.map(x => x.p.z)), hi = Math.max(...low.map(x => x.p.z)); assert.ok(hi - lo > .08); return [low.filter(x => x.p.z < lo + (hi - lo) * .25), low.filter(x => x.p.z > hi - (hi - lo) * .25)]; });
    for (const g of groups)
        for (const a of g)
            assert.ok(a.length >= 20, 'missing actual outsole witness');
    const centers = () => groups.map(g => g.map(a => a.reduce((sum, x) => sum.add(x.o.getVertexPosition(x.i, v).applyMatrix4(x.o.matrixWorld)), new T.Vector3()).multiplyScalar(1 / a.length)));
    const pitch = () => centers().map(([heel, toe]) => { const d = toe.clone().sub(heel); return 180 / Math.PI * Math.atan2(d.y, Math.hypot(d.x, d.z)); });
    const sole = () => lists.map(a => Math.min(...a.map(x => x.o.getVertexPosition(x.i, v).applyMatrix4(oMatrix(x)).y)));
    function oMatrix(x) { return x.o.matrixWorld; }
    const pose = (actor, selection) => { const before = JSON.stringify(actor); c.poseMotion(actor, selection); c.root.updateMatrixWorld(true); assert.equal(JSON.stringify(actor), before, 'presentation mutates authority'); };
    const row = (phase, base) => ({ phase, pitch: pitch().map((x, k) => x - base[k]), sole: sole(), centers: centers().map(g => g.map(v => v.toArray())) });
    return { f, pose, pitch, row, dispose() { c.dispose(); asset.dispose(); } };
}
function checkContact(rows) {
    for (const r of rows) {
        assert.ok(r.pitch.every(Number.isFinite), 'nonfinite outsole pitch');
        assert.ok(Math.min(...r.sole) >= -.0091, JSON.stringify({ phase: r.phase, sole: r.sole }));
        assert.ok(Math.min(...r.sole) <= .012, JSON.stringify({ phase: r.phase, support: r.sole }));
        assert.ok(r.pitch.every(x => Math.abs(x) <= 24), JSON.stringify({ phase: r.phase, pitch: r.pitch }));
    }
}
function checkTaps(rows, levels, rest) {
    const min = levels[3] === 0 ? .018 : .010;
    const windows = [[.50, .63]];
    for (const [lo, hi] of windows) {
        const r = rows.filter(x => x.phase >= lo && x.phase <= hi);
        assert.ok(r.length > 0);
        const peak = r.reduce((a, b) => a.centers[1][1][1] > b.centers[1][1][1] ? a : b);
        const toe = peak.centers[1][1][1] - rest[1][1][1], heel = new T.Vector3(...peak.centers[1][0]), ref = new T.Vector3(...rest[1][0]);
        assert.ok(toe >= min && Math.abs(heel.y - ref.y) <= .005 && Math.hypot(heel.x - ref.x, heel.z - ref.z) <= .012, JSON.stringify({ levels, phase: peak.phase, toe, heelY: heel.y - ref.y, heelXZ: Math.hypot(heel.x - ref.x, heel.z - ref.z), min }));
    }
    for (const p of [.10, .84]) {
        const r = rows.reduce((a, b) => Math.abs(a.phase - p) < Math.abs(b.phase - p) ? a : b);
        const toe = r.centers[1][1][1] - rest[1][1][1], heel = r.centers[1][0][1] - rest[1][0][1];
        assert.ok(Math.abs(toe) <= .008 && Math.abs(heel) <= .006, JSON.stringify({ levels, phase: r.phase, toe, heel }));
    }
    for (const r of rows)
        for (let j = 0; j < 2; j++) {
            const q = new T.Vector3(...r.centers[0][j]), p = new T.Vector3(...rest[0][j]);
            assert.ok(q.distanceTo(p) <= .012, JSON.stringify({ levels, phase: r.phase, leftDrift: q.distanceTo(p) }));
        }
}
for (const levels of profiles)
    test('FRK09 single heel-anchored toe inspection ' + levels.join(','), async () => { const w = await witness(); try {
        w.f.levels = [...levels];
        w.f.moving = false;
        w.pose(w.f, { id: 'M01', phase: 0 });
        const base = w.pitch(), rest = w.row(0, base).centers, rows = [];
        for (let i = 0; i <= 100; i++) {
            const phase = i / 100;
            w.pose(w.f, { id: 'FRK09', phase });
            rows.push(w.row(phase, base));
        }
        checkContact(rows);
        checkTaps(rows, levels, rest);
    }
    finally {
        w.dispose();
    } });
