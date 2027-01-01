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

## Full shared-motion witness qualification (A07 candidate)
A06 Frank's exact 100-role candidate completed all nine public CI gates in [run 52501494109](https://github.com/vixttha/Growbunga/actions/runs/52501494109). The six neutral skin templates are validated against the same 88 shared roles, not Frank's exclusive 12. The new offline browser witness explicitly uses the test-only canonical retarget adapter, rejects any unintended production admission, and renders five phases at neutral and mixed growth (855 unique cases per skin, 5,130 total). Every active role must change the actual rendering at each applicable growth condition; terminal and guard holds must remain stable. Each case requires finite normalized joint transforms, bounded ground contact and nonempty foreground, alongside the existing fixed-camera contact/deformation gates.

From the project root after installing the pinned toolchain and building:
```sh
node --experimental-transform-types tests/v017-template-motion-witness.mjs --save
node --experimental-transform-types tests/v017-template-motion-witness.mjs --webkit
```
The Linux Node 22 qualification artifact includes the six real rendered 88-role contact sheets, full sample rows, and a digest-bound receipt with exact source/GLB, rig schema, registry, shared pack, adapter and witness identities. Re-run after modifying a model or motion/adapter contract. This certifies the exact authoring fixture's observed shared-motion compatibility only. It does not approve a creator's arbitrary GLB, declare game-ready assets, add production characters, or grant a signature profile. The production importer and all prior runtime source bytes are unchanged.

A07 exact qualification passed [all nine public CI checks](https://github.com/vixttha/Growbunga/actions/runs/52510784812), six matching HTML artifacts, actual Chromium and WebKit, 5,130 role/phase/growth samples (528 model-role pairs) per browser, and all six contact sheets. A08 expands the same test-only matrix to the 100 shared candidate roles (975 samples for each of six templates; 5,850 total and 600 model-role pairs). The locked template source files, GLBs, creator validation and runtime authorization remain unchanged.
