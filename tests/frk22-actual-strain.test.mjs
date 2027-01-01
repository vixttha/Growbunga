import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as T from 'three';
import { decodeFighter, guessJoints } from '../src/characters/import.ts';
import { Arena, Fighter } from '../src/game/arena.ts';
import { MotionTimeline } from '../src/characters/motion-timeline.ts';
globalThis.self = globalThis;
globalThis.createImageBitmap = async () => ({ width: 1024, height: 1024, close() { } });
test('FRK22 actual weighted skin strain through two side-shuffle steps and five timed accepted-attack interruptions', async () => {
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
    try {
        // Compare each actual emote against the same grown standing pose.
        // Preserve even the strict prior edge maxima and percentile rule.
        for (const levels of [[0, 0, 0, 0, 0], [0, 0, 1, 0, 0], [0, 0, 0, 1, 0], [0, 0, 2, 0, 0], [0, 0, 0, 2, 0], [0, 0, 3, 0, 0], [0, 0, 0, 3, 0], [0, 0, 4, 0, 0], [0, 0, 0, 4, 0], [0, 0, 2, 4, 0], [0, 0, 4, 2, 0], [0, 0, 4, 4, 0], [0, 0, 0, 6, 0], [0, 0, 6, 0, 0], [0, 0, 4, 8, 0], [0, 0, 8, 4, 0], [0, 0, 0, 12, 0], [0, 0, 12, 0, 0], [12, 4, 8, 12, 4], [4, 12, 12, 8, 4], [6, 12, 3, 8, 12], [12, 12, 12, 12, 12]]) {
            f.levels = levels;
            f.moving = false;
            c.poseMotion(f, { id: 'M01', phase: 0 });
            c.root.updateMatrixWorld(true);
            const refs = meshes.map(({ o, edges }) => { const p = positions(o); return { o, edges: edges.map(([i, j]) => [i, j, edgeLength(p, i, j)]).filter(e => e[2] > 1e-5) }; });
            function strain(limit) {
                let max = 0, stretch = 0, count = 0, rankCount = 0;
                const ratios = [];
                for (const { o, edges } of refs) {
                    const p = positions(o);
                    for (const [i, j, d] of edges) {
                        const q = edgeLength(p, i, j) / d;
                        max = Math.max(max, q);
                        stretch += q > 2;
                        count++;
                        if (limit === undefined)
                            ratios.push(q);
                        else if (q <= limit)
                            rankCount++;
                    }
                }
                if (limit === undefined) {
                    ratios.sort((a, b) => a - b);
                    return { max, stretch, p99: ratios[Math.floor(count * .99)] };
                }
                return { max, stretch, count, rankCount, rank: Math.floor(count * .99) + 1 };
            }
            for (const ticks of [18,23,49,73,101,126]) {
                const a = new Arena('Survival', 0), t = new MotionTimeline(), actor = a.player;
                actor.x = actor.z = 0;
                actor.facing = 0;
                actor.levels = [...levels];
                const enemy = new Fighter(100, 0, -12, -12, 100000);
                enemy.stun = enemy.wait = 9999;
                a.enemies = [enemy];
                const ctx = () => ({ wave: a.wave, mode: 'Survival', session: 'practice', playerReady: true, emoteAllowed: true, combatCt: a.combatCt, motionProfile: 'frank', signatureContext: true, combo: a.combos.snapshot(a.combatCt, actor.kills) });
                const step = (yaw) => { a.stepFixed(0, 0, yaw, []); t.update(a.visualFighters, 1 / 60, undefined, ctx()); return t.selection(actor); };
                for (let i = 0; i < 60; i++)
                    step(0);
                assert.ok(t.requestEmote(actor, 'FRK22', ctx()));
                let s;
                c.poseMotion(actor, { id: 'M01', phase: 0 });
                c.root.updateMatrixWorld(true);
                const prior = strain();
                let count = 0;
                for (let i = 0; i <= 126; i++) {
                    if (i === ticks && ticks !== 126)
                        a.queueAttack(0, 0);
                    s = step(0);
                    if (s.id !== 'FRK22')
                        break;
                    count++;
                    if (![0,10,18,23,33,49,63,73,88,101,113,125,ticks-1].includes(i))
                        continue;
                    c.poseMotion(actor, s);
                    c.root.updateMatrixWorld(true);
                    const limit = Math.max(1.65, prior.p99) + .01;
                    const q = strain(limit);
                    assert.ok(q.count > 0 && q.max <= Math.max(4, prior.max) + .04 && q.stretch <= Math.max(100, prior.stretch) + 2 && q.rankCount >= q.rank, JSON.stringify({ levels, ticks, i, prior, q, limit }));
                }
                assert.equal(count, ticks, 'FRK22 must preserve exact presentation duration and accepted-attack interruption');
                assert.equal(s.id, ticks === 126 ? 'FRK01' : 'A01');
            }
        }
    }
    finally {
        c.dispose();
        asset.dispose();
    }
});
