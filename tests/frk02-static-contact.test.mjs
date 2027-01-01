import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as T from 'three';
import { decodeFighter, guessJoints } from '../src/characters/import.ts';
import { Fighter } from '../src/game/arena.ts';
globalThis.self = globalThis;
globalThis.createImageBitmap = async () => ({ width: 1024, height: 1024, close() { } });
test('FRK02 real weighted soles alternate visible clearance with one supported foot across growth', async () => {
    const a = await decodeFighter(Uint8Array.from(readFileSync('assets/fighters/frank.glb')).buffer), c = a.create(guessJoints(a.names)), f = new Fighter(0, 0, 0, 0), meshes = [], tmp = new T.Vector3();
    c.root.traverse(o => { if (!o.isSkinnedMesh)
        return; const ix = o.geometry.getAttribute('skinIndex'), wt = o.geometry.getAttribute('skinWeight'), feet = [[], []]; for (let i = 0; i < ix.count; i++)
        for (let k = 0; k < 2; k++) {
            let w = 0;
            const side = k ? 'Right' : 'Left';
            for (let j = 0; j < 4; j++)
                if ([side + 'Foot', side + 'Toe'].includes(o.skeleton.bones[ix.getComponent(i, j)]?.name))
                    w += wt.getComponent(i, j);
            if (w > .5)
                feet[k].push(i);
        } meshes.push({ o, feet }); });
    function snap(id, phase) {
        c.poseMotion(f, { id, phase });
        c.root.updateMatrixWorld(true);
        const soles = [Infinity, Infinity], ranges = [[Infinity, -Infinity], [Infinity, -Infinity]];
        for (const { o, feet } of meshes)
            for (let k = 0; k < 2; k++)
                for (const j of feet[k]) {
                    const p = o.getVertexPosition(j, tmp).applyMatrix4(o.matrixWorld);
                    soles[k] = Math.min(soles[k], p.y);
                    ranges[k][0] = Math.min(ranges[k][0], p.x);
                    ranges[k][1] = Math.max(ranges[k][1], p.x);
                }
        ranges.sort((x, y) => x[0] - y[0]);
        return { soles, gap: ranges[1][0] - ranges[0][1], ground: new T.Box3().setFromObject(c.root, true).min.y };
    }
    try {
        for (const levels of [[0, 0, 0, 0, 0], [0, 0, 1, 0, 0], [0, 0, 0, 1, 0], [0, 0, 4, 8, 0], [12, 4, 8, 12, 4], [4, 12, 12, 8, 4], [12, 12, 12, 12, 12]]) {
            f.levels = levels;
            f.moving = false;
            f.facing = 0;
            const rest = snap('M01', 0), rows = [];
            for (let i = 0; i <= 16; i++) {
                const phase = i / 16, p = snap('FRK02', phase);
                rows.push(p);
                assert.ok(Math.min(...p.soles) <= .03 && p.ground >= -.0091 && p.gap >= Math.min(.005, rest.gap) - .001, JSON.stringify({ levels, phase, p, rest }));
            }
            const minimum = levels.some(Boolean) ? .005 : .015;
            for (let k = 0; k < 2; k++) {
                const maximum = Math.max(...rows.map(r => r.soles[k] - rest.soles[k]));
                assert.ok(maximum >= minimum, JSON.stringify({ levels, shoe: k, maximum, minimum }));
                assert.ok(Math.abs(rows[0].soles[k] - rest.soles[k]) <= .01 && Math.abs(rows.at(-1).soles[k] - rest.soles[k]) <= .01, 'turn endpoints must settle to the original shoe floor');
            }
            const peaks = [0, 1].map(k => rows.findIndex((r, i) => r.soles[k] === Math.max(...rows.map(q => q.soles[k]))));
            assert.ok(Math.abs(peaks[0] - peaks[1]) >= 2, 'shoe lifts must alternate, not hop together');
        }
    }
    finally {
        c.dispose();
        a.dispose();
    }
});
