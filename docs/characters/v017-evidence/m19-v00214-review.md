# v0.0.2.14 — M19 forward-to-right direction change

Exact parent: `5ebfd8469290c78b3c3f43cb2e807c166fb2aef4` (M18 test-only security correction).
Only M19 presentation and its incoming/outgoing transition records are revised. M18's authored source and effective poses remain unchanged. The canonical asset, weights, UVs, textures, geometry, authoritative combat and movement code, and main are untouched.

## Observed defects and correction

The exact parent reproduced nine direct failures, including a 52.535 mm first-frame pop, advancing phase at a blocked wall, dependency on raw walk cadence, missing interruption exit, and neutral/grown world-space sole skating. Across 24 actual mode/growth/incoming-gait cases the largest observed planted drift was 168.351 mm. The old neutral endpoint failed to match either calibrated M06 plant. The original sole-pitch and six-template contact controls were green and remain requirements.

M19 now drives its signed phase from actual rightward translation and captures the preceding composed presentation. The same directional distance feeds the two-step contact solver. A right turn has its own exit identity, bounded capture and replay, without reauthoring the M18 shared source. A repeated rapid right-turn reentry was independently reproduced as an alternate-frame 302 mm pop. Full-weight exit reentry resumes the exact original phase and source. Partial exit history is bounded to four prior layers; sustained pathological reentry falls back to actual M06 with the outgoing support intact, then recovers after a settled forward gait.

A numerical contact pass alone was insufficient. Early right-side candidates had excessive ankle strain, grown sole skating and template gap loss. The accepted candidate uses a staged transfer and actual weighted outsole-centroid correction for grown runtime poses, conservative static travel and lateral separation for the creator templates, and growth-aware local ankle orientation preservation with a smooth inner-leg seed and destination settle. These changes preserve the prior skin strain while preventing a toe-up or seated pose. The test probes use actual skinned vertices, not just ankle bounds or synthetic pose data.

## Verification contract

- Actual three-mode direction selection, stationary wall hold, fixed-phase cadence independence and root-relative first/last continuity.
- Neutral, both asymmetric growth orientations, and mild/moderate right-leg growth retain planted support through actual turns; interruption into stop, reverse, attack or settled M06 remains continuous. Twenty repeated interrupted right turns in each of three growth profiles exercise bounded fallback and recovery.
- Actual heel-to-toe outsole samples across ten growth profiles and 13 static phases, plus actual incoming gait variations; no reduced-motion or simulation-state mutation.
- The original strict static Frank strain thresholds, 1,157 static growth samples, dynamic strain for 22 growth profiles and two entry lengths, and 324 template support/gap/ground samples.
- Reproducible same-node pose isolation: 70 M19 changed poses; 8,455 non-M19 matrices byte-identical (Frank and six shared templates). M18's existing regression suite remains intact.
- Fixed native Blender Workbench pose-grid comparison and actual Arena-sampled posed mesh exports for neutral, asymmetric grown, mild and moderate growth. Actor x/z/levels are unchanged across actual before/after records; fixed native grids are not a claim that a gameplay-generated Blender Action was baked.
- Expanded exact public witness allowlist: 1,581 PNGs, 4,842 artist rows, 63 M19 images (54 newly required). Compare all unchanged older role images and unrelated raw template/artist rows against the actual corrected M18 artifact; public CI results must be verified before final qualification.

## Local evidence

Final role isolation SHA-256: `6b5764a5dbd80d28c84ea8be0191b94904d2294133cb4fd4012207a95e75598b`.

Baseline role isolation SHA-256: `cd2266e7bdea0151f1b0ddfc3a09cfbe4e2083df426828f95ac2d9de0ecc830a`. Final static and real-mechanics witnesses are generated using the committed test/export scripts. Native and browser evidence are distinct; a missing local browser is not a pass. The exact public run will establish the browser/cross-platform qualification separately.

Final local suite: 558/558 passed, zero failures/skips/cancellations. Actual native fixed grids: 40 final neutral/grown views and 64 additional mild/moderate before/after views manually reviewed; 16 repeated static OBJ bytes exact, 32 actual actor trajectories preserved.

Two deterministic local builds: `d59f57ba2cc748371d012a0db91220003b39cb68283d44a594433e4445e5da9a`. Local static security: 28 files, 12 rules, zero findings; 22 nonbrowser mechanical/import probes pass; one local browser environment unavailable. No merge or release is authorized.
