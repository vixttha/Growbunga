# Growbunga

A 3D food-fight brawler where every kill adds 21 cm of height. The finishing move stretches the arm, leg or neck that landed it. Longer limbs hit harder and reach farther, with a longer windup.

## Play

Open `dist/Growbunga.html` in a desktop browser with WebGL 2 on **Windows, Linux, or macOS** (no server or account required). Pick a fighter and a mode. Aim at enemies with the mouse or trackpad. Tap an attack or hold it to repeat.

| Input | Action |
| --- | --- |
| `WASD` | Move |
| Left / right click (or `J` / `K`) | Left / right punch |
| `Q` / `E` | Left / right kick |
| `Space` | Headbutt |
| Wheel / `+` / `−` | Zoom camera in or out |
| `R` / `0` | Reset camera to auto-fit |
| `V` | Toggle tactical overview |
| `P` or `Esc` | Pause or resume |
| `F` | Toggle fullscreen |

**Survival** records your tallest run locally. Enemies can knock each other out and grow. **Boss Fight** ends with a giant after three waves. **Height Race** stops the clock when your standing progression height exceeds 6 m. At four KOs with one foot, that kick becomes a stomp.

**+ GLB** loads a local, self-contained GLB 2.0 character with movable joints (weighted skinned rigs or rigid hierarchical rigs). Uncompressed, upright models with separate arms, legs and neck work best. v0.1.3 accepts a bounded single-scene GLB profile with embedded BIN PNG/JPEG textures (no data or external URIs, compression, morph targets or animation clips). See [secure import limits](docs/secure-asset-import.md). Up to four imported fighters may be registered per browser session, with content deduplication, explicit replacement/removal, bounded cache and safe resource lifetime. See [asset management](docs/asset-management.md). Imports last for the current browser session. The announcer uses only local offline browser voices when available and stays silent otherwise. Reduced-motion settings (`prefers-reduced-motion`) soften knockout movement, particle bursts, camera shake and flashes.

## Height vs. Limb Geometry

Every KO adds **+21 cm** to your canonical progression height (`Height Race` and HUD meter). Physical limb geometry stays **strictly independent**: arm-only KOs grow only that arm without secretly stretching legs, torso, or neck. Camera framing always fits actual posed mesh bounds.

## Build & Verify

Use Node.js 22.6+ or 24 LTS and npm on Windows, Linux, or macOS:

```bash
npm ci
npm test
npm run build
npm run verify
npm run test:browser
npm run test:security
```

Open `dist/Growbunga.html` directly. The build embeds the code, styles and Three.js notice in the single HTML file.

## Engineering pipeline

The sequential remediation, six-runner byte-reproducibility gate, regression requirements and release controls are documented in [docs/engineering-pipeline.md](docs/engineering-pipeline.md). The default branch is not changed by development work; merges and releases require owner approval.

## License & Distribution Notice

Growbunga's original project files are offered under [PolyForm Strict 1.0.0](LICENSE) (personal and noncommercial use; no third-party redistribution or derivative works without separate permission from the owner). `package.json` remains `private: true` because this project is not published to npm. The project owner may distribute official `dist/Growbunga.html` builds directly for personal offline play. Three.js retains its [MIT license](https://github.com/mrdoob/three.js/blob/r183/LICENSE) (embedded inside `dist/Growbunga.html`), and third-party dependencies retain their own terms.
