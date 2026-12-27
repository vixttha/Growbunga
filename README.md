# Growbunga

**Get bigger. Hit harder. Grow the limb that lands the knockout.**

Growbunga is a single-player 3D food-fight arena brawler with absurd snack mascots and a simple twist: every credited knockout adds **21 cm** to your height. Choose how you fight, watch your fighter grow and see how long you can survive.

[Play Growbunga](#play-growbunga) · [Controls](#controls) · [Make a fighter](#custom-glb-fighters) · [Develop and verify](#develop-and-verify) · [Project tools](#project-tools)

> **Development status:** The version in [package.json](package.json) is the source version, not a claim of an official release. This guide describes v0.1.4 asset management. The game is intended for desktop browsers on Windows, Linux and macOS, with keyboard and mouse or trackpad. No account or gameplay server is required.

## Play Growbunga

### Already have the game?

Open an owner-distributed `Growbunga.html` file in a desktop browser with WebGL 2 support. Select a fighter, choose **Survival**, and start playing. The arena and the height/health HUD should appear.

The built-in fighters are **Frank the Tank**, **Bun Diesel**, and **Fizz Kid**. These are procedural in-game models; separately developed high-detail character assets are not included merely because they share a name.

Look for official builds on [GitHub Releases](https://github.com/vixttha/Growbunga/releases). If none are available, use the source-build path below. GitHub's automatic source archives and temporary CI artifacts are not official playable releases.

### Build your own local copy

You need Git, npm and Node.js 22.x (22.6.0 or later) or 24.x. A network connection is normally needed to obtain the source and dependencies, not to play the resulting HTML.

From a folder where you want the project:

~~~sh
git clone https://github.com/vixttha/Growbunga.git
cd Growbunga
node --version
npm --version
npm ci
npm run build
~~~

For a development candidate, check out the intended review branch instead of building a different source version. Confirm the version in `package.json` before running the build.

**Expected result:** `dist/Growbunga.html`, a single standalone file containing the game, styles and Three.js runtime. A new source checkout does not contain that generated file; `src/index.html` is only the build template.

Double-click the built file, or run the matching command from the project root:

| System | Open the game |
| --- | --- |
| Windows (PowerShell) | `Start-Process .\dist\Growbunga.html` |
| macOS | `open dist/Growbunga.html` |
| Linux (desktop) | `xdg-open dist/Growbunga.html` |

## How to play

**Move → aim → land a knockout → grow → adapt your fighting style.**

You start at a canonical progression height of 1.80 m. Each credited KO adds 0.21 m, and only the body part that landed the finishing move grows. An arm knockout does not secretly stretch your legs or neck. Longer limbs gain damage and reach, but their attacks take longer to wind up. Combat-stat scaling stops at level 12; progression height continues to increase.

At four KOs with the same foot, its kick becomes a circular stomp. The camera follows actual posed mesh bounds, independently of the progression-height meter.

### Game modes

| Mode | Your goal |
| --- | --- |
| Survival | Stay in the fight and beat your tallest run. Enemies can KO each other and grow. |
| Boss Fight | Defeat the giant boss after three waves. |
| Height Race | Reach a progression height strictly above 6 m as quickly as possible. |

## Controls

| Input | Action |
| --- | --- |
| W / A / S / D | Move |
| Mouse or trackpad | Aim |
| Left click or J | Left punch |
| Right click or K | Right punch |
| Q / E | Left / right kick |
| Space | Headbutt |
| Wheel or + / − | Zoom in / out |
| R or 0 | Reset camera framing |
| V | Toggle tactical overview |
| P or Esc | Pause / resume |
| F | Toggle fullscreen when permitted |

Tap attacks or hold to repeat. P or Esc also cancels fighter setup. Use the on-screen camera and pause controls if you prefer; operating-system and browser shortcuts take priority.

The game uses cartoon knockouts rather than realistic injury. The browser's reduced-motion preference softens knockout motion, particle bursts, camera shake and flashes. Optional narration uses locally available voices only; silence is the expected fallback. These measures are not a formal accessibility certification.

## Custom GLB fighters

Bring a local model that you own or have permission to use.

1. Select **+ GLB** in the fighter menu and choose a self-contained GLB 2.0 file.
2. Map its left arm, right arm, left leg, right leg and neck to five distinct movable joints.
3. Inspect the preview, resolve any validation errors, then select **Use fighter**.
4. Pick your mode and try each attack. Select the fighter in the roster to replace or remove it later.

A rejected import or replacement should leave previously registered fighters available. Imports stay in the current browser session; keep the original GLB to import again after reloading.

### What a model must support

| Requirement | Current contract |
| --- | --- |
| File | GLB 2.0, 32 MiB maximum; one scene |
| Textures | Embedded BIN PNG/JPEG, no external or data URIs |
| Rig | Weighted skin or rigid hierarchy with five independent movable joints; no torso/root substitution or nested selections |
| Geometry | Dense uncompressed triangles; no sparse accessors, morph targets or embedded animation clips |
| Resting shape | Upright visible geometry; height becomes 1.80 m, width and depth each at most 7.2 m |
| Skin weights | Valid nonnegative weights, normalized per vertex, no duplicated positive joint influences |

The [secure asset import contract](docs/secure-asset-import.md) defines the complete limits, allowed extensions, validation and test cases. GLB conformance alone does not guarantee that a model fits Growbunga's stricter profile. The current game drives poses itself; embedded animation support is separate future work.

### What v0.1.4 adds

- A roster of three built-in fighters and up to **four registered custom fighters**.
- Exact-byte deduplication, explicit replacement and removal, stable session IDs and independent fighter instances.
- Bounded caching and decode scheduling; failed imports do not silently replace working assets.
- Reference-counted resource ownership and final cleanup when safe.

The [asset management specification](docs/asset-management.md) documents eight cached source records, 128 MiB of reserved source bytes, a 256 MiB **estimated imported-resource** budget and the admission/queue rules. These limits are accounting estimates, not physical GPU-memory guarantees. Only import trusted assets.

## Offline play and saved data

| Task | Network or storage |
| --- | --- |
| Acquire source and dependencies | Normally requires internet |
| Play the built HTML | No network or account required |
| Import a GLB | Local file; no game upload |
| Survival personal best | Browser local storage if available; otherwise session-only |
| Custom fighter roster | Session-only, not a persistent asset library |

A browser can deny or clear local storage, so a saved best run is not a backup. Keep your original character files separately. Browser and operating-system services outside the game's own code are not covered by its offline tests.

## Develop and verify

### How the game fits together

TypeScript source and pinned dependencies are type-checked, bundled and assembled into one HTML file. At runtime, game rules control fighters, the renderer displays their poses and the interface translates player input into actions.

| Source | Responsibility |
| --- | --- |
| [Arena](src/game/arena.ts) | Combat, growth, opponents, waves and victory conditions |
| [Mascots](src/characters/mascot.ts) | Built-in fighter geometry and poses |
| [GLB policy](src/characters/glb-policy.ts) · [importer](src/characters/import.ts) | Preflight, rig mapping and imported character poses |
| [Asset manager](src/characters/assets.ts) | Roster identity, caching, ownership and disposal |
| [Scene](src/scene/) | City arena, camera and rendering |
| [Runtime](src/main.ts) · [UI](src/index.html) · [Styles](src/ui/game.css) | Input, state, menus and HUD |
| [Audio](src/audio/sound.ts) | Effects and local narration |
| [Build](build.mjs) · [Tests](tests/) | Standalone assembly and verification |

Edit canonical source, not generated HTML. TypeScript, Three.js, esbuild, Playwright and their exact dependency versions are declared in [package.json](package.json) and [package-lock.json](package-lock.json).

### First check and full verification

From the root of a clean checkout, run `npm ci`, then:

~~~sh
npm test
npm run build
~~~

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

A smoke pass is not full qualification. Acknowledged cancelled or missing jobs are not passing results.

### Reproducible builds and exact evidence

The [CI workflow](.github/workflows/verify.yml) runs on main-target pull request revisions and on pushes to main. Its six matrix cells cover Ubuntu 24.04, Windows and macOS, each with Node.js 22 and 24. It requires two identical builds per cell, security checks including the fail-closed CodeQL gate, and a final SHA-256 match across all six cells. CI artifacts are retained for seven days.

The v0.1.4 engineering baseline at [d8c34cfa](https://github.com/vixttha/Growbunga/commit/d8c34cfa69b6433115276a19e717e10db12a2b54) passed [all 9 jobs, attempt 2](https://github.com/vixttha/Growbunga/actions/runs/52019380729/attempts/2): 78 unit tests and 45 probes in each matrix cell, offline browser smoke, security gates and matching standalone builds.

Baseline standalone SHA-256:

~~~text
d35d89dafa9d26dca046d74865ba98eeba6fb76a36878bdd7e34a04e5cc8ad2c
~~~

To calculate the digest of your own built HTML:

~~~sh
node -e "const fs=require('node:fs'),c=require('node:crypto');console.log(c.createHash('sha256').update(fs.readFileSync('dist/Growbunga.html')).digest('hex'))"
~~~

Repeat the build and digest to compare. The historical receipt above establishes only the named commit and observed test environments. Check [current Actions results](https://github.com/vixttha/Growbunga/actions) for any newer commit, including documentation revisions. Automated Chromium checks do not prove all browsers, physical GPUs or arbitrary third-party assets work.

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

The game's [engineering pipeline](docs/engineering-pipeline.md) is the entry point for development instructions. Read the [merge-readiness gates](docs/merge-readiness.md), [release qualification](docs/release-qualification.md) and [development history](progress.md) before changing a candidate.

Owner-authorized work uses isolated branches, one development agent, public free GitHub-hosted runners and the Head → Worker → Validate → Internal Auditor → Head process. Keep previous history and evidence. Main merges, releases and wider scope changes require explicit owner approval.

## Roadmap and limitations

v0.1.4 is about asset management, not delivery of all future character models. Performance/physical-device profiling, deeper combat work and the universal animation system remain separate engineering stages. See the [pipeline](docs/engineering-pipeline.md). Do not infer a published release or completed feature from planned documentation.

Desktop keyboard and mouse/trackpad are the intended controls. Mobile touch play, gamepads and multiplayer are not qualified. Current GLB restrictions are intentional; a model passing a standalone GLB validator can still be rejected by the game.

## Troubleshooting

| Problem | First step |
| --- | --- |
| HTML missing | Run the build from the project root. |
| Blank game | Open the generated file; check desktop WebGL 2 and graphics acceleration. |
| Node or npm errors | Verify the supported Node version; use `npm ci` with the checked-in lockfile. |
| Browser tests cannot find Chromium | Install the Playwright browser as described above. |
| GLB rejected | Read the error and compare the model with the [import contract](docs/secure-asset-import.md). |
| Fighter disappeared after reload | Re-import your original file; roster storage is session-only. |
| Voice silent | Check sound and available local voices; silent fallback is intentional. |
| Build digest differs | Check the exact commit, lockfile, toolchain and line endings; never bypass the gate. |

Report reproducible problems in [GitHub Issues](https://github.com/vixttha/Growbunga/issues). Include version or commit, operating system, browser version, steps, expected and actual behavior. Review and redact logs before sharing; do not post private files, credentials or assets you lack permission to share.

## License and distribution

Growbunga's original project files are offered under [PolyForm Strict 1.0.0](LICENSE), a source-available license with noncommercial-use restrictions and no copyright grant for redistribution or derivative works. Obtain separate owner permission for uses outside the license. The actual license text controls.

The project owner may distribute official standalone builds directly for personal offline play. This package is marked `private: true` and is not intended for npm publication. Three.js retains its [MIT license](https://github.com/mrdoob/three.js/blob/r183/LICENSE), embedded in the standalone HTML. Third-party dependencies and imported assets retain their own applicable terms.
