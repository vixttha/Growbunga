# Growbunga technology plan

**Code-Stack installation pending.** The [v0.0.3.4 source reviewed](https://github.com/vixttha/Code-Stack/blob/60546fa78456211b94df660683b11e0e529e7b24/README.md#L11) is in development. Its [installation procedure](https://github.com/vixttha/Code-Stack/blob/60546fa78456211b94df660683b11e0e529e7b24/LIFECYCLE.md#L7) requires a reviewed published package. The three local foundation checks passed on that source. This is a project proposal based on the [initial Growbunga revision](https://github.com/vixttha/Growbunga/commit/e4b70e22c0aa84dda92bfbc4a55e819478675f77).

| Area | Proposed choice | What to verify |
|---|---|---|
| Game rules | TypeScript for combat, AI, modes and growth | Each fighter owns its own growth state. A finishing hit is counted once. |
| 3D scene | Three.js for models, animation, lighting and camera | A nearby target stays visible and hittable after 30 kills with one move. |
| Custom models | GLTFLoader with local GLB bytes and a joint mapping preview | All five moves work after correcting a mapping. Unsupported models leave the current fighter available. |
| Interface | HTML and CSS for menus, HUD and previews | The aim point remains visible and right click punches during play. |
| Build | TypeScript checks and esbuild with a JavaScript packaging script | Open the bundled HTML from disk with networking disabled and an empty cache. |

## Proposed source layout

Keep rules in `src/game/`, character mapping in `src/characters/`, rendering in `src/scene/`, menus in `src/ui/` and narration and effects playback in `src/audio/`. Keep built-in files in `assets/` and checks in `tests/`. The standalone output belongs at `Desktop/Growbunga/Growbunga.html`.

The [feature catalog](https://github.com/vixttha/Growbunga/blob/89b1ee08d45c5b5f5354d06d2db9e61dbe9f6b52/features/INDEX.md) and [test plan](https://github.com/vixttha/Growbunga/blob/29b755c2d7b5e89c1a2fcd1182b48fb84525dbe1/test-vault/cases.md) define what to check. Pin dependency versions when the project is built. Record actual browser results before approving the stack.
