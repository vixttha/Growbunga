# Animation revision v0.0.2.5 — E08 awkward slow clap

Parent: `b84ab2e5451a0b2e4d319f7e469b92933caf5191`, right strafe
fully qualified on run 52657296099, including the actual macOS pair and
six matching builds. Scope: E08 only.

## Actual defect

At both intended clap beats (.35 and .75), neutral Frank's actual
hand-dominant skinned vertices were separated by 0.488 m; one-arm
maximum growth yielded approximately 0.94 m and both-arm growth 1.02 m.
This was not a real clap. Direct tests reproduced the issue before
changing product code.

## Role-local mechanical repair

- Preserve the authored open pose, two-beat timing and entry/exit poses.
  Cache the correction per exact neutral growth stance, independent of
  playback history. Equal-length arms normally use bounded shoulder
  rotation, preserving the original elbows and wrist articulation.
  Unequal arms use a measured contact target and bounded two-bone reach
  in the original bend plane, leaving wrist-local rotation unchanged.
- The first contact-only IK prototype achieved near-contact but produced
  6–7x strain in grown shoulder/forearm seams. Reject that prototype.
  An explicit deterministic three-preset calibration for the exact
  Frank skin handles measured arm-level seam exceptions; the generic
  geometry-scaled contact solver remains used by neutral fixtures.
  No runtime model, weights, bind joints, UVs, textures or authored
  Action data were changed.
- Measure actual hand-dominant vertices. Separate the two surfaces with
  a bounded X projection and near-contact distance; do not mistake
  AABB overlap or joint proximity for actual contact. The exact affine
  X-extremum probe is used only by this role; existing Y projection
  arithmetic is unchanged.
- Smooth open/close and interruption envelope. Outgoing contact blends
  only across E08's own bounded transitions and is suppressed at combat
  impact or KO. No hit, score, collision or growth authority is changed.

## Verification contract

Permanent actual Frank skin test checks two close beats, reopen,
no obvious hand-plane overlap, floor bound and no simulation mutation,
eleven growth profiles, entry/exit seam and actual Arena movement/attack
interruption. Extended grid tests every one of 13×13 arm growth pairs
in three chosen leg/head contexts (neutral, asymmetric, max), plus
132 mixed growth/phase samples. Original calibrated strain limits
remain max edge stretch 4x, at most 100 edges over 2x, p99 <= 1.65.
Surface distance at each tested clap beat must be <=25 mm and
hand-dominant vertex separation >=-3 mm. These are explicit skin/contact
witnesses, not general proof of no mesh self-intersection.
Six neutral templates each replay both peaks in six growth profiles.

Identical parent/candidate isolation covers 8,525 sampled transforms:
42 E08 interior phase cases change, 28 E08 role endpoints remain exact,
8,455 non-target transforms byte-identical. E29 is untouched. Run the
`e08-isolation-probe.mjs` on both exact worktrees with identical
dependencies and compare through `e08-compare-isolation.mjs`.

The native Blender Workbench before/after images are actual runtime
posed geometry diagnostics, not an authored Action bake. Public
verification adds 42 new fixed-camera E08 contact-beat PNGs for seven
models, while preserving all other existing imagery and prior receipts.
The old E08 midpoint images may change; all other roles must stay exact.
Main unchanged; public qualification remains separate.

The expanded audit caught 28 initial peak-strain failures in the neutral-leg
arm grid and further mixed-growth contact/strain cases. Those were resolved
with three explicit calibrated arm-pair presets (28 measured neutral seam
exceptions plus three additional mixed-growth pairs; default elsewhere).
All 507 grid cases and 132 phased poses now meet the unchanged limits.
No constraint was relaxed to achieve the pass.

All 48 fixed-camera runtime geometry diagnostics were rendered and
inspected. The final exported OBJ bytes reproduce those same poses exactly:
the two actual close beats are now visibly distinct from the open beats,
including the asymmetric grown sample. Native authoring bytes remain
unchanged.
