# Shared animation foundation: 39 qualified, 64-role expansion candidate

The first 39-role slice was independently qualified in public CI run 52462949377. This subsequent candidate extends that foundation to all 64 approved shared gameplay roles; neither 100/150 nor a release. The original IDs in `../template/role-registry.csv` stay unchanged. The 21 original source actions are editable in `Growbunga-39-Source-Actions.blend`; the authored normalized keyframes in `src/characters/motion-foundation.ts` are the canonical runtime source. Ten reflected roles, two shared roles, and six procedural/hold roles give 39 semantic roles. They are **not 39 independent Blender actions**. The 64-role expansion appends 25 IDs (19 new native source actions and six mirrors): 40 authored actions, 16 reflected, two shared and six procedural/hold roles. The new source library `Growbunga-64-Source-Actions.blend` is separate from the immutable original 39-source file. The static master GLB and Frank mesh/rig are unchanged. Only the two digest-approved canonical fixtures use this layer; legacy models retain their existing fallback. Public GLBs still cannot import animation clips.

The animation clock is fixed-step presentation only. The accepted attack, authoritative attack elapsed/landed state, death age, and real hit observations select phases. The terminal hold retains the corresponding KO source; growth is the existing independent stance and growth solver. Body-axis rotation deltas are converted into each target's actual rest basis. The existing ground constraint clamps the extra authored pose if required. The existing camera aim is calculated before applying the display layer, and no clip changes hitboxes, input, stats, attack timing, position, or records. This slice does not add the emote menu, abilities, other fighters or new gameplay.

## Rebuild and validate source actions

From the project root, Node 22/24 and Blender 4.3.2:

```sh
node --experimental-transform-types --input-type=module -e "import {motionSources,motionRoles} from './src/characters/motion-foundation.ts'; console.log(JSON.stringify({motionSources,motionRoles}))" > motion-source.json
blender -b authoring/template/Growbunga-Master-Rig.blend --python authoring/motion/build_action_library.py -- motion-source.json authoring/motion/Growbunga-64-Source-Actions.blend
```

Blender action curves are editable normalized keyframes (121 frames, 60fps preview, not game-time authority). Runtime uses shortest-arc quaternion interpolation; Blender curve interpolation is an authoring preview, not a byte-identical runtime timing model. `verify_action_library.py` independently checks actual action keyframe rotations against canonical sampled quaternions, and `render_action_review.py` creates native visual spot-check stills from a supplied canonical pose JSON. Do not export this action-bearing source as a public fighter GLB.

## Required verification

- `npm test`: immutable original 39 and all 64 IDs, classification, source uniqueness, numeric transforms, retarget and fixed-tick observer, actual CPU skinning for all 39 on Frank and the neutral template. Node image pixels are intentionally not evidence of rendered texture quality.
- `node tests/v017-motion-witness.mjs`: offline Chromium actual GLBs, 615 samples per model across all roles, rest and mixed growth; rendered per-role change and stable holds.
- `node tests/v017-motion-witness.mjs --webkit`: same witnesses on real macOS WebKit.
- Existing mechanically authoritative tests and actual production Frank import/KO-relay probes remain required. A candidate is not qualified solely by count, native action existence, or CPU skinning. Actual visual and cross-platform checks must pass the exact candidate.

A04 bindings: cardinal and diagonal direction based on real fixed-step local displacement; link role only on a distinct accepted next attack with a genuine prior landed prefix, same wave, within FOLLOWUP_CT; combo and ability accent only from committed immutable combo snapshot. One bounded overlay; owned primary tracks/limb chain/ancestors are reserved, mandatory hit and terminal suppress accents. Context poses observe actual wave, boss and practice target boundaries. No new mechanics or authority changes. The existing aim camera fits the base before cosmetic animation. Native and browser geometrical previews are distinct from physical FPS evidence.

## Artist repair revision
The prior 39 and 64 Blender action source files remain historical byte-preserved. `Growbunga-64-Artist-Repair-Actions.blend` is the current repaired 40-action pack (unchanged 64 semantic IDs). Adjusted victory/head motion and all three combo accents. Fixed-step visual handoffs use an interrupted pose crossfade, with finishing attack primary bones protected at impact. All 24 recipe tier accents have actual non-owned joint change, not just dispatch metadata. Canonical swing excursion is locally bounded to protect deformation while the simulation, input, aim and legacy art behavior remain unchanged. New deformation/contact test gates and real fixed-camera front/side/back witness for Frank plus six continuous template GLBs run in the existing public CI matrix. The artist gates are calibrated around actual observed source and runtime comparisons, not a claim of physically perfect deformation. Final signoff requires exact CI and actual rendered review. No 150 expansion.
