# Growbunga v0.1.2 — Post-merge audit and permanent safeguards

Date: 2026-12-26. This is the repository-tracked successor to the earlier local implementation plan. Historical qualification documents remain intact; the current facts below supersede their pre-merge status statements.

## 1. Immutable baseline and authority

- Merged PR: #2, exact qualified head `51d1313b7b40b9666af8f41ff6982063eef35d0d`; PR run [51931441411](https://github.com/vixttha/Growbunga/actions/runs/51931441411) passed nine jobs.
- Signed merge commit on main: `90d8330e6ae33121142b853d5e2ca49ba162248c`; tree `b4415ccbe19b5fd6bb4f1a7d8781688a64a91f87`.
- Previous main: `fd752b603e7b0b341709de622b073e0a6188f474`.
- One development agent; Head → Worker → Validate → Internal Auditor → Head. Free public GitHub-hosted runners only. Preserve historical branches and Phase E. No new release/tag or main merge without the owner gate.
- Corrective branch: `audit/v0.1.2-post-merge-safeguards`. No version change.

## 2. Evidence and independent checks

- Post-merge run [51931881046](https://github.com/vixttha/Growbunga/actions/runs/51931881046) targets the exact signed merge. At audit checkpoint: Ubuntu 22/24, Windows 22/24 and macOS 24 each passed 41 probes (0 fail, 0 unverified), offline browser smoke (0 page/console errors), two matching builds and unit tests; dependency/static scan and CodeQL execution passed. macOS 22 queued; final hash job not yet complete. Do not mark the main run green until both finish.
- Downloaded the canonical main artifact 17906125754 and independently hashed the actual HTML: `bb69e12f56e695fb751d868d99377e9301e67a95f63cdccc3725f61973013817`. Local rebuilt HTML matches exactly. This also matches all five completed runner logs.
- Downloaded and parsed main CodeQL SARIF artifact 17905557669: successful extraction/invocation; three `js/unused-local-variable` quality results (Fighter in import.ts; Vector3 and validateMapping in verify.mjs). No security query findings in that report. This is not evidence of absence of all vulnerabilities.
- Dependency logs: one known low esbuild dev-server advisory; no high/critical advisory reported; offline build API only. Static source scan 0 findings, 10 files, 12 regex rules.
- Local corrective candidate: 26/26 unit tests; static scan pass; build pass; canonical HTML SHA-256 unchanged. Local verify: 22 mechanical/import probes passed, browser environment unavailable (Chromium wrapper lacks executable; Playwright CDN denied). Browser checks require GitHub-hosted CI rather than claiming a local pass.
- Local negative controls: actual SARIF correctly rejected; zero-result synthetic counterpart passes; incomplete/unsuccessful/foreign results rejected; correct six hash receipts pass, mismatched and substituted runner receipts fail.

## 3. Full PR #2 review and finding register

Inventory: 25 changed files. Review coverage: workflow, line ending policy, package/lock, README and pipeline/qualification/progress records; arena mechanics, imports/ownership, procedural rig, audio, scene/camera, HTML/CSS and main input/lifecycle; arena/camera/regression tests, generated GLB fixture, browser smoke, verification, static security and hash comparison.

| ID | Finding / evidence | Disposition |
| --- | --- | --- |
| PM-01 | Main had no protected branch or ruleset; all nine exact Actions contexts observed. | BLOCKED: configured classic main-only protection in GitHub UI, but save requires owner sudo re-authentication. Re-read settings/API after owner confirms; enforcement not yet claimed. |
| PM-02 | CodeQL job previously succeeded regardless of SARIF findings (artifact-only). | Corrective branch adds fail-closed zero-finding policy, retained raw SARIF, three automated policy tests and removes all three observed unused imports. Await new CI. |
| PM-03 | Hash gate checked number and equality but not six exact matrix identities. | Corrective branch asserts exact six expected artifact names; accepts valid fixture and rejects substituted/mismatched receipts. |
| PM-04 | Browser smoke did not honor the Chromium override supported by verify. | Corrective branch accepts same explicit environment variable; default CI behavior unchanged. Await browser CI. |
| PM-05 | Pre-merge documentation contradicted actual merged main and had stale CI statements. | This plan supersedes them without rewriting historical receipts; final evidence appended after CI. |
| PM-06 | GLB byte cap (32 MiB) is not a decoded mesh/texture/node/accessor resource budget. Import can allocate expensive decoded geometry or textures; per-frame precise mesh traversal also remains. | OPEN: bounded-resource contract, malformed/complex GLB stress tests, cleanup and performance profiling before unrestricted public import claims. No Phase E assets touched. |
| PM-07 | Real production mascot assets and hardware profiling are not established by synthetic fixtures or CI. | OPEN: Phase E and physical-device performance/compatibility remain separately scoped. |
| PM-08 | DA-01–05 mapping is recorded in merge-readiness, but historical owner ratification wording was not independently confirmed. | OPEN governance clarification; preserve working technical probes and documented mapping. Do not invent approval. |
| PM-09 | CI completion is not an owner approval, and scans do not establish security exhaustiveness. | Owner gate remains required; no release tag. |

Existing behavior verified by tests/logs: +21cm canonical progression, independent limbs, all modes, multi-hit/terminal priority, corpse lifecycle, bounded particles and input, reduced motion, local-only audio, offline/storage-denied behavior, camera fit and synthetic weighted/rigid GLB import. No confirmed new gameplay regression in observed checks; untested edge cases remain. No claim of mobile/touch or all exporters support.

## 4. Permanent protection configuration

Scope main only: require pull request; require status checks and latest base; require resolved conversations; disable force pushes, deletions and administrator bypass. Require all six exact Verify matrix job contexts plus Dependency & static security audit, SAST (CodeQL javascript-typescript), Cross-platform standalone build reproducibility, from GitHub Actions. No mandatory external reviewer count (single-owner workflow); preserve separate owner review decision. Do not rename required contexts without coordinated settings update.

## 5. Release decision and fix loop

1. Confirm protection actually saved; verify exact settings from GitHub after reauthentication.
2. Wait for main run 51931881046, including macOS 22 and final hash reconciliation. Rerun a failed job only when justified; inspect diagnostic logs first. Do not cancel queued jobs simply to mark a pass.
3. Validate corrective PR exact head on all nine jobs; fresh SARIF must pass zero-findings gate; confirm 26 tests, 41 probes, offline smoke and byte-identical artifacts on every runner. Never infer complete CI from a partial run.
4. Review entire corrective diff against main and reconcile each PM item. If any gate fails, diagnose → repair on branch → add regression → repeat exact-head CI → internal review. Never weaken a test for green status.
5. Present merge readiness and remaining scope explicitly; owner controls merge. After authorized merge, run same checks on new main and record receipts.
6. No release/tag or Phase E asset changes as part of this audit. PM-06 through PM-08 remain separate recorded obligations.

## v0.1.3–v0.1.10 sequential engine roadmap (owner-directed)

Each pipeline has its own version, development branch, tests and merge review, with owner approval before merging and post-merge CI before advancing. v0.1.3 development is stacked on PR #3's qualified corrective head until the owner approves PR #3; do not merge the stack out of order. macOS cancellation investigation is deferred to issue #4 (retry passed all nine PR #3 jobs). Frank's independent mascot work is excluded.

| Version | Scope |
| --- | --- |
| 0.1.3 | A — Secure asset import |
| 0.1.4 | B — Character registry, caching and lifecycle |
| 0.1.5 | C — Performance (CPU/GPU, FPS, memory) |
| 0.1.6 | D — Combat mechanics |
| 0.1.7 | E — Animation system |
| 0.1.8 | F — Match and scene architecture |
| 0.1.9 | G — Developer diagnostics |
| 0.1.10 | H — Comprehensive stress, endurance and regression QA |

See [Secure asset import profile](docs/secure-asset-import.md) for v0.1.3 acceptance limits and verification. No release is certified until exact-head CI, all nine required checks and owner approval are recorded.

## v0.1.4 — Pipeline B execution
The approved roadmap's Asset Management phase is implemented on a separate branch stacked on v0.1.3 PR #5 (all nine push checks green, not yet merged). See [Asset Management contracts](docs/asset-management.md). All 30 planned acceptance gates plus three added negative/race controls are tracked individually. Preserve the prior owner merge gate, historical PRs and issue #4. Pipeline C is not started until v0.1.4 is qualified and locked.


## Current v0.1.4 qualification and CI routing

PR #5 was merged into main at eb91c347f6ace261d4f84741a1dc0b9c4bd194d5 after exact PR run 52008969162 and push run 52008964757 each passed all nine checks. Main 52012624108 requires its own complete receipt. Do not start successor full CI before that gate. PR #7 will target main only after reconciliation; the owner-approved single-matrix event routing is specified in docs/engineering-pipeline.md. CI-SCHED-01/02 add two policy regression tests; retain all 76 prior unit tests and 45 verification probes. Pipeline C, animation/Frank, and release remain out of scope.


## v0.1.5 — Performance and cross-device playability

Main v0.1.4 merged 402c6e218e1aed6b707ae323bdf449ea068034c5 with 9/9 main CI. Owner authorized C01–C10. Isolated pipeline/v0.1.5-performance; see [performance contract and verification](docs/performance.md). No main/asset/animation/combos changes or release.
