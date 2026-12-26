# Growbunga v0.1.1 — Final merge-readiness report

**Candidate:** `pipeline/v0.1.1-release-qualification`  
**Candidate commit tested:** `2278635585054b210ee9874e1e72b462ba56b47b`  
**Final GitHub Actions run:** [51925220231](https://github.com/vixttha/Growbunga/actions/runs/51925220231)  
**Main baseline:** `fd752b603e7b0b341709de622b073e0a6188f474`  
**Decision:** HOLD — no merge or release performed.

## 1. Automated qualification receipts

All eight workflow jobs succeeded: dependency audit, six OS/Node verification jobs, and the cross-platform reproducibility job.

| Runner | Regression probes | Offline browser smoke | Double build |
|---|---:|---|---|
| Ubuntu 24.04 / Node 22 | 41/41 | PASS | PASS |
| Ubuntu 24.04 / Node 24 | 41/41 | PASS | PASS |
| Windows / Node 22 | 41/41 | PASS | PASS |
| Windows / Node 24 | 41/41 | PASS | PASS |
| macOS / Node 22 | 41/41 | PASS | PASS |
| macOS / Node 24 | 41/41 | PASS | PASS |

- Aggregate: **246/246 probe executions passed**, zero failed, zero unverified.
- All six browser smoke tests passed with zero page/console errors.
- Dependency audit gate passed; one low-severity advisory remains disclosed below.
- Cross-platform SHA-256 reconciliation passed across all six runners.
- Canonical standalone HTML artifact and six hash receipts were retained for seven days.

**Identical standalone build SHA-256:**

`bb69e12f56e695fb751d868d99377e9301e67a95f63cdccc3725f61973013817`

The prior Windows hash discrepancy was resolved by enforcing LF text checkout through `.gitattributes`. The CI now mechanically compares all six runner receipts rather than only comparing two builds on each individual OS.

## 2. Corrective engineering completed

- W-01: pause/resume assertion now checks the frozen clock while paused and separately verifies progression after resuming.
- R-01: GLB parser checks container header, chunk boundaries, JSON, embedded buffer lengths and rejects external URIs.
- R-02: local voice readiness retries when browser voices load; no cloud voice fallback.
- R-03: terminal game state suspends Web Audio.
- R-04: Height Race uses a separate real-time clock during hit-stop.
- R-05: camera-fit scratch objects are reused. Scene hierarchy traversal remains per-frame; no performance percentage is claimed without profiling.
- R-06: package version is 0.1.1; Node 22.6+ and Node 24 are declared and tested.
- Additional regressions cover imported weighted/rigid GLB knockouts, all five finishers and stomp, posed camera bounds, reduced motion, shared geometry/material/texture disposal, namespaced spine rejection, OS keyboard shortcuts, offline mode and browser mouse input.
- GitHub Actions now use pinned action SHAs, bounded verification timeouts and seven-day artifact retention.

## 3. DA-01 through DA-05 qualification caveat

The original authoritative definitions for DA-01 through DA-05 were not found in the repository, Issue #1, PRs, comments or inspected remote branches.

The implementation used a provisional reconciliation mapping:
- DA-01: imported GLB knockout behavior.
- DA-02: actual posed-mesh camera bounds.
- DA-03: reduced-motion behavior.
- DA-04: cross-platform verification.
- DA-05: shared imported-asset ownership and disposal.

Those areas have tests and pass. This does **not** prove that they match the missing original DA-01–DA-05 wording. The owner must supply or ratify the authoritative definitions before those five items can be marked formally reconciled.

## 4. Outstanding merge/release gates

1. **Phase E is incomplete.** Final Blender/GLB photorealistic mascot assets have not been delivered and qualified.
2. **License/distribution review is required.** The repository uses PolyForm Strict 1.0.0 and `package.json` has `private: true`. The license's copyright grant excludes distribution and making derivative works under that grant. Public distribution requires an appropriate separate permission or owner-approved licensing change. Do not publish the standalone HTML under an assumed permissive license.
3. **Independent source security scan is outstanding.** Defense Factory/Daybreak could not access the repository through the connected integration. npm audit is dependency analysis, not SAST or penetration testing.
4. **One low-severity dependency advisory remains.** GHSA-g7r4-m6w7-qqqr affects esbuild 0.27.3–0.28.0's Windows development-server behavior. Growbunga uses the build API and has no dev-server command. No forced breaking dependency upgrade was applied.
5. **Branch protection is unverified.** GitHub returned HTTP 403 when the integration attempted to read protection settings. An owner/admin must verify required status checks and review rules in repository settings.
6. **Camera performance profiling remains outstanding.** Scratch allocations are reduced, but per-frame bounds traversal has not been benchmarked.
7. **DA-01–DA-05 source definitions remain unverified**, as explained above.

## 5. Repository integrity and authorization

- `main` remains at `fd752b603e7b0b341709de622b073e0a6188f474`.
- Qualification branch is 48 commits ahead and zero behind main.
- No open pull request was found.
- No merge, tag, release or default-branch update was performed.
- Development branch `pipeline/v0.1.1-hardening` is retained separately.
- The single-agent Head → Worker → Validate → Internal Auditor → Head process was preserved. Parallelism was limited to independent public GitHub Actions jobs.

## 6. Final decision

**Automated engineering qualification: PASS.**  
**Cross-platform reproducibility: PASS.**  
**Merge/release readiness: HOLD.**

The candidate has a strong, reproducible technical verification record. I do not recommend merging or publishing it yet because Phase E, license/distribution clearance, independent source security review, branch protection confirmation and the authoritative DA definitions remain unresolved.

This is a recommendation only. Owner approval is required for any merge or release.
