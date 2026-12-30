# Animation revision v0.0.2.1 — M03 forward walk

This revision changes the effective M03 gait only. The 150-role registry, 122
authored sources, canonical Frank GLB, editable Blender Action pack, 17+4
deform rig, geometry, weights, UVs and textures are untouched. The authored
walk source remains the upper-body layer; the runtime leg/contact correction
is mechanically reusable by compatible canonical rigs.

Parent: `08b0f03808d0379c45ab5320842f259a811fc921`.
Parent macOS allocation was deferred, not passed. Owner directed animation
development to continue without waiting for Mac runners. No merge authority.

## Defect and repair

- Actual Arena replay in Survival, Boss Fight and Height Race reproduced
  85 consecutive stationary M03 ticks advancing 18.53 rad each run.
- Drive only M03 phase from fixed-step forward displacement; stop the
  gait clock at walls and settle the swing. Do not modify Fighter.walk or
  gameplay speed, growth, attack authority, hitboxes or score.
- Replace the M03-only leg layer with alternating two-bone shoe targets,
  forward support travel, swing arc, matching endpoint velocities, actual
  skinned region floor contact and bounded pelvis dip. Blend into and out
  of the gait without changing adjacent role sources. Cancel the outgoing
  visual contribution before impact or upon knockout.
- The seven canonical witness assets (Frank and six neutral creator
  fixtures) use the same solver in their appropriate test/runtime path.
  Creator fixtures remain unadmitted; this is not proof for arbitrary GLBs.

## Reproduce

`node --experimental-transform-types --test tests/m03-forward-walk-regression.test.mjs`
covers all three actual modes, stale raw walk input, real mesh sole support,
7 cm normal swing, world-space stance drift <2.5 cm at sampled neutral
phases, loop endpoints, M03→M09 first-frame ankle continuity, and eleven
growth/asymmetry profiles. Existing artist deformation and camera gates
also exercise M03.

For role isolation, run the exact same `tests/m03-isolation-probe.mjs` on
the pinned parent and candidate in separate clean worktrees with the same
Node/dependencies, then call `node tests/m03-compare-isolation.mjs parent.json candidate.json`.
The observed sample matrix is 1,475 Frank + 7,050 neutral template poses:
70 target matrices changed; 8,455 non-target pose matrix hashes were
identical. All 149 Frank and 119 other shared roles are protected in
isolated contexts. Changes on M03 outgoing fade are intentional and bounded.

For Blender visual review, export the actual posed runtime meshes using
`node --experimental-transform-types tests/m03-render-export.mjs OUTPUT_DIR`
in both exact worktrees. Render fixed neutral front/rear-axis and side
views and grown side views with identical orthographic lighting/cameras.
The 48 actual Blender Workbench renders reviewed demonstrate visible
stride and alternately lifting shoes rather than the former near-static
walk. These are untextured geometry review renders, not independent baked
Blender Action or gameplay-browser certification. Native source pack is
unchanged. Final browser evidence is required separately.

Public artist evidence adds M03 phase .25/.5/.75 fixed front, side and
back images on all seven assets, preserving all 738 original expected
images and adding 63 new keys (801 + six template sheets).
