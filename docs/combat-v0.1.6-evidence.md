# v0.1.6 combat candidate — evidence and qualification

Status: **development candidate, not release or merge authorization.** The owner authorized the isolated ten-phase implementation, with a separate final merge decision. No v0.1.7 animation or deployment work.

## Baseline and ordered gates

R10 PR [#14](https://github.com/vixttha/Growbunga/pull/14) was verified on its PR head and merged to exact main [664d5b73](https://github.com/vixttha/Growbunga/commit/664d5b73ca4eb6e4ea6326282785aa9f38b928b7), tree `72b6ebd79eb862c83479f133b84857dbde074884`. [Postmerge baseline CI](https://github.com/vixttha/Growbunga/actions/runs/52375660826) passed all nine jobs on attempt 3. Both earlier cancellations occurred before runner allocation; only the failed job was retried. All eight actual artifact ZIPs were independently inspected; six standalone bytes matched SHA-256 `a34cda7f56512a6af06be856b55bda60ab5ec7065b9ba32d4042efe7df32c847` and the SARIF had zero findings. Historical R10 Linux cells used older Node patch versions; candidate qualification now requires the approved exact security patches. Final candidate qualification requires its own exact-run result, not this document.

| Gate | Actual candidate evidence / outstanding conditions |
| --- | --- |
| P16-01 | Six DF contracts, red controls and actual unit/import/pose tests in `tests/combat-conflicts.test.mjs` and `tests/v016-boundaries.test.mjs`; R10 source preserved. Exact baseline runner receipts independently verified. |
| P16-02 | `src/game/combat.ts` and `arena.ts`: bounded command ingress, one fixed-step attack/recovery, stable ordering, immutable snapshots, postcommit events, terminal priority. Unit/core/boundary and verify probes. |
| P16-03 | Actual fatigue implementation checked across 50,765 independent input examples, ordinary confirmed hit/KO tests; shared fighter parity. |
| P16-04 | 24 recipe IDs, 12 mirror pairs, 780 prefix strings; all four models tested with all 24 real duel/relay sequences; browser keyboard replay and touch B01. |
| P16-05 | Actual 2,112 threshold-mask cases; 26,130 production command/deadline assertions; exact 17999/18000/18001ct cooldown; 4199/4200/4201ct follow-up; three actual effects, actual primary and KO logic, 20/21 race boundary. |
| P16-06 | Source-generated book and isolated practice (duel/KO relay/explicit ability presets); local integer-centimeter best record; deny-storage and invalid input controls. Actual browser keyboard and touch, native focused Space pause and exact restoration. |
| P16-07 | 49 mechanical/import/browser probes, 12 rendered match lifecycle cases, cadence parity on actual standalone callbacks, desktop offline smoke, 4 Chromium mobile layouts. No physical FPS claim; actual public WebKit and other cells still required. |
| P16-08 | 1,320 completed deterministic live-mode paired matches, below. Automated policies, not human playtesting. |
| P16-09 | Owner-approved [Clackodile](characters/clackodile.md), procedural visible model and exported original five-joint rigid GLB, actual production import and shared mechanics; unchanged original locked separate high-detail assets, no legal-clearance assertion. |
| P16-10 | Candidate exact source, nine public jobs, six exact receipt ZIPs, standalone, security SARIF and additional qualification archive; final review, specific owner merge approval, fresh verified main. Pending. |

The build uses exact Node patch pins, pinned CodeQL and checkout actions, esbuild 0.28.2, Playwright 1.66.1 and `npm ci --ignore-scripts`. The candidate has a fixed hash CSP, static AST/lexical offline-security scans and actual browser rejection of an unlisted inline script. Local Chromium 158 is a development witness only; official CI installs its pinned Playwright-derived browsers. The package audit must be rerun in CI. No external runtime model/service or new gameplay dependency.

## Paired mode balance

`tests/combat-balance.mjs` runs all three normal game modes against R10 and candidate. 20 paired scenarios per mode, 11 strategies per version, 90 seconds Survival / 180 seconds Boss and Height Race, stop on terminal. An initial 0–19 tanking trial exposed inability to defeat the boss under that policy (no boss wins in candidate); this negative evidence motivated a shared real boss telegraph sidestep policy, not adjusted player damage, or modified enemy HP. The subsequent distinct variants 20–31 exploratory and 32–39 holdout are fixed; no parameters were tuned against their results. Same initial conditions and approach strategy, stable order and exact actual mode state. The baseline uses Frank, the candidate Clackodile; model equivalence is separately tested.

| Mode | Head-only median KOs | Mixed rotation median KOs | Difference | Named combo policy holdout wins |
| --- | ---: | ---: | ---: | --- |
| Survival | 31 | 61 | +96.8% | Survival has no victory condition |
| Boss Fight | 13.5 | 19 | +40.7% | 6 / 8 (head: 3 / 8) |
| Height Race | 13.5 | 22 | +63.0% | 2 / 8 (head: 0 / 8) |

Every mixed median exceeded the declared 15% margin; no single-limb policy dominates all modes. Named recipes are contextually useful, not necessary or always optimal (free rotation still leads in several cases). Real policy effect instances: Momentum 199, Crowd Breaker 64, Big Finale 138. These are deterministic simulated policies, not real players, physical-device performance, a formal difficulty rating or a universal playability guarantee. Raw per-match values, win/loss, HP, ticks, efficiency, ability/chain state and summaries are regenerated in canonical CI as `qualification/combat-balance.json`. The GLB and bundle input manifest are also retained in that exact run's separate qualification archive.

## Intentional test semantic migrations

Prior requirements that depended on one-hit level-zero headbutts, simultaneous player damage authorities, immediate input-event strike execution, or reduced-motion-dependent simulation were superseded by the approved design. Their replacements preserve safety: deliberate input and fixed ticks, every finishing limb credits growth exactly once; actual NPC multi-marker visibility and one player active marker; actual 30/60/display and normal/reduced parity; independent render safety and continuous camera bounds; all prior applicable R01–R10 admission and resource ownership checks. No prior test is simply skipped to obtain a pass. More restrictive import gates stay in force.

## BNAI evidence boundaries

The installed branches are separate from the product candidate: Provenistem retains 12 feature and three idea records, Veraphify is a development preview, Lydite retains historical evidence and original catalog IDs, BART model work is separate, README HQ and Brand Identity are authoring workspaces. A.R.C.H. and Code Stack remain manual readiness inventories (two files each); do not claim their native engines are installed. Their prior reuse/publication blockers are still recorded on their branches. Writing Universe remains a separate lore workspace. Exact current candidate evidence and catalog/receipt reconciliation must use verified source and runner records, not relabel older case results, force an installation, or create unsupported native receipts. [Current tool status](developer-guide.md#project-tools).

## macOS single-allocation qualification

See [the approved single-allocation CI contract](macos-qualification.md). The historical two-Mac attempts remain historical evidence only; the revised exact candidate requires all nine checks and six logical cell receipts from the new workflow.

## Three review passes

1. Implementation: source diff, exact R10 lineage, independent oracles, old/new witness migration, no animation or deployment scope.
2. Runtime: actual build hash, unit suite, actual browsers, real paired modes, actual GLB import, exact run/attempt/checkout and artifact bytes after all nine jobs.
3. Internal audit: assess every mapped design finding, no evidence inheritance, distinguish local and public checks, mode limitations, rights, budget and owner merge authority. The [design trace](combat-v0.1.6-trace.json) retains each original finding with its candidate evidence family; final external gates and independently unproven specifics stay open.

The current document records local candidate results and scope only. A final CI receipt and merge decision are separate.
