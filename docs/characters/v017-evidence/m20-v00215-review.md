# v0.0.2.15 — M20 backward-to-left direction change

Exact parent: `3766b627bcea1ee212d2e3c0e060e69b8ec1f720` (M19). Only M20 and its attributable incoming/outgoing presentation layers are revised. The approved model, source geometry, UVs, textures, weights, animation registry and authoritative combat/movement are unchanged.

## Reproduced issues and correction

The actual parent reproduced a 45.274 mm first-frame pop, raw walk cadence coupling, phase advancement at the wall, missing turn exits and neutral/mirrored/moderate-grown plant drift. The neutral turn reached neither calibrated M05 plant. The previous actual strain, sole pitch and six-template clearance controls were green; they remain mandatory.

The backward-specific support transition samples the exact preceding M04 pose and composes any active prior direction-change exit. The signed lateral travel advances a bounded phase, including a stationary wall freeze. Actual weighted outsole centroids support asymmetric growth, with a staged transfer and local ankle deformation protection for mild growth. The outgoing M20 has a distinct back marker; stop, attack, reverse and subsequent M18/M19 preserve the visible source. Unbounded partial reentry falls back to settled M05, then recovers after backward gait. Earlier variants that caused mild growth strain or toe-up sole pitch were rejected. No authoritative mechanics, damage geometry or player state changes.

## Required verification

- Three game modes, 24 real entry/growth/mode boundaries, actual neutral and asymmetric planted support, mild and moderate growth, cadence independence and wall freeze.
- Reduced-motion continuity, settled/stop/attack/reverse handoff, cross-turn continuity and repeated reentry (bounded four captured partial layers).
- Static dense skin strain across 1,157 samples and actual dynamic strain across 22 growth profiles with two entry lengths, in both dynamic-first and static-first instance order. Actual heel/toe witnesses across fourteen growth profiles plus 324 six-template supported poses.
- Isolation: 70 target pose matrices changed; 8,455 other matrices identical across Frank and six template models. Baseline SHA-256 `de26e4744d75165e593e36976f787d0c365ceaa4069030278b868ca58b19f06e`; target matrix SHA-256 `5384dcd6046a9dd77b8dfad198950d7fc4fd44bc49be7a7950b0a35057ff0a8b`.
- Fixed-grid native Blender renders: 40 neutral/grown final views and 96 mild-left, mild-right and moderate actual before/after views; 40 actual source actor position/level records unchanged. These are fixed-camera native renders of actual posed exports, not authored Blender Actions.
- Public witness allowlist: 1,635 PNGs and 4,926 artist rows, 63 M20 images (54 new). Compare old unrelated images, raw template/artist rows and contact tiles against the exact M19 artifact before public qualification.

## Local evidence

Two independently executed builds produced SHA-256 `003644891c606b323f75fa01e67b7f086bcd6f9bbed7f9a9e891b1207f204ba8`. Static security: 28 files, 12 rules, zero findings. Local mechanical and import probes: 22 passed, zero failed, one actual browser environment unavailable. Public browser and OS certification are separate. Final exact full suite: 581/581 passed, zero failures, skips or cancellations. No merge or release is authorized.
