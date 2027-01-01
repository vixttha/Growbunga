# Animation revision v0.0.2.2 — M04 backward walk

Parent: `fa1db6ba2e127902ec6e95c3415425ab54f33a62`, the M03
development-qualified revision. Its four Windows/Linux configurations and both
security gates passed; macOS cancelled before allocation and is honestly
deferred under the owner's direction. No main merge authorization.

## Actual defect and mechanical repair

M04 was still using the raw Fighter.walk counter and duplicate raw leg swing.
All three real Arena modes reproduced 85 consecutive stationary backward-walk
ticks advancing 18.53 radians. Actual skin pose also changed when Fighter.walk
changed despite identical requested M04 phase.

- Observe actual backward displacement, relative to facing, on fixed steps.
  A stationary actor cannot advance gait; blocked motion settles.
- Reuse the canonical shoe-contact solver in the reverse travel direction.
  Preserve M04's separate authored chest/guard posture and original motion
  source. Do not merely reverse the full M03 clip.
- Preserve M03 mechanics; only transitions involving M04 may include a
  new bounded blend contribution. Verify M04→M09 and direct M03↔M04
  reversals without first-frame shoe popping. No post-impact or KO gait.
- All role IDs, native Actions, model/UV/material/skin bytes, 17+4 rig,
  gameplay inputs, movement speed, hit/score and growth authority are unchanged.

## Evidence and reproduction

`node --experimental-transform-types --test tests/m04-backward-walk-regression.test.mjs`
reproduced four baseline failures and passes them on this candidate.
All four existing M03 regression tests still pass. Real Arena→Timeline→Frank
skinned runtime over 240 fixed steps per mode: 402/402 settled moving steps
planted, 288 consecutive same-support shoe world-distance comparisons, maximum
0.925 mm slide, 237 wall-rest poses with zero shoe movement, minimum absolute
ground -8.76 mm, no simulation mutation. Includes normal and asymmetric growth,
loop endpoint, direction reversal, blocked settle and raw-walk independence.

Use identical `tests/m04-isolation-probe.mjs` against parent and candidate
worktrees with the same Node/dependencies, then
`node tests/m04-compare-isolation.mjs parent.json candidate.json`.
Observed 70 M04 changed cases and 8,455 exact non-target matrix hashes,
including locked M03 and the other 148 Frank roles.

`tests/m04-render-export.mjs` exports actual runtime posed geometry on
both worktrees. Forty-eight fixed orthographic Blender Workbench images
(neutral rear-axis and side, grown side) were rendered and compared.
The new gait has visible opposite-direction steps and swing-foot clearance.
These are untextured geometry diagnostic renders; the native Action pack
is unchanged and separate public game-browser evidence is necessary.

Public fixed-camera evidence adds M04 .25/.5/.75 views for all seven
witness assets: 63 new PNG keys, 864 total plus six contact sheets, 3,456
artist receipt rows (648 Frank + six × 468). Preserve all prior M03 and
other-role evidence. Neutral character templates remain unadmitted.
