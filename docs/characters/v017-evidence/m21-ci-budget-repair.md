# M21 v0.0.2.16 — CI execution budget correction

Exact source predecessor `67ad45ab6b3848b6a70487e2193b4167328824fe`; no animation, asset, simulation, browser harness or test removal.

Run 52735464353, Windows Node 22 job 163215325020 was allocated at 10:56:56 UTC and ended at 11:21:58 UTC (1,502 seconds). Its job conclusion was cancelled despite every executed step completing successfully, including final cleanup and completion. The matrix job-level cap was 25 minutes, matching the observed cancellation boundary. This is a measured workflow budget failure, not an assertion that GitHub lacked Windows runners or that the game tests failed.

All 604 tests, 55 mechanical/browser probes, actual 1,475 Frank and 1,175 shared role samples, 7,050 model-template samples, 870/690 artist witnesses and four emulated mobile Chromium layouts passed in that job. Actual uploaded receipt 18235988544 (ZIP SHA-256 `b7136f1845bffb9a1606fa95a093fc02be10c87b3a83ce06646c03f6a3944092`) matches synthetic checkout `3d7b8abcbcd2db6beb7b52dd5bf37e83fda751c1` and actual standalone hash `e6a4368fc65b3ec2bc68b83f82d1de8d7011e7e294869d318a1674502e4514e2` from the other non-Mac configurations. However the cancelled job does not count as a successful required CI check.

Correction: raise ordinary Linux/Windows whole-job execution budget to 45 minutes, with existing per-step probe, render, browser, mobile and balance bounds intact. Retain all matrix cells, security and receipt gates, no cancellation of active predecessor, no paid runners. Add CI-SCHED-04 permanent regression (red before change, green after) requiring a finite 45–60 minute ordinary job budget and explicit existing per-step limits. The allocated macOS pipeline and pre-allocation recovery policy remain unchanged.

Requalification still requires all nine genuine GitHub successes on the exact new candidate and independent receipt verification. No merge or release implied.

Local verification: 131/131 scoped CI/receipt tests passed, full 605/605 passed with zero failures, cancellations or skips, fresh standalone build equals the prior exact SHA-256. Only the three CI/configuration/evidence paths changed.
