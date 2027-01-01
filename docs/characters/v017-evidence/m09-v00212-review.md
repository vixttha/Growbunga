# v0.0.2.12 — M09 directional walk stop

Exact parent: `f02020f8fcf34d593c729f13cc370b2852c79e70`.
Only M09 presentation and its incoming/outgoing stop layers change.
The canonical model, original authored action, geometry, UVs, textures,
weights, rig, other 149 roles, gameplay authority and main remain unchanged.

## Reproduced defects

In 96 actual arena stop traces (eight travel directions, four prior
movement durations and three growth profiles), the actor remained stationary.
The generic stop lacked real prior direction and did not reconstruct the
already blended M02-to-gait pose. First root-relative shoe discontinuity
reached 33.822 mm. In a neutral forward release, both actual planted sole
anchors moved 31.915 mm and 26.759 mm in the same stationary frame.
These are visual defects, not movement-authority errors.

## Repair

Retain the previous composed motion and actual directional locomotion
layers as an immutable stop source. Reconstruct the same incoming pose
deterministically from the grounded retarget base, not a last-rendered
cache. Preserve the exact first frame. Sequentially lower/lift and settle
one shoe while the other supports the unchanged simulation root, then
return the second shoe to the canonical neutral stance. The growth-aware
local ankle orientation, wider moving shoe arc and skinned sole correction
avoid unnecessary mixed ankle-weight deformation and floor penetration.
Converge to the original exact phase-one endpoint. Interrupting a stop
carries one bounded visual exit; accepted attack impact and KO retain
priority. Reduced-motion settings alter presentation only.

## Verification contract

Real Arena and MotionTimeline witnesses cover eight directions in all
three modes, release during partial M02/gait fades, planted contact,
uninterrupted idle handoff, reduced-motion, re-press, and accepted attack.
Eight direct regressions on the exact parent are red; the existing
idle and reduced-motion behavior are preservation regression witnesses.
The strict Frank static grid uses the existing max 4x edge-length ratio,
at most 100 edges over 2x, p99 <=1.65 and actual ground/foot-surface
constraints over 2,158 poses. The real stop-transition strain grid adds
672 actual pose samples; it must not worsen inherited incoming
deformation above the larger of the existing threshold and preceding
measured gait strain (with numerical tolerance .04x, two edges and .01
p99). This does not certify or conceal the previously recorded M03
inherited ankle issue; separately correct that role before integrated
artistic certification. Six template contact witnesses cover 2,592 poses.

M09 static isolation must preserve all 8,455 unrelated pose matrices
and the exact 14 target phase-one poses; all other 56 M09 poses must
change. The public artist witness adds 63 target PNGs and 126 rows,
preserving every previous visual/evidence row. Native Blender renders
are actual posed mesh exports, not claims of fresh baked Blender Actions.

## Exact local qualification

- 8/10 direct tests red on the exact parent; all ten green on the
  candidate, including the two original behavior-preservation checks.
- 522/522 full unit and regression tests passed, zero failures or skips.
  Includes 72 live release/contact cases, 2,158 static skin samples,
  672 actual runtime transition strain samples, and 2,592 template
  contact samples. All 8,525 pose hashes checked: 56 target poses
  changed, 14 exact phase-one target poses retained, 8,455 unrelated
  poses byte-identical.
- All 48 fixed-view native Blender actual posed mesh renders reviewed;
  16/16 repeat-export OBJ files byte-identical. Neutral and grown
  views show the sequential settle, with visibly distinct shoe motion
  and the original final stance. Existing grown glove/shoe proximity
  is not claimed as a new repair.
- Static security: 28 files, 12 rules, zero findings. Local verify
  22 actual nonbrowser probes passed, zero failed, one browser
  environment unavailable (real public browser tests remain required).
- Two independent clean builds produced the identical HTML SHA-256:
  `f2c74a5a2dc67ca372c704ff2398d816b6eb9b196fc2fd6e862501eee7891ff9`.
