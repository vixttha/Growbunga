# Automatic Render Engine

**v0.0.1 — Rust-first design and implementation plan**

Status: pre-lock design candidate, hardened against the risks below. Owner ratification and implementation are pending. No engine has been implemented or certified. This is a standalone Growbunga engineering tool, not an application branch to merge into the game.

## Purpose

Give any coding agent a simple, deterministic way to inspect a 3D model or animation, render synchronized views, compare before/after evidence, identify mesh and motion defects, and produce actionable verification receipts. Reduce waiting without reducing visual quality, mechanical tests or evidence coverage.

**All application logic and the executable are Rust.** No Node, Python, Blender, LLM, online service or paid GPU is required by this standalone tool. A native graphics dependency may use its embedded GPU shader code; it does not introduce an application scripting runtime. The existing browser-game and Blender checks remain independent reference authorities, not dependencies of the Rust executable.

## Code Stack review

The Growbunga Code-Stack branch is a manual inventory, not an installed engine. The owner requested source-only advisory work. The unchanged upstream Code Stack v0.0.3.4 engine at [60546fa](https://github.com/vixttha/Code-Stack/commit/60546fa78456211b94df660683b11e0e529e7b24) executed a read-only static review of the exact [Growbunga animation candidate 4b20654](https://github.com/vixttha/Growbunga/commit/4b206543611a3fbe2f7908ce5eff1659a730b6b4). It bound 566 tracked entries, 496 evidence paths and four recommendations. Report SHA-256 f9f2a0c7ef47de2d35db15c6a944efaf5ff34fef088754ca21d97992c4fcdbba; registry SHA-256 b1bfd690be34ff5f1980edc7ab9f02409e03166ddd3cc6c59ead437dfcc09666. This was a static source review, not native adoption or runtime certification.

### Measured bottleneck

Exact candidate #24 original [public run 52829355034](https://github.com/vixttha/Growbunga/actions/runs/52829355034), with 813 tests and 55 actual probes per completed Linux/Windows cell. Times are actual job step timestamps. Three render-witness stages are summed; other browser/probe stages are separate.

| Platform | Total job | Unit/regressions | Three render witnesses |
|---|---:|---:|---:|
| Windows Node 24 | 33m 24s | 20m 29s (61.3%) | 4m 1s (12.0%) |
| Windows Node 22 | 20m 12s | 12m 54s (63.9%) | 2m 6s (10.4%) |
| Linux Node 24 | 23m 26s | 15m 20s (65.4%) | 2m 48s (11.9%) |
| Linux Node 22 | 18m 41s | 12m 24s (66.4%) | 2m 5s (11.2%) |

The 18 heaviest unit tests consume approximately 55% of summed test durations in both observed Node 24 jobs. Major workloads are dense weighted-skin deformation sweeps, actual growth profiles, and geometry contact calculations. Visual evidence was generated automatically: 2,430 retained PNGs for the seven models in the qualification artifact, including 156 target E32 PNGs; this was not manual screenshot acquisition. Each repository-wide render pass checks thousands of real posed samples. The existing speed problem is mainly repetitive CPU work and scheduling, not a slow image language alone.

### Technology decision (proposed)

| Role | Choice | Rationale |
|---|---|---|
| Native program, CLI, jobs and validation | Rust | Typed, bounded inputs, predictable ownership, direct native computation. |
| GLB parsing | [gltf-rs](https://github.com/gltf-rs/gltf) | Standard Rust glTF loader; explicit extension support required. |
| Offscreen rendering | [wgpu](https://github.com/gfx-rs/wgpu), evaluate [Bevy headless example](https://github.com/bevyengine/bevy/blob/main/examples/app/externally_driven_headless_renderer.rs) | Native Rust graphics ecosystem; benchmark software and hardware adapters. No GUI requirement. |
| CPU skinning/contact/strain | Rust scalar reference; benchmark SIMD and bounded data-parallel implementation | Keep operation order and exact decision thresholds; prove parity before enabling acceleration. |
| Manifest/receipt/report | Rust JSON serialization, SHA-256, lossless PNG, UTF-8 Markdown | Deterministic inputs and output identities. |
| Agent interface | Rust CLI with machine-readable JSON; optional Rust MCP adapter later | Any shell-capable agent can use it without a service. |
| Go | Defer | Good orchestration language, but does not justify adding a second toolchain or displacing Rust's native mesh/graphics path. |
| Existing Three.js/Blender | Preserve separate game and artist reference verification | New independent renderer is not proof of browser-equivalent gameplay. |

The initial crate versions, compiler patch and graphics backend are not locked until a real Windows/Linux compatibility benchmark. Pin Cargo.lock, exact Rust toolchain, all source/asset hashes and notices before integration. No claim that Rust is universally faster without a measured comparison. Standard free public GitHub runners and CPU-compatible paths are mandatory; no paid GPU or private-code publication.

## Related programs and how we use them

| Reference | Relevant implementation | Use in this design |
|---|---|---|
| [pilshchikov/blender-mcp](https://github.com/pilshchikov/blender-mcp) | Rust CLI/MCP core, persistent headless Blender processes, multi-view sheets, sampled animation frames and JSON/exit status | Study job/receipt/contact-sheet conventions; not adopt the Python Blender worker or Unix-only socket transport. |
| [EL4CTEO/rust-blender-mcp](https://github.com/EL4CTEO/rust-blender-mcp) | Rust typed agent tools, batch calls and version-bound bridge | Study bounded structured requests; do not adopt its Blender bridge. |
| [Frame3D](https://frame3d.dev/docs/cli/) | Stills, contact sheets, animation sequences and warm JSONL batch rendering | Study warm batching and useful agent CLI contract. |
| [Khronos glTF Sample Renderer](https://github.com/KhronosGroup/glTF-Sample-Renderer) and [Fidelity Generator](https://github.com/KhronosGroup/glTF-Render-Fidelity-Generator) | Pinned scenes, animation sampling, baseline/candidate image comparison and exact reports | Study validation structure and reference scenarios only. Do not import its JavaScript renderer. |
| [Bevy](https://github.com/bevyengine/bevy/blob/main/examples/app/externally_driven_headless_renderer.rs) and [wgpu](https://github.com/gfx-rs/wgpu) | Rust offscreen targets, readback, asynchronous rendering and headless capture | Preferred candidate implementation foundations. |
| [gltf-rs/gltf](https://github.com/gltf-rs/gltf) | MIT/Apache-2.0 Rust glTF parsing | Use pinned crate where its feature coverage meets the contract. |

Read source code at pinned revisions before adopting any code. Bevy and gltf-rs publish permissive MIT/Apache-2.0 choices; preserve the applicable license and notices and check each copied file and any assets separately. Other projects are reference designs until their exact pinned licenses and dependency rights are reviewed. No external source code or asset is copied into this planning branch. A license permitting code reuse is not evidence of correctness, cross-platform support or performance.

Primary technical references: [Rust wasm target support](https://doc.rust-lang.org/stable/rustc/platform-support/wasm32-unknown-unknown.html), [Rust SIMD intrinsics](https://doc.rust-lang.org/core/arch/wasm32/index.html), [Go WASM support](https://go.dev/wiki/WebAssembly), [Three.js renderer documentation](https://threejs.org/docs/pages/WebGLRenderer), [GitHub-hosted runner reference](https://docs.github.com/en/actions/reference/runners/github-hosted-runners). WASM is optional future integration, not a dependency of v0.0.1.

## Target operating contract

### Inputs

- Local GLB/glTF, exact asset digest, explicit named embedded animation clip, an authority-exported pose-packet manifest, or an explicit static-rest request. Frank and the six neutral templates require pose packets for motion; they contain no embedded clips.
- Exact role IDs, sample phases/ticks, camera preset, dimensions (256 default contact-sheet tiles, adjustable), growth profile, backend identity and baseline source SHA.
- Project-relative or explicit authorized input/output paths. No external URLs, arbitrary code execution, downloading or asset modification at runtime.
- GLB content and animation constraints: bounded bytes, arrays and buffer ranges; finite transforms; valid node hierarchy, inverse binds, indices and normalized skin weights; reject unsupported extensions or invalid data rather than silently fixing them. Master rig 17+4 remains immutable.

### CLI (proposed)

```text
are inspect model.glb --json
are plan model.glb --pose-packet frank-M03.json --views front,side,back,three-quarter --json
are render --manifest render-job.json --out evidence/
are batch --manifest batch.jsonl --out evidence/
are compare --baseline previous/ --candidate evidence/
are verify --receipt evidence/receipt.json
are bench --manifest benchmark.json --json
```

No business logic in shell scripts. The Rust binary returns explicit success/failure status and structured JSON; human-readable output is optional. The CLI does not perform merges, installs, updates or releases. Agents see images and receipts rather than guessing completion from a text response.

### Outputs

- Four fixed views per sampled pose: front, fixed side, back, three-quarter. Same projection, camera, lighting, resolution and framing for before/after; camera convention explicitly recorded.
- Sampled animation sequence including entry, contact beats, mid-motion, settle, exit, and dense intermediate phases where needed; four screenshots total are not sufficient to certify a moving clip.
- Lossless PNG, deterministic labelled contact sheet, mesh statistics, actual vertex bounds/weighted contact, deformation strain, visible/empty silhouette check, per-image identities and raw numeric metrics.
- A receipt binds asset bytes, joint/pose data, phase/time, camera and render settings, executable and dependency versions, adapter and driver, OS, source revision, per-image hashes and actual run/attempt. Every expected view must exist exactly once.
- A result distinguishes render success, structural validity, contact validity and game-runtime qualification. An independent Rust render cannot certify the actual Three.js game. Missing input, failed renderer or unsupported feature is explicit HOLD, never a pass.

## Architecture

```text
Rust CLI / agent JSONL
  -> exact job manifest + preflight
  -> GLB asset decoder + rig/pose evaluator
  -> immutable prepared scene + bounded warm batch workers
  -> native Rust offscreen graphics backend (qualified hardware or software; explicit HOLD otherwise)
  -> PNG + contact sheet + numeric witness
  -> independently validate receipt and before/after comparison
```

Proposed modules: `are-cli`, `are-contract`, `are-asset`, `are-pose`, `are-geometry`, `are-render`, `are-evidence`, `are-batch`, `are-bench`. Begin as one package with logically separated modules to avoid premature crate complexity. No application code outside Rust.

## Performance design without quality loss

1. Instrument rather than guess: cold/warm timings for GLB parse/texture decode, pose evaluation, mesh/contact calculation, GPU/CPU raster, readback, PNG encode, artifact writing and queue wait. Capture memory and CPU/adapter type.
2. Keep one prepared asset/renderer instance warm across frames and views. Reuse immutable geometry/material resources and buffers, avoid repeated process/browser launches or decoding the same GLB.
3. Batch independent jobs within a fixed memory/CPU budget; do not oversubscribe free runners. Prefer deterministic ordered outputs even when execution is parallel.
4. Reuse exact immutable numerical reference values and edge topology; avoid sorting a full edge array just to test a percentile threshold (use a mathematically equivalent rank-count with boundary tests). SIMD or parallel code remains behind the scalar reference until every decision agrees.
5. Content-addressed cache is allowed only for identical *complete* render/test input hashes including source pose, scene resources, cameras, backend and version. Missing/stale/partial/mismatched evidence must recompute; cache does not mark an unexecuted platform as passed. No blanket reuse of unrelated roles by ID alone.
6. Keep the existing full cross-platform release matrix separate and unchanged as final authority. For draft animation development, the owner has explicitly deferred macOS; Linux/Windows and all actual security, geometry, visual and regression gates remain. No new runtime language in Growbunga.

## v0.0.1 implementation pipeline (not authorized yet)

| Stage | Deliverable | Acceptance gate |
|---|---|---|
| 00 | Benchmark exact current witnesses and candidate Rust libraries | Measured baseline; fixed input manifests; no unsupported speed claims |
| 01 | Rust CLI/job schema and bounded GLB preflight | Stable exit codes, no shell injection, no network or path traversal |
| 02 | Native asset/pose evaluation | Exact 17+4 skeleton admission; known clip/pose pack; invalid weights rejected |
| 03 | Four-view CPU-compatible offscreen rendering | All four actual PNGs, empty-frame rejection, same-camera baseline/candidate |
| 04 | Native mechanical geometry evidence | Known floor, contact, skin deformation, bounds and adverse growth fixtures |
| 05 | Warm batch engine and receipt store | Resume safely; no lost, duplicate, stale or invented render; bounded worker concurrency |
| 06 | Comparison and agent-friendly output | Correct view labels and contact sheets; changes isolated to target role; deterministic JSON/PNG receipts |
| 07 | Benchmark safe optimizations | Compare scalar/reference with optimized code; proposed goal >=2x on measured hot numerical kernels and >=1.5x evidence batch, not guaranteed; reject any quality loss or overall slowdown |
| 08 | Verify on free public Linux and Windows runners | Exact job manifest, build and test receipts; no Mac development dependency; no GPU requirement |
| 09 | Internal audit and integration plan | Demonstrate correct actual Frank poses, regression equivalence, rollback to existing verification; owner approval before any integration or release |

Pass gates include a fixture library with neutral, grown asymmetric, mirrored, rigid, skinned, malformed, missing texture, invalid animation, unsupported extension and hostile path cases. Test exact finite output, four expected views per pose, material/texture visibility, contact invariants, correct cache invalidation, corrupted receipt rejection and no runtime network. Same backend same inputs must produce reproducible results; any cross-backend numerical tolerance must be predeclared and reconciled against reference images. No speed claim until repeated cold/warm timed runs produce matching evidence. Keep all 150 Frank roles and the existing six template qualification scopes intact.

## Pre-lock failure-mode audit — binding design controls

A pre-lock review found the following failure modes. These controls supersede any less specific earlier wording. They are design requirements, not claims of passing tests.

**Actual Growbunga compatibility finding:** the inspected canonical Frank GLB (5,756,128 bytes, 20 nodes, one skin, one mesh, two primitives, 33,789 vertices, five embedded PNGs) and the six neutral template GLBs contain **zero embedded animation clips**. Frank has normalized integer skin-weight data, two PBR materials and a glove normal map without stored vertex tangents. Its 150 motions and growth adjustments are evaluated by the game. A generic GLB clip renderer cannot reconstruct those poses. Preserve the exact accepted Frank and master rig; do not invent new choreography or modify assets.

| Risk / severity | Mandatory resolution | Falsifiable acceptance test |
|---|---|---|
| ARE-R01 Critical — static rest mistaken for animation | Explicit mutually exclusive static, embedded clip, or authority pose-packet modes. Missing required pose is HOLD. | Frank without a pose packet cannot pass animation mode; neutral render is labelled static; known moving role differs from rest. |
| ARE-R02 Critical — incorrect skinning, coordinate conversion or growth | Versioned binary pose contract, validated matrix convention and vertex identity; do not approximate game kinematics. | Compare every relevant vertex against independently exported actual game poses, including asymmetric growth, mirrored motion, transitions and contact. Reject wrong matrix order or wrong asset digest. |
| ARE-R03 High — misleading camera framing | Fixed orthographic view basis with documented front axis, side handedness, projection and shared ground plane. Derive a single padded frame from the union of baseline/candidate and specified growth envelope; render all four views using that locked camera set. | Intentional translation, foot penetration, clipping and asymmetry remain visible; image labels match camera matrices. |
| ARE-R04 Critical — no compatible free-runner GPU | Probe actual adapter and capabilities; prefer qualified hardware or software wgpu backend, explicitly identify software fallback. No hidden substitution. If unsupported, return HOLD. A future Rust CPU silhouette backend would be separately qualified and cannot certify PBR. | Clean Linux and Windows standard runners demonstrate real four-view output without dedicated GPU; unavailable adapter and simulated device loss fail explicitly. |
| ARE-R05 High — textures/materials misrendered | Support glTF core metallic-roughness, sRGB color versus linear data, sampler/filter/wrap, normal scale, transparent/cutout and double-sided behavior; generate or verify matching tangent basis when absent. Explicit supported-feature matrix; reject unsupported features in qualification mode. | Frank glove normal-map fixture and known material/UV/alpha/tangent cases compared to Khronos/reference images; deliberate missing map never appears as fully qualified. |
| ARE-R06 Critical — numerical acceleration changes verdict | Scalar f64 reference with ordered operations; optimized path must conserve gates, no unchecked fast math, and exact boundary decision equivalence. | Differential/property tests include near-threshold contact, invalid weights, degenerate edges, NaN/Inf and mirrored grown poses; all verdicts agree before optimization is enabled. |
| ARE-R07 Critical — stale cache or false completion | Key complete input closure (asset bytes, mesh/pose state, source, camera, sampling, shader/material, engine/build, backend/device/driver, output type and schema). Verify hashes and expected witness counts on every reuse. | Alter each key dimension, corrupt/delete image and receipt, simulate interrupted writes and stale source; cache miss or HOLD, never PASS. |
| ARE-R08 High — unsafe/malformed GLB or output paths | Bounded parser; checked offsets/strides/counts; reject cycles, nonfinite values, invalid joints/weights, truncation, unknown required extensions, unsupported image formats and unsafe URI resolution. No network or command execution. Restrict inputs and outputs to verified authorized roots; guard symlinks, traversal and decompression budgets. | Negative corpus plus fuzzing and resource-cap tests; malformed content returns structured failure without crash, write outside root, or allocation explosion. |
| ARE-R09 High — parallel job overlap, partial output or deadlock | Bounded worker/memory/queue budgets; one deterministic job identity, exclusive output staging, atomic publication and resumable completed-job receipts. Cancellation/timeout must release resources and never promote partial evidence. | Inject worker failure, cancellation, disk full, duplicate job, process interruption and concurrent writers; recover valid completed work only. |
| ARE-R10 Critical — visual equivalence falsely inferred | Separate structural, numerical, render and actual browser/Blender authority. Cross-backend image comparison uses predeclared reference-derived tolerances rather than requiring driver-independent identical pixels. | Reject image shifts, missing texture, wrong silhouette and altered contact even if aggregate pixel metric passes. Same-backend pinned reproducibility tested separately. |
| ARE-R11 High — throughput improves by sacrificing evidence | Preserve dense sample sets, all views, every actual invariant, full-resolution witness files and previous quality gates. Warm batching, immutable buffers and safe numerical acceleration only. | Repeat cold/warm benchmarks with exact workload, memory ceilings, total time, phase timings, median and p95. Report installation/build/readback/encoding as well as rendering. No acceptance if slower end-to-end or lower quality. |
| ARE-R12 High — tool integration changes game or release policy | Standalone branch/executable, no game-time dependency or source writes, no new paid runner or private data sharing. Rust receipts supplement existing independent tests until equivalence is approved. | Verify unchanged game/main refs by exact hashes; offline tool runs; no skipped/unallocated platform receipt is a release PASS. macOS remains deferred during draft animation work only. |

### Pose-packet contract v1 (required for motion without embedded clips)

- Manifest contains schema version, source commit, exact asset SHA-256, rig version, role, source/evaluated phase or integer simulation tick, sample identity, growth settings, interpolation provenance, and evaluating authority identifier/version. Include exact model/primitive/vertex counts and index-order fingerprints. Bind each referenced file by size and hash.
- Use explicitly little-endian, length-checked packed numeric buffers for joint matrices and independent reference vertex positions; matrix arrays declare column-major order, column vectors, units in meters, right-handed glTF coordinates (+Y up), mesh/world space and the exact conversion from authority. Include final mesh-world matrix, skin joint IDs in the GLB's joint order, inverse-bind identity, skin matrices and all required mesh/morph transforms. Do not apply bind/root/growth transformations twice. If the authority applies deformation beyond the supplied transform representation, require evaluated vertex data with matching identity rather than pretending rigid transforms suffice.
- Use a documented sampling policy, exact source tick/phase and explicit interpolation semantics; for embedded GLB support STEP, LINEAR and CUBICSPLINE only once conformance is proven (including quaternion normalization). Preserve actual runtime timing; don't reconstruct state transitions, combos or growth in the Rust tool. An unavailable upstream pose export is a real input blocker, not permission to substitute rest pose.
- Validate pose and reference positions independently against an authority-produced witness. Keep raw contact and strain results; don't use screenshots as the only evidence. A pose packet can be rendered offline by the Rust executable; generating reference packets remains outside the executable's dependency boundary.

### Mechanical verification and lock gate

All 12 risk IDs become permanent named regression groups in the implementation. In Stage 00, pin exact limits (file/decoded texture/vertex counts, memory, timeout), supported backend capabilities, source revision and benchmark corpus. Fail closed until those preconditions are recorded; no arbitrary defaults in a release receipt. Stage 01 establishes schema, stable typed exit classes and malformed-input tests. Stages 02–04 must prove real Frank skinning, material and camera fidelity on independent witnesses before speed claims. Stages 05–07 must pass cache, interruption and numerical differential tests plus performance comparisons. Stages 08–09 must pass isolated Windows/Linux real rendering and independent final review without weakening existing Growbunga CI. Triple-check all gates: contract/static audit, real execution/regression evidence, and independent output/receipt verification against the exact candidate. Never claim a bug-free engine solely from a design review.

Standards references: [glTF 2.0 specification](https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html) for skins, accessors, materials, animation and coordinate conventions; [Khronos glTF Validator](https://github.com/KhronosGroup/glTF-Validator) for the validation corpus and error categories; [wgpu](https://github.com/gfx-rs/wgpu) for backend capability negotiation; [Khronos rendering fidelity generator](https://github.com/KhronosGroup/glTF-Render-Fidelity-Generator) for reproducible comparison scenarios. External tooling is a reference, not a new runtime requirement.

**Decision:** all identified architectural risks have explicit mitigations and acceptance tests; no known unresolved design contradiction after reconciliation. Actual compatibility, throughput, numerical thresholds, implementation quality and runner support remain unproven until tested. This is a lock candidate, not an implementation or release certification.

## Branch and approval boundary

This branch contains this README only. No game source, installer, dependencies, generated assets, runtime, workflow, code copied from another project, or new PR. No change to main or animation development branches. The next step is owner ratification of this hardened v0.0.1 design, then implement Stage 00/01 in this branch. The standalone program must not become the source of truth for game qualification without proven equivalence and separate approval.
