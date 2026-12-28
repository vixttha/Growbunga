# Play Growbunga

[Home](../README.md) · [Build from source](#build-your-own-local-copy) · [Controls](#controls) · [Custom fighters](#custom-glb-fighters) · [Troubleshooting](#troubleshooting)

## Get the game

### Already have the game?

Open an owner-distributed `Growbunga.html` file in a compatible browser with WebGL 2 support. Select a fighter, choose **Survival**, and start playing. The arena and the height/health HUD should appear.

The built-in fighters are **Frank the Tank**, **Bun Diesel**, **Fizz Kid**, and **Clackodile** (v0.1.6 candidate). These are procedural in-game models; separately developed high-detail character assets are not included merely because they share a name.

No official standalone download or live website is published at the time this README revision was prepared. Use the source-build path below; check [GitHub Releases](https://github.com/vixttha/Growbunga/releases) for future owner-published builds. GitHub's automatic source archives and temporary CI artifacts are not official playable releases.

### Build your own local copy

You need Git, npm and Node.js 22.x (22.6.0 or later) or 24.x. A network connection is normally needed to obtain the source and dependencies, not to play the resulting HTML.

From a folder where you want the project:

~~~sh
git clone https://github.com/vixttha/Growbunga.git
cd Growbunga
~~~

If the v0.1.6 source is still under review on its development branch and you specifically want that candidate, run:

~~~sh
git switch pipeline/v0.1.6-combat
~~~

Then build from the project directory:

~~~sh
node --version
npm --version
npm ci --ignore-scripts
npm run build
~~~

Confirm the source version in [package.json](../package.json). The default branch may be an earlier version.

Build creates the ignored `dist/` directory; running it again regenerates the output. No project installer or system-wide game installation is required. To remove only the generated game, delete that local HTML file (keep your source and original GLBs). Browser storage is separate.

**Expected result:** `dist/Growbunga.html`, a single standalone file containing the game, styles and Three.js runtime. A new source checkout does not contain that generated file; `src/index.html` is only the build template.

Double-click the built file, or run the matching command from the project root:

| System | Open the game |
| --- | --- |
| Windows (PowerShell) | `Start-Process .\dist\Growbunga.html` |
| macOS | `open dist/Growbunga.html` |
| Linux (desktop) | `xdg-open dist/Growbunga.html` |

## Meet the fighters

These three portraits come from the actual v0.1.5 roster menu. They are crops of selected procedural characters, not new high-detail assets.

- [Frank the Tank](assets/fighter-v0.1.5-frank.webp) — red-gloved hot dog.
- [Bun Diesel](assets/fighter-v0.1.5-bun-diesel.webp) — purple-gloved burger.
- [Fizz Kid](assets/fighter-v0.1.5-fizz-kid.webp) — orange-gloved drink cup.
- [Clackodile](characters/clackodile.md) — original crocodile/typewriter fighter (candidate).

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

Tap attacks or hold to repeat. Only deliberate landed inputs can complete named combos; followed-up attacks must respect recovery and the 0.7-second window. Open the [Combo Book](combo-book.md) and isolated practice from the menu or pause screen. P or Esc also cancels fighter setup. Use the on-screen camera and pause controls if you prefer; operating-system and browser shortcuts take priority.

The game uses cartoon knockouts rather than realistic injury. Controls use fixed bindings; there is no documented remapping menu. On touch devices, the movement joystick, arena drag aiming and five attack buttons share the same combat rules. Dedicated camera buttons zoom, reset and enable overview; pause/retry/menu remain available. Portrait and landscape both reflow. Choose Auto/Low/Medium/High and 30/60/display refresh in menu or pause. Preferences are session-only. Actual mobile hardware performance remains subject to device verification. The browser's reduced-motion preference softens knockout motion, particle bursts, camera shake and flashes. Optional narration uses locally available voices only; silence is the expected fallback. These measures are not a formal accessibility certification.

### Touch and graphics quick start

| On a phone or tablet | What to do |
| --- | --- |
| Move and aim | Hold the joystick and drag the arena with another finger. |
| Attack | Tap or hold one of the five attack buttons. |
| Large fighter | Use + / − to zoom, Auto to reset, or View for overhead framing. |
| Rotate | Portrait and landscape reflow; begin a new touch after rotating. |
| Choppy rendering | Start with Auto; try Low quality and 30 FPS from menu or pause. |

WebGL 2 and graphics acceleration are required. Auto adjusts presentation quality, not the game rules. The 60/30/display options are targets, not a promise of hardware throughput. The mobile layouts passed emulated browser tests, not a physical-device certification.

## Custom GLB fighters

Bring a local model that you own or have permission to use.

1. Select **+ GLB** in the fighter menu and choose a self-contained GLB 2.0 file.
2. Map its left arm, right arm, left leg, right leg and neck to five distinct movable joints.
3. Inspect the preview, resolve any validation errors, then select **Use fighter**.
4. Pick your mode and try each attack. Select the fighter in the roster to replace or remove it later.

File selection opens the browser's local file chooser. The setup screen displays a preview and textual validation messages; if the model is rejected, read the message and correct the relevant contract requirement before picking again. Cancel or press Esc to return to the roster. A rejected import or replacement should leave previously registered fighters available. Imports stay in the current browser session; keep the original GLB to import again after reloading.

### What a model must support

| Requirement | Current contract |
| --- | --- |
| File | GLB 2.0, 32 MiB maximum; one scene |
| Textures | Embedded BIN PNG/JPEG, no external or data URIs |
| Rig | Weighted skin or rigid hierarchy with five independent movable joints; no torso/root substitution or nested selections |
| Geometry | Dense uncompressed triangles; no sparse accessors, morph targets or embedded animation clips |
| Resting shape | Upright visible geometry; height becomes 1.80 m, width and depth each at most 7.2 m |
| Skin weights | Valid nonnegative weights, normalized per vertex, no duplicated positive joint influences |

The [secure asset import contract](secure-asset-import.md) defines the complete limits, allowed extensions, validation and test cases. GLB conformance alone does not guarantee that a model fits Growbunga's stricter profile. The current game drives poses itself; embedded animation support is separate future work.

### Current fighter roster and resource limits

- A roster of four built-in fighters and up to **four registered custom fighters**.
- Exact-byte deduplication, explicit replacement and removal, stable session IDs and independent fighter instances.
- Bounded caching and decode scheduling; failed imports do not silently replace working assets.
- Reference-counted resource ownership and final cleanup when safe.

The [asset management specification](asset-management.md) documents eight cached source records, 128 MiB of reserved source bytes, a 256 MiB **estimated imported-resource** budget and the admission/queue rules. These limits are accounting estimates, not physical GPU-memory guarantees. Only import trusted assets.

## Offline play and saved data

| Task | Network or storage |
| --- | --- |
| Acquire source and dependencies | Normally requires internet |
| Play the built HTML | No network or account required |
| Import a GLB | Local file; no game upload |
| Survival personal best | Browser local storage if available; otherwise session-only |
| Custom fighter roster | Session-only, not a persistent asset library |

A browser can deny or clear local storage, so a saved best run is not a backup. To check persistence, note a completed Survival personal best, close and reopen the same HTML in the same browser profile, and check the record. Custom fighters need to be imported again. The current integer-centimeter record reads valid prior decimal-metre records; invalid local values are ignored. There is no save export. Keep your original character files separately. Browser and operating-system services outside the game's own code are not covered by its offline tests.



## Your first minute

![Actual v0.1.5 Survival arena: Frank at 1.80 m and zero KOs, opponent mascots, height and health display, and attack controls.](assets/gameplay-v0.1.5-desktop.webp)

**After one credited knockout:**

![Actual v0.1.5 Survival arena: height increased to 2.01 m, one KO, and NECK +1 notification.](assets/gameplay-v0.1.5-growth.webp)

The screenshots use the same desktop viewport and starting match. The second shows a real headbutt KO, not a staged model change. Camera framing adjusts as the fighter grows.

**Playing on a phone:**

![Actual game in a 390 × 844 emulated portrait layout with movement joystick, five attack buttons and camera controls.](assets/gameplay-v0.1.5-touch.webp)

The phone screenshot is from a Chromium-emulated viewport, not measured physical-phone performance. [Capture provenance](developer-guide.md#documentation-review).

The height and health display is in the top left. The move controls are at the bottom; zoom, reset, overview and pause are in the top right. This capture uses the procedural built-in fighters, not the separate high-detail assets.

1. Choose Frank the Tank and **Survival**.
2. Move with WASD, aim at an opponent, and punch with J or K.
3. Watch the height meter increase by 21 cm after your first credited KO.
4. If your fighter gets too big for the view, press V for the overview or use − to zoom out. R returns to automatic framing.
5. Try Height Race or Boss Fight from the main menu when you're ready.

## Troubleshooting

| Problem | First step |
| --- | --- |
| HTML missing | Run the build from the project root. |
| Blank game | Open the generated file in a WebGL 2 capable browser; check graphics acceleration. |
| Choppy or overheating device | Pause and try Low quality with a 30 FPS target. |
| Graphics reset | If the browser reports graphics context loss, wait for recovery or choose Restart game. |
| Touch feels stuck after rotation | Release fingers and begin a new touch; report persistent problems. |
| Node or npm errors | Verify the supported Node version; use `npm ci` with the checked-in lockfile. |
| Browser tests cannot find Chromium | Follow the [developer browser setup](developer-guide.md#full-verification). |
| GLB rejected | Read the error and compare the model with the [import contract](../docs/secure-asset-import.md). |
| Fighter disappeared after reload | Re-import your original file; roster storage is session-only. |
| Voice silent | Check sound and available local voices; silent fallback is intentional. |
| Build digest differs | Check the exact commit, lockfile, toolchain and line endings; never bypass the gate. |

Report reproducible problems in [GitHub Issues](https://github.com/vixttha/Growbunga/issues). Include version or commit, operating system, browser version, steps, expected and actual behavior. Review and redact logs before sharing; do not post private files, credentials or assets you lack permission to share.



[Return to the game homepage](../README.md).
