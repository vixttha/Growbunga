# Artist control rig (authoring only)

`Growbunga-Master-Control-Rig.blend` is a derivative of the immutable permanent master (same 17+4 deform bones, bind matrices, topology and source). Ten nondeform control bones: root, hips, four hand/foot targets and four elbow/knee poles; FK defaults, adjustable 0..1 per-limb IK property, three-axis IK joint limits, sole orientation constraints and bounded foot target floor. Native validation moves every actual target and measures the end of each two-bone chain, including below-floor rejection. The current master static export was reproduced byte-identically. No new runtime bone IDs or import authority.

## Working with the kit
1. Duplicate the master control file, or build the same controls over one of the six continuous skin variants with:
   `blender -b path/to/Skin.blend --disable-autoexec --python-exit-code 1 --python authoring/template/controls/build_control_rig.py -- Character-Control.blend`.
2. Pose Mode: select `CTRL_Hips` and `CTRL_Root` for visual placement. On the armature object Custom Properties set `IK_LeftArm`, `IK_RightArm`, `IK_LeftLeg` or `IK_RightLeg` to 1 for IK (0 for deform-bone FK). Move the hand/foot control and the corresponding pole to guide the elbow/knee. Foot controls retain sole orientation and reject below-rest-floor translation.
3. Source-only controls and wire shapes are not part of the game skin. From a trustworthy duplicate use `blender -b Character-Control.blend --disable-autoexec --python-exit-code 1 --python authoring/template/controls/export_static_deform.py -- Character.glb`. This resets to neutral and strips controls/animation in the active session without saving the source. Run native static source/GLB validation and actual role qualification before use. Do not blindly export an active animation or arbitrary attachments.
4. For a neutral static rig use the original master or a continuous skin variant. Keep the canonical names; artists can sculpt original shapes without reproducing Frank.

This authoring file does not make every imported fighter production-approved, and does not change gameplay.
