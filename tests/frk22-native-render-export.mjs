import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import * as T from 'three';
import { decodeFighter, guessJoints } from '../src/characters/import.ts';
import { Arena, Fighter } from '../src/game/arena.ts';
import { MotionTimeline } from '../src/characters/motion-timeline.ts';
globalThis.self = globalThis;
globalThis.createImageBitmap = async () => ({ width: 1024, height: 1024, close() { } });
const a = await decodeFighter(Uint8Array.from(readFileSync('assets/fighters/frank.glb')).buffer), c = a.create(guessJoints(a.names)), v = new T.Vector3(), out = process.argv[2];
mkdirSync(out, { recursive: true });
const records = [];
for (const [profile, levels] of [['neutral', [0, 0, 0, 0, 0]], ['grown', [12, 4, 8, 12, 4]], ['mirrored', [4, 12, 12, 8, 4]]]) {
    const arena = new Arena('Survival', 0), timeline = new MotionTimeline(), f = arena.player;
    f.x = f.z = 0;
    f.facing = 0;
    f.levels = [...levels];
    const enemy = new Fighter(100, 0, -12, -12, 100000);
    enemy.stun = enemy.wait = 9999;
    arena.enemies = [enemy];
    const ctx = () => ({ wave: arena.wave, mode: 'Survival', session: 'practice', playerReady: true, emoteAllowed: true, combatCt: arena.combatCt, motionProfile: 'frank', signatureContext: true, combo: arena.combos.snapshot(arena.combatCt, f.kills) });
    const step = (yaw) => { arena.stepFixed(0, 0, yaw, []); timeline.update(arena.visualFighters, 1 / 60, undefined, ctx()); return timeline.selection(f); };
    for (let i = 0; i < 60; i++)
        step(0);
    if (!timeline.requestEmote(f, 'FRK22', ctx()))
        throw Error('FRK22 manual emote unavailable');
    let motion;
    for (let frame = 0; frame <= 126; frame++) {
        motion = step(0);
        const before = JSON.stringify(f);
        c.poseMotion(f, motion);
        c.root.updateMatrixWorld(true);
        if (before !== JSON.stringify(f))
            throw Error('presentation mutated simulation');
        if (![0,22,33,49,73,88,101,110,125,126].includes(frame))
            continue;
        if (frame < 126 && motion.id !== 'FRK22')
            throw Error('unexpected emote role');
        if (frame === 126 && motion.id !== 'FRK01')
            throw Error('unexpected settle role');
        let lines = [], n = 1;
        c.root.traverse(o => {
            if (!o.isMesh)
                return;
            lines.push('o ' + o.name.replace(/[^a-zA-Z0-9_-]/g, '_'));
            const p = o.geometry.getAttribute('position'), idx = o.geometry.index;
            for (let i = 0; i < p.count; i++) {
                o.getVertexPosition(i, v).applyMatrix4(o.matrixWorld);
                lines.push('v ' + v.x + ' ' + (-v.z) + ' ' + v.y);
            }
            const count = idx ? idx.count : p.count;
            for (let i = 0; i < count; i += 3)
                lines.push('f ' + [0, 1, 2].map(off => n + (idx ? idx.getX(i + off) : i + off)).join(' '));
            n += p.count;
        });
        writeFileSync(out + '/' + profile + '-' + frame + '.obj', lines.join('\n'));
        records.push({ profile, frame, id: motion.id, phase: motion.phase, x: f.x, z: f.z, facing: f.facing, levels: [...levels] });
    }
}
writeFileSync(out + '/motion.json', JSON.stringify(records, null, 2));
c.dispose();
a.dispose();
