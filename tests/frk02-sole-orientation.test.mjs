import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as T from 'three';
import { decodeFighter, guessJoints } from '../src/characters/import.ts';
import { Arena, Fighter } from '../src/game/arena.ts';
import { MotionTimeline } from '../src/characters/motion-timeline.ts';
globalThis.self = globalThis;
globalThis.createImageBitmap = async () => ({ width: 1024, height: 1024, close() { } });
// Witness the real skinned outsole, not a proxy bone rotation. Select fixed
// heel/toe vertex groups from the original neutral low sole and retain their
// identity through growth and animation. A seated, toes-up turn can pass a
// minimum-y test while visibly showing the underside of both shoes.
test('FRK02 sole pitch stays near the grown standing sole through static and real weigh-in steps', async () => {
    const asset = await decodeFighter(Uint8Array.from(readFileSync('assets/fighters/frank.glb')).buffer), c = asset.create(guessJoints(asset.names)), f = new Fighter(0, 0, 0, 0), v = new T.Vector3();
    f.facing = 0;
    c.poseMotion(f, { id: 'M01', phase: 0 });
    c.root.updateMatrixWorld(true);
    const lists = [[], []];
    c.root.traverse(o => { if (!o.isSkinnedMesh)
        return; const ix = o.geometry.getAttribute('skinIndex'), wt = o.geometry.getAttribute('skinWeight'); for (let i = 0; i < ix.count; i++)
        for (let k = 0; k < 2; k++) {
            let w = 0;
            const side = k ? 'Right' : 'Left';
            for (let j = 0; j < 4; j++)
                if ([side + 'Foot', side + 'Toe'].includes(o.skeleton.bones[ix.getComponent(i, j)]?.name))
                    w += wt.getComponent(i, j);
            if (w > .5)
                lists[k].push({ o, i, p: o.getVertexPosition(i, v).applyMatrix4(o.matrixWorld).clone() });
        } });
    const groups = lists.map(a => { const y = Math.min(...a.map(x => x.p.y)), low = a.filter(x => x.p.y <= y + .025), lo = Math.min(...low.map(x => x.p.z)), hi = Math.max(...low.map(x => x.p.z)); assert.ok(hi - lo > .08); return [low.filter(x => x.p.z < lo + (hi - lo) * .25), low.filter(x => x.p.z > hi - (hi - lo) * .25)]; });
    for (const g of groups)
        for (const a of g)
            assert.ok(a.length >= 20, 'missing outsole witness');
    function pitch() { return groups.map(g => { const [heel, toe] = g.map(a => a.reduce((sum, x) => sum.add(x.o.getVertexPosition(x.i, v).applyMatrix4(x.o.matrixWorld)), new T.Vector3()).multiplyScalar(1 / a.length)); const d = toe.sub(heel); return 180 / Math.PI * Math.atan2(d.y, Math.hypot(d.x, d.z)); }); }
    const levelsList = [[0, 0, 0, 0, 0], [0, 0, 0, 1, 0], [0, 0, 0, 2, 0], [0, 0, 1, 0, 0], [0, 0, 2, 0, 0], [0, 0, 8, 4, 0], [0, 0, 4, 8, 0], [0, 0, 12, 0, 0], [0, 0, 0, 12, 0], [0, 0, 12, 12, 0], [12, 4, 8, 12, 4], [4, 12, 12, 8, 4], [6, 12, 3, 8, 12], [12, 12, 12, 12, 12]];
    try {
        for (const levels of levelsList) {
            f.levels = levels;
            f.moving = false;
            c.poseMotion(f, { id: 'M01', phase: 0 });
            c.root.updateMatrixWorld(true);
            const base = pitch();
            const check = (label, allowed = 20) => { const now = pitch(); assert.ok(now.every((p, i) => Number.isFinite(p) && Math.abs(p - base[i]) <= allowed), JSON.stringify({ label, levels, base, now, allowed })); };
            for (const phase of [0, .08, .16, .25, .34, .42, .5, .58, .66, .75, .84, .92, 1]) {
                f.moving = false;
                f.walk = phase * Math.PI * 2;
                c.poseMotion(f, { id: 'FRK02', phase });
                c.root.updateMatrixWorld(true);
                check('static ' + phase);
            }
            for (const ticks of [6, 15]) {
                const a = new Arena('Survival', 0), t = new MotionTimeline(), actor = a.player;
                actor.x = actor.z = 0;
                actor.facing = 0;
                actor.levels = [...levels];
                const enemy = new Fighter(100, 0, -12, -12, 100000);
                enemy.stun = enemy.wait = 9999;
                a.enemies = [enemy];
                const ctx = () => ({ wave: a.wave, mode: 'Survival', session: 'live', combatCt: a.combatCt, motionProfile: 'frank', signatureContext: true, combo: a.combos.snapshot(a.combatCt, actor.kills) });
                const step = (yaw) => { a.stepFixed(0, 0, yaw, []); t.update(a.visualFighters, 1 / 60, undefined, ctx()); const s = t.selection(actor); c.poseMotion(actor, s); c.root.updateMatrixWorld(true); return s; };
                c.poseMotion(actor, { id: 'M01', phase: 0 });
                c.root.updateMatrixWorld(true);
                const prior = pitch();
                const allowed = Math.max(20, ...prior.map((p, i) => Math.abs(p - base[i]) + .1));
                let count = 0;
                for (let i = 0; i < 24; i++) {
                    if (i === ticks && ticks === 6)
                        a.queueAttack(0, 0);
                    const s = step(0);
                    if (s.id !== 'FRK02')
                        break;
                    count++;
                    check('actual ' + ticks + ' ' + s.phase, allowed);
                }
                assert.equal(count, ticks);
            }
        }
    }
    finally {
        c.dispose();
        asset.dispose();
    }
});
