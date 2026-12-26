# Growbunga

**Every knockout makes you taller. Every finishing move changes how you fight.**

Growbunga is a single-player 3D food-fight arena brawler for desktop browsers. Fight as a procedural mascot or import your own compatible fighter. Grow the limb that lands each finishing blow, survive increasingly dangerous opponents, and turn smaller attacks into giant strikes.

[Play and build](#getting-started) · [Controls](#controls) · [Game modes](#game-modes) · [Custom fighters](#custom-glb-fighters) · [Verification](#verification-and-release-evidence) · [License](#license-and-distribution)

## Project status

| | |
| --- | --- |
| Software | Standalone browser game; TypeScript and Three.js |
| Distribution format | One generated HTML file: `dist/Growbunga.html` |
| Development targets | Windows, Linux and macOS |
| Runtime | Desktop browser with WebGL 2; keyboard and mouse or trackpad |
| Service requirements | No game server, account or network connection required to play the built file |
| License | PolyForm Strict 1.0.0 — source-available, not an unrestricted open-source license |
| Version | Read the version in [package.json](package.json); a source version is not a published release |

Growbunga is under active development. Automated CI qualification is not certification of every browser, GPU, third-party model, or device. See [known limitations](#known-limitations).

## Getting started

### Option 1 — Play an owner-distributed build

If you have an official standalone `Growbunga.html` file supplied by the project owner:

1. Save it on your computer.
2. Open it in a desktop browser with WebGL 2 enabled.
3. Choose a fighter and a game mode.

No Node.js installation, web server or account is required for this option. Keep the HTML file intact; it contains the game, styles and bundled runtime dependencies.

Check [GitHub Releases](https://github.com/vixttha/Growbunga/releases) for any published releases. If none exists, do not mistake source archives, development branches, or temporary CI artifacts for officially published builds. Build from source if permitted by your license.

### Option 2 — Build from source

**Prerequisites:** Git (for cloning), npm, and a compatible Node.js version. The declared Node.js range is 22.6.0 through the 22.x line, or 24.x. A network connection is normally needed to acquire source and npm dependencies; this is separate from offline gameplay.

Run these commands in a terminal (PowerShell, Command Prompt, Bash or equivalent):

~~~sh
git clone https://github.com/vixttha/Growbunga.git
cd Growbunga
node --version
npm --version
npm ci
npm run build
~~~

Open the generated file:

| Platform | Command from the repository root |
| --- | --- |
| Windows (PowerShell) | `Start-Process .\dist\Growbunga.html` |
| macOS | `open dist/Growbunga.html` |
| Linux (desktop) | `xdg-open dist/Growbunga.html` |

Alternatively, double-click the file in your file manager. The `dist/` directory is generated and ignored by Git; a fresh checkout does not contain it. Do not open `src/index.html` directly: it is the build template, not the playable game.

Use `npm ci` rather than modifying the lockfile to resolve installation problems. Do not run forced dependency upgrades as a routine setup step.

## Gameplay

### Core progression

- The player's canonical progression height starts at **1.80 m** and increases by **0.21 m for each credited KO**.
- The finishing move grows its corresponding arm, leg or neck. Progression height and posed physical mesh dimensions are separate; growing only an arm does not uniformly scale the body.
- Limb progression increases damage, reach and windup. Combat-stat scaling is capped at level 12; progression height continues to increase.
- At four KOs credited to the same foot, its kick becomes a circular stomp.
- The camera fits actual posed mesh bounds, rather than assuming canonical progression height equals geometry.

### Game modes

| Mode | Objective |
| --- | --- |
| Survival | Survive escalating waves and set your tallest run. Opponents can knock one another out and grow. |
| Boss Fight | Defeat the giant boss after the first three waves. |
| Height Race | Reach a canonical progression height strictly greater than 6 m as quickly as possible. The race clock is separate from hit-stop slowdown. |

### Fighters

The built-in procedural roster is **Frank the Tank**, **Bun Diesel**, and **Fizz Kid**. Names in the current roster do not imply that separately developed production GLB models have been integrated.

## Controls

| Input | Action |
| --- | --- |
| W / A / S / D | Move |
| Mouse / trackpad | Aim |
| Left click or J | Left punch |
| Right click or K | Right punch |
| Q / E | Left / right kick |
| Space | Headbutt |
| Mouse wheel or + / − | Zoom |
| R or 0 | Reset camera to automatic framing |
| V | Toggle tactical overview |
| P or Esc | Pause / resume |
| F | Toggle fullscreen, where permitted |

Tap attacks or hold to repeat. In the fighter-mapping screen, P or Esc cancels setup. Browser and operating-system shortcuts take precedence over game shortcuts.

The interface also has camera, sound and pause buttons. Reduced-motion preferences soften knockout motion, particle bursts, camera shake and flashes. Local browser narration is optional: if a suitable local voice is unavailable, the announcer stays silent.

## Custom GLB fighters

Use a model that you own or are authorized to use.

1. Select **+ GLB** from the fighter menu and choose a local GLB 2.0 file.
2. Map the left arm, right arm, left leg, right leg and neck to five distinct movable joints.
3. Check the preview and resolve validation messages before selecting **Use fighter**.
4. Select a game mode.

### Current import contract

| Requirement | Explanation |
| --- | --- |
| Container | Complete, self-contained binary GLB 2.0; maximum file size is 32 MiB (33,554,432 bytes). |
| Resources | Embed buffers and textures. External image and buffer URIs are rejected. |
| Export | Prefer an uncompressed GLB with PNG/JPEG textures; required Draco, Meshopt and BasisU extensions are rejected. |
| Rig | Weighted skinned rig or rigid hierarchical rig, with separate movable arms, legs and neck. |
| Joint mapping | Five distinct joints, no torso/root substitutions or nested selections. Skinned joints must influence geometry; rigid joints must move geometry. |
| Pose | Upright standing model with visible geometry and positive height; normalized to a 1.80 m resting height on import. |
| Persistence | Imported fighters are session-only; reload the model after reopening the page. |

The loader performs container and mapping validation and uses reference-counted shared asset ownership. It is not a general-purpose GLB repair tool or a sandbox for arbitrarily complex models. A small file can still expand into expensive geometry or textures; bounded decoded-resource budgets and stress testing are separate hardening work. Only import trusted models.

## Offline behavior and local data

- The built game runs directly from a local HTML file. Game logic and Three.js are bundled; no gameplay backend is required.
- Survival's best height is stored in browser local storage when available. If storage is denied, the record remains session-only.
- Imported GLBs stay in the page session and are not uploaded by the game.
- Narration selects local voices only. Browser or operating-system behavior outside Growbunga is not covered by its offline verification.

## Development

| Path | Responsibility |
| --- | --- |
| [src/game/arena.ts](src/game/arena.ts) | Combat, movement, opponents, progression, waves and win conditions |
| [src/characters/mascot.ts](src/characters/mascot.ts) | Procedural fighters and poses |
| [src/characters/import.ts](src/characters/import.ts) | GLB validation, mapping, imported poses and shared asset disposal |
| [src/scene/](src/scene/) | Arena rendering, camera and visual effects |
| [src/audio/sound.ts](src/audio/sound.ts) | Sound effects and local voice narration |
| [src/main.ts](src/main.ts) | Runtime orchestration, input, game state and UI |
| [src/index.html](src/index.html), [src/ui/game.css](src/ui/game.css) | HTML template and styles |
| [build.mjs](build.mjs) | Bundle and assemble the standalone HTML |
| [tests/](tests/) | Regression, camera, import, browser, security and reproducibility checks |
| [.github/workflows/verify.yml](.github/workflows/verify.yml) | Cross-platform CI and release gates |

The canonical source is under `src/`; edit source rather than generated HTML. TypeScript type-checking and esbuild bundling are part of `npm run build`. Exact dependency versions are defined in [package.json](package.json) and [package-lock.json](package-lock.json).

## Verification and release evidence

### Local verification

After cloning and running `npm ci`, install Playwright's Chromium browser before running the browser-dependent checks:

~~~sh
npx playwright install chromium
npm test
npm run build
npm run verify
npm run test:browser
npm run test:security
npm audit --audit-level=high
~~~

On a Linux environment missing Chromium system libraries, use `npx playwright install --with-deps chromium` instead of the first command. That step may require system package installation privileges.

| Command | Purpose |
| --- | --- |
| `npm test` | Unit and regression tests using Node's test runner |
| `npm run build` | Type-check and generate the standalone HTML |
| `npm run verify` | Mechanical, import and browser verification |
| `npm run test:browser` | Offline Chromium smoke checks |
| `npm run test:security` | Static source security checks |
| `npm audit --audit-level=high` | Dependency audit; fails at high severity or above, not a guarantee of zero advisories |

To compare standalone build bytes, run these commands from the repository root twice. The first command removes only the generated output file; the build recreates it. Compare the two digests; differing values indicate a reproducibility failure.

~~~sh
node -e "require('node:fs').rmSync('dist/Growbunga.html',{force:true})"
npm run build
node -e "const fs=require('node:fs'),c=require('node:crypto');console.log(c.createHash('sha256').update(fs.readFileSync('dist/Growbunga.html')).digest('hex'))"
~~~

### Continuous integration

The [verification workflow](.github/workflows/verify.yml) tests six OS/Node combinations: Ubuntu 24.04, Windows latest and macOS latest, each on Node 22 and 24. It also runs dependency/static security analysis, CodeQL, and a final cross-platform SHA-256 reconciliation. Each runner builds twice, and all six runner hashes must agree. The canonical HTML, hash receipts and SARIF reports are temporarily retained by CI (seven days under the recorded workflow).

Check [Actions](https://github.com/vixttha/Growbunga/actions) for live results. Review the exact commit and attempt, not just a green badge or an older run.

**Historical qualification receipt (v0.1.2, December 26, 2026):**

- Tested main commit: `90d8330e6ae33121142b853d5e2ca49ba162248c`.
- [GitHub Actions run 51931881046, attempt 2](https://github.com/vixttha/Growbunga/actions/runs/51931881046/attempts/2): all nine jobs passed, including six platform cells and the final reproducibility gate.
- SHA-256 of the standalone HTML: `bb69e12f56e695fb751d868d99377e9301e67a95f63cdccc3725f61973013817`.

This is a historical receipt, not a claim that every later revision has passed. A successful CodeQL job on that baseline means analysis completed; it does not by itself prove zero findings. The separate [post-merge safeguards PR](https://github.com/vixttha/Growbunga/pull/3) tracks stronger finding enforcement and exact runner-receipt identity checks.

## Known limitations

- Desktop keyboard/mouse input is the intended play experience. Mobile touch controls, gamepad support and multiplayer are not certified.
- Automated headless Chromium checks are not physical-GPU benchmarks or universal browser compatibility tests.
- Synthetic GLB fixtures do not prove interoperability with every exporter. Production mascot delivery and device profiling remain separate work.
- The v0.1.2 engineering record documents a low-severity esbuild Windows development-server advisory ([GHSA-g7r4-m6w7-qqqr](https://github.com/advisories/GHSA-g7r4-m6w7-qqqr)). Growbunga invokes the build API and does not provide a dev-server command. Reassess dependency findings before any release or tooling change.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| HTML file missing | Run `npm ci` and `npm run build` from the repository root. |
| Game opens blank or does not render | Confirm you opened the generated HTML, use a desktop WebGL 2-capable browser, and check that graphics acceleration is enabled and available. Record console errors if it still fails. |
| Node or npm errors | Confirm Node 22.x (22.6.0+) or 24.x, then retry `npm ci` with the checked-in lockfile. |
| Browser tests cannot find Chromium | Install Chromium using the Playwright command above. |
| GLB rejected | Check its size, container version, embedded resources, compression and joint mapping; use the import message to guide repairs in your modeling tool. |
| Announcer silent | Enable sound and check whether a local suitable speech voice is installed; silent fallback is intentional. |
| Best run disappeared | Browser storage may be unavailable, cleared or scoped differently for local files. |
| Hash mismatch | Compare the exact commit, lockfile, toolchain and checkout line endings. Do not bypass the reproducibility gate. |

For reproducible defects, use [GitHub Issues](https://github.com/vixttha/Growbunga/issues) with the commit/version, OS, browser version, exact reproduction steps, expected/actual behavior and relevant errors. Do not post personal data, credentials or third-party assets without permission.

## Project governance

Engineering records: [pipeline](docs/engineering-pipeline.md), [merge readiness](docs/merge-readiness.md), [release qualification](docs/release-qualification.md), and [development history](progress.md). Historical records describe their own baselines and are not automatic authorization for later changes.

Owner-authorized development uses isolated branches and a single development agent following Head → Worker → Validate → Internal Auditor → Head. Only free public GitHub-hosted CI runners are permitted under the current project policy. Preserve existing history and evidence; do not change `main`, merge, tag or publish a release without explicit owner approval.

A merge candidate must reconcile its requirements, retain regression coverage, pass its exact-head checks and disclose remaining unverified obligations. Do not equate a proposed feature, successful build, or green CI run with release authorization.

## License and distribution

Growbunga's original project files are offered under [PolyForm Strict 1.0.0](LICENSE). The license permits noncommercial purposes within its terms and excludes redistribution, changes, and derivative works from its copyright grant. Obtain separate owner permission where the license does not authorize the intended activity. The full license text controls; this summary does not modify it.

The project owner may distribute official standalone builds directly for personal offline play. The package is marked `private: true` and is not intended for npm publication. Public repository visibility is not a grant of unrestricted reuse.

Three.js retains its own [MIT license](https://github.com/mrdoob/three.js/blob/r183/LICENSE), embedded in the generated HTML. Other third-party dependencies and imported assets remain subject to their own licenses.
