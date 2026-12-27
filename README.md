# Growbunga

**Every knockout makes you bigger!**

Fight as ridiculous food mascots in a single-player 3D arena. Land a knockout, grow the limb that delivered it, and become a giant snack legend. Every credited KO adds **21 cm** to your height.

**[Start playing →](docs/player-guide.md#get-the-game)**

[Controls](#controls) · [Game modes](#game-modes) · [Make a fighter](#make-your-own-fighter) · [Development](#development)

> Browser game for Windows, Linux and macOS, with touch layouts targeting phones and tablets. Play offline from one HTML file: no account or gameplay server. The current source version is in [package.json](package.json); this is not a claim of a published release.

## Play Growbunga

Already have an official `Growbunga.html`? Open it in a compatible browser with WebGL 2, select a fighter, choose **Survival** and play.

Need a copy? Check [official releases](https://github.com/vixttha/Growbunga/releases), or [build the game from source](docs/player-guide.md#build-your-own-local-copy). A source ZIP is not a playable game.

![Actual Growbunga arena: Frank the Tank at 1.80 m, health and height HUD above, opponents ahead, attack keys below.](docs/assets/gameplay-v0.1.4.webp)

*Actual v0.1.4 gameplay, captured from the matching standalone build; not a concept model.*

**Move → aim → KO → grow → repeat.**

Meet **Frank the Tank**, **Bun Diesel** and **Fizz Kid**, the built-in procedural fighters. High-detail production models and animation packs are separate work.

## Game modes

| Mode | Your mission |
| --- | --- |
| Survival | Outlast the crowd and beat your tallest run. |
| Boss Fight | Clear three waves, then beat the giant. |
| Height Race | Grow past 6 m as quickly as possible. |

Land four KOs with one foot to unlock its stomp. Grow your individual arms, legs and neck; your fighting style changes as you grow.

## Controls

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

On touch devices, move using the joystick, drag the arena to aim, and tap or hold the five attack buttons. Both orientations are supported by the candidate layout. Quality is automatic by default; choose Low, Medium, High or a frame cap in the menu/pause settings.

**Getting huge?** Press V to see the arena, or zoom out. R restores automatic framing.

[Full player guide](docs/player-guide.md) includes setup, offline behavior, accessibility preferences, and troubleshooting.

## Make your own fighter

1. Choose **+ GLB** from the fighter menu.
2. Select a local compatible model you have permission to use.
3. Map its five movable joints, preview it and select **Use fighter**.

Version 0.1.4 supports up to four custom fighters per browser session, including replacement and removal. Your original file stays on your computer. Embedded animation clips are not yet supported.

[Custom fighter guide](docs/player-guide.md#custom-glb-fighters) · [Exact import rules](docs/secure-asset-import.md) · [Asset management](docs/asset-management.md)

## Development

Want to build, test, or improve Growbunga?

- [Developer guide and verification](docs/developer-guide.md): architecture, commands, CI and exact evidence.
- [BNAI project tools](docs/developer-guide.md#project-tools): Provenistem, A.R.C.H., Code Stack, Veraphify, Lydite, BART and README HQ, with actual installation status.
- [Engineering roadmap](docs/developer-guide.md#roadmap-and-limitations): shipped behavior versus future work.
- [Report a problem](https://github.com/vixttha/Growbunga/issues) or [get help](docs/player-guide.md#troubleshooting).

The v0.1.4 engineering baseline passed [nine main CI checks](https://github.com/vixttha/Growbunga/actions/runs/52078492777). Follow [current checks](https://github.com/vixttha/Growbunga/actions) for newer revisions. The v0.1.5 candidate adds [performance and touch controls](docs/performance.md); automated checks do not certify every physical browser, GPU or model.

## License

[PolyForm Strict 1.0.0](LICENSE) applies to original project files; it is source-available with noncommercial-use restrictions, not unrestricted reuse. Third-party assets and dependencies retain their own terms. [Details](docs/developer-guide.md#license-and-distribution).
