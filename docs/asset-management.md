# v0.1.4 — Asset Management (Pipeline B)

Scope: centralized session-only custom character registry, exact content identity, resource ownership, cache lifecycle, bounded read/decode, transactional replacement, minimal roster integration, diagnostics and failure recovery. Preserve v0.1.3 GLB validation, all game mechanics and built-in assets, deterministic offline standalone, license and dependencies. Frank's asset work is excluded. PR #5 merged v0.1.3 into main at eb91c347f6ace261d4f84741a1dc0b9c4bd194d5; exact pre-merge push and PR runs passed. Final main verification must clear before advancing.

## Contracts

- Stable built-in numeric IDs 0–2 in v0.1.4 (v0.1.6 candidate adds Clackodile at ID 3); custom IDs allocated monotonically and never reused within the session. Registry entries are immutable snapshots of display name, source identity, mapping and revision. Exact byte equality (length then byte comparison, not filenames or probabilistic hashes) deduplicates source data; identical mapping reuses registration, different mapping shares resources. Explicit replacement retains model ID and advances revision only after successful validation. The previous registration remains valid on error. No persistent asset storage.
- The AssetManager is the sole imported-template owner in the UI. Shared geometry, material and texture resources are treated as immutable, scene transforms and cloned skeletons are independent. Each actor has an idempotent lease. Reference counts and direct pool disposal are tested. Resources collected from pinned Three.js parser dependency, geometry and image promises, associations and the returned scene are disposed once at final ownership release. On parser failure, await tracked dependencies and dispose known partial resources; generated blob URLs are revoked. Shared decoded ImageBitmap objects close once after the last texture owner.
- Source cache uses deterministic logical-clock LRU ordering with source-ID tie break. Registered source bytes remain available for reload; unregistered idle entries can be dropped. Selected, decoding, draft and live-instance sources cannot be evicted. Removing or replacing the final registration retires its source; live leases can finish safely before cleanup. Duplicate imports never reparse a resident template.
- One decoding operation and one waiting decode; up to two outstanding bounded file reads permit the latest selection to supersede a slow older read without opening an unbounded queue. Two engine draft handles maximum for coalescing; the UI displays only one preview. Superseded requests cannot publish. Native parser work is not abortable; reservations remain until actual completion, tracking and cleanup. The queue rejects excess requests rather than silently dropping active work. An import or evicted-fighter selection has a 60-second caller deadline. On timeout, the menu shows a retry/reload message (reload clears session-only custom fighters); the timed-out work cannot publish. Reads, pending decoder work and resource reservations remain charged until native settlement; a late unregistered decoded template is disposed once. A stalled decoder may still require a page reload to recover, since the native parser cannot be forcibly canceled; this mechanism does not claim to terminate browser-native work.
- Before allocation, preflight v0.1.3 structural/pixel/geometry limits and account for template plus one instance reservation for selected/draft assets. Active instances are charged independently. Reject oversize admission; evict LRU inactive templates only. Exact source bytes and estimated resource accounting are separate caps, not physical heap/VRAM measurements.

| Policy | Limit |
| --- | --- |
| Built-in / registered custom fighters | 3 / 4 |
| Total distinct cached source records (registered + idle + draft) | 8 |
| Source bytes including outstanding read reservations | 128 MiB |
| Estimated imported resource budget including in-flight decode and instances | 256 MiB |
| Active decode / waiting decode / outstanding reads | 1 / 1 / 2 |
| Active browser preview | 1 |

Accounting estimate: file bytes + validated aggregate buffer-view bytes + estimated accessor bytes + 12 bytes per bounded decoded pixel + 4096 bytes per node for template overhead; per-instance estimate max(4096, nodes × 4096). Admission can reject a file that passes v0.1.3 when aggregate headroom is insufficient, including an otherwise valid replacement. It does not cap native browser decompressor scratch memory, driver allocations, built-in scene memory or garbage-collection timing. Actual performance, total device memory and tuning belong to v0.1.5. Browser-owned allocations not exposed through tracked Three.js promises cannot be independently enumerated; never claim complete native memory recovery from counters.

## Integration and acceptance

Existing Arena numeric model identifiers remain compatible; enemies use built-in models only (four in the v0.1.6 candidate). The view resolves an imported model through the registry rather than a single mutable custom factory. The menu supports cycling, adding, explicit replacement and removal of custom characters. Preview state is isolated, failed mapping/replacement leaves the prior character available. Asset diagnostics are internal counters in existing test telemetry (no developer inspector UI).

AM-T01–30: exact individual tests in tests/assets.test.mjs, covering registry, identity, cache, lease/bitmap disposal, queue and stale work, rollback, built-in/game compatibility, 100 real import/unload cycles, 100 selection switches, 100 duplicate imports, teardown and preserved GLB policy. AM-T31–33 additionally cover source record cap, reserved selection instance and removed-registration reload races. Real browser probes B-ASSET-REGISTRY-LIFECYCLE and B-BITMAP-FINAL-RELEASE check roster/duplicate/replace/remove workflow, real bitmap closure, no HTTP requests and no page errors. Preserve all 38 prior tests and all 43 probes. Require 78 unit tests (including two CI scheduling guards), 45 probes, browser smoke, security gates and identical SHA-256 across all six runners. Node-only tests use injected bounded decoder for deterministic race/pressure assertions plus real GLB fixtures for actual parser and instance lifecycle tests.

No production Frank validation, animation support, physical GPU profiling, gameplay redesign or release certification before exact-head CI. Owner merge approval required after prior stacked PRs are reconciled.

### Inherited import correction

MR-STK-02/03 enforce raw weight sums and normalized resting extent in the same preflight/decode paths used by registry admission. A real registry regression verifies rejection, preservation of an existing live character, resource-accounting cleanup, and subsequent valid registration.

R-04 regression coverage: deterministic suspended reads, queued and active decodes, evicted-fighter selection, late success/rejection, resource-accounting recovery, and an offline Chromium menu probe with a deliberately suspended File read. This is a bounded synthetic stall witness, not evidence of a naturally hung browser decoder.
