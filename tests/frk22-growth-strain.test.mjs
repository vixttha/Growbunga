import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as T from 'three';
import { decodeFighter, guessJoints } from '../src/characters/import.ts';
import { Fighter } from '../src/game/arena.ts';
globalThis.self = globalThis;
globalThis.createImageBitmap = async () => ({ width: 1024, height: 1024, close() { } });
for (const order of ['cold-first', 'warm-first'])
    test('FRK22 actual skin strain: two side-shuffle lifts and planted returns, leg-growth grid ' + order, async () => {
        const asset = await decodeFighter(Uint8Array.from(readFileSync('assets/fighters/frank.glb')).buffer), c = asset.create(guessJoints(asset.names)), f = new Fighter(0, 0, 0, 0);
        f.facing = 0;
        f.moving = false;
        const meshes = [], v = new T.Vector3();
        c.root.traverse(o => {
            if (!o.isSkinnedMesh)
                return;
            const ix = o.geometry.getAttribute('skinIndex'), wt = o.geometry.getAttribute('skinWeight'), feet = [[], []];
            for (let i = 0; i < ix.count; i++)
                for (let k = 0; k < 2; k++) {
                    const side = k ? 'Right' : 'Left';
                    let weight = 0;
                    for (let j = 0; j < 4; j++)
                        if (o.skeleton.bones[ix.getComponent(i, j)]?.name === side + 'Foot' || o.skeleton.bones[ix.getComponent(i, j)]?.name === side + 'Toe')
                            weight += wt.getComponent(i, j);
                    if (weight > .5)
                        feet[k].push(i);
                }
            const idx = o.geometry.index, edges = new Map();
            for (let n = 0; n < idx.count; n += 3) {
                const tri = [idx.getX(n), idx.getX(n + 1), idx.getX(n + 2)];
                for (let k = 0; k < 3; k++) {
                    let i = tri[k], j = tri[(k + 1) % 3];
                    if (i > j)
                        [i, j] = [j, i];
                    edges.set(i + ',' + j, [i, j]);
                }
            }
            meshes.push({ o, feet, edges: [...edges.values()] });
        });
        function positions(o) {
            const p = new Float64Array(o.geometry.getAttribute('position').count * 3);
            for (let i = 0; i < p.length / 3; i++) {
                o.getVertexPosition(i, v).applyMatrix4(o.matrixWorld);
                v.toArray(p, i * 3);
            }
            return p;
        }
        const edgeLength = (p, i, j) => Math.hypot(p[i * 3] - p[j * 3], p[i * 3 + 1] - p[j * 3 + 1], p[i * 3 + 2] - p[j * 3 + 2]);
        function run(levels, phases) {
            f.levels = levels;
            f.moving = false;
            c.poseMotion(f, { id: 'M01', phase: 0 });
            c.root.updateMatrixWorld(true);
            const refs = meshes.map(({ o, feet, edges }) => { const p = positions(o); return { o, feet, edges: edges.map(([i, j]) => [i, j, edgeLength(p, i, j)]).filter(e => e[2] > 1e-5) }; });
            const rest = [[], []];
            for (const { o, feet } of refs) {
                const p = positions(o);
                for (let k = 0; k < 2; k++)
                    for (const j of feet[k])
                        rest[k].push(p[j * 3]);
            }
            const restRanges = rest.map(a => [Math.min(...a), Math.max(...a)]).sort((a, b) => a[0] - b[0]), restGap = restRanges[1][0] - restRanges[0][1];
            for (const phase of phases) {
                f.moving = false;
                c.poseMotion(f, { id: 'FRK22', phase });
                c.root.updateMatrixWorld(true);
                let max = 0, stretch = 0, rankCount = 0, count = 0;
                const pts = [[], []];
                for (const { o, edges, feet } of refs) {
                    const p = positions(o);
                    for (const [i, j, d] of edges) {
                        const q = edgeLength(p, i, j) / d;
                        max = Math.max(max, q);
                        stretch += q > 2;
                        count++;
                        if (q <= 1.65)
                            rankCount++;
                    }
                    for (let k = 0; k < 2; k++)
                        for (const j of feet[k])
                            pts[k].push([p[j * 3], p[j * 3 + 1], p[j * 3 + 2]]);
                }
                // Exact equivalent of sorted ratios[floor(n*.99)] <= 1.65.
                // This gate is unchanged mathematically; count the qualifying values directly.
                const rank = Math.floor(count * .99) + 1;
                assert.ok(count > 0 && max <= 4 && stretch <= 100 && rankCount >= rank, JSON.stringify({ levels, phase, max, stretch, rankCount, rank, count }));
                const soles = pts.map(a => Math.min(...a.map(v => v[1]))), ranges = pts.map(a => [Math.min(...a.map(v => v[0])), Math.max(...a.map(v => v[0]))]).sort((a, b) => a[0] - b[0]);
                const gap = ranges[1][0] - ranges[0][1], floor = new T.Box3().setFromObject(c.root, true).min.y;
                assert.ok(floor >= -.0091 && Math.min(...soles) <= .012 && gap >= Math.min(.005, restGap) - .001, JSON.stringify({ levels, phase, soles, gap, floor, restGap }));
            }
        }
        try {
            const staticGrid = () => {
                for (const [a, b, h] of [[0, 0, 0], [12, 4, 4], [12, 12, 12]])
                    for (let l = 0; l <= 12; l++)
                        for (let r = 0; r <= 12; r++)
                            run([a, b, l, r, h], [.14,.18,.39,.50,.58,.80,.90]);
                for (const levels of [[0, 0, 0, 0, 0], [12, 0, 0, 0, 0], [0, 12, 0, 0, 0], [12, 12, 0, 0, 0], [0, 0, 12, 0, 0], [0, 0, 0, 12, 0], [0, 0, 0, 0, 12], [12, 4, 8, 12, 4], [0, 0, 12, 12, 0], [6, 12, 3, 8, 12], [12, 12, 12, 12, 12]])
                    run(levels, [0,.08,.14,.18,.26,.39,.50,.58,.70,.80,.90,.94,1]);
            };
            if (order === 'warm-first') {
                for (const levels of [[12, 4, 8, 12, 4], [0, 0, 0, 0, 0], [0, 0, 4, 8, 0]])
                    run(levels, [.14,.18,.39,.50,.58,.80,.90]);
            }
            staticGrid();
            if (order === 'cold-first') {
                for (const levels of [[12, 4, 8, 12, 4], [0, 0, 0, 0, 0], [0, 0, 4, 8, 0]])
                    run(levels, [.14,.18,.39,.50,.58,.80,.90]);
            }
        }
        finally {
            c.dispose();
            asset.dispose();
        }
    });
