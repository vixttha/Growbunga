# Animation revision v0.0.2.3 — M05 left strafe

Parent: `a3d9d120a730d5afd70106c688e1617bab889c9a`. M04
development-qualified on run 52651818559 (four Linux/Windows cells and two
security gates); Mac 24 cancelled before allocation, Mac 22 and repro gate
skipped. No claim of full cross-platform qualification.

## Actual defect and mechanical repair

All three real Arena modes on the parent reproduced 85 stationary lateral
walk ticks advancing 18.53 radians. Frank's requested M05 phase also
depended on the stale raw walk counter. The role shared its original
authored source with M06, so this repair is a role-local runtime adapter
and leaves M06's source and standalone motion untouched.

- Actual facing-relative lateral translation advances phase, a 0.56 m
  cycle; no simulation changes, blocked motion settles.
- The canonical two-bone contact solver targets lateral shoe displacement
  with a stable forward knee plane. A cached actual skinned shoe clearance
  measurement widens the base stance only when necessary to avoid shoe
  intersection. Preserve the original torso/guard.
- Preserve the outgoing M05 gait through the bounded stop/direction fade;
  interrupt after accepted attack impact or KO. No changes to other
  authored roles, model, rig, weights, UVs, texture or gameplay authority.

## Evidence

Four new red-to-green tests cover actual movement in all three modes,
stationary wall, raw cadence independence, alternating support, actual
world-space sole drift, loop seam, stop transition, and eleven growth
profiles including asymmetric legs and all limbs at maximum. 459/459
local tests, 22/22 non-browser probes, zero static findings. Deterministic
double build SHA-256
`0dcc9aaf4e08caa69785c3ad04335cb1107540560b16964bcd5f2d4ae73788d4`.

Independent actual Arena → MotionTimeline → skinned Frank replay, 240
fixed ticks per mode: 402/402 settled moving steps supported; 270 same
stance sole comparisons (maximum 4.3e-8 m), 237 settled wall poses with
zero subsequent shoe displacement, minimum ground -8.76 mm within the
existing 9 mm bound. No simulation mutation.

Run identical `tests/m05-isolation-probe.mjs` on parent and candidate with
same Node/dependencies and compare with `tests/m05-compare-isolation.mjs`:
70 M05 target transforms changed, all 8,455 non-target transforms exactly
identical (Frank 150, six templates 120 each). M06 mirror preserved.

`tests/m05-render-export.mjs` exports actual runtime posed OBJ geometry
for Blender diagnostics, not authored Action changes. Fixed-camera
neutral front/oblique and grown front samples compare 8 phases before
and after. Public verification adds 63 M05 images (.25/.5/.75, three
views, seven models). Previous imagery, raw template samples, all
native Actions and source assets stay unchanged; real public browser
qualification remains separate. Main untouched.

All 48 Blender diagnostics were rendered and inspected: the lateral stance
opens and closes, with real swing clearance and no obvious shoe overlap
in reviewed neutral/grown samples. This is not a full native Action bake.
