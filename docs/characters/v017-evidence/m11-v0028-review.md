# v0.0.2.8 — M11 forward-right diagonal walk

Exact parent: `3399212d90139dbf1b9d9096b43894cc55d45f20`.
Only the M11 effective motion changes; its shared authored M10 action
and all 149 other Frank roles remain unchanged.

## Reproduced defect
The same measured 142 stationary ticks accrued 30.956 radians of
gait phase in Survival, Boss Fight and Height Race. The mirrored
pose also varied with stale Fighter.walk at fixed phase, and lacked
a role-specific outgoing foot layer. The original gait barely moved
the feet on the grown mesh.

## Repair
Use signed forward-right projection (forward minus lateral travel,
divided by sqrt(2)) and the fixed 0.64 m stride. Reflect the horizontal
shoe target only, not phase or forward travel. Retain the calibrated
diagonal lift, growth-adjusted stance width and anatomical knee plane.
A distinct outgoing M11 metadata flag fades the shoe layer on stop
or attack windup, and drops it before impact and KO. No gameplay
movement, collision, attack or growth authority changed.

## Verification contract
Five direct regressions use all three actual modes, dynamic phase,
alternate swing and supporting shoes, world-space diagonal stance,
loop endpoints, eleven growth profiles, transition and accepted
attack impact. The full 1,014 leg-growth grid and 143 phased
skin/contact poses independently pass max 4x edge stretch, at most
100 edges over 2x, p99 <= 1.65, floor and shoe separation constraints.
324 actual six-template contact poses passed across six growth profiles.
70 target hashes changed and all 8,455 non-target pose hashes were
byte-identical in the 8,525-hash Frank and six-template comparison.
The fixed-camera public evidence adds 63 M11 images and 126 artist
rows. The exact prior image allowlist is preserved.

The canonical model, geometry, UVs, textures, joints, weights,
authoring source motion library, and main remain untouched.
Two local builds were byte-identical, SHA-256
`b9fed319015b7d0f0d8c7f53619b9823dfbcb96631ed6f79be8f2d5815189370`.
All 22 actual non-browser probes passed; local browser unverified
due to unavailable Chromium. Static security: zero findings.
Public runner qualification is separate from local verification.

Local qualification completed: 486/486 unit and regression tests passed,
including the full 1,157 skin/contact and 324 template contact cases.
All 48 actual posed-mesh Blender fixed-camera renders inspected
(neutral front/oblique and grown front), including matching loop
endpoints. The after re-export reproduced all 16 posed OBJ files
byte for byte. The repaired gait alternates diagonal shoe placement
while maintaining the approved silhouette and growth posture.
