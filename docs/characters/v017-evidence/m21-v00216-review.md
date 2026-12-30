# v0.0.2.16 — M21 backward-to-right direction change

Exact parent: `451b7c55e85d3342a1e3b7270f1c2a3d744ca416` (M20). Only M21 and its attributable incoming/outgoing presentation layers are revised. The approved model, source geometry, UVs, textures, weights, animation registry, authoritative combat and movement are unchanged.

## Reproduced issues and correction

Actual parent: up to 45.274 mm first-frame ankle pop; raw walk cadence coupling; phase advancing at the arena wall; missing directional exit markers and bounded rapid reentry; maximum minimum planted drift 127.707 mm. GB-T01 grown phase .25 left both soles unsupported (36.221 and 124.364 mm). Existing actual dynamic strain and heel/toe angle controls remain mandatory. The neutral endpoint was not the calibrated M06 plant.

M21 now samples the exact preceding backward gait, advances with actual signed rightward travel, and preserves grounded support through a two-stage lateral step. The distinct back-plus-right exit avoids treating the pose as M19 or M20. Stop, attack, reverse, and subsequent forward-turn layers preserve the captured visible source. Bounded partial reentry safely settles before recovery. Moderate right-leg growth revealed a strain increase in the first repair; preserve its entry ankle only within the existing moderate range. A milder hold for backward-right reduces late-frame mild-grown shoe drift without double-applying forward-right compensation. The prior forward-right and backward-left standalone roles retain their exact poses.

## Required verification

- Three actual game modes; 24 mode/growth/entry turn boundaries; neutral, asymmetrically grown, mirrored-grown, mild and moderate actual foot contact; cadence independence and wall freeze.
- Reduced-motion continuity, settled/stop/attack/reverse handoff, same-direction bounded reentry and mixed-direction turn transitions.
- Static dense skin strain across 1,157 samples and actual dynamic strain across 22 growth profiles with two entry lengths, in both dynamic-first and static-first instance order. Actual sole orientation across 14 growth profiles and 324 supported six-template poses.
- Isolation: 70 target pose matrices changed, 8,455 other matrices identical across Frank and six templates. SHA-256 baseline `4fa6599ca911056035a5e02587be8b102404af4e9088ce8c154efd72fa35bbc5`; candidate `b0e65d085be058360994c9e388f72962f5e3d2db024e7b2a4a0af05fedbf8c25`.
- Fixed-grid native Blender review: 40 main final views and 96 additional mild-left, mild-right and moderate before/after views; 40 actual actor position/level records exact. Rendered evaluated runtime meshes, not newly authored Blender Actions. Clearer stance transfer, one lifted shoe at a time, growth-dependent movement remains smaller.
- Public witness allowlist: 1,689 PNGs and 5,010 artist rows, 63 M21 images (54 new). Exact unrelated prior images, row identities and six-template contact tile isolation must be independently verified against M20.

## Local evidence

Two independently executed builds produced SHA-256 `e6a4368fc65b3ec2bc68b83f82d1de8d7011e7e294869d318a1674502e4514e2`. Static security: 28 files, 12 rules, zero findings. Local mechanical/import probes: 22 passed, zero failed, one actual browser environment unavailable. Public browser and OS certification are separate. Final exact full suite: 604/604 passed, zero failures, skips or cancellations. No merge or release is authorized.
