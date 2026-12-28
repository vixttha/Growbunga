# Growbunga technology inventory

# Growbunga technology plan

**Code-Stack installation pending.** The [v0.0.3.4 source reviewed](https://github.com/vixttha/Code-Stack/blob/60546fa78456211b94df660683b11e0e529e7b24/README.md#L11) is in development. Its [installation procedure](https://github.com/vixttha/Code-Stack/blob/60546fa78456211b94df660683b11e0e529e7b24/LIFECYCLE.md#L7) requires a reviewed published package. The three local foundation checks passed on that source.

## Playable baseline

[Growbunga v0.1.0](https://github.com/vixttha/Growbunga/commit/fd752b603e7b0b341709de622b073e0a6188f474) uses Node 24.14.0 and npm for the verified local build. [Package declarations](https://github.com/vixttha/Growbunga/blob/fd752b603e7b0b341709de622b073e0a6188f474/package.json#L7-L19) and [lockfile](https://github.com/vixttha/Growbunga/blob/fd752b603e7b0b341709de622b073e0a6188f474/package-lock.json) pin the tools. The [feature records](https://github.com/vixttha/Growbunga/blob/fda9b28e5378840d5984c2e027bc43ebfdc2441d/features/INDEX.md) and [test run](https://github.com/vixttha/Growbunga/blob/196bd6c0965dd382be852bd545e474ab13e23ce7/runs/fd752b6.md) describe current behavior and limitations.

| Component | Actual implementation | Verification or open issue |
| --- | --- | --- |
| TypeScript 5.9.3 | [Game rules](https://github.com/vixttha/Growbunga/blob/fd752b603e7b0b341709de622b073e0a6188f474/src/game/arena.ts) and [entry point](https://github.com/vixttha/Growbunga/blob/fd752b603e7b0b341709de622b073e0a6188f474/src/main.ts) | Type checking passed. Six arena tests passed. Issue #1 covers attack order, knockback and race priority. |
| Three.js 0.183.2 | [Procedural fighters](https://github.com/vixttha/Growbunga/blob/fd752b603e7b0b341709de622b073e0a6188f474/src/characters/mascot.ts), [city](https://github.com/vixttha/Growbunga/blob/fd752b603e7b0b341709de622b073e0a6188f474/src/scene/city.ts) and [camera](https://github.com/vixttha/Growbunga/blob/fd752b603e7b0b341709de622b073e0a6188f474/src/scene/view.ts) | Three built-ins. Extreme growth clips the head and feet. |
| Three.js GLTFLoader and SkeletonUtils | [Embedded GLB import](https://github.com/vixttha/Growbunga/blob/fd752b603e7b0b341709de622b073e0a6188f474/src/characters/import.ts) with manual mapping | Synthetic fixture passed; incompatible mapping and stale requests reproduced. |
| HTML and CSS | [Controls and HUD](https://github.com/vixttha/Growbunga/blob/fd752b603e7b0b341709de622b073e0a6188f474/src/index.html) with [responsive styles](https://github.com/vixttha/Growbunga/blob/fd752b603e7b0b341709de622b073e0a6188f474/src/ui/game.css) | Desktop interactions passed. The narrow HUD overlaps at 320 px. |
| Web Audio and speech synthesis | [Impact sounds and narration](https://github.com/vixttha/Growbunga/blob/fd752b603e7b0b341709de622b073e0a6188f474/src/audio/sound.ts) | A failed AudioContext blocks startup. Local voice availability varies. |
| esbuild 0.27.4 | [Single-file build](https://github.com/vixttha/Growbunga/blob/fd752b603e7b0b341709de622b073e0a6188f474/build.mjs) | Offline HTML matched the Desktop copy. SHA-256 `3368791367b17c6202ad7832a354d384899a3870563ba36635a790df4e679144`. |
| Node test runner and Playwright 1.60.0 | [Arena suite](https://github.com/vixttha/Growbunga/blob/fd752b603e7b0b341709de622b073e0a6188f474/tests/arena.test.mjs) and [vault probes](https://github.com/vixttha/Growbunga/blob/196bd6c0965dd382be852bd545e474ab13e23ce7/checks/run.mjs) | Chromium 148.0.7778.96 offline. The vault contains separate regression checks. |

## Asset pipeline

The build creates meshes, textures and sound effects in code. [BART](https://github.com/vixttha/Growbunga/tree/d14b94ace6d8d8aa26c51a81c8a6b216d9bd650f) is an independent authoring toolkit. [Issue #1](https://github.com/vixttha/Growbunga/issues/1) proposes Blender-authored assets for a future update. The current game has no Blender runtime or bundled production GLB. Keep that asset workflow separate from the browser build.


## Growbunga adoption status

See [READINESS.md](READINESS.md) for the exact installation status, licensing/publication blockers and conditions required before adoption.

## Candidate technology observation — 2026-12-28

Manual inventory only, not a native Code Stack receipt or new decision. The current main remains [664d5b73](https://github.com/vixttha/Growbunga/commit/664d5b73ca4eb6e4ea6326282785aa9f38b928b7) (v0.1.5 plus R10); the isolated [v0.1.6 candidate](https://github.com/vixttha/Growbunga/commit/36a2dbdd4be28b2fc0e0e6c489d3ea97316232f1) passed all nine public checks in [run 52391916481](https://github.com/vixttha/Growbunga/actions/runs/52391916481). The exact candidate package declarations lock TypeScript 5.9.3, Three.js 0.183.2, esbuild 0.28.2, Playwright 1.66.1, Node 24.24.0 and 22.24.0; HTML/CSS, JSON, YAML and JavaScript support the existing browser game and build. The standard public runner suite verifies Linux, Windows and real macOS ARM64/Chromium (Node 24 also WebKit). Six standalone outputs match SHA-256 df94a273223d0055bfe0b5581273b4a867884fc900d6b9c7ce227b54426f64d9. No new runtime model, service or language is introduced. No main merge, deployment, release permission or formal hardware certification asserted; native Code Stack installation blockers remain unchanged.

## Merged main observation — 2026-12-28

Manual adopter observation only; this supersedes the candidate observation for current main, never its historical proof. [Main 97b60d65](https://github.com/vixttha/Growbunga/commit/97b60d65bb4bff702a1ca4e72090b7165114c509), tree `823441865a473b06ab5d22bd286250c6f42dc393`, is the owner-approved merge of PR #15. [Fresh main run 52406534118](https://github.com/vixttha/Growbunga/actions/runs/52406534118) passed all nine checks, both actual Mac Node cells, six identical builds, 257 tests per cell and zero CodeQL findings. The only post-candidate repair retained the existing protected check names without altering the actual test logic, game bytes or protection rules. Current evidence: [Lydite exact main receipt](https://github.com/vixttha/Growbunga/blob/f84f83e5429bf203205c043fdbd24480ebd1db4d/runs/v0.1.6-main.md), [Provenistem exact main records](https://github.com/vixttha/Growbunga/tree/062f7adc1c40a3d6dadcdea529bc9306fb9b47da), [native Veraphify main snapshot](https://github.com/vixttha/Growbunga/tree/aba8b6e346af1255d0b18358637683f03d622074/state/growbunga-v016-main). Existing reuse/publication blockers remain; no native engine installation or release claim.
