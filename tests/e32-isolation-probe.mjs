import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { decodeFighter, guessJoints } from '../src/characters/import.ts';
import { createCanonicalPose } from '../src/characters/canonical-pose.ts';
import { createMotionRetarget } from '../src/characters/motion-retarget.ts';
import { composeMotion } from '../src/characters/motion-expansion.ts';
import { motionRoles } from '../src/characters/motion-foundation.ts';
import { Fighter } from '../src/game/arena.ts';
globalThis.self = globalThis;
globalThis.createImageBitmap = async () => ({ width: 1024, height: 1024, close() { } });
const sha = b => createHash('sha256').update(b).digest('hex');
const out = {};
for (const [name, file] of [['Frank', 'assets/fighters/frank.glb'], ...Array.from({ length: 6 }, (_, i) => ['GB-T0' + (i + 1), 'authoring/template/presets/skin/GB-T0' + (i + 1) + '/Skin.glb'])]) {
    const a = await decodeFighter(Uint8Array.from(readFileSync(file)).buffer), c = a.create(guessJoints(a.names)), f = new Fighter(0, 0, 0, 0);
    f.facing = 0;
    const joints = [];
    c.root.traverse(o => {
        if (o.isBone)
            joints.push(o);
    });
    let pose = c.poseMotion;
    if (!pose) {
        c.pose(f, 0);
        c.root.updateMatrixWorld(true);
        const rig = c.root.children[0], model = rig.children[0], selected = ['LeftUpperArm', 'RightUpperArm', 'LeftUpperLeg', 'RightUpperLeg', 'Neck'].map(n => joints.find(b => b.name === n)), canonical = createCanonicalPose(c.root, rig, model, selected, joints, rig.scale.x), retarget = createMotionRetarget(joints);
        pose = (f, motion) => {
            retarget.restore();
            canonical.prepare(f.levels);
            if (motionRoles[motion.id].method === 'procedural' && !motion.holdSource)
                return;
            retarget.captureBase();
            const p = composeMotion(motion);
            retarget.apply(p, 1);
            if (canonical.minimumGroundY() < -.009) {
                let lo = 0, hi = 1;
                for (let i = 0; i < 7; i++) {
                    const m = (lo + hi) / 2;
                    retarget.apply(p, m);
                    if (canonical.minimumGroundY() >= -.009)
                        lo = m;
                    else
                        hi = m;
                }
                retarget.apply(p, lo);
            }
            if (motion.id === 'M18')
                canonical.walkForwardToLeft(motion.phase, 1, f.levels);
            if (motion.id === 'M19')
                canonical.walkForwardToRight(motion.phase, 1, f.levels);
            if (motion.id === 'M20')
                canonical.walkBackwardToLeft(motion.phase, 1, f.levels);
            if (motion.id === 'M21')
                canonical.walkBackwardToRight(motion.phase, 1, f.levels);
            if (motion.id === 'M07')
                canonical.walkStationaryLeft(motion.phase, 1, f.levels);
            if (motion.id === 'M08')
                canonical.walkStationaryRight?.(motion.phase, 1, f.levels);
            if (motion.id === 'E15')
                canonical.toeTap?.(motion.phase, 1, f.levels);
            if (motion.id === 'E23') canonical.marchInPlace?.(motion.phase,1,f.levels);
            if (motion.id === 'E27') canonical.balanceHold?.(motion.phase,1,f.levels);
            if (motion.id === 'E32') canonical.paradeSteps?.(motion.phase,1,f.levels);
            if (motion.id === 'M09')
                canonical.walkStop?.(motion.phase, 1, f.levels);
            if (motion.id === 'M02')
                canonical.walkStart?.(motion.phase, 1, f.levels);
            if (motion.id === 'M03')
                canonical.walkForward?.(motion.phase, 1, f.levels);
            if (motion.id === 'M04')
                canonical.walkBackward?.(motion.phase, 1, f.levels);
            if (motion.id === 'M05')
                canonical.walkStrafeLeft?.(motion.phase, 1, f.levels);
            if (motion.id === 'M06')
                canonical.walkStrafeRight?.(motion.phase, 1, f.levels);
            if (motion.id === 'M10')
                canonical.walkDiagonalForwardLeft?.(motion.phase, 1, f.levels);
            if (motion.id === 'M11')
                canonical.walkDiagonalForwardRight?.(motion.phase, 1, f.levels);
            if (motion.id === 'M12')
                canonical.walkDiagonalBackwardLeft?.(motion.phase, 1, f.levels);
            if (motion.id === 'M13')
                canonical.walkDiagonalBackwardRight?.(motion.phase, 1, f.levels);
            if (motion.id === 'E08')
                canonical.clap?.(motion.phase, 1, f.levels, () => {
                    const peak = composeMotion({ id: 'E08', phase: .35 });
                    retarget.apply(peak, 1);
                    if (canonical.minimumGroundY() < -.009) {
                        let lo = 0, hi = 1;
                        for (let i = 0; i < 7; i++) {
                            const m = (lo + hi) / 2;
                            retarget.apply(peak, m);
                            if (canonical.minimumGroundY() >= -.009)
                                lo = m;
                            else
                                hi = m;
                        }
                        retarget.apply(peak, lo);
                    }
                });
            if (motion.id === 'E29')
                canonical.applause?.(motion.phase, 1, f.levels, () => {
                    const peak = composeMotion({ id: 'E08', phase: .35 });
                    retarget.apply(peak, 1);
                    if (canonical.minimumGroundY() < -.009) {
                        let lo = 0, hi = 1;
                        for (let i = 0; i < 7; i++) {
                            const m = (lo + hi) / 2;
                            retarget.apply(peak, m);
                            if (canonical.minimumGroundY() >= -.009)
                                lo = m;
                            else
                                hi = m;
                        }
                        retarget.apply(peak, lo);
                    }
                });
        };
    }
    const rows = {};
    for (const id of Object.keys(motionRoles).filter(id => name === 'Frank' || !id.startsWith('FRK'))) {
        const growth = id.startsWith('G') ? Number(id.slice(1)) - 1 : -1;
        for (const lv of growth >= 0 ? [[0, 0, 0, 0, 0]] : [[0, 0, 0, 0, 0], [12, 4, 8, 12, 4]])
            for (const phase of [0, .25, .5, .75, 1]) {
                f.levels = [...lv];
                if (growth >= 0)
                    f.levels[growth] = Math.round(phase * 12);
                f.moving = id === 'M03' || id === 'M04' || id === 'M05' || id === 'M06' || id === 'M10' || id === 'M11' || id === 'M12' || id === 'M13' || id === 'M02' || id === 'M18' || id === 'M19' || id === 'M20' || id === 'M21';
                f.walk = phase * 2 * Math.PI;
                const before = JSON.stringify(f);
                pose(f, { id, phase: id === 'S04' ? 1 : phase, holdSource: id === 'S04' ? 'K05' : undefined });
                c.root.updateMatrixWorld(true);
                if (before !== JSON.stringify(f))
                    throw Error('authoritative mutation');
                rows[JSON.stringify([id, phase, f.levels])] = sha(JSON.stringify([c.root.matrixWorld.elements, c.root.children[0].matrixWorld.elements, ...joints.map(b => b.matrixWorld.elements)]));
            }
    }
    out[name] = rows;
    console.log(name, Object.keys(rows).length);
    c.dispose();
    a.dispose();
}
writeFileSync(process.argv[2], JSON.stringify(out));
