# v0.0.2.18 — M08 stationary right turn

Exact parent: `c5172b098f773f21568dda146808600d44b24d12` (M07 verification-only successor). The underlying animation predecessor `583f1cf4f0e03ea63a032ddeef65233d8e607663` differs from the exact parent only in the CodeQL test assignment cleanup, the allocated Mac job budget, a CI policy regression and its evidence document. Only M08 and its attributable entry/exit presentation are revised. The approved model, rest mesh, UVs, textures, weights, master skeleton, animation registry and authoritative combat and movement remain unchanged.

## Reproduced issues and correction

Exact predecessor failed 6/14 direct tests: deliberate gradual right aim in all three modes did not select M08; weighted alternating shoe lift, actual snap foot lift and six-template contact witnesses failed. The rightward wrapped-yaw accumulator recognizes deliberate gradual rotation, clears opposite or stale input, and respects movement, hit/attack and other higher-priority presentation. The existing calibrated stationary support solver is used in a right-leading, neutral-source role-local adapter. A distinct right-tagged exit preserves the outgoing presentation. The first implementation exposed discontinuities on rapid alternating left/right reentry in both M07 and M08. The corrected fade preserves an outgoing step whose visible weight dominates the phase-zero new turn, instead of dropping its contact instantly. Both prior M07 and new M08 continuity and isolation checks pass.

## Required verification

- Direct actual Arena→Timeline→skinned model tests in Survival, Boss Fight, Height Race; gradual/snap yaw, immediate reversal/entry, jitter, zero-time display, movement/attack priority, reduced-motion and rapid reentry. The right-tagged outgoing state is checked directly.
- Static dense skin strain across 1,157 samples in both cold/warm order and actual dynamic strain across 22 growth profiles with two entry lengths; separate outsole orientation across 14 growth profiles; 324 supported six-template poses. Neutral measured lift 38.73 mm both shoes, mild ~29.7–30.7 mm, moderate ~24.3–24.9 mm, grown ~22.8–25.2 mm. Worst minimum support clearance 0.54 mm, floor no lower than -8 mm. Prior M07 strict tests pass under the new exact source.
- Isolation: 56 of 70 target matrices changed, 14 intentionally preserved including endpoints; 8,455 other matrices identical across Frank and six templates. Baseline SHA-256 `85338c7f9d4c2905d835fe8858954b418f262b82333d9bcfba7fc6792fe08f65`; candidate `b93dee86f4e87429e3c5095132c1e784b3910af49b21c24eec3befb0043110f9`.
- Native fixed-camera Blender comparison: 96 actual snap pose samples, 16 static and 32 gradual pose samples per candidate; 24 snap, eight static and eight gradual grids across before/after. Actual actor x/z/facing/levels are exact for all 96 snap and 32 gradual records; gradual M08 selection changes from 0/32 to 28/32. Representative neutral, mild-left/right, moderate, asymmetric/mirrored grown views were examined: the alternate steps are deliberately small on growth, and the prior idle-swinging gradual yaw is replaced by deliberate turning. Larger gloves can obscure shoes; the weighted geometry and outsole checks independently verify support. These are evaluated runtime meshes rendered in Blender, not newly authored editable Actions.
- Public witness allowlist: 1,815 PNGs and 5,262 artist rows, 63 new M08 witnesses; independently compare all 1,752 prior images and 5,136 unrelated artist rows byte-for-byte, 6,990 unrelated raw template samples excluding timing, and constrain contact-sheet changes to the M08 tile.

## Local evidence

Two clean builds produced identical SHA-256 `0b1b201dd813ac5baae7a4098dde4eade757681bdc9134f5a2b9862bbadf4ace`. Static security: 28 files, 12 rules, zero findings. Local actual nonbrowser probes 22 passed, zero failed; browser unavailable locally and must be proven publicly. Direct combined prior-M07/new-M08/contact/artist policy tests 39/39 and targeted reentry after test-only cleanup 2/2 passed. No merge or release is authorized.

Final exact local full suite: 641/641 passed, zero failures, skips or cancellations (1,229,373 ms).

After rebasing solely onto the verification-only predecessor, the exact final local suite passed 642/642, zero failures, skips or cancellations (1,092,156 ms). Both clean builds and the two entire isolation-pose files retained their SHA-256 values above.
