# Animation revision v0.0.2.4 — M06 right strafe

Parent: `e85708296ddb79cb70628195375d333071e2b2de`.
This revision targets the right strafe only. M05 is the preceding
left-strafe revision. M06 shares an authored mirror source, which remains
unchanged; all changes are role-local presentation mechanics.

## Actual defect and mechanical repair

On the exact parent, every real Arena mode reproduced 85 stationary
rightward-walk ticks advancing 18.53 radians. Frank's identical requested
M06 phase still produced different actual skinned shoe positions when
the legacy raw walk counter changed.

- Drive the 0.56 m cycle by actual facing-relative negative lateral
  translation; settle instead of advancing phase when blocked.
- Apply the measured lateral gait solver with reversed phase for M06.
  Keep its original mirrored torso and guard; suppress duplicated raw
  leg swing only for this role.
- Carry signed outgoing lateral gait through the bounded fades into the
  opposite strafe or stop; suppress at attack impact and KO.
- Do not alter the independent locked M05 poses, common authored source,
  model/UV/material/weights, rig, game movement or combat authority.

## Evidence

Four regression tests go red on the exact parent and green on this
revision, including all three Arena modes, alternate foot support,
raw-cadence independence, shoe-gap bound, world-space sole drift, loop,
eleven growth profiles, stop and first-frame M05/M06 direction reversals.

Local 463/463 unit/regression tests, 22/22 non-browser probes, zero static
findings. Standalone deterministic double-build SHA-256:
`0256872a077d61b99807ecb496ae583b86348c01c2a0e6980d6bc1634fa3148f`.

Independent Arena → MotionTimeline → real skinned Frank, 240 fixed ticks
per mode: 402/402 settled moving steps supported, 261 same-stance
world-space sole comparisons, max 0.938 mm slide, 237 settled wall poses
zero subsequent shoe displacement, minimum ground -8.76 mm (existing
9 mm tolerance). No authoritative simulation changes on any sampled pose.

Run identical `tests/m06-isolation-probe.mjs` on parent and candidate with
the same Node/dependencies; compare with `tests/m06-compare-isolation.mjs`.
70 M06 transforms changed, all 8,455 non-target matrices byte-identical,
including M05 (Frank 150, six templates 120 shared).
`tests/m06-render-export.mjs` exports actual posed OBJ geometry for
fixed-camera Blender Workbench diagnostics, not an authored Action bake.
Public evidence adds 63 role-local images (three phases, three views,
seven models) and retains prior evidence. Full qualification remains
separate. Main is untouched.

All 48 Blender diagnostics were rendered and inspected. The lateral stance
opens and closes with actual swing clearance; no visible shoe overlap in
reviewed neutral/grown samples. These are runtime posed mesh diagnostics.
