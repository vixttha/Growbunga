# Growbunga revision history

**Veraphify installation pending.** The [v0.0.9.6 candidate](https://github.com/vixttha/Veraphify/blob/2ec33af2ed07168793f8ccd3f341596ae9260d54/README.md#L5) passed a local synthetic identity and export check. The [product roadmap](https://github.com/vixttha/Veraphify/blob/2ec33af2ed07168793f8ccd3f341596ae9260d54/docs/product-foundation.md#L26) places adoption in a later checkpoint. No game archive or release has been created.

## Starting source

- Repository [vixttha/Growbunga](https://github.com/vixttha/Growbunga)
- Product branch `main` at [e4b70e22c0aa84dda92bfbc4a55e819478675f77](https://github.com/vixttha/Growbunga/commit/e4b70e22c0aa84dda92bfbc4a55e819478675f77)
- Only tracked file [README.md](https://github.com/vixttha/Growbunga/blob/e4b70e22c0aa84dda92bfbc4a55e819478675f77/README.md#L1), containing the project name.

## Playable source v0.1.0

The [game commit](https://github.com/vixttha/Growbunga/commit/fd752b603e7b0b341709de622b073e0a6188f474) contains 18 tracked files. The HTML is generated locally by `npm run build` and matches the Desktop copy. SHA-256 `3368791367b17c6202ad7832a354d384899a3870563ba36635a790df4e679144`. This is a development snapshot with manual source references.

| Feature | Implementation at the pinned commit | Related checks |
| --- | --- | --- |
| [FEAT-000001](https://github.com/vixttha/Growbunga/blob/fda9b28e5378840d5984c2e027bc43ebfdc2441d/features/records/FEAT-000001.json) | [Height and move caps · src/game/arena.ts L7-25](https://github.com/vixttha/Growbunga/blob/fd752b603e7b0b341709de622b073e0a6188f474/src/game/arena.ts#L7-L25) | GROWTH-001, GROWTH-002 |
| [FEAT-000002](https://github.com/vixttha/Growbunga/blob/fda9b28e5378840d5984c2e027bc43ebfdc2441d/features/records/FEAT-000002.json) | [Attack input and movement · src/main.ts L266-304](https://github.com/vixttha/Growbunga/blob/fd752b603e7b0b341709de622b073e0a6188f474/src/main.ts#L266-L304) | COMBAT-001 |
| [FEAT-000003](https://github.com/vixttha/Growbunga/blob/fda9b28e5378840d5984c2e027bc43ebfdc2441d/features/records/FEAT-000003.json) | [Camera fit · src/scene/view.ts L193-220](https://github.com/vixttha/Growbunga/blob/fd752b603e7b0b341709de622b073e0a6188f474/src/scene/view.ts#L193-L220) | CAMERA-001 |
| [FEAT-000004](https://github.com/vixttha/Growbunga/blob/fda9b28e5378840d5984c2e027bc43ebfdc2441d/features/records/FEAT-000004.json) | [Roster · src/characters/mascot.ts L89-166](https://github.com/vixttha/Growbunga/blob/fd752b603e7b0b341709de622b073e0a6188f474/src/characters/mascot.ts#L89-L166) | ROSTER-001 |
| [FEAT-000005](https://github.com/vixttha/Growbunga/blob/fda9b28e5378840d5984c2e027bc43ebfdc2441d/features/records/FEAT-000005.json) | [Local GLB · src/characters/import.ts L58-145](https://github.com/vixttha/Growbunga/blob/fd752b603e7b0b341709de622b073e0a6188f474/src/characters/import.ts#L58-L145) | IMPORT-001, IMPORT-002 |
| [FEAT-000006](https://github.com/vixttha/Growbunga/blob/fda9b28e5378840d5984c2e027bc43ebfdc2441d/features/records/FEAT-000006.json) | [Survival record · src/main.ts L70-90](https://github.com/vixttha/Growbunga/blob/fd752b603e7b0b341709de622b073e0a6188f474/src/main.ts#L70-L90) | SURVIVAL-001, SURVIVAL-RETRY |
| [FEAT-000007](https://github.com/vixttha/Growbunga/blob/fda9b28e5378840d5984c2e027bc43ebfdc2441d/features/records/FEAT-000007.json) | [Boss Fight · src/game/arena.ts L90-109](https://github.com/vixttha/Growbunga/blob/fd752b603e7b0b341709de622b073e0a6188f474/src/game/arena.ts#L90-L109) | BOSS-001 |
| [FEAT-000008](https://github.com/vixttha/Growbunga/blob/fda9b28e5378840d5984c2e027bc43ebfdc2441d/features/records/FEAT-000008.json) | [Height Race · src/game/arena.ts L233-244](https://github.com/vixttha/Growbunga/blob/fd752b603e7b0b341709de622b073e0a6188f474/src/game/arena.ts#L233-L244) | RACE-001, RACE-002 |
| [FEAT-000009](https://github.com/vixttha/Growbunga/blob/fda9b28e5378840d5984c2e027bc43ebfdc2441d/features/records/FEAT-000009.json) | [Impact effects · src/main.ts L70-82](https://github.com/vixttha/Growbunga/blob/fd752b603e7b0b341709de622b073e0a6188f474/src/main.ts#L70-L82) | EFFECTS-001 |
| [FEAT-000010](https://github.com/vixttha/Growbunga/blob/fda9b28e5378840d5984c2e027bc43ebfdc2441d/features/records/FEAT-000010.json) | [Offline build · build.mjs L5-25](https://github.com/vixttha/Growbunga/blob/fd752b603e7b0b341709de622b073e0a6188f474/build.mjs#L5-L25) | OFFLINE-001, OFFLINE-002 |

## Evidence and limitations

- [Game tests](https://github.com/vixttha/Growbunga/blob/fd752b603e7b0b341709de622b073e0a6188f474/tests/arena.test.mjs#L13-L92) passed six checks with `npm test`. The [vault run](https://github.com/vixttha/Growbunga/blob/196bd6c0965dd382be852bd545e474ab13e23ce7/runs/fd752b6.md) records 14 passing, 3 partial and 15 failing probes. See [issue #1 research](https://github.com/vixttha/Growbunga/blob/196bd6c0965dd382be852bd545e474ab13e23ce7/issues/1.md) for the 21 findings.
- [Build inputs](https://github.com/vixttha/Growbunga/blob/fd752b603e7b0b341709de622b073e0a6188f474/package-lock.json) and [technology inventory](https://github.com/vixttha/Growbunga/blob/569db6fe71d2c8bcf3b52b6d85733f1995c2e9c9/README.md) describe the environment. The [PolyForm Strict license](https://github.com/vixttha/Growbunga/blob/fd752b603e7b0b341709de622b073e0a6188f474/LICENSE) applies to Growbunga's original files.
- The [BART installation](https://github.com/vixttha/Growbunga/tree/d14b94ace6d8d8aa26c51a81c8a6b216d9bd650f) belongs to a separate history. The playable build uses procedural models. Preserve this snapshot when future candidate assets or game fixes arrive.
