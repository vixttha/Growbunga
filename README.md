# Growbunga

A 3D food-fight brawler where every kill adds 21 cm of height. The finishing move stretches the arm, leg or neck that landed it. Longer limbs hit harder and reach farther, with a longer windup.

## Play

Open `Growbunga.html` in a desktop browser with WebGL 2. Pick a fighter and a mode. Aim at enemies with the mouse. Tap an attack or hold it to repeat.

| Input | Action |
| --- | --- |
| WASD | Move |
| Left / right mouse button | Left / right punch |
| Q / E | Left / right kick |
| Space | Headbutt |
| P or Esc | Pause or resume |
| F | Toggle fullscreen |

**Survival** records your tallest run. Enemies can kill each other and grow. **Boss Fight** ends with a giant after three waves. **Height Race** stops the clock when your standing height exceeds 6 m. At four kills with one foot, that kick becomes a stomp.

**+ GLB** loads a local, self-contained GLB 2.0 character with movable joints. Use an uncompressed, upright model with separate arms, legs and neck. Correct the joint assignments and preview each attack before choosing the fighter. Imports last for the current browser session. The announcer uses the browser's speech voices. Record persistence depends on local storage access.

## Build

Use Node.js 24 and npm. Run `npm ci`, `npm test` and `npm run build`. Open `dist/Growbunga.html` directly. The build embeds the code, styles and Three.js notice in the HTML. The game uses procedural meshes and textures and needs no server.

## License

Growbunga's original project files are offered under [PolyForm Strict 1.0.0](LICENSE). Three.js retains its [MIT license](https://github.com/mrdoob/three.js/blob/r183/LICENSE). Third-party dependencies retain their own terms.
