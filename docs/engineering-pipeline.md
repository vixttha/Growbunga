# Growbunga engineering pipeline

## Owner constraints

- Development is isolated on `pipeline/v0.1.1-hardening`, based on the reviewed `v0.1.1-phases-a-d` candidate.
- `main` and all existing tool/evidence branches remain untouched.
- One development agent performs Head → Worker → Validate → Internal Auditor → Head. CI jobs may run in parallel; development agents do not.
- Only free public GitHub-hosted runners are used.
- No merge, release, tag, or default-branch update is authorized by this pipeline. A separate owner decision is required after the final report.

## Pipeline stages

1. **Head / inventory:** record exact base and candidate SHAs, inspect all source/config/test files, reconcile issue IDs and existing evidence.
2. **Worker / sequential remediation:** implement one finding group at a time, with regression tests before advancing.
3. **Validate / parallel CI:** run unit tests, browser tests, import/security tests, deterministic double-builds and dependency audit on public runners.
4. **Internal Auditor:** inspect the complete diff, tests, logs, artifact hashes, dependency changes and unresolved findings.
5. **Head / reconcile:** repeat failed gates, classify every finding PASS / FAIL / UNVERIFIED and produce a merge-readiness report.
6. **Owner gate:** present the report. Do not merge or release without explicit approval.

## Continuous verification

`.github/workflows/verify.yml` runs on pushes to `main`, `v0.1.1-phases-a-d` and `pipeline/**`, pull requests targeting `main`, and manual dispatch.

The verification matrix covers:
- Ubuntu 24.04, Windows latest and macOS latest.
- Node.js 22.6+ and 24 LTS.
- `npm ci`, `npm test`, Chromium installation, deterministic double-build, `npm run verify`, and offline `npm run test:browser`.
- Dependency audit at high severity or above.
- Canonical standalone HTML artifact retained for seven days.

## Corrective finding register

| ID | Scope | Implementation state | Required evidence |
| --- | --- | --- | --- |
| W-01 | Pause/resume browser timing | Corrected assertion to test while paused, then separately test resumed progression | All six OS/Node matrix cells pass |
| R-01 | GLB container validation | Added header, chunk-boundary, JSON, buffer-length and external-URI validation | Malformed header/chunk/JSON fixtures rejected; valid weighted and rigid fixtures accepted |
| R-02 | Local voice readiness | Added voiceschanged retry; only local English voices are eligible | Unit test proves asynchronous local voice readiness and rejects cloud voices |
| R-03 | Audio lifecycle | Terminal state suspends Web Audio; speech remains separate and may announce result | Unit test proves stop suspends context; browser test has no audio/page errors |
| R-04 | Simulation/race clock | Existing separate clockStep preserves real elapsed race time during hit-stop | Regression test proves clock uses clockStep while movement uses simulation delta |
| R-05 | Camera measurement allocations | Reuses Box3 and Vector3 scratch objects; traversal remains per-frame | Cross-platform browser verification plus performance profile before claiming measured speedup |
| R-06 | Release metadata | Package and lockfile set to 0.1.1; supported Node range documented and declared | npm ci and CI on Node 22/24 |

## Release qualification gates

- Every existing GB, MR and DA regression remains present and passing.
- All new W-01 and R-01–R-06 regression tests pass.
- All six OS/Node matrix cells pass on the same candidate SHA.
- Dependency audit has no untriaged high/critical finding.
- Deterministic builds match within each runner.
- Offline browser smoke passes with no page or console errors.
- Internal diff audit has no unexplained file, generated artifact or dependency changes.
- Licensing and distribution terms are reviewed before public release.
- Phase E Blender/GLB mascot assets remain a separately tracked deliverable; passing A–D engineering gates does not claim Phase E completion.

## Explicit limitations

- Repository branch-protection status could not be read through the connected GitHub integration (HTTP 403). CI workflows provide checks but do not prove that GitHub branch protection requires them. Owner/admin must verify or configure required status checks in repository settings.
- Browser timing tests are not a substitute for physical-device/manual validation.
- Synthetic GLB fixtures do not certify compatibility with every third-party exporter.
- Camera scratch reuse reduces recurring object allocations but does not remove the per-frame scene traversal. No performance improvement percentage may be claimed without profiling.
- The dependency audit may reveal advisories that need triage; findings must not be silently suppressed.

## Current baseline

- Main: `fd752b603e7b0b341709de622b073e0a6188f474` (must remain unchanged).
- Remediation base: `f77d06ba3e8470e4660058ee34cc281f5ff2aceb`.
- This pipeline branch is created from that remediation base.
- No pull request, merge, tag, or release is part of this authorization.

## Security and tooling evidence

- The dependency audit reports no moderate/high/critical advisories, but it does report one **low** advisory: GHSA-g7r4-m6w7-qqqr in esbuild 0.27.3–0.28.0. The advisory concerns arbitrary file reads when the esbuild development server is used on Windows. Growbunga uses esbuild's build API and defines no development-server command. The available automatic remediation upgrades to esbuild 0.28.2 as a breaking change, so no blind `npm audit fix --force` is permitted. Keep this low advisory visible and reassess before adding any dev-server usage or changing esbuild.
- A dedicated Defense Factory / Daybreak security scan could not be launched through the connected integration (repository/workflow access returned an error). The npm audit is dependency analysis, not a substitute for source SAST or adversarial penetration testing. Do not describe this project as having a completed independent SAST scan.
- GitHub Actions are pinned to reviewed commit SHAs: checkout v7, setup-node v7 and upload-artifact v7.0.2. This avoids relying on mutable major-version tags and removes the Node 20 action-runtime deprecation from the earlier v4 workflow.
- The workflow gives the mechanical verification step a 10-minute limit and browser smoke step a 5-minute limit.

## Latest verification reconciliation

- Run `51921617423` on the pre-final workflow commit: Ubuntu 22, Ubuntu 24, macOS 24 and Windows 22 passed all 40 probes and browser smoke. macOS 24 passed all 40 probes and browser smoke. Windows 24 passed all 40 probes but its browser smoke failed because Playwright considered `#zoomReset` invisible at the interaction point.
- The Windows 24 smoke failure is being diagnosed with explicit game-state, HUD-hidden, computed-style and button-bounds assertions before clicking camera controls. The test does not use forced clicks.
- The 6-cell matrix must be rerun after this diagnostic change and action SHA pinning. The previous run is not the final release receipt.
- An escaped newline introduced in a prior comment briefly commented out `g.step()`; CI exposed it through frozen game-clock and attack tests. It was corrected, and the subsequent Mac 24, Ubuntu 22/24 and Windows 22 runs passed all 40 probes. This correction is part of the regression baseline.

## Cross-platform byte reproducibility

- `.gitattributes` enforces LF checkout for text sources and marks model/image/binary assets as binary.
- Every one of the six OS/Node jobs uploads a seven-day SHA-256 receipt after its double-build and browser checks.
- The `cross-platform-reproducibility` job downloads all six receipts and fails unless all six hashes are identical.
- This is stricter than the previous per-runner double-build check. The prior fully green six-cell run `51923715305` reproduced identical hashes within each runner, but Windows' hash differed from Linux/macOS. The new line-ending policy and cross-runner hash gate must pass on the exact final commit before release qualification.


## Final qualification receipt (supersedes preliminary run notes)

- Final qualification candidate: `pipeline/v0.1.1-release-qualification`, commit `2278635585054b210ee9874e1e72b462ba56b47b`.
- GitHub Actions run `51925220231`: all six OS/Node jobs and the cross-platform reproducibility job succeeded.
- Each runner passed 41/41 probes, zero failures, zero unverified, and its offline browser smoke test.
- All six standalone artifacts were byte-identical: `bb69e12f56e695fb751d868d99377e9301e67a95f63cdccc3725f61973013817`.
- The additional isolated storage-denial probe runs after closing the primary WebGL context; this removes the macOS Node 22 multi-context contention.
- See `docs/merge-readiness.md` for the final merge decision and outstanding release gates.

## v0.1.2 post-merge reconciliation

The historical pre-merge notes above are retained as provenance. PR #2 merged v0.1.2 to main at `90d8330e6ae33121142b853d5e2ca49ba162248c`. See the root [implementation plan](../implementation_plan.md) for current CI, the post-merge security and regression audit, repository protection status, corrective branch and explicit remaining gates. The owner decision rule remains in force.


## Sequential CI scheduling (owner decision, 2026-12-26)

For each main-target pull request revision, the full nine-job matrix runs once on the PR's opened, synchronize or reopened event. Only pushes to main automatically run the post-merge matrix. Pipeline branch pushes and PR metadata edits do not independently trigger another full matrix. Stacked PRs wait for their predecessor's main verification before retargeting to main and publishing one reconciled final revision; there is no automatic full CI on stacked intermediate branches. A maintainer can explicitly dispatch a full run for recovery only when no other verification for the same revision is active; use failed-job reruns for an isolated infrastructure cancellation instead.

All six OS/Node cells (Linux, Windows, macOS × Node 22 and 24), security checks, browser probes and smoke, and final six-receipt reproducibility gate remain mandatory. The job definitions, names, concurrency identity, permissions and security enforcement are unchanged. No skipped job or historic success is accepted as current proof. A merge requires the current PR gate and owner approval, and the next version waits for post-merge CI. This reduces avoidable concurrent macOS scheduling but cannot guarantee runner availability. The old duplicate-trigger behavior is covered by CI-SCHED-01; CI-SCHED-02 protects the required verification shape.

## Exact build receipts (v0.1.5 maintenance candidate)

Each matrix job creates its receipt only after its required runtime and browser checks. The receipt records schema version, actual checked-out commit (including the PR merge checkout), GitHub run ID, attempt, declared matrix OS, actual runner OS, actual Node version and SHA-256. The writer verifies the checkout using Git and rehashes the tested standalone against the double-build result. The uploaded receipt includes the actual standalone bytes, not only a digest.

The final gate requires the six expected cells, checks each receipt against the current run/checkout and independently hashes each downloaded artifact before comparing all six. A successful earlier attempt of the same run and checkout can be retained by a failed-job retry; another run, checkout, future attempt, unexpected cell, incorrect Node version or artifact mismatch fails closed. Re-executed jobs replace only their own same-run artifacts; retained jobs keep their artifacts. This does not constitute independent cryptographic attestation of an untrusted workflow or replace exact-head/base review and the existing security and runtime gates. No check name, required matrix cell, trigger, branch permission or dependency changed. Actual public-runner verification is required before merge.

References: [GitHub rerun behavior](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/re-run-workflows-and-jobs) and [upload-artifact overwrite semantics](https://github.com/actions/upload-artifact#overwriting-an-artifact).

## Bounded macOS allocation recovery (R06)

The policy in `tests/ci-retry-policy.mjs` is a pure classifier, with an offline JSON CLI (`node tests/classify-ci-retry.mjs snapshot.json`). It never starts or retries a workflow itself. The default outcome is hold; a green run never receives a retry. A retry is eligible only for the exact current authorized same-repository main push or single open main-target PR, expected verification workflow ID/path, current run/attempt, no overlapping workflow and no previously claimed run/attempt retry. The PR checkout must be witnessed in an allocated successful job and its actual Git merge parents must match the current main and PR heads. The PR list on an old run is not a frozen head receipt.

The nine actual job records must be complete, unique and belong to that run/attempt/head. Only canceled macOS matrix cells with runner ID zero, empty runner name and zero executed steps qualify. Every other mandatory job must have actually allocated and succeeded, except the hash gate which must have been skipped without allocation or steps. A workflow-level cancellation, any genuine failure, missing evidence, changed ref, overlap, owner pause or exhausted attempt budget stops retry. Three total attempts is the cap; no skipped test counts as passed.

An authorized maintenance caller must use the full authenticated attempt and job API payload (not reduced job summaries), validate actual checkout and exact live refs, confirm no other active matrix, durably record the `runId:attempt` retry intent before invoking GitHub's failed-jobs-only rerun, and immediately recheck the live attempt/ref. On ambiguous submission, inspect the current run and do not blindly submit again. Use one serialized caller. If the owner stops the cycle, never retry a cancellation. The classifier is not a capability grant, scheduler, branch protection or proof of root cause at GitHub.

Historical regression fixture `tests/fixtures/ci-retry-run-52092216859.json` projects actual attempt/job metadata for [run 52092216859](https://github.com/vixttha/Growbunga/actions/runs/52092216859); nonempty step lists are represented by their first actual step only. Attempts 1 and 2 classify as eligible with a reconstructed historical current-ref snapshot; attempt 3 was genuinely green. Never retry that old run now: its PR head has changed. New tests cover real test failures, allocated cancellations, changed checkout, missing or mixed evidence, duplicate claims, overlap, owner pause and attempt exhaustion. The observed allocation delay is not fixable through application code; this recovery avoids unnecessary full-run restarts while keeping all six OS/Node cells, browser/security requirements and final byte comparison unchanged.
