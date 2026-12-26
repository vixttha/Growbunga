# Growbunga v0.1.2 — Merge-Readiness Report

**Candidate branch:** `pipeline/v0.1.2-release-gates`  
**Base release-qualification commit:** `7f9260cfaf29150f9085b385e7875ce5b822fc0f` (qualified `v0.1.1` code `2278635585054b210ee9874e1e72b462ba56b47b`, CI [run 51925220231](https://github.com/vixttha/Growbunga/actions/runs/51925220231))  
**Main baseline:** `fd752b603e7b0b341709de622b073e0a6188f474`

## 1. Release-Gate Closures (Items 2, 3, 4, 6)

### Item 2 — `DA-01`–`DA-05` Ratification
Approved under the owner-authorized `v0.1.2` plan; each item is backed by automated regression coverage:
- **`DA-01` (Imported GLB knockout behavior):** Weighted and rigid imported GLB rigs animate through the shared knockout lifecycle (`tests/verify.mjs`, `tests/regressions.test.mjs`).
- **`DA-02` (Actual posed-mesh camera bounds):** Production `View.fitCamera()` frames actual posed `Box3` bounds across extreme growth and aspect ratios (`GB-06-PRODUCTION-CAMERA`, `tests/camera.test.mjs`).
- **`DA-03` (Reduced-motion behavior):** `prefers-reduced-motion: reduce` softens knockout motion, particles, camera shake, and flashes (`REDUCED-MOTION-COMFORT`).
- **`DA-04` (Cross-platform verification):** Six OS/Node cells (`ubuntu-24.04`, `windows-latest`, `macos-latest` × Node 22 & 24) plus byte-identical cross-platform SHA-256 reconciliation (`tests/check-cross-platform-hashes.mjs`).
- **`DA-05` (Shared imported-asset ownership & disposal):** Reference-counted `AssetPool` ensures disposing one clone never disposes shared geometries, materials, or textures still used by another live instance (`MR-03-04-SHARED-OWNERSHIP-AND-INFLUENCE`).

### Item 3 — License & Distribution Policy
- Original project source remains **`PolyForm Strict 1.0.0`** (`LICENSE`), and `package.json` remains **`"private": true`** (not published to npm).
- The project owner may distribute official standalone `dist/Growbunga.html` builds directly for personal offline play.
- Three.js retains its MIT license (embedded in `dist/Growbunga.html`); documented explicitly in `README.md`.

### Item 4 — Source Security Analysis (SAST) & Advisory Triage
- **Static source security scan (`npm run test:security`, `tests/security-static.mjs`):** Checks all `src/` and `build.mjs` files for `eval`, `new Function`, `innerHTML`/`outerHTML`/`document.write`/`insertAdjacentHTML`, `fetch`/`XMLHttpRequest`/`WebSocket`/`sendBeacon`, hardcoded `http://`/`https://` URLs, and `child_process`.
- **CodeQL (`sast-codeql` CI job):** Runs `github/codeql-action` (`javascript-typescript`, `security-and-quality`) in CI with SARIF artifact retention (`growbunga-v0.1.2-codeql-sarif`).
- **Dependency advisory triage (`GHSA-g7r4-m6w7-qqqr`):** Low-severity advisory affecting `esbuild 0.27.3–0.28.0` Windows *development-server* behavior. Growbunga has no dev server and invokes only `esbuild.build()` offline. Risk accepted; no forced breaking upgrade applied.

### Item 6 — Merge Gate
- All CI jobs (6 OS/Node verification cells, `dependency-audit` + static security scan, `sast-codeql`, and `cross-platform-reproducibility`) must succeed on the exact PR HEAD before merging to `main`.

## 2. Out of Scope / Retained Notes
- **Phase E (BART/Blender realistic mascot assets):** Handled separately by another agent; intentionally untouched in `v0.1.2`.
- **Branch protection & camera traversal profiling:** Optional repository/performance follow-ups noted for the owner; non-blocking for `v0.1.2`.
- Historical branches (`pipeline/v0.1.1-release-qualification`, `pipeline/v0.1.1-hardening`, `v0.1.1-phases-a-d`, tool branches) are preserved untouched.
