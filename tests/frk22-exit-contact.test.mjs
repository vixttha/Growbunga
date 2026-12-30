import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as T from 'three';
import { decodeFighter, guessJoints } from '../src/characters/import.ts';
import { Arena, Fighter } from '../src/game/arena.ts';
import { MotionTimeline } from '../src/characters/motion-timeline.ts';
globalThis.self = globalThis;
globalThis.createImageBitmap = async () => ({ width: 1024, height: 1024, close() { } });
const profiles = [[0, 0, 0, 0, 0], [12, 4, 8, 12, 4], [4, 12, 12, 8, 4]];
test('FRK22 root-relative entry, natural settle and early/late attack or movement handoff', async () => {
    const asset = await decodeFighter(Uint8Array.from(readFileSync('assets/fighters/frank.glb')).buffer), c = asset.create(guessJoints(asset.names)), feet = [];
    c.root.traverse(o => {
        if (o.isBone && /Foot$/.test(o.name))
            feet.push(o);
    });
    assert.equal(feet.length, 2);
    function pose(f, m) { const before = JSON.stringify(f); c.poseMotion(f, m); assert.equal(JSON.stringify(f), before); c.root.updateMatrixWorld(true); assert.ok(new T.Box3().setFromObject(c.root, true).min.y >= -.0091); return feet.map(b => c.root.worldToLocal(b.getWorldPosition(new T.Vector3()))); }
    try {
        for (const levels of profiles)
            for (const [interrupt, ticks] of [['none',126],...([22,35,49,73,98].flatMap(t=>[['attack',t],['move',t]]))]) {
                const a = new Arena('Survival', 0), t = new MotionTimeline(), f = a.player;
                f.x = f.z = f.facing = 0;
                f.levels = [...levels];
                const enemy = new Fighter(100, 0, 12, 12, 100000);
                enemy.stun = enemy.wait = 99999;
                a.enemies = [enemy];
                const ctx = () => ({ wave: a.wave, mode: 'Survival', session: 'practice', combatCt: a.combatCt, playerReady: true, emoteAllowed: true, motionProfile: 'frank', signatureContext: true, presentationAllowed: true, combo: a.combos.snapshot(a.combatCt, f.kills) });
                const step = (move = false) => { a.stepFixed(0, move ? 1 : 0, 0, []); t.update(a.visualFighters, 1 / 60, undefined, ctx()); return t.selection(f); };
                for (let i = 0; i < 60; i++)
                    step();
                const prior = pose(f, t.selection(f));
                assert.ok(t.requestEmote(f, 'FRK22', ctx()));
                let s = step(), points = pose(f, s);
                assert.equal(s.id, 'FRK22');
                assert.ok(points.every((v, k) => v.distanceTo(prior[k]) < .03), JSON.stringify({error:'FRK22 entry pops shoes',levels,interrupt,ticks,drift:points.map((v,k)=>v.distanceTo(prior[k])),selection:s}));
                for (let i = 1; i < ticks; i++) {
                    s = step();
                    points = pose(f, s);
                    assert.equal(s.id, 'FRK22');
                }
                const prev = points;
                if (interrupt === 'attack')
                    assert.ok(a.queueAttack(0, 0));
                s = step(interrupt === 'move');
                assert.notEqual(s.id, 'FRK22');
                if (interrupt === 'attack')
                    assert.equal(s.id, 'A01');
                if (interrupt === 'none')
                    assert.equal(s.id, 'FRK01');
                points = pose(f, s);
                assert.ok(points.every((v, k) => v.distanceTo(prev[k]) < .045), JSON.stringify({ levels, interrupt, ticks, drift: points.map((v, k) => v.distanceTo(prev[k])) }));
                if (interrupt !== 'none') {
                    assert.ok(s.shuffleExit && s.shuffleExit.weight > 0 && s.shuffleExit.weight <= 1, 'outgoing shuffle must retain its actual lift at interrupt');
                }
                let previousExit=s.shuffleExit?.weight??0,previousPhase=s.shuffleExit?.phase;
                for (let i = 0; i < 20; i++) {
                    s = step();
                    const next=pose(f,s);
                    assert.ok(next.every((v,k)=>v.distanceTo(points[k])<.08),JSON.stringify({levels,interrupt,ticks,frame:i,drift:next.map((v,k)=>v.distanceTo(points[k]))}));
                    points=next;
                    assert.notEqual(s.id, 'FRK22');
                    if(s.shuffleExit){assert.equal(s.shuffleExit.phase,previousPhase);assert.ok(s.shuffleExit.weight<=previousExit+1e-9);previousExit=s.shuffleExit.weight;}
                    else previousExit=0;
                }
                assert.equal(s.shuffleExit,undefined,'outgoing shuffle state must expire');
            }
    }
    finally {
        c.dispose();
        asset.dispose();
    }
});
test('FRK22 reduced motion does not amplify the side-shuffle steps or lose floor support', async () => {
    const asset = await decodeFighter(Uint8Array.from(readFileSync('assets/fighters/frank.glb')).buffer), c = asset.create(guessJoints(asset.names)), f = new Fighter(0, 0, 0, 0), feet = [];
    c.root.traverse(o => {
        if (o.isBone && /Foot$/.test(o.name))
            feet.push(o);
    });
    const previous = Object.getOwnPropertyDescriptor(globalThis, 'window');
    let reduced = false;
    Object.defineProperty(globalThis, 'window', { configurable: true, value: { matchMedia: () => ({ matches: reduced }) } });
    try {
        for (const levels of profiles) {
            f.levels = [...levels];
            f.facing = 0;
            const pose = (id, phase) => { const before = JSON.stringify(f); c.poseMotion(f, { id, phase }); assert.equal(JSON.stringify(f), before); c.root.updateMatrixWorld(true); assert.ok(new T.Box3().setFromObject(c.root, true).min.y >= -.0091); return feet.map(b => c.root.worldToLocal(b.getWorldPosition(new T.Vector3()))); };
            reduced = false;
            const rest = pose('M01', 0);
            for (const [phase, k] of [[.18,0],[.58,1]]) {
                reduced = false;
                const normal = pose('FRK22', phase);
                reduced = true;
                const comfort = pose('FRK22', phase);
                assert.ok(comfort[k].distanceTo(rest[k]) <= normal[k].distanceTo(rest[k]) + .001, JSON.stringify({ levels, phase, normal: normal[k].distanceTo(rest[k]), comfort: comfort[k].distanceTo(rest[k]) }));
            }
        }
    }
    finally {
        if (previous)
            Object.defineProperty(globalThis, 'window', previous);
        else
            delete globalThis.window;
        c.dispose();
        asset.dispose();
    }
});
