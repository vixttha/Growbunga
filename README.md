# Growbunga

**Every knockout makes you bigger!**

Fight as ridiculous food mascots in a single-player 3D arena. Land a knockout, grow the body part that delivered it, and become a giant snack legend. Every credited KO adds **21 cm** to your height.

**[Start playing →](docs/player-guide.md#get-the-game)**

[Controls](#controls) · [Game modes](#game-modes) · [Graphics and performance](#graphics-and-performance) · [Make a fighter](#make-your-own-fighter) · [Development](#development)

> **v0.1.5 source:** smoother presentation, adaptive graphics and phone/tablet controls. Windows, Linux and macOS checks passed on the [verified gameplay revision](#verification). Offline single HTML, no account or gameplay server. This is a source version, not a published release.

## Play Growbunga

1. Open an official `Growbunga.html` in a compatible browser with **WebGL 2**.
2. Pick **Frank the Tank**, **Bun Diesel** or **Fizz Kid**.
3. Choose **Survival** and start fighting.

Need a copy? Check [official releases](https://github.com/vixttha/Growbunga/releases), or [build the game from source](docs/player-guide.md#build-your-own-local-copy). A source ZIP is not a playable game.

![Actual Growbunga arena: Frank the Tank at 1.80 m, health and height HUD above, opponents ahead, attack keys below.](docs/assets/gameplay-v0.1.4.webp)

*Actual v0.1.4 desktop gameplay, captured from the matching standalone build; not a concept model.*

**Move → aim → KO → grow → repeat.**

The built-in fighters are procedural models. High-detail characters and the universal animation system are separate work.

## Game modes

| Mode | Your mission |
| --- | --- |
| Survival | Outlast the crowd and beat your tallest run. |
| Boss Fight | Clear three waves, then beat the giant. |
| Height Race | Grow past 6 m as quickly as possible. |

Land four KOs with one foot to unlock its stomp. Grow individual arms, legs and neck; your fighting style changes as you grow.

## Controls

### Keyboard and mouse

| Press | Action |
| --- | --- |
| WASD | Move |
| Mouse / trackpad | Aim |
| Left / right click or J / K | Punch |
| Q / E | Kick |
| Space | Headbutt |
| Wheel or + / − | Zoom |
| R or 0 | Reset camera |
| V | Tactical overview |
| P or Esc | Pause / resume |
| F | Fullscreen |

### Phones and tablets

- Move with the **joystick** and drag the arena to aim.
- Tap or hold the **five attack buttons** to punch, kick or headbutt.
- Use the camera **+ / −**, **Auto**, **View** and **Pause** controls.
- Play in portrait or landscape. Rotating clears held touches so movement and attacks do not get stuck.

**Getting huge?** Use View (or V on keyboard) to see the arena, or zoom out. Auto or R restores automatic framing.

## Graphics and performance

Open the menu or pause screen to change graphics settings.

| Setting | What it does |
| --- | --- |
| Auto (default) | Adapts render quality to sustained frame timing; targets 60 FPS with a 30 FPS fallback. |
| Low / Medium / High | Manually choose render quality. |
| 30 / 60 / Display | Set a presentation target, or follow available display refresh. |

On slower devices, try Low and 30 FPS. Combat runs on a fixed 60 Hz simulation clock regardless of the presentation target. Aiming, damage and growth do not change merely because the renderer skips a frame. Reduced-motion preferences soften effects. Settings are session-only.

The measured city-render draw calls fell from **379 to 294** in the menu and **486 to 379** at Survival start (about 22% fewer). Twelve rendered match lifecycles also returned to the same warmed resource counts. These are software-rendered measurements, not guaranteed device FPS or GPU-memory results. [Performance evidence and limitations](docs/performance.md).

[Full player guide](docs/player-guide.md) covers installation-free play, controls, accessibility, and troubleshooting.

## Make your own fighter

1. Choose **+ GLB** from the fighter menu.
2. Select a local compatible model you have permission to use.
3. Map its five movable joints, preview it and select **Use fighter**.

Register up to four custom fighters per browser session, with replacement and removal. Your original file stays on your computer. Embedded animation clips are not yet supported.

[Custom fighter guide](docs/player-guide.md#custom-glb-fighters) · [Exact import rules](docs/secure-asset-import.md) · [Asset management](docs/asset-management.md)

## Development

- [Developer guide and verification](docs/developer-guide.md): architecture, commands, CI and exact evidence.
- [BNAI project tools](docs/developer-guide.md#project-tools): Provenistem, A.R.C.H., Code Stack, Veraphify, Lydite, BART and README HQ, with actual installation status.
- [Engineering roadmap](docs/developer-guide.md#roadmap-and-limitations): shipped behavior versus future work.
- [Report a problem](https://github.com/vixttha/Growbunga/issues) or [get help](docs/player-guide.md#troubleshooting).

## Verification

| Verified gameplay revision [ca78126](https://github.com/vixttha/Growbunga/commit/ca78126d550336a96652617c15423f295bb170d1) | Result |
| --- | --- |
| Windows, Linux and macOS (Node 22 and 24) | 9/9 CI jobs passed |
| Unit and regression tests | 159/159 per configuration |
| Mechanical, import and browser probes | 49/49 per configuration |
| Emulated phone/tablet layouts | 24 Chromium + 4 WebKit passed |
| Combat timing | Same combat trace at 30/60/display presentation rates |
| Endurance | 12 rendered matches; stable warmed resource counts |
| Build and security | Six byte-identical builds; zero static/CodeQL findings |

[Exact verification receipt](https://github.com/vixttha/Growbunga/actions/runs/52173423847/attempts/2) · [Current checks](https://github.com/vixttha/Growbunga/actions) · [Known limitations](docs/performance.md)

The receipt certifies the named gameplay revision, not subsequent documentation edits. Physical-device FPS, GPU memory and wider device compatibility remain unverified. No release is implied.

## License

[PolyForm Strict 1.0.0](LICENSE) applies to original project files; it is source-available with noncommercial-use restrictions, not unrestricted reuse. Third-party assets and dependencies retain their own terms. [Details](docs/developer-guide.md#license-and-distribution).
