# Frank FRK27 — v0.0.2.26 Festival Footwork
Scope: one exclusive Frank role only. Exact predecessor eeb334c19bb34618a51be483aa7130ddc8cc9e21. Shared choreography, other 149 roles, canonical asset and master rig are preserved. No authoritative movement, hit or combo changes.

## Reproduced defects
- Planned forward beats at phases 0.15 and 0.50 did not lift the full sneaker on the actual posed mesh (negative heel/toe lift across eight growth profiles).
- Interrupting the signature discarded its contact state. Giant gloves intersected sneakers in multiple active poses.
- 13 of 20 direct tests failed on the exact predecessor. Existing grown-reference strain tests remain mandatory; the older D02 raw metric is not interchangeable with the current reference.

## Corrective design
- Preserve original source/registry and upper-body cues in a role-local overlay; replace only the leg tracks with two distinct forward lift-and-return steps at the original beats. Support foot stays grounded, actual movement authority unchanged.
- Reuse the existing bounded contact solver with a separate festival-only style. No changes to other style coefficients. Fade out the actual outgoing leg state on movement or accepted attack; reduced-motion remains bounded.
- Apply a growth-only shoulder clearance margin throughout the active role, returning to the original stance at entry/exit.

## Evidence
- Actual eight-profile 808-sample outsole sweep: 43.32–57.27 mm peak full-shoe lift, 52.00–123.53 mm forward displacement, less than 0.001 mm opposite support drift at the beat, zero double-unsupported samples.
- Twenty direct tests pass on this local candidate. All 10 target pose hashes changed; 8,515 non-target hashes are exact.
- All 60 actual posed mesh renders reviewed using the same per-profile fixed camera. Active grow-profile BVH intersections (120/66/129/80 and 70/141/130/72) reduced to zero; the pre-existing shared idle overlaps at frames 137/138 remain exactly 135/141 and are outside this one-role edit.
- Strict actual interruption strain passed; two reproducible local HTML builds SHA-256 83338bc02099281b61c71dba420b3ad206d58af1c777f28a685033dc15d02e6d. Static security zero findings; 22 non-browser probes pass, local Chromium unavailable. Dense strain and full local regressions remain separately tracked, as does exact draft public qualification. No release certification is claimed here.
