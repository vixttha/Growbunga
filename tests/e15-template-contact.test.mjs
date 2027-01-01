import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as T from 'three';
import { decodeFighter, guessJoints } from '../src/characters/import.ts';
import { createCanonicalPose } from '../src/characters/canonical-pose.ts';
import { createMotionRetarget } from '../src/characters/motion-retarget.ts';
import { composeMotion } from '../src/characters/motion-expansion.ts';
import { Fighter } from '../src/game/arena.ts';
globalThis.self = globalThis;
globalThis.createImageBitmap = async () => ({ width: 1024, height: 1024, close() { } });
const profiles = [[0, 0, 0, 0, 0], [0, 0, 0, 12, 0], [0, 0, 12, 0, 0], [0, 0, 12, 12, 0], [12, 4, 8, 12, 4], [12, 12, 12, 12, 12]];
for (const name of Array.from({ length: 6 }, (_, i) => 'GB-T0' + (i + 1)))
    test('E15 reusable template actual anchored heel and three toe taps ' + name, async () => {
        const a = await decodeFighter(Uint8Array.from(readFileSync('authoring/template/presets/skin/' + name + '/Skin.glb')).buffer), c = a.create(guessJoints(a.names)), f = new Fighter(0, 0, 0, 0);
        f.facing = 0;
        const joints = [];
        c.root.traverse(o => {
            if (o.isBone)
                joints.push(o);
        });
        c.pose(f, 0);
        c.root.updateMatrixWorld(true);
        const rig = c.root.children[0], model = rig.children[0], roots = ['LeftUpperArm', 'RightUpperArm', 'LeftUpperLeg', 'RightUpperLeg', 'Neck'].map(n => joints.find(b => b.name === n)), canonical = createCanonicalPose(c.root, rig, model, roots, joints, rig.scale.x), retarget = createMotionRetarget(joints), v = new T.Vector3();
        const feet = [[], []];
        c.root.traverse(o => {
            if (!o.isSkinnedMesh)
                return;
            const ix = o.geometry.getAttribute('skinIndex'), wt = o.geometry.getAttribute('skinWeight');
            for (let i = 0; i < ix.count; i++)
                for (let k = 0; k < 2; k++) {
                    const side = k ? 'Right' : 'Left';
                    let w = 0;
                    for (let j = 0; j < 4; j++)
                        if ([side + 'Foot', side + 'Toe'].includes(o.skeleton.bones[ix.getComponent(i, j)]?.name))
                            w += wt.getComponent(i, j);
                    if (w > .5)
                        feet[k].push({ o, i, p: o.getVertexPosition(i, v).applyMatrix4(o.matrixWorld).clone() });
                }
        });
        const groups = feet.map(a => { const y = Math.min(...a.map(x => x.p.y)), low = a.filter(x => x.p.y <= y + .025), lo = Math.min(...low.map(x => x.p.z)), hi = Math.max(...low.map(x => x.p.z)); assert.ok(hi - lo > .015, `${name} missing outsole length`); return [low.filter(x => x.p.z < lo + (hi - lo) * .3), low.filter(x => x.p.z > hi - (hi - lo) * .3)]; });
        for (const g of groups)
            for (const a of g)
                assert.ok(a.length >= 2, `${name} incomplete outsole vertices`);
        const centers = () => groups.map(g => g.map(a => a.reduce((sum, x) => sum.add(x.o.getVertexPosition(x.i, v).applyMatrix4(x.o.matrixWorld)), new T.Vector3()).multiplyScalar(1 / a.length)));
        const pitch = () => centers().map(([heel, toe]) => { const d = toe.clone().sub(heel); return 180 / Math.PI * Math.atan2(d.y, Math.hypot(d.x, d.z)); });
        const sole = () => feet.map(a => Math.min(...a.map(x => x.o.getVertexPosition(x.i, v).applyMatrix4(x.o.matrixWorld).y)));
        function apply(p) {
            retarget.apply(composeMotion({ id: 'E15', phase: p }), 1);
            if (canonical.minimumGroundY() < -.009) {
                let lo = 0, hi = 1;
                for (let i = 0; i < 7; i++) {
                    const m = (lo + hi) / 2;
                    retarget.apply(composeMotion({ id: 'E15', phase: p }), m);
                    if (canonical.minimumGroundY() >= -.009)
                        lo = m;
                    else
                        hi = m;
                }
                retarget.apply(composeMotion({ id: 'E15', phase: p }), lo);
            }
        }
        try {
            for (const levels of profiles) {
                retarget.restore();
                canonical.prepare(levels);
                c.root.updateMatrixWorld(true);
                const base = pitch(), rest = centers(), rows = [];
                for (let i = 0; i <= 32; i++) {
                    const phase = i / 32;
                    retarget.restore();
                    canonical.prepare(levels);
                    retarget.captureBase();
                    apply(phase);
                    canonical.toeTap(phase, 1, levels);
                    c.root.updateMatrixWorld(true);
                    const pc = pitch().map((x, k) => x - base[k]), soles = sole(), floor = canonical.minimumGroundY();
                    assert.ok(floor >= -.0091 && Math.min(...soles) <= .035 && pc.every(x => Number.isFinite(x) && Math.abs(x) < 30), JSON.stringify({ name, levels, phase, pc, soles, floor }));
                    rows.push({ phase, pc, ends: centers().map((g, k) => g.map((p, j) => p.clone().sub(rest[k][j]).toArray())) });
                }
                const peaks = [[.13, .27], [.39, .53], [.65, .79]].map(([lo, hi]) => rows.filter(x => x.phase >= lo && x.phase <= hi).reduce((a, b) => a.ends[1][1][1] > b.ends[1][1][1] ? a : b));
                const grown = levels[3] > 0, minToe = grown ? .025 : .015, maxHeel = grown ? .008 : .005;
                for (const p of peaks) {
                    const [heel, toe] = p.ends[1];
                    assert.ok(toe[1] >= minToe && Math.abs(heel[1]) <= maxHeel && Math.hypot(heel[0], heel[2]) <= .015, JSON.stringify({ name, levels, phase: p.phase, toe: toe[1], heel: heel[1], heelXZ: Math.hypot(heel[0], heel[2]), minToe, maxHeel }));
                }
                for (const p of rows) {
                    for (const delta of p.ends[0])
                        assert.ok(Math.hypot(...delta) <= .015, JSON.stringify({ name, levels, phase: p.phase, left: delta }));
                }
                for (const at of [.32, .58]) {
                    const p = rows.reduce((a, b) => Math.abs(a.phase - at) < Math.abs(b.phase - at) ? a : b);
                    assert.ok(Math.abs(p.ends[1][1][1]) <= (grown ? .012 : .008) && Math.abs(p.ends[1][0][1]) <= maxHeel, JSON.stringify({ name, levels, phase: p.phase, tap: p.ends[1] }));
                }
            }
        }
        finally {
            c.dispose();
            a.dispose();
        }
    });
