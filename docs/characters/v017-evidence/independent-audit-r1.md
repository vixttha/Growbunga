# PR16 independent audit — exact head 83b4ee1c
**Original exact candidate HOLD.** Native CodeQL run 52449059062 (artifact 18115176457) produced three real findings. Do not suppress the gate.

| Finding | Classification | Correction |
|---|---|---|
| js/file-system-race, validate-animation-template.mjs line 49 | Manifest path check then independent read | Open once; fstat/read bounded bytes on same descriptor; reject nonregular, oversized, short or changed file; close in finally. |
| js/file-system-race, validate-animation-template.mjs line 62 | GLB path check then independent read | Same bounded-descriptor helper; read at most original size+1 and check metadata. |
| js/unused-local-variable in v017-frank-pose-entry.ts | Unused quaternion | Remove exactly the unused variable. |

The replacement CLI also checks manifest cryptographic runtime identity, refuses forged qualification and handles invocation through a symlink. New permanent negative witnesses: oversized/non-file input, wrong manifest hash, forged PASS, invalid GLB through symlink; no relaxation of CodeQL or public asset security. Fresh exact candidate matrix required; prior success cannot certify changes.

## Additional independent actual runtime audit
- Each of two reference assets: 13×13 distinct leg-level pairs with both arm extrema and neck extrema (338), plus 200 deterministic seeded mixed-level arbitrary-aim attack poses. 538 samples each / 1,076 total, zero floor violations above 1 cm tolerance or frozen attack. Actual skin geometry evaluated in offline Chromium; not exhaustive arbitrary shapes or all 13^5 growth permutations.
- Actual production Frank through UI import and Combo Book KO relay: 60 earned KOs, 12 levels per limb, no injected game state, valid ground/finite camera projection, isolated practice record unchanged. This is a separate witness from synthetic isolated pose tests. Persistent regression added for actual practice progression. Full audit JSON retains aggregate hashes.

### Important pre-existing visual design gap (not changed in this repair)
After 60 actual practice KOs nominal height is 14.4m, while Frank's real posed mesh is about 2.49m. Under v0.1.6, height(kills)=(180+kills*21)/100, visual growth is independent and capped/scaled by each region, and View.measureHeight uses max of procedural visual-height estimate and actual mesh bounds; this makes an imported character small within the camera at extreme nominal progression. At 12/12 legs and neck procedural estimate is ~6.87m while actual mesh is ~2.49m. These layers intentionally differ; don't modify nominal score, stats, reach or aim without reconciling design. A future presentation improvement should distinguish score height and actual visual silhouette and test camera framing without changing combat. No full 150-role clearance is claimed. Current repair scope: correct security findings and establish scoped verified existing-motion/template operation.

Correction regression receipt: 272/272 unit tests, 53/53 mechanical/browser probes, 0 static security findings; two identical standalone builds SHA-256 2b29b046d228cb85bbbc743028fad3ae541d64486baf413d3958adc0830ed89c (runtime game output unchanged from original candidate). Required fresh remote CodeQL and nine-job exact matrix are pending, not assumed passing.
