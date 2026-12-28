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


## Final matrix reconciliation update (2026-12-26)

- CI run `51921617423` exposed a source-edit defect: a literal escaped newline had put `g.step()` inside a line comment. Fixed on this branch; the simulation call is again executable.
- The same run passed 40/40 probes and offline browser smoke on Ubuntu 22, Ubuntu 24, macOS 24 and Windows 22. macOS 24 also passed 40/40 and browser smoke. Windows 24 passed 40/40 but failed the separate browser smoke because Playwright reported `#zoomReset` as not visible.
- Added explicit HUD visibility, camera-tools computed-style and button-bounds diagnostics before camera-control clicks. No forced click is used.
- Updated CI actions to pinned SHAs for checkout v7, setup-node v7 and upload-artifact v7.0.2; bounded verify and browser-smoke step timeouts.
- Dependency audit: no moderate/high/critical advisories; one low esbuild advisory GHSA-g7r4-m6w7-qqqr remains. It affects the Windows development server path; Growbunga uses the esbuild build API and has no dev-server command. No forced breaking dependency update was applied.
- Dedicated Defense Factory/Daybreak SAST scan was unavailable through the connected integration. npm audit must not be represented as source-code SAST.
- Next required gate: rerun the complete six-cell OS/Node matrix on the latest branch head. No merge, PR, tag or release performed.


## Cross-platform reproducibility gate (2026-12-26)

- Prior run `51923715305` passed all six OS/Node cells: 40/40 probes, zero unverified, offline browser smoke passed, dependency audit passed.
- The prior build hashes matched within each runner but Windows differed from Linux/macOS, consistent with Windows checkout line-ending conversion.
- Added `.gitattributes` to enforce LF for text checkouts and preserve binary model/image assets.
- Added six per-runner SHA-256 artifacts and a final cross-platform reproducibility job that requires all six hashes to be identical.
- Added `tests/check-cross-platform-hashes.mjs` to mechanically reconcile the six receipts.
- New final CI run is required; no merge, PR, tag or release authorized.


## Final qualification result (2026-12-26)

- Final candidate commit tested: `2278635585054b210ee9874e1e72b462ba56b47b`.
- Run `51925220231`: all six OS/Node cells passed 41/41 probes; all six offline browser smoke tests passed; dependency audit passed.
- Cross-platform reproducibility job passed: all six runner hashes were byte-identical at `bb69e12f56e695fb751d868d99377e9301e67a95f63cdccc3725f61973013817`.
- Canonical standalone HTML and six hash receipts retained for seven days.
- Created `docs/merge-readiness.md` with the final technical receipts and outstanding gates.
- Automated engineering qualification PASS; merge/release recommendation HOLD pending Phase E, license/distribution review, independent SAST, branch-protection confirmation, camera performance profiling and authoritative DA-01–DA-05 definitions.
- `main` remains `fd752b603e7b0b341709de622b073e0a6188f474`. No PR, merge, tag or release performed.


## v0.1.5 candidate

Adaptive graphics, independent presentation cadence, input ownership and mobile orientation parity; static batching, conservative rigid camera bounds, precise skinned bounds, bounded particle pool and exact word-wise identity comparison. See docs/performance.md for actual measured receipts and limitations. Owner review and fresh exact-head CI required before merge.

- P15-01: fixed-tick logical camera and render-only presentation; permanent 30/60/display parity and imported/large asymmetric rig regressions. P15-02: repeated rendered match/resource plateau. Fresh exact PR CI required; see docs/performance.md.
