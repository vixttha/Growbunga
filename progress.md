Original prompt: create a game were everyime u kill someone u get talller i want full ai slop create a folder on my desktop andd name it connected to this game

Growbunga is a standalone browser brawler. The agreed plan covers independent limb growth, three modes, custom GLB fighters and an offline Desktop build. Source lives on main with separate project records on five branches.

The first playable version includes the arena, three procedural food fighters, mouse aim, all five attacks, growth, enemy combat, three modes, browser narration, impact sounds and a local GLB joint editor. Run npm test for the arena rules and npm run build for the self-contained HTML.

Checked the first kill, pause, movement, defeat, camera at 30 kills and a synthetic GLB in offline Chromium. The first camera pass hid close enemies. Added proximity markers and adjusted the camera. Survival now increases enemy health and attack frequency in later waves.

Future checks include testing more third-party skeleton layouts, confirming local narration voices on additional browsers and tuning later waves based on player feedback.


## v0.1.1 final hardening pipeline (2026-12-26)

- Owner authorized combined sequential remediation, parallel cross-platform CI, release gates and continuous verification.
- Work is isolated on `pipeline/v0.1.1-hardening`, based on `v0.1.1-phases-a-d` at `f77d06b`; `main` remains untouched.
- W-01 pause/resume smoke assertion now checks the frozen clock before resume and separately verifies resumed progression.
- R-01 GLB validation now checks container header, chunk boundaries, JSON, embedded buffer lengths and external URI rejection; adversarial fixtures added.
- R-02 local voice loading retries on `voiceschanged` without using remote voices.
- R-03 terminal game state suspends Web Audio; offline speech remains separate.
- R-04 confirmed existing `clockStep` behavior keeps Height Race time real-time during hit-stop; regression test added.
- R-05 camera-fit bounds and vector scratch objects are reused; per-frame hierarchy traversal remains and needs profiling before any speedup claim.
- R-06 package/lockfile version is 0.1.1; supported Node range is 22.6+ or 24 LTS.
- Permanent CI covers Ubuntu/Windows/macOS × Node 22/24, deterministic builds, unit tests, browser verification, offline smoke tests, dependency audit and seven-day artifact retention.
- Full details and remaining evidence gates: `docs/engineering-pipeline.md`.
- No PR, merge, tag or release authorized. Final candidate must pass all gates and independent audit before owner decision.
