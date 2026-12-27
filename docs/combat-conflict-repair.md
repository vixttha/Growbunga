# Combat conflict repair — D-F01 through D-F06

This isolated corrective lane is based on Growbunga v0.1.5 PR #8 commit `dd77641a47ba267814ccbfd632d8d4f0a8ae1456`. It does not merge v0.1.5, bump the source version, implement the rest of Pipeline D, modify locked models or add the v0.1.7 animation system. Owner authorized the six repairs only.

| Finding | Red reproduction / implementation | Passing regression |
| --- | --- | --- |
| D-F01 | 15% analog input used full speed; preserve vector magnitude below 1, normalize above 1. | Zero/partial/full/diagonal/mixed movement; walk cadence proportional. |
| D-F02 | 30 arm-only KOs increased ground radius 0.507→0.9165 m; radius now follows leg growth only, same original base, boss offset and cap. | Arm and neck KOs preserve footprint; leg growth expands bounded footprint. |
| D-F03 | Invalid part 99 produced NaN windup and a 100-entry cooldown array; nonfinite aim accepted. | Invalid indices/aim/stats, foreign fighter, malformed movement and clock rejected or safely ignored. |
| D-F04 | Simultaneous strikes with opposite aims shared the same body-facing pose. | Actual built-in limb motion and weighted/rigid imported joint rotation deltas follow each attack snapshot; rotated-parent fixture also passes. |
| D-F05 | Corner-coincident bodies retained 0.1521 m overlap after one tick. | Four corner pairs separate in one tick; nine-enemy cluster converges deterministically within bounded iterations, stays in bounds. |
| D-F06 | Direct hit predicate allowed 25 damage to an opponent 0.10 m behind a jab. | Strict center/range/angle checks, exact angular/range edges and wrapped angles; zero-distance directional misses, stomp still radial. |

D-F04 uses the existing procedural poses. Built-ins steer offsets relative to the body root. Imported rigs cache the parent-space up axis once; attack rotation deltas are conjugated rather than overwriting rest pose or growth scale. If a mapped parent has nonuniform scale, shear, reflection, or a degenerate basis, a misaligned attack uses the authoritative visual telegraph/effect instead of a misleading rotated limb pose. Root-aligned poses still work. This is not a comprehensive skeletal retargeter; arbitrary imported geometry and full animations remain unqualified, and no import admission rule or resource ownership policy was changed.

D-F05 is bounded to eight sweeps per tick and transfers wall-blocked displacement to available room. Dense packing may have a residual for later ticks; no claim of perfect separation under impossible packing. Damage, move stats, KO accounting, 21 cm progression, level cap, stomp threshold, modes, input ownership, graphics cadence and the primary GLB policy remain unchanged except the explicitly listed fixes. The actual combat source is still the authority.

## Verification

Initial seven regressions failed on the unchanged base (including separate built-in and import direction witnesses). After repair, the expanded twelve regression tests passed; the additional incompatible-parent test was separately reproduced red before its fix. 103 total unit tests passed, 45 baseline mechanical/import/browser probes passed, offline desktop smoke with zero page/console errors, all four Chromium phone/tablet layouts, and static scan zero findings passed. Two local standalone builds matched:

```text
d268485bd31812c322094bd27e3736f401df81af2dcd54c400f1aadf69665fc1
```

The 720-pose steering regression checks ground-envelope parity relative to the aligned pose. The baseline already contains a separate high-level arm-windup penetration of approximately 4.64 cm; the matched before/after sweep showed no worsening. Record it as an outstanding visual follow-up, not a fresh regression or a claim of perfect ground contact.

Cross-platform public CI and physical-device qualification are not claimed by these local checks. Complete the v0.1.5 PR and main verification before retargeting this repair lane for the v0.1.6 release candidate. Preserve existing six-cell public CI and all mobile checks.
