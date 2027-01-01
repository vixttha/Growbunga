# v0.0.2.11 — M02 directional walk start

Exact parent: `d21492b59011aff6e827947e78e1911a4c15df54`.
Only M02 effective motion and its outgoing transition are revised.
The original authored action, canonical GLB, mesh, textures, UVs,
skin weights, rig contract, gameplay authority and main are preserved.

## Reproduced defects

The prior timeline advanced the walk start against a stationary wall.
It did not carry directional metadata, and the actual fixed-phase leg
pose depended on the raw walk counter. Direct neutral M02-to-M03
ankle separation reached 0.161 m. The first actual settled frame
was retested relative to the character root: root translation is not
itself a visual pop.

## Repair

Use a 0.64 m actual translation phase across eight travel directions,
with stationary phase and zero-time stability. Retain the authored
preparatory motion and blend the final upper-body segment into the
correct directional gait. Compute a bounded first step using the
actual skinned shoe surface, an anatomical knee plane and growth-aware
ankle rotation, stride and stance clearance. Preserve the exact phase
zero and neutral directional endpoint. Use a bounded smooth outgoing
start layer on the real gait handoff; when a combat command is accepted,
the ordinary attack-impact deadline takes precedence. No change to
attack timing, movement, or score.

## Inherited issue (separate from M02)

The stricter M02 skin-strain experiment exposed a pre-existing M03
forward walk defect on the exact parent: leg levels [0,0,0,2,0] at
phase zero produced an actual maximum ankle-adjacent edge-length
ratio of 8.950410x relative to the neutral growth stance. This is
not a new M02 defect, and is not silently edited or certified by
this revision. The grown M02 endpoint uses a safe ankle rotation,
rather than copying that unsafe existing gait pose. Verify the full
real transition separately: neutral endpoints agree; grown starts
must retain directional separation, sole support, floor and strain
limits. Track the inherited M03 issue as a separate corrective
revision before final integrated artistic certification.

## Verification contract

Direct scene tests include all eight directions across three game
modes, blocked input, raw cadence independence, direct neutral
endpoint and grown directional step, root-relative full gait
handoff, zero-time stability, real attack windup/impact and fighter
state isolation. The strict 2,158-case skin grid uses max 4x stretch,
at most 100 edges over 2x, p99 <= 1.65, and skinned surface contact
constraints. The 2,592 six-template contacts span six growth
profiles, eight directions and nine phases.

Actual Frank and six-template isolation checks 8,525 pose hashes:
56 target hashes change, all 14 phase-zero target hashes remain exact,
and all 8,455 non-target outputs match exactly. The public artist
witness gains 63 M02 PNGs and 126 rows, without weakening other
image/contact checks. Local and public results are distinct; no
release or main merge is implied.

## Exact local qualification

- Eight direct red tests on the exact parent; eight green on the candidate.
- All 510/510 unit and regression tests passed, including the strict
  2,158-case Frank skin grid, 2,592 template contacts and full real handoff.
- 48 native Blender fixed-view actual posed mesh renders reviewed;
  16/16 repeat-export OBJ files byte-identical. These are Blender renders
  of actual runtime poses, not a claim of new authored Blender Actions.
- Static security: 28 files, 12 rules, zero findings.
- Local verification: 22 real non-browser probes passed, zero failed;
  one browser environment unavailable. Public browser tests are required.
- Two independent local clean builds produced identical HTML SHA-256:
  `e5951d3f2705152a3a51ecf0064e3ce6aedb043acaf40b195d4da0599021cb97`.
