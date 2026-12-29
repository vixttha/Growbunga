# Make a Growbunga fighter
Start with **Growbunga-Master-Rig.blend**, save it as a new character source, then build your own art around the rig. Keep the original 17 deform joints, and keep or remove the four optional joints intentionally. No new character needs to duplicate Frank's shape.

1. Duplicate the template and fill in `character-manifest.example.json` as a local character manifest. Never overwrite a locked source file.
2. Model in the neutral rest pose, preserve anatomical left/right, parent the mesh to one armature, skin every required role and normalize all vertices. Keep up/forward correct and editable materials packed.
3. Pose the mesh at the joint/region challenges in `pose-challenge.json`, including high and asymmetric growth. Inspect front, side, rear and 3/4. Disconnected seams, floor clipping, thin overstretched geometry or invisible parts are failures.
4. Export a **static, animation-free embedded GLB** with +Y up. Do not export Actions, animation clips, IK controls, scripts, arbitrary attachments or external texture URLs. Trusted shared animation data belongs in a separate game-controlled pack.
5. From the project root validate the actual exported asset:
   ```
   node --experimental-transform-types scripts/validate-animation-template.mjs path/to/fighter.glb
   ```
   Use Node 22/24 as pinned by the project. This returns a structured receipt and rejects invalid canonical assets. It **does not** certify visual quality or full animation readiness. A legacy-rig model may still be admitted by the existing game importer.
6. Check editable source via Blender (use an absolute source path):
   ```
   blender --background --disable-autoexec path/to/fighter.blend --python-exit-code 1 --python authoring/template/validate_source.py
   ```
   Never auto-run untrusted source scripts. Source validation is read-only. Use a trusted copy with scripts disabled.
7. Import the GLB into the current standalone game and verify actual renders and poses. Keep reference PNGs and receipts for both source and exported asset. The locked 150-role design is future implementation; the first target is 100 actual qualified roles (88 reusable +12 character-specific). The full target is 120 reusable +30 signature roles. **No finished 150-role motion pack ships in this creator-template stage.**

Hard constraints, 80 decisions and 12 gates are in CONTRACT.md and DECISIONS.csv. The versioned rig hierarchy is generated from the same code contract as the game-side canonical validator. The two byte-identical references (Frank and neutral master) use a scoped, measured canonical pose adapter. A structurally valid new custom model is not automatically eligible for the adapter or 150-role library; qualify its deformation and record evidence before broadening eligibility. Existing GLB security policy, gameplay, camera logic, legacy import compatibility and main are unchanged by this template. Body shapes, original style and materials can differ.
