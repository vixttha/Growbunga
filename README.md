# Growbunga

**Fight. Grow. Become a giant.**

Play as ridiculous original mascots in a single-player 3D arena. Every credited knockout adds **21 cm** to your height and grows the body part that finished the fight.

**[Build and play →](docs/player-guide.md#build-your-own-local-copy)** · [Already have the game?](docs/player-guide.md#get-the-game) · [Fighters](#meet-the-fighters) · [Controls](#controls) · [Create](#make-your-own-fighter) · [Develop](#development)

*Browser game · WebGL 2 · Desktop and touch · Offline after build*

![Actual v0.1.5 Survival arena: Frank the Tank at 1.80 m, three opponents, height and health indicators and attack controls.](docs/assets/gameplay-v0.1.5-desktop.webp)

## Play Growbunga

Open the owner-distributed or locally built `Growbunga.html`, select a fighter and choose Survival. No gameplay account or server is required.

There is no official standalone download or live game published yet. [Build your copy](docs/player-guide.md#build-your-own-local-copy) requires Git, Node and npm; a source ZIP isn't playable. Check [releases](https://github.com/vixttha/Growbunga/releases) for future official downloads.

## Meet the fighters

![Actual in-game menu portraits: Frank the Tank, the red-gloved hot dog; Bun Diesel, the purple-gloved burger; Fizz Kid, the orange-gloved drink cup.](docs/assets/fighter-lineup-v0.1.5.webp)

**Frank the Tank** · **Bun Diesel** · **Fizz Kid** · [**Clackodile**](docs/characters/clackodile.md) (v0.1.6 candidate)

These are the current procedural fighters, not the separately developed high-detail models.

## Grow your own way

![Actual same-match gameplay comparison: 1.80 m and zero KOs before; 2.01 m, one KO and NECK +1 after a headbutt.](docs/assets/growth-comparison-v0.1.5.webp)

Move → aim → KO → grow. Land four KOs with one foot to unlock its stomp. Longer limbs change your fighting style. Learn 24 named combos and three unlockable abilities in the [Combo Book](docs/combo-book.md); practice without risking your live record. Repeated attacks fatigue, so mix limbs. [First match guide](docs/player-guide.md#your-first-minute).

## Game modes

| Mode | Your mission |
| --- | --- |
| **Survival** | Outlast the crowd and beat your tallest run. |
| **Boss Fight** | Clear three waves, then defeat the giant. |
| **Height Race** | Grow past six meters as fast as you can. |

## Controls

| Desktop | Action |
| --- | --- |
| WASD / mouse | Move / aim |
| Left/right click or J/K | Left/right punch |
| Q/E / Space | Kicks / headbutt |
| Wheel, +/- / R or 0 | Zoom / reset |
| V / P or Esc / F | Overview / pause / fullscreen |

**Phone or tablet:** move with the joystick, drag the arena to aim, and tap or hold the five attack buttons. Portrait and landscape layouts reflow. [See the touch layout and full controls](docs/player-guide.md#your-first-minute).

## Graphics and performance

Too tall? Zoom out or use View; Auto restores framing. Getting choppy? Try Auto, or Low with the 30 FPS target. Graphics pacing does not change the fixed 60 Hz combat simulation. Reduced-motion preferences soften effects. [Player help](docs/player-guide.md#troubleshooting).

## Make your own fighter

1. Choose **+ GLB** and select a compatible local GLB 2.0 file you have permission to use.
2. Map the five required movable joints.
3. Preview and choose **Use fighter**.

Up to four custom fighters per session. Your file stays local; embedded animation clips are not supported yet. [Creator guide](docs/player-guide.md#custom-glb-fighters) · [Import contract](docs/secure-asset-import.md).

## Development

[Developer guide](docs/developer-guide.md) · [Roadmap and limitations](docs/developer-guide.md#roadmap-and-limitations) · [Report a problem](https://github.com/vixttha/Growbunga/issues)

[Project tools](docs/developer-guide.md#project-tools): Provenistem, A.R.C.H., Veraphify, Code Stack, Lydite, BART, README HQ and Brand Identity. Not needed to play.

## Verification

**README v0.3.0 · Game v0.1.6 candidate.** Cross-platform qualification and final owner merge approval are required; the following is historical v0.1.5 evidence, not proof of this candidate. [Verified game baseline 8419ec5](https://github.com/vixttha/Growbunga/commit/8419ec54a76ff92586e72b33445d711479b9876a): [9/9 checks passed](https://github.com/vixttha/Growbunga/actions/runs/52179711741/attempts/1), 159 unit tests and 49 probes per configuration, six identical builds, 30/60/display combat parity and 12 rendered match lifecycles. Mobile layouts are emulated, not physical-device FPS certification.

[v0.1.6 candidate evidence](docs/combat-v0.1.6-evidence.md) · [README review and capture evidence](docs/readme-v0.3.0-review.md) · [Performance evidence](docs/performance.md).

## License

[PolyForm Strict 1.0.0](LICENSE) covers the original source with noncommercial-use restrictions. Third-party assets and dependencies retain their own terms.
