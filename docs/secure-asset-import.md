# v0.1.3 — Secure asset import (Pipeline A)

Scope: PM-06 preflight resource budgets, malformed input rejection and failed-import recovery. Preserve game mechanics, license, dependencies, built-in characters, asset pipeline and verification gates. Baseline is corrective PR #3 head 97462ee995a3af8cbe5647ea5e67ecdc5ecac55e, stacked until owner approval. No changes to Frank assets.

## Supported format and limits

A deliberately restricted local GLB 2.0 profile, not a universal glTF conformance validator. Export one scene with a rigid or weighted rig and dense uncompressed triangle geometry. Use embedded BIN PNG/JPEG textures, no URI fields (including data URIs), no sparse accessors, compressed geometry/textures, morph targets, animation clips, cameras, non-triangle topology or unsupported extensions. Only KHR_materials_unlit and KHR_texture_transform are allowed; export other materials as ordinary metallic-roughness PBR. Animation support belongs to v0.1.7; these restrictions may require an export conversion (not an alteration of Frank's source).

Node transforms must be valid nonzero-scale TRS (unit quaternion) or a nonsingular affine matrix decomposable into TRS, never both; mirrored and nonuniform scales remain supported. All mesh materials cannot be provably invisible (for example, every material uses zero base alpha in BLEND or positive-cutoff MASK mode). OPAQUE ignores base alpha as in glTF. This admission check does not certify visibility of individual limbs, texture alpha, useful surface area or artistic quality.

| Resource | Cap |
| --- | --- |
| GLB / JSON bytes | 32 MiB / 2 MiB |
| JSON entries / nesting | 200,000 / 64 |
| Nodes / scene hierarchy depth | 1,024 / 64 |
| Meshes / primitive occurrences | 256 / 512 |
| Geometry, including repeated mesh occurrences | 250,000 vertices / 500,000 triangles |
| Accessors / buffer views | 1,024 each |
| Sum of buffer view copy bytes / accessor stride bytes | 64 MiB each |
| Scanned accessor scalar components | 8,000,000 |
| Materials / images / textures | 128 / 32 / 32 |
| Skin count / joints per skin | 32 / 256 |
| Raw skin weights | Positive per-vertex sum; float sum 1 ± 0.0001, normalized unsigned byte/short sum 255/65535; no duplicate positive joint influences |
| Resting normalized world dimensions | Height 1.8 m; width and depth each at most 7.2 m (4:1); gameplay growth exempt |
| Texture dimensions / aggregate pixel budget | 4096 each axis / 16,777,216 pixels (images, textures and material references counted separately) |
| Names / strings / per-extras serialized size | 128 / 4096 / 4096 |

Pixel accounting is a conservative count across material texture references, not a measured VRAM cap. Browser decoder working memory, mipmaps, copies, driver allocations and simultaneous assets are separate concerns. The profile checks image headers and structural bounds before native decoding; it is not a complete PNG/JPEG decoder, does not guarantee freedom from decoder bugs, and rejects animated PNG. File, chunk, view, stride, index, reference, skin, scene cycle, finite numeric and instance-count checks run before Three.js parsing. A loader URL modifier permits only internally generated blob URLs; manager resource errors reject the import. Successfully parsed scenes rejected for invalid rig or bounds release their owned Three resources. Partial allocations inside a third-party parser on rejection, bitmap lifetime, simultaneous import scheduling, total cache budgets and physical GPU performance remain follow-up work in B/C.

## Acceptance matrix

- A-01 valid rigid, weighted, embedded PNG profile; A-02 file cap; A-03 accessor span/implicit allocation; A-04 copy amplification; A-05 bad geometry/index; A-06 repeated mesh amplification; A-07 graph cycles/depth; A-08 URI and extensions; A-09 texture dimensions and totals; A-10 skin indices/weights; A-11 unsupported features; A-12 failure recovery.
- Actual Chromium probe A-GLB-TEXTURE-BUDGET-RECOVERY rejects oversized PNG then accepts a valid local PNG in the real UI without remote requests or page errors.
- All previous 26 unit tests and 41 verification probes retained. Require at least 38 original tests plus the MR-STK-02/03 regressions, 43 probes, browser smoke, static/dependency audit, fail-closed CodeQL and six-runner byte-identical standalone SHA-256.
- No physical target FPS claim, no production Frank compatibility claim, no general security certification. All nine exact-head checks and owner merge approval remain mandatory.

Local environment has no usable Chromium; only the 22 mechanical/import verification probes can execute locally. CI must provide browser and cross-platform evidence. Do not treat missing browser evidence as a pass.

## Stacked-review corrections

MR-STK-02 validates original per-vertex skin sums and joint influences before decoding; zero-sum vertices cannot acquire fabricated weights. Zero unused components remain legal. MR-STK-03 rejects pathological resting world extents after height normalization before returning a template; the existing rejected-scene cleanup applies. The 7.2 m horizontal cap is a conservative initial import policy (four times resting height), not a gameplay growth limit. No animation profile change.

MR-STK-01: verification concurrency is scoped by ref and commit SHA, so advancing a watched pipeline branch cannot cancel a predecessor commit’s required checks. Duplicate runs of the same ref/commit may still supersede one another. Required check names and verification policies are unchanged. Publish future branches at their final candidate SHA in one operation.

## Browser timing correction

The existing advanceTime hook now selects a manual simulation clock until page reload. Normal play continues to use the real frame loop. Browser verification explicitly enables the manual clock before controlled tests, including a 900 ms host-delay witness, without changing attack, camera, or timing assertions. The smoke suite separately verifies live frame progression and pause/resume before switching to deterministic UI checks; GB-17 continues to exercise the actual frame callback.
