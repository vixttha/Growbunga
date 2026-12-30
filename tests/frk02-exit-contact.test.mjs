import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as T from 'three';
import { decodeFighter, guessJoints } from '../src/characters/import.ts';
import { Arena, Fighter } from '../src/game/arena.ts';
import { MotionTimeline } from '../src/characters/motion-timeline.ts';
globalThis.self = globalThis;
globalThis.createImageBitmap = async () => ({ width: 1024, height: 1024, close() { } });
test('FRK02 preserves root-relative entry, accepted-attack exit, movement handoff and natural settle', async () => {
    const asset = await decodeFighter(Uint8Array.from(readFileSync('assets/fighters/frank.glb')).buffer), c = asset.create(guessJoints(asset.names)), feet = [];
    c.root.traverse(o => { if (o.isBone && /Foot$/.test(o.name))
        feet.push(o); });
    assert.equal(feet.length, 2);
    function pose(f, m) { const before = JSON.stringify(f); c.poseMotion(f, m); assert.equal(JSON.stringify(f), before); c.root.updateMatrixWorld(true); assert.ok(new T.Box3().setFromObject(c.root, true).min.y >= -.0091); return feet.map(b => c.root.worldToLocal(b.getWorldPosition(new T.Vector3()))); }
    try {
        for (const levels of [[0, 0, 0, 0, 0], [12, 4, 8, 12, 4], [4, 12, 12, 8, 4]])
            for (const interrupt of ['none', 'attack', 'move']) {
                const a = new Arena('Survival', 0), t = new MotionTimeline(), f = a.player;
                f.x = f.z = f.facing = 0;
                f.levels = [...levels];
                const enemy = new Fighter(100, 0, 12, 12, 100000);
                enemy.stun = enemy.wait = 99999;
                a.enemies = [enemy];
                const ctx = () => ({ wave: a.wave, mode: 'Survival', session: 'live', combatCt: a.combatCt, motionProfile: 'frank', signatureContext: true, presentationAllowed: true, combo: a.combos.snapshot(a.combatCt, f.kills) });
                const step = (move = false) => { a.stepFixed(0, move ? 1 : 0, 0, []); t.update(a.visualFighters, 1 / 60, undefined, ctx()); return t.selection(f); };
                let prior = pose(f, { id: 'M01', phase: 0 });
                let s = step();
                assert.equal(s.id, 'FRK02');
                let points = pose(f, s);
                assert.ok(points.every((v, k) => v.distanceTo(prior[k]) < .03), 'weigh-in entry pops shoes');
                const ticks = interrupt === 'none' ? 15 : 6;
                for (let i = 1; i < ticks; i++) {
                    s = step();
                    points = pose(f, s);
                    assert.equal(s.id, 'FRK02');
                }
                prior = points;
                if (interrupt === 'attack')
                    assert.ok(a.queueAttack(0, 0));
                s = step(interrupt === 'move');
                if (interrupt === 'attack')
                    assert.equal(s.id, 'A01');
                if (interrupt === 'none')
                    assert.equal(s.id, 'FRK01');
                assert.notEqual(s.id, 'FRK02');
                assert.ok(s.weighInExit, 'outgoing actual supported step must be captured');
                points = pose(f, s);
                assert.ok(points.every((v, k) => v.distanceTo(prior[k]) < .045), JSON.stringify({ levels, interrupt, drift: points.map((v, k) => v.distanceTo(prior[k])) }));
                for (let i = 0; i < 20; i++) {
                    s = step();
                    pose(f, s);
                }
                assert.equal(s.weighInExit, undefined);
            }
    }
    finally {
        c.dispose();
        asset.dispose();
    }
});
test('FRK02 reduced motion attenuates the signature step without losing support', async () => {
    const asset = await decodeFighter(Uint8Array.from(readFileSync('assets/fighters/frank.glb')).buffer), c = asset.create(guessJoints(asset.names)), f = new Fighter(0, 0, 0, 0), feet = [];
    c.root.traverse(o => { if (o.isBone && /Foot$/.test(o.name))
        feet.push(o); });
    const beforeWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
    let reduced = false;
    Object.defineProperty(globalThis, 'window', { configurable: true, value: { matchMedia: () => ({ matches: reduced }) } });
    try {
        for (const levels of [[0, 0, 0, 0, 0], [12, 4, 8, 12, 4]]) {
            f.levels = levels;
            f.facing = 0;
            const pose = (id, phase) => { const before = JSON.stringify(f); c.poseMotion(f, { id, phase }); assert.equal(JSON.stringify(f), before); c.root.updateMatrixWorld(true); assert.ok(new T.Box3().setFromObject(c.root, true).min.y >= -.0091); return feet.map(b => c.root.worldToLocal(b.getWorldPosition(new T.Vector3()))); };
            reduced = false;
            const rest = pose('M01', 0);
            for (const phase of [.22, .78]) {
                reduced = false;
                const normal = pose('FRK02', phase);
                reduced = true;
                const comfort = pose('FRK02', phase);
                const k = phase < .5 ? 0 : 1;
                assert.ok(comfort[k].distanceTo(rest[k]) <= normal[k].distanceTo(rest[k]) + .001);
            }
        }
    }
    finally {
        if (beforeWindow)
            Object.defineProperty(globalThis, 'window', beforeWindow);
        else
            delete globalThis.window;
        c.dispose();
        asset.dispose();
    }
});
