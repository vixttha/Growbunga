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
for (const [profile, levels, interrupt] of [['neutral', [0, 0, 0, 0, 0], false], ['grown', [12, 4, 8, 12, 4], false], ['mirrored', [4, 12, 12, 8, 4], false], ['neutral-interrupt', [0, 0, 0, 0, 0], true], ['grown-interrupt', [12, 4, 8, 12, 4], true], ['mirrored-interrupt', [4, 12, 12, 8, 4], true]]) {
    const arena = new Arena('Survival', 0), timeline = new MotionTimeline(), f = arena.player;
    f.x = f.z = 0;
    f.facing = 0;
    f.levels = [...levels];
    const enemy = new Fighter(100, 0, -12, -12, 100000);
    enemy.stun = enemy.wait = 9999;
    arena.enemies = [enemy];
    const ctx = () => ({ wave: arena.wave, mode: 'Survival', session: 'live', combatCt: arena.combatCt, motionProfile: 'frank', signatureContext: true, combo: arena.combos.snapshot(arena.combatCt, f.kills) });
    const step = (yaw) => { arena.stepFixed(0, 0, yaw, []); timeline.update(arena.visualFighters, 1 / 60, undefined, ctx()); return timeline.selection(f); };
    let motion;
    for (let frame = 0; frame < 16; frame++) {
        if (interrupt && frame === 6)
            arena.queueAttack(0, 0);
        motion = step(0);
        const before = JSON.stringify(f);
        c.poseMotion(f, motion);
        c.root.updateMatrixWorld(true);
        if (before !== JSON.stringify(f))
            throw Error('presentation mutated simulation');
        let lines = [], n = 1;
        c.root.traverse(o => { if (!o.isMesh)
            return; lines.push('o ' + o.name.replace(/[^a-zA-Z0-9_-]/g, '_')); const p = o.geometry.getAttribute('position'), idx = o.geometry.index; for (let i = 0; i < p.count; i++) {
            o.getVertexPosition(i, v).applyMatrix4(o.matrixWorld);
            lines.push('v ' + v.x + ' ' + (-v.z) + ' ' + v.y);
        } const count = idx ? idx.count : p.count; for (let i = 0; i < count; i += 3)
            lines.push('f ' + [0, 1, 2].map(off => n + (idx ? idx.getX(i + off) : i + off)).join(' ')); n += p.count; });
        writeFileSync(out + '/' + profile + '-' + frame + '.obj', lines.join('\n'));
        records.push({ profile, frame, id: motion.id, phase: motion.phase, x: f.x, z: f.z, facing: f.facing, levels: [...levels] });
    }
}
writeFileSync(out + '/motion.json', JSON.stringify(records, null, 2));
c.dispose();
a.dispose();
