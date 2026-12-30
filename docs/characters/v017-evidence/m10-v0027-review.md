# v0.0.2.7 — M10 forward-left diagonal walk

Exact parent: `7745c7ffe83af7bccae5d00068df3c68b120a1b0`.
One shared motion role only; M11 remains its original mirrored role.

## Reproduced defect
All three live modes advanced the raw diagonal walk phase by 30.956
radians over 142 stationary ticks against the arena wall. The posed
skin also depended on stale Fighter.walk at a fixed animation phase.
In actual neutral and grown Blender meshes the old diagonal action
barely moved the feet. No gameplay movement or hit authority changed.

## Repair
Use the actual signed forward-left displacement projection and a fixed
0.64 m stride. The canonical shoe-space targets oppose world travel
during stance, alternate lifted support, and widen from measured
lateral shoe extent without changing model/rig/skin or authored Actions.
Use the existing growth stance knee plane for this role only. The
initial prototype failed the original strict ankle strain limits (up to
8.46× in actual right-ankle skin); smaller lift and pelvis lowering plus
the anatomical knee plane correct that without relaxing gates.
Blend the outgoing shoe solver on stop or attack windup; drop the
presentation layer before impact or KO. The M10 adapter is explicit,
not implicitly inherited by mirrored M11.

## Verification contract
Actual three-mode wall replay, both swing feet and world-space stance,
raw cadence independence, eleven growth configurations, phase loop,
stop fade and accepted attack impact, with unchanged authority.
1,014 leg-grid cases across three arm/head contexts plus 143 phased
growth poses use max4×, <=100 edges over2× and p99<=1.65; floor and
separated supporting shoes checked on every case.
324 actual six-template contact poses across six growth profiles.
Compared 8,525 actual pose hashes across Frank and six templates:
70 target M10 hashes change; all 8,455 non-target hashes are identical.
The loop endpoints deliberately change to the new consistent foot
placement. Public evidence adds 63 M10 fixed-camera images and 126
artist rows; all unrelated prior runtime and artist evidence preserved.
Native model, geometry, textures, rig, source motion library, gameplay
and main remain untouched. Local and public receipts are separate.

Local qualification: 479/479 tests passed; 22/22 actual non-browser
probes passed; static security zero findings. Two builds matched
SHA-256 `fe5d60be0977fb508c2b0a14d62674fff2b7eaa57cc87f4d9ae1e06a7ecc1d6e`.
The full 1,157 skin/contact cases and 324 template contacts passed.
All 48 fixed-camera actual posed mesh renders (neutral front/oblique,
grown front) inspected, with matching re-exported OBJ bytes. The new
walk shows alternating diagonal shoe movement instead of nearly
stationary steps; preserve the original body silhouette and distinct
guard posture. The final full cross-platform runtime/artist verification
is still a separate public runner gate.
