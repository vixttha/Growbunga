# Clackodile — original fighter

Clackodile is a crocodile/typewriter hybrid from Figay Bay. His joke is that a writer who struggles to make himself heard ends up with a face, a keyboard, and boxing gloves. His theme is finding your own voice rather than winning every argument.

The approved concept was selected by the owner for v0.1.6. The in-game fighter is an original procedural model authored specifically for Growbunga; it uses no borrowed logos, viral mascot geometry, downloaded textures or third-party character design. The vintage typewriter is generic. Concept and name clearance is preliminary, not a legal opinion or confirmed trademark clearance.

Model ID 3, shared combat stats, five body-part roles, growth, facing, camera and knockout behaviors. The three previous built-ins retain IDs 0–2. The new fighter is selectable by default; custom session IDs begin at 4. High-detail art and universal skeletal animation are separate work.

The reproducible rigid GLB is an optional creator asset, not a second copy of the game model at runtime:

```sh
node --experimental-transform-types scripts/export-clackodile.mjs Clackodile.glb
```

Five visible independent rigid pivots: LeftArm, RightArm, LeftLeg, RightLeg, Neck. The exporter uses existing visible surface meshes, not validation-only markers. The production importer validates and poses its actual output in the normal regression suite. The export omits procedural outline meshes; the game uses its shared procedural renderer for the included fighter. Original work and source license apply; no redistribution of third-party models is implicated.
