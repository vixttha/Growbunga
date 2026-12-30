# v0.0.2.17 — M07 stationary left turn

Exact parent: `cecca2675baa8003ae2e19d53d91db1e20dc5ba7` (M21 with CI-only budget repair). Only M07 and its attributable entry/exit presentation are revised. The approved model, rest mesh, UVs, textures, weights, master skeleton, animation registry and authoritative combat and movement are unchanged.

## Reproduced issues and correction

Exact parent failed 8 of 12 direct regressions: gradual real left yaw did not select M07, opposite snap could retain a stale turn, entry from M08 was lost, the weighted shoe lift was nearly zero, and the actual snap and shared template lift/contact witnesses failed. The corrected bounded wrapped-yaw accumulator recognizes intentional left rotation without treating tiny alternating jitter as a turn. Existing direction and attack authority remain unchanged; M07 takes no authority over actual aim or position. A neutral-source stationary-only adapter uses the validated sequential shoe support solver, keeps one foot supported, blends continuously from/to adjacent poses and settles at the canonical endpoint. The tailored growth-dependent lift, root-relative outward arc and world sole-angle cap prevent the deformation/contact regressions reproduced in intermediate attempts.

## Required verification

- Actual Arena→Timeline→skinned model in all three modes: gradual and snap leftward input, reverse and opposite entry, jitter, zero-time render, movement/attack priority, interruption, rapid reentry and reduced-motion control.
- Static dense skin strain across 1,157 samples and real dynamic strain across 22 growth profiles with two entry lengths, both dynamic-first and static-first instance orders. Actual sole pitch and support across 14 growth profiles; six-template contact gates. Neutral weighted lift ~38.73 mm per shoe, grown approximately 22–25 mm, worst support clearance 0.54 mm, ground no lower than -8 mm.
- Isolation: 56 of 70 target pose matrices changed (14 deliberately preserved, including safe endpoints); 8,455 other matrices identical across Frank and six templates. Baseline hash `b0e65d085be058360994c9e388f72962f5e3d2db024e7b2a4a0af05fedbf8c25`; candidate `85338c7f9d4c2905d835fe8858954b418f262b82333d9bcfba7fc6792fe08f65`.
- Native Blender renders: 96 evaluated runtime snap-pose samples each before/after, 16 static samples each, 32 gradual actual yaw samples each. Fixed front and oblique cameras. The 96 snap and 32 gradual actor x/z/facing/levels are exactly identical between candidates; gradual M07 selection changes from 0/32 to 28/32. Visual review of representative neutral, asymmetric, mirrored and mild/moderate growth shows sequential lift without unintended aim or silhouette changes. These are rendered evaluated runtime meshes, not newly authored Blender Actions.
- Public witness allowlist: 1,752 PNGs and 5,136 artist rows, 63 new M07 witnesses. Verify 1,689 unrelated prior PNGs, 5,010 unrelated artist rows, and 6,990 unrelated raw template rows against exact corrected M21; only M07 contact sheet tile may differ. Compare real public images separately.

## Local evidence

Two independently executed builds produced SHA-256 `5eaa8fd87202e6c52025807bbdb7dd20c9f2a375655acd45628312bc91703686`. Static security: 28 files, 12 rules, zero findings. Local actual nonbrowser mechanical/import probes: 22 passed, zero failed; the actual local browser was unavailable, so public browser evidence remains required. Strict static cold/warm and actual dynamic strain checks passed. No merge or release is authorized.

Final exact local full suite: 623/623 passed, zero failures, skips or cancellations (1,125,686 ms).
