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
npm run verify
npm run test:browser
npm run test:security
npm audit --audit-level=high
~~~

| Check | What it establishes |
| --- | --- |
| `npm test` | Unit and regression assertions |
| `npm run build` | Type-checking and standalone HTML generation |
| `npm run verify` | Mechanical, importer and browser probes |
| `npm run test:browser` | Offline Chromium smoke journey |
| `npm run test:security` | Static security checks |
| `npm audit --audit-level=high` | Dependency audit; high-or-higher findings block the check |

A smoke pass is not full qualification. Local reviewer evidence on the exact 41-file predecessor: 78/78 Node tests, 45/45 probes in Chromium 158 on Linux (software rendering), offline browser smoke and static security (zero findings) passed; two builds matched the historical digest. Browser setup is not itself a gameplay test. These local results are narrower than the required six-cell CI evidence. Cancelled or missing jobs are not passing results. CI uses one main-target PR matrix per revision and one post-merge matrix; a successor waits for the predecessor's qualification. A targeted retry can recover an unallocated runner without restarting the entire matrix.

## Reproducible builds and exact evidence

The [CI workflow](../.github/workflows/verify.yml) runs on main-target pull request revisions and on pushes to main. Its six matrix cells cover Ubuntu 24.04, Windows and macOS, each with Node.js 22 and 24. It requires two identical builds per cell, security checks including the fail-closed CodeQL gate, and a final SHA-256 match across all six cells. CI artifacts are retained for seven days. The workflow uses read-only repository-content permission. There are no optional failure matrix cells; the matrix uses `fail-fast: false`. The hash gate depends on all verification and security jobs. Per-cell hash artifacts have OS/Node-specific names; the build-twice step uses Bash, on each OS. Cancelled or timed-out jobs have no test witness.

The v0.1.4 engineering baseline at [d8c34cfa](https://github.com/vixttha/Growbunga/commit/d8c34cfa69b6433115276a19e717e10db12a2b54) passed [all 9 jobs, attempt 2](https://github.com/vixttha/Growbunga/actions/runs/52019380729/attempts/2): 78 unit tests and 45 probes in each matrix cell, offline browser smoke, security gates and matching standalone builds.

Baseline standalone SHA-256:

~~~text
d35d89dafa9d26dca046d74865ba98eeba6fb76a36878bdd7e34a04e5cc8ad2c
~~~

To calculate the digest of your own built HTML:

~~~sh
node -e "const fs=require('node:fs'),c=require('node:crypto');console.log(c.createHash('sha256').update(fs.readFileSync('dist/Growbunga.html')).digest('hex'))"
~~~

Repeat the build and digest to compare. The historical receipt above establishes only the named commit and observed test environments. The subsequent README-only run [52059557486, attempt 1](https://github.com/vixttha/Growbunga/actions/runs/52059557486/attempts/1) passed seven of nine jobs; macOS Node 24 was cancelled before allocation and the final hash job was skipped. This is not a code-failure witness or a fresh qualification pass. Check [current Actions results](https://github.com/vixttha/Growbunga/actions) for any newer commit, including documentation revisions. Automated Chromium checks do not prove all browsers, physical GPUs or arbitrary third-party assets work.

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

v0.1.4 is about asset management, not delivery of all future character models. Performance/physical-device profiling, deeper combat work and the universal animation system remain separate engineering stages. See the [pipeline](../docs/engineering-pipeline.md). Do not infer a published release or completed feature from planned documentation.

Desktop keyboard and mouse/trackpad are the intended controls. Mobile touch play, gamepads and multiplayer are not qualified. Current GLB restrictions are intentional; a model passing a standalone GLB validator can still be rejected by the game.


## Documentation review

The screenshot in the homepage and player guide is an actual offline Survival capture of the v0.1.4 standalone built from the exact 41-file predecessor `9964e4ed1e2e3d26f8d134f6e69de64a00c1809d` (matching historical game hash above). Captured on Linux using Chromium 158 with software rendering, at 1280 × 720; no page errors or HTTP requests were observed during the short start journey. The WebP encoding SHA-256 is `d04c46ba1da88d46c1a5a767b5382a9c83615d60fc4c0a40566dca9c4eb2dad0`. It is an illustrative game view, not a hardware performance benchmark.

Documentation version: Unified Master 2.0 (independent from game v0.1.4). This is a review candidate, not the main homepage or a published game release. For the earlier README see [its exact source](https://github.com/vixttha/Growbunga/blob/9964e4ed1e2e3d26f8d134f6e69de64a00c1809d/README.md).

The [Unified Master 2.0 technique review](readme-technique-review.md) documents the candidate's selected library techniques, applicability, and verification boundaries. It does not grant authority to change main or publish a release.

[Back to the homepage](../README.md).

## License and distribution

Growbunga's original project files are offered under [PolyForm Strict 1.0.0](../LICENSE), a source-available license with noncommercial-use restrictions and no copyright grant for redistribution or derivative works. Obtain separate owner permission for uses outside the license. The actual license text controls.

The project owner may distribute official standalone builds directly for personal offline play. This package is marked `private: true` and is not intended for npm publication. Three.js retains its [MIT license](https://github.com/mrdoob/three.js/blob/r183/LICENSE), embedded in the standalone HTML. Third-party dependencies and imported assets retain their own applicable terms.


## v0.1.5 performance and mobile verification

See [performance implementation and evidence](performance.md). Use `npm run test:mobile` for Chromium touch/viewport tests; select WebKit via GROWBUNGA_BROWSER=webkit with an installed Playwright WebKit browser. `npm run benchmark` reports software-rendered frame times (not GPU certification); `node tests/draw-call-receipt.mjs <baseline.html> <candidate.html>` compares actual GL draw invocations under matching fixed views. Existing verification, deterministic CI matrix, and security gates remain mandatory. Physical hardware benchmarks and device-specific WebGL support are not proven by emulation. v0.1.6 combat and v0.1.7 animation are deliberately separate.
