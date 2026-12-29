# Permanent master rig and six reusable body presets

The permanent master remains `../Growbunga-Master-Rig.blend` and `../Growbunga-Master-Rig.glb`, not cloned six times. Each folder under `templates` contains an editable derived Blender body guide, static GLB, preset parameters, creator manifest and exact native source/GLB/Khronos evidence. These references have the same canonical 17+4 skeleton and no new combat stats. They are neutral mannequins, not official game characters. See [rendered preset contact sheet](Growbunga-Six-Body-Templates.png).

All six have passed native source and strict GLB preflight, 3,690 offline CPU skinned-pose challenge samples across the 64-role candidate (formerly 2,190 for 39) using the real canonical adapter in test-only mode, 18 native rendered spot checks and semantic regeneration. The six GLBs are deliberately **not** added to the runtime exact-digest allowlist; `gameReady:false` and `UNQUALIFIED` remain accurate until general target admission and actual browser/role qualification. Original Frank and the shared library remain unchanged. No embedded animation in public custom fighter GLB.

Generate to an isolated destination from this folder:

```sh
python -m unittest -v test_presets.py
blender -b --disable-autoexec --python-exit-code 1 --python build_templates.py -- ../Growbunga-Master-Rig.blend regenerated
python compare_regeneration.py templates regenerated
blender -b --disable-autoexec templates/GB-T01/Template.blend --python-exit-code 1 --python ../validate_source.py
node --experimental-transform-types ../../../scripts/validate-animation-template.mjs templates/GB-T01/Template.glb templates/GB-T01/creator-manifest.json
node --experimental-transform-types stress-presets.mjs ../../..
```

To render native previews use the shared `../../motion/render_action_review.py` with `preview-poses.json` and an output folder. Blender native exporter may reorder triangles and vary normal components by less than 1e-4; exact JSON, positions/UVs/joints/weights/binds and directed triangle multisets were equal across two generations. Never claim byte-identical Blender exports; bind actual resulting SHA256. See `kit-verification.json` and `regeneration-receipt.json`. Native Blender source remains editable and the source/GLB checks use the original code, not six independent copies.

## Continuous paintable skins (artist-repair candidate)
The original six `templates/GB-T*/Template.blend` + GLB rigid guides are retained exactly, especially for deliberately rigid object-hybrid shells. The six `skin/GB-T*/Skin.blend` + static GLBs are newly derived continuous, watertight neutral creator meshes with blended four-influence skinning, one component and non-overlapping sampled UV atlas. These are sculpting/painting bases, not finished roster art. Each has exact source/GLB/static preflight, sampled UV receipt and Khronos validation; existing non-root skin warning is retained. Source templates are neutral; all six remain unqualified for production import of shared motion.

Generate from the verified rigid guides:
```sh
blender -b --disable-autoexec --python-exit-code 1 --python build_skin_templates.py -- templates regenerated-skin
blender -b --disable-autoexec skin/GB-T01/Skin.blend --python-exit-code 1 --python validate_skin_source.py
node --experimental-transform-types stress-presets.mjs ../../.. --skin
```
Use the master control-rig derivation in [controls](../controls/README.md) for any skin. The same 21-bone contract and native IK/foot control tests apply to each.
