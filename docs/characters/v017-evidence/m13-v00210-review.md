# v0.0.2.10 — M13 backward-right diagonal walk

Exact parent: `35dc495bd1836cd117fb310241efb022471c3aad`.
Only M13 effective motion changes; its shared authored M12 action
and all 149 other Frank roles remain unchanged.

## Reproduced defect
In Survival, Boss Fight and Height Race, 142 stationary ticks advanced
the gait by 30.956 radians at the arena wall. The fixed-phase pose
depended on stale Fighter.walk; the outgoing gait lacked its own
fade metadata. Original grown poses showed almost stationary feet.

## Repair
Use the actual signed backward-right translation projection
(minus lateral and forward travel, divided by sqrt(2)) and fixed
0.64 m stride. Reflect both horizontal shoe displacement axes while
preserving temporal phase, growth stance, calibrated lift and
anatomical knee plane. A distinct diagonalBackRight exit flag
fades the foot layer on stop and interrupted windup, dropping it
before impact and KO. No gameplay authority or shared motion source
changes.

## Verification contract
Five direct red-to-green regressions cover all three actual modes,
raw cadence independence, two-dimensional shoe placement, alternating
swing/support, loop closure, asymmetric growth, stop fade and real
accepted attack. Full 1,014 leg-grid and 143 phased skin/contact
cases use unchanged max 4x stretch, at most 100 edges over 2x, p99
<= 1.65, and floor/foot separation constraints; 324 six-template
contacts cover six growth profiles.
Actual Frank and six-template isolation checks 8,525 pose hashes:
70 target hashes change, 8,455 non-target outputs match exactly.
The public witness gains 63 M13 images and 126 artist rows.

Canonical model, geometry, UV, textures, joints, weights,
authoring motion library, game authority and main are untouched.
Two local builds were byte-identical, SHA-256
`a19febad3bec3e16c0b83ae7254d9ecdd8f8cf4bedb47cb938e57ee55aedf8aa`.
Actual non-browser 22/22 probes passed, local Chromium unavailable.
Static security: zero findings. Public runner qualification is
separate from local verification.

Local qualification completed: 500/500 unit and regression tests
passed, including all 1,157 strict grown skin/contact and 324
six-template contact poses. All 48 native Blender fixed-camera
actual posed mesh renders inspected: coherent looping backward-right
shoe placement, preserving silhouette and grown posture. Re-export
of all 16 after OBJ files was byte-identical.
