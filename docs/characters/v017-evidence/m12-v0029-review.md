# v0.0.2.9 — M12 backward-left diagonal walk

Exact parent: `a9f3b0b4bf9527ba6b0e46cc63942f3487f20356`.
Only M12 effective motion changes. M13 remains its existing mirror,
and all 149 other Frank roles, including M10/M11, remain unchanged.

## Reproduced defect
All three live modes advanced the gait by 30.956 radians during
142 stationary ticks at the arena wall. The fixed-phase pose depended
on stale Fighter.walk and the exiting gait had no dedicated fade
metadata. Native fixed-camera poses of the original gait show almost
stationary feet, especially at grown proportions.

## Repair
Project actual signed backward-left translation
(lateral travel minus forward travel, divided by sqrt(2)) onto the
0.64 m stride. Invert only the forward shoe target axis, retaining
lateral stance transfer, calibrated lift, growth width and anatomical
knee plane. A distinct diagonalBackLeft exit flag fades feet on stop
or interrupted windup before accepted impact and KO. Gameplay
movement, hit authority, growth and authoring source remain unchanged.

## Verification contract
Five direct red-to-green regressions exercise all three live modes,
raw cadence independence, alternate support, 2-D world shoe planting,
loop closure, asymmetric growth, stop fade and real accepted attack.
The full 1,014 leg-growth grid and 143 phased skin/contact poses
use unchanged max 4x edge stretch, at most 100 edges over 2x, and p99
<= 1.65, with floor and shoe separation checked on every case.
The 324 six-template contacts cover six growth profiles.
Actual isolation across Frank and six body templates compares
8,525 exact pose hashes: 70 M12 outputs change, 8,455 unrelated
outputs are byte-identical. Public visual evidence adds 63 M12 PNGs
and 126 artist rows without changing the existing image allowlist.

Canonical model, geometry, UVs, textures, joints, skin weights,
authored motion sources, game authority and main are untouched.
Two deterministic local builds matched SHA-256
`60835baf7c46b1de57b46fedc96b976833301df9185ecce1b336697b8fbd85e8`.
All 22 actual non-browser probes passed; local Chromium unavailable.
Static security: zero findings. Public runner qualification is separate.

Local qualification completed: 493/493 unit and regression tests passed,
including all 1,157 strict skin/contact and 324 template cases.
All 48 actual posed-mesh Blender fixed-camera renders inspected,
with visibly improved alternating backward diagonal shoe placement
and preserved silhouette. All 16 after OBJ files reproduced byte
for byte on re-export. Pose and loop endpoints remain coherent.
