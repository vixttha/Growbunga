# Develop and verify Growbunga

[Home](../README.md) · [Build and play](player-guide.md#build-your-own-local-copy) · [Verification](#full-verification) · [Project tools](#project-tools) · [Roadmap and limitations](#roadmap-and-limitations)

This is the technical route for maintainers, contributors and coding agents. Players do not need these tools to play an already built HTML file.

## Source and build architecture

### How the game fits together

TypeScript source and pinned dependencies are type-checked, bundled and assembled into one HTML file. At runtime, game rules control fighters, the renderer displays their poses and the interface translates player input into actions.

| Source | Responsibility |
| --- | --- |
| [Arena](../src/game/arena.ts) | Combat, growth, opponents, waves and victory conditions |
| [Mascots](../src/characters/mascot.ts) | Built-in fighter geometry and poses |
| [GLB policy](../src/characters/glb-policy.ts) · [importer](../src/characters/import.ts) | Preflight, rig mapping and imported character poses |
| [Asset manager](../src/characters/assets.ts) | Roster identity, caching, ownership and disposal |
| [Scene](../src/scene/) | City arena, camera and rendering |
| [Runtime](../src/main.ts) · [UI](../src/index.html) · [Styles](../src/ui/game.css) | Input, state, menus and HUD |
| [Audio](../src/audio/sound.ts) | Effects and local narration |
| [Build](../build.mjs) · [Tests](../tests/) | Standalone assembly and verification |

Edit canonical source, not generated HTML. The package declares ESM (`"type": "module"`); the build and verification scripts are `.mjs` files. TypeScript, Three.js, esbuild, Playwright and their exact dependency versions are declared in [package.json](../package.json) and [package-lock.json](../package-lock.json).

## First development check

From the root of a clean checkout, run `npm ci`, then:

~~~sh
npm test
npm run build
~~~

## Full verification

For the complete local test route, install Playwright Chromium first (on Linux use `npx playwright install --with-deps chromium` if required system libraries are missing).

~~~sh
npx playwright install chromium
npm run build
npm run verify
npm run test:browser
npm run test:mobile
npm run test:security
npm audit --audit-level=high
~~~

| Check | What it establishes |
| --- | --- |
| `npm test` | Unit and regression assertions |
| `npm run build` | Type-checking and standalone HTML generation |
| `npm run verify` | Mechanical, importer and browser probes |
| `npm run test:browser` | Offline Chromium smoke journey |
| `npm run test:mobile` | Four emulated Chromium phone/tablet layouts, touch input and rotation |
| `npm run test:security` | Static security checks |
| `npm audit --audit-level=high` | Dependency audit; high-or-higher findings block the check |

A smoke pass is not full qualification. The verified v0.1.5 gameplay revision retains the 78 original unit tests and 45 baseline probes; the expanded suite contains 159 unit tests and 49 probes, including permanent cadence parity and rendered resource-lifecycle regressions. Cancelled or missing jobs do not count as passes. CI runs one main-target PR matrix per revision and a post-merge matrix; targeted retries can recover a canceled, unallocated runner without repeating successful cells.

## Reproducible builds and exact evidence

The [CI workflow](../.github/workflows/verify.yml) runs on main-target pull request revisions and on pushes to main. Its six matrix cells cover Ubuntu 24.04, Windows and macOS, each with Node.js 22 and 24. It requires two identical builds per cell, security checks including the fail-closed CodeQL gate, and a final SHA-256 match across all six cells. CI artifacts are retained for seven days. The workflow uses read-only repository-content permission. There are no optional failure matrix cells; the matrix uses `fail-fast: false`. The hash gate depends on all verification and security jobs. Per-cell hash artifacts have OS/Node-specific names; the build-twice step uses Bash, on each OS. Cancelled or timed-out jobs have no test witness.

The v0.1.4 main baseline [402c6e218](https://github.com/vixttha/Growbunga/commit/402c6e218e1aed6b707ae323bdf449ea068034c5) passed [all nine main CI jobs](https://github.com/vixttha/Growbunga/actions/runs/52078492777). The verified v0.1.5 gameplay revision [ca78126](https://github.com/vixttha/Growbunga/commit/ca78126d550336a96652617c15423f295bb170d1) passed [all nine PR CI jobs, attempt 2](https://github.com/vixttha/Growbunga/actions/runs/52173423847/attempts/2): 159 unit tests, 49 mechanical/import/browser probes and four Chromium mobile layouts per cell; four additional WebKit layouts on macOS Node 24. Each desktop smoke logged zero page/console errors. Static security and strict CodeQL had zero findings; the existing low-severity development dependency advisory remains documented. A classifier-approved retry recovered the macOS Node 24 job canceled before allocation, preserving the earlier seven successful jobs. The final artifact comparison checked all six receipt identities and actual build bytes. P15-01 confirms equivalent combat traces under different presentation cadences; P15-02 renders twelve matches and verifies stable warmed resource counts.

v0.1.5 tested standalone SHA-256:

~~~text
0ed4719f6e190ec6b7fd684fea5794f54ee0d6da1b63b0147562d2ff985394b6
~~~

To calculate the digest of your own built HTML:

~~~sh
node -e "const fs=require('node:fs'),c=require('node:crypto');console.log(c.createHash('sha256').update(fs.readFileSync('dist/Growbunga.html')).digest('hex'))"
~~~

Repeat the build and digest to compare. These receipts establish the named commits and observed environments only; the six hashes matched for the v0.1.5 tested source. Check [current Actions results](https://github.com/vixttha/Growbunga/actions) for newer revisions, including documentation-only changes. Automated browser checks do not prove physical GPU/device performance or arbitrary third-party asset compatibility.

## Project tools

These independent engineering workspaces help humans and agents find project knowledge. They are **not runtime requirements** for players. A branch's existence does not establish a current native installation or synchronized evidence.

| Workspace | Purpose and observed status |
| --- | --- |
| [Provenistem](https://github.com/vixttha/Growbunga/tree/Provenistem) | Ideas and features, using the v0.0.2.32 package |
| [A.R.C.H.](https://github.com/vixttha/Growbunga/tree/A.R.C.H) | Manual branch inventory; native installation pending |
| [Code Stack](https://github.com/vixttha/Growbunga/tree/Code-Stack) | Manual technology inventory; native installation pending |
| [Veraphify](https://github.com/vixttha/Growbunga/tree/Veraphify) | Manual revision/evidence index; native installation pending |
| [Lydite](https://github.com/vixttha/Growbunga/tree/Lydite-Test-Vault) | Test catalog and baseline receipts; inspect revision pins before reuse |
| [BART](https://github.com/vixttha/Growbunga/tree/BART) | Blender asset inspection and refinement toolkit; asset work is separate |
| [README HQ](https://github.com/vixttha/README-HQ) | Documentation methodology and technique library; no dedicated Growbunga installation observed |

The game's [engineering pipeline](../docs/engineering-pipeline.md) is the entry point for development instructions. Read the [merge-readiness gates](../docs/merge-readiness.md), [release qualification](../docs/release-qualification.md) and [development history](../progress.md) before changing a candidate.

Owner-authorized work uses isolated branches, one development agent, public free GitHub-hosted runners and the Head → Worker → Validate → Internal Auditor → Head process. Before changing a branch, inspect `git status --short --branch` and the exact head; do not assume another checkout is clean. Preserve history and use A.R.C.H. to record retirement instead of deleting branches. Main merges, releases and wider scope changes require explicit owner approval. No BNAI tool installation is a prerequisite for the game.

The source walkthrough does not need API keys or deployment credentials. If permissions are missing, stop at the unsupported action rather than bypassing protections. CI uses public hosted runner capacity; do not schedule multiple full matrices for the same change.

## Roadmap and limitations

v0.1.4 delivered asset management. v0.1.5 adds independent render pacing, adaptive quality and mobile controls. Physical-device profiling, v0.1.6 combat mechanics and v0.1.7 universal animation remain separate work. See the [pipeline](../docs/engineering-pipeline.md). Do not infer a published release or completed feature from planned documentation.

Desktop keyboard and mouse/trackpad and emulated phone/tablet touch layouts are tested. Physical mobile devices, gamepads and multiplayer are not qualified. Current GLB restrictions are intentional; a model passing a standalone GLB validator can still be rejected by the game.


## Documentation review

The screenshot in the homepage and player guide is an actual offline Survival capture of the v0.1.4 standalone built from the exact 41-file predecessor `9964e4ed1e2e3d26f8d134f6e69de64a00c1809d` (matching the v0.1.4 historical game hash `d35d89dafa9d26dca046d74865ba98eeba6fb76a36878bdd7e34a04e5cc8ad2c`). Captured on Linux using Chromium 158 with software rendering, at 1280 × 720; no page errors or HTTP requests were observed during the short start journey. The WebP encoding SHA-256 is `d04c46ba1da88d46c1a5a767b5382a9c83615d60fc4c0a40566dca9c4eb2dad0`. It is an illustrative game view, not a hardware performance benchmark.

Documentation version: Unified Master 2.0, refreshed for v0.1.5. Screenshot remains explicitly historical; this is not a published game release. For the earlier README see [its exact source](https://github.com/vixttha/Growbunga/blob/9964e4ed1e2e3d26f8d134f6e69de64a00c1809d/README.md).

The [Unified Master 2.0 technique review](readme-technique-review.md) documents the candidate's selected library techniques, applicability, and verification boundaries. It does not grant authority to change main or publish a release.

[Back to the homepage](../README.md).

## License and distribution

Growbunga's original project files are offered under [PolyForm Strict 1.0.0](../LICENSE), a source-available license with noncommercial-use restrictions and no copyright grant for redistribution or derivative works. Obtain separate owner permission for uses outside the license. The actual license text controls.

The project owner may distribute official standalone builds directly for personal offline play. This package is marked `private: true` and is not intended for npm publication. Three.js retains its [MIT license](https://github.com/mrdoob/three.js/blob/r183/LICENSE), embedded in the standalone HTML. Third-party dependencies and imported assets retain their own applicable terms.


## v0.1.5 performance and mobile verification

See [performance implementation and evidence](performance.md). Use `npm run test:mobile` for Chromium touch/viewport tests; select WebKit via the environment variable `GROWBUNGA_BROWSER=webkit` with an installed Playwright WebKit browser. Chromium is tested offline; WebKit loads the same local file with HTTP(S) requests actively rejected. `npm run benchmark` reports software-rendered frame times (not GPU certification); `node tests/draw-call-receipt.mjs <baseline.html> <candidate.html>` compares actual GL draw invocations under matching fixed views. Existing verification, deterministic CI matrix, and security gates remain mandatory. Physical hardware benchmarks and device-specific WebGL support are not proven by emulation. v0.1.6 combat and v0.1.7 animation are deliberately separate.
