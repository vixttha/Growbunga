# v0.0.2.13 — M18 forward-to-left direction change

Exact parent: `820118f05eb8e1b9cd6be42694eac697cd81ecb8`.
Only the M18 presentation adapter, its translation clock and bounded
incoming/outgoing layers change. M19 retains its original mirrored role.
The canonical model, original authored action, geometry, UVs, textures,
weights, rig, gameplay authority and main remain unchanged.

## Reproduced defects

In 24 real Arena / MotionTimeline scenarios (three modes, four growth
profiles and two incoming gait lengths), the first root-relative shoe pop
reached 52.535 mm. At a blocked wall the old transition kept advancing
by 0.075757 phase per tick. Fixed M18 phase also incorrectly depended on
the legacy raw walk cadence. Both neutral planted sole anchors slid
100.8 mm / 89.0 mm in the same real transition tick. The endpoint
failed to match either calibrated M05 lateral plant; exit metadata
was missing for interrupted turns. The grown GB-T01 template also lost
supported contact at phase .625.

The first repair passed its numerical floor and strain tests but failed
the native visual review: the extreme grown model looked seated, with
the underside of the sneakers visible during the turn. An independent
actual skinned heel-to-toe sole-pitch witness measured a left shoe pitch
of 46.7 degrees in the [12,4,8,12,4] growth profile and 58 degrees in
the right-leg-level-two case (neutral standing pitch about one degree).
This version intentionally rejects the earlier visually poor candidate.

## Repair

The forward-to-left turn begins only on a real direction change, uses
actual lateral travel, and holds at a blocked wall. An immutable
source captures the preceding composed pose and locomotion layers, so
the first frame is continuous even during a walk-start fade. The
shared turn-distance calculation couples the actual presentation
clock and shoe anchors; asymmetric grown legs receive a bounded
shorter cross-step rather than a full root stride with shortened feet.
Static previews use a conservative growth stance. The neutral endpoint
uses an actual M05 plant; grown legs use a shallow lateral plant with
bounded world sole rotation and growth-safe ankle-relative motion.
One shoe remains the support while the other steps; then support
swaps. The grown pelvis settle and anatomical seed stabilize before
the second support phase. Actual skinned contact corrects remaining
vertical error. Arrival at settled gait, release, reversal, and accepted
attack use one bounded, presentation-only exit; no new attack or hit
authority is introduced. Reduced-motion preserves the exact first
frame and scales subsequent presentation without moving the actor.

## Verification contract

The real Arena and MotionTimeline regressions cover all three game
modes, actual movement, blocked walls, raw cadence independence,
incoming continuity, world-space planted-shoe contact in neutral and
asymmetric grown movement, handoff, stop, reversal, attack and
reduced-motion. The new outsole-pitch witness measures the same actual
skinned heel/toe vertices in nine growth profiles and all thirteen
static phases, plus real turns from two prior gait lengths. The prior
artistic-hold candidate fails this witness. The unchanged strict
Frank deformation limits remain max 4x edge ratio, at most 100 edges
over 2x, p99 <=1.65, floor/sole/gap constraints. Real dynamic strain
cannot worsen the larger of the inherited incoming strain and the
existing threshold (small prior tolerance .04x, two edges and .01 p99).
Known inherited M03 ankle deformation is not certified by this role.
Six neutral body templates exercise the same role adapter and retain
their individual contact and gap constraints.

Static isolation compares 8,525 actual bone/rig matrices: the 70
M18 target poses may change, while all 8,455 unrelated poses must
remain byte-identical. Public qualification expands only M18 to three
phases in front, side and back for all seven models. The prior 9
M18 images/42 rows may change, 54 new target PNGs/84 rows are added,
and all 1,464 unrelated PNGs and 4,632 unrelated artist rows must
remain identical. The total expected evidence is 1,527 PNGs and
4,758 artist rows. This is runtime presentation evidence, not a claim
that a new Blender Action was baked.

## Local and public evidence

Qualification is tracked against the exact candidate commit. Main is
not touched and no release or model admission is authorized here.

- The direct locomotion, outsole and template regression subset passed
  all 14 tests. There were 24 actual mode/growth/entry continuity and
  support scenarios, 324 template contact samples, and 42 expanded real
  deformation scenarios (104 actual turn samples). The grown slow-input
  sole-anchor witness measured a worst supporting-sole displacement of
  28.13 mm across internal ticks (limit 45 mm). Actual first and last
  frame continuity remained within the existing 15 mm threshold.
- Exact pose isolation passed: 70 M18 target poses changed and 8,455
  unrelated pose matrices were byte-identical. No source-model or
  original authored animation bytes were modified.
- The revised 48 fixed-camera static native Blender views were reviewed.
  Neutral steps read clearly and the grown model no longer exhibits the
  rejected seated/sole-up posture. All 16 independently re-exported
  native OBJ files were byte-identical. The original grown glove/shoe
  proximity remains part of the locked growth/model stance; this role
  does not claim to redesign it.
- A second native Blender review used 16 actual Arena/MotionTimeline
  frame exports per candidate (32 actual poses in fixed-view grids),
  including a normal-speed neutral turn and a slower asymmetric grown
  turn. The before and after exports used the same authoritative input
  ticks, positions and growth levels. Both grids were visually reviewed;
  the repaired turn retains the previously composed first frame,
  clearly lifts and plants a shoe through the side step, and transitions
  to M05 without reproducing the rejected seated posture. The grids
  render the actual skinned meshes in Blender, not a substitute puppet.
- Full local unit/regression suite: **537/537 passed**, zero failures or
  skips, including 1,157 static strain/contact samples, 104 actual
  dynamic turn samples, and all 324 template contacts. The earlier
  artistic-hold candidate explicitly failed the new outsole-pitch
  witness; the repaired candidate passes.
- Static security: 28 files, 12 rules, zero findings. Local verification
  ran all 22 nonbrowser probes successfully; Chromium is not installed
  in the local environment (one browser-environment result unverified).
  Actual public browser verification remains mandatory.
- Two independent clean builds produced the identical HTML SHA-256:
  `5e512f4d4c7983ef55f7511ff9921d937e0cf531568bd38de7e402366e90dc5a`.
