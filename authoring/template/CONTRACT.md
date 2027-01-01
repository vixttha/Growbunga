# Growbunga Universal Animation Creator Template — Design v0.1.0
**Design and implemented creator preflight candidate • 28 December 2026 • 80 decisions**  
Parent contract: owner-locked Growbunga animation design Rev 3.1 (150 roles for each built-in fighter; 100 initial, 600 roster witnesses eventually). The owner authorized CT-00–04 on Dec 28 at 23:13 ET after Frank. This kit covers source and structural preflight, reference poses and actual scoped existing-motion qualification; CT-05–07 library/other-character implementation remains unapproved. Existing P17-00–02 master-rig and Frank qualification continue separately. The 150-role library is not authored yet.

## A. What creators actually need to do
The target workflow: **open template → duplicate → model around its skeleton → bind and weight → run validation → test the five growth regions and motion previews → export static GLB → verify in game**. One approved master template adapts to many shapes. Artists retain control of shape, materials and personality; the rig and motion contract prevent incompatible geometry. Future template packs can evolve by version while earlier assets keep explicit compatibility.

### The 12 laws
1. One stable master rig and exact semantic names; no arbitrary bone aliases for the canonical tier.
2. 17 mandatory deform joints, 4 optional, separate game root (not a weighted joint).
3. Neutral bind pose, actual rest basis, consistent orientation and ground origin.
4. Real positively weighted skin and valid inverse bind matrices; no disconnected/zero-weight semantic placeholders.
5. Five independent growth zones; limbs remain grounded, proportionate and connected.
6. No shape or appearance changes just to fit a rig: use a derivative and preserve original.
7. Animation is **presentation only**: authoritative combat controls movement, input, damage, reach, collision, growth, recovery, combos and outcomes.
8. Export an animation-free, self-contained GLB under the existing strict public import contract. Trusted animation packs are separate. Never enable arbitrary user tracks.
9. Original art, licensed assets and original motions only; no borrowed third-party choreography or branding.
10. Every required role and legal transition has a real model-specific witness; no placeholder certification.
11. Remain offline, deterministic, accessible, bounded and cross-platform; no AI or service in gameplay.
12. Fail closed for invalid/full-readiness requests, preserve existing supported legacy imports, and report exactly what is missing.

## B. Template structure
Proposed authoring kit on the existing Growbunga branch/workflow. Do not replace engines or require all other BNAI tools to be installed to use the kit.
```
authoring/animation-template/
  README.md                    # Five-minute artist start
  CONTRACT.md                  # Rules, versions, hard limits
  Growbunga-Master-Rig.blend     # Editable reference (existing first master)
  Growbunga-Master-Rig.glb       # Animation-free neutral witness
  rig-schema.json              # Semantic hierarchy, aliases policy, axes
  growth-zones.json            # Five regions and contact/anchor requirements
  role-registry.csv            # 240 distinct role IDs across 4 fighters
  character-manifest.example.json
  pose-challenge/              # Named reference poses and expected witnesses
  export/                      # Pinned deterministic Blender export tools
  validate/                    # Mechanical Blender + GLB + runtime validators
  evidence/                    # Version-bound validation receipts, not assets
  examples/                    # Neutral mannequin, approved Frank derivative
```
A trusted built-in motion pack later lives separately, linked by exact hash and rig version. A custom user GLB does not include that pack and cannot override game code. Use the existing `authoring/template/Growbunga-Master-Rig.blend` as starting evidence, not a completed new kit. Reuse `src/characters/master-rig.ts` structural validator rather than inventing a conflicting contract.

## C. Rig contract
Blender source: Z up, -Y forward, +X anatomical left for reference (verify visually). Export glTF +Y up, +Z forward; anatomical left/right is actor-relative, not screen-relative. Root centered over the ground, floor at y=0 at normalized rest; preserve real body proportions. One armature and one skin for canonical first tier, no skin weights on game root. Separate author-control IK helpers, not exported deform roles. No negative/singular transforms. Prefer identity rest scale applied to mesh objects before bind. Reference bone rest basis is derived from actual matrices rather than names or assumed axis.

| Role | Parent | Required |
|---|---|---|
| Hips | virtual GAME_ROOT (external, not weighted) | yes |
| Spine | Hips | yes |
| Chest | Spine | yes |
| Neck | Chest | yes |
| Head | Neck | yes |
| LeftUpperArm | Chest or LeftShoulder | yes |
| LeftForearm | LeftUpperArm | yes |
| LeftHand | LeftForearm | yes |
| RightUpperArm | Chest or RightShoulder | yes |
| RightForearm | RightUpperArm | yes |
| RightHand | RightForearm | yes |
| LeftUpperLeg | Hips | yes |
| LeftLowerLeg | LeftUpperLeg | yes |
| LeftFoot | LeftLowerLeg | yes |
| RightUpperLeg | Hips | yes |
| RightLowerLeg | RightUpperLeg | yes |
| RightFoot | RightLowerLeg | yes |
| LeftShoulder | Chest | optional |
| RightShoulder | Chest | optional |
| LeftToe | LeftFoot | optional |
| RightToe | RightFoot | optional |

Strict canonical tier requires every present deform role to carry direct positive skin weight (not only a weighted descendant); max four positive influences per vertex within the current GLB profile, distinct nonnegative joint indices, appropriate normalized sums. Do not redistribute weights to make a certificate pass. Verify actual blend weights along seams, real bind pose displacement, anatomical landmarks, and growth skin thickness. Optional face/morph/secondary layers must be separately approved and certified; current public GLB profile does not admit arbitrary morph/animation payloads. Custom assets that satisfy legacy five-region admission may continue as a lower tier, visibly labeled; full canonical qualification is separate.

## D. Technical targets versus hard limits
Current hard GLB profile: 32 MiB file, 2 MiB JSON, 1024 nodes/depth64, 1024 accessors/bufferViews, 256 meshes/512 primitives, 128 materials, 32 textures/images/skins, 256 joints, 250,000 vertices, 500,000 triangles, 64 MiB accessor bytes, 4096 px max texture side, 16 Mi decoded texture pixels. Rest normalized height 1.8m and width/depth <=7.2m. These are maximum admission limits, not a quality or performance recommendation. Retain 4 custom fighters / 8 sources / 128 MiB source / 256 MiB estimated resource limits, explicit built-in and motion reservations. Keep official exact game build unchanged until approved integration. No arbitrary extensions beyond current profile, no external texture or buffer URLs, no untrusted clips, no executable data.

Art targets (proposed, not hard universal rules): 15–25k runtime triangles and 1024–2048 texture maps where justified, material reuse; aim for ~4 MiB fighter runtime payload and <=20 MiB standalone HTML if visual quality allows. Exact Frank runtime candidate currently 5.76 MB and estimated 76.36 MB template accounting (not VRAM). Do not silently downsample approved source or claim a target met when it isn't. Full-resolution source preserved. Need actual frame/render/resource measurements before freezing tighter budgets.

## E. Proposed mechanical checks
Before finishing a new character, run 12 named gates. Result statuses: PASS, FAIL, UNQUALIFIED, NOT_APPLICABLE (optional feature only; never counts as required PASS). Every receipt must bind exact source/GLB/rig/profile/motion/test versions and measured evidence. Structural success is not appearance success.

| Gate | Must prove |
|---|---|
| AT-G01 identity | Source hash/version, provenance, stable ID, original asset not overwritten; correct branch. |
| AT-G02 structure | GLB and Blender source well formed, actual transforms, no unsafe payload, no degenerate/invisible fighter. |
| AT-G03 skeleton | 17 exact required roles, optional graph valid, independent left/right, no alias/cycle, bind coherent. |
| AT-G04 skin | Actual normalized weights, direct positive influences, no unweighted vertices, mesh integrity and deformation seam tolerance. |
| AT-G05 rest and silhouette | Neutral/guard frontal, side, back and 3/4 visuals, sole contact and reference shape/UV/material consistency. |
| AT-G06 growth | 0/4/8/12 each region plus asymmetric/mixed/cap cases; shoe/hand ground clearance, preserved torso/head length invariants, no string-like stretching, visual muscle/volume and seam integrity. |
| AT-G07 motion roles | Every 88 first-stage shared role and 12 original signatures; later 120 +30; actual source and independently verified retarget/mirror/hold. |
| AT-G08 transitions | Declared legal reachable edges all exercised, forbidden transitions rejected; pause/reset, hit/KO, emote interruptions. |
| AT-G09 appearance | Expression and optional secondary layers where genuinely supported; absent features safe, no cosmetic deception, age appropriate. |
| AT-G10 gameplay | Actual combat trace equality, all three modes, 24 combos/3 abilities, independent persisted records and 30/60/display-rate parity. |
| AT-G11 performance and platform | Offline real Chromium/WebKit, mobile portrait and landscape, resource budgets, camera framing, actual disposal and endurance; six platform/Node builds and nine CI checks. |
| AT-G12 final evidence | Read-only independent audit, hashes, comparison reel, creator handoff and BNAI receipts; no merge without owner approval. |

Proposed tolerance starting points, to calibrate using measured reference assets instead of asserting universal physical truth: neutral rest vertex bind displacement <=2e-6 source units, right-handed finite transforms, uniform/orthogonal basis tolerance consistent with current importer, ground penetration <=1 cm in normalized living stance/attack tests (no deliberate clipping or sustained floating); actual planted soles individually checked, not just any vertex at ground. A screenshot/contact sheet at levels 0/4/8/12 and mixed is mandatory; numbers alone cannot prove natural shape. KO contact follows distinct non-graphic presentation rules. Do not require 150² unrelated edges: generate legal reachable graph and explicitly test prohibited transitions.

## F. /grillme — 80 foundational questions, answered
The following are the recommended decisions, no additional owner questions needed for the design. Distinguish already locked requirements (e.g. 150-role goal, deterministic combat, public GLB policy) from implementation proposals. All 80 must appear exactly once; none implies a completed implementation.

### Purpose and scope

| ID | Question | Recommended decision |
|---|---|---|
| AT-01 | What are we creating? | A versioned Growbunga creator kit, not another BNAI engine. |
| AT-02 | Who uses it? | Owner, BART/Blender creators, and future custom-model authors. |
| AT-03 | Where is the source of truth? | One version-controlled rig contract and stable role registry, not agent-written variants. |
| AT-04 | What should a new artist do first? | Duplicate the neutral Blender source before sculpting a new character. |
| AT-05 | Do we need a new repository? | No. Use the existing Growbunga branch and BART as an independent optional producer. |
| AT-06 | What is the fixed animation target? | 150 roles per built-in fighter, 100 first quality milestone. |
| AT-07 | How many are shared and unique? | 120 shared +30 unique at full goal; 88+12 initially. |
| AT-08 | What does a passing template mean? | A compatible skeleton and asset only; motion readiness needs separate actual evidence. |

### Rig and coordinate rules

| ID | Question | Recommended decision |
|---|---|---|
| AT-09 | What skeleton is mandatory? | 17 semantic deform joints with the exact existing hierarchy; four optional. |
| AT-10 | Is GAME_ROOT a bone? | It is a non-deforming game transform, never a skin role. |
| AT-11 | What are the world axes? | glTF +Y up/+Z forward, Blender Z up/-Y forward reference; verify actual orientation. |
| AT-12 | What is left/right? | Anatomical actor-relative, not camera-relative; verify in front/back views. |
| AT-13 | What is the bind pose? | Neutral and symmetry-aware with actual rest matrices; preserve approved silhouette. |
| AT-14 | What is the normalized standing height? | 1.8 m game rest height, centered with foot contact at y=0. |
| AT-15 | Can creators use arbitrary bone hierarchies? | Not for canonical tier; legacy mappings remain supported separately. |
| AT-16 | Do we allow nonuniform or reflected rest frames? | Canonical rig uses positive, finite, orthogonal rest basis with applied object scale; reject unsupported transforms. |

### Weighting and deformation

| ID | Question | Recommended decision |
|---|---|---|
| AT-17 | How many positive influences? | At most four per vertex under current profile, no zero-sum or duplicate positive entries. |
| AT-18 | Must every required joint have direct weights? | Yes; descendants alone cannot certify independent motion. |
| AT-19 | How should Blender weight paint be done? | Use normalized groups, deliberate smooth joint transitions, actual pose checks. |
| AT-20 | Can automatic weights alone pass? | No. Verify seams, contact and weighted region isolation. |
| AT-21 | Is topology identical for all fighters? | No. Model identity is free; joint loops and skin deformation must work. |
| AT-22 | May bodies be separate shells? | Yes if deliberate and independently connected/weighted during motion; no unintended gaps. |
| AT-23 | What about fingers, face, tail, accessories? | Optional separately mapped capabilities, never mandatory in core. |
| AT-24 | What is an obvious fail? | A rubber-string stretch or disconnected joint even if numeric bounds pass. |

### Growth and grounded contact

| ID | Question | Recommended decision |
|---|---|---|
| AT-25 | How many growth regions? | Five: left arm, right arm, left leg, right leg, neck only. |
| AT-26 | Does arm growth lift the torso? | No. Arm growth may adjust visual guard/stance only, not pelvis or head height. |
| AT-27 | What makes leg growth correct? | Length/mass change with feet grounded, controlled asymmetry and no unrelated arm/head scaling. |
| AT-28 | How does neck growth behave? | Independent extension with preserved head size and stable facial appearance. |
| AT-29 | Which growth levels are tested? | 0,4,8,12 each and mixed/asymmetric/extreme values; preserve gameplay cap and +21cm score progression. |
| AT-30 | How is grounding measured? | Actual posed/skinned geometry and separate sole contacts; numeric tolerance plus rendered review. |
| AT-31 | Can solving contact change hitboxes? | No. Adjust presentation only, preserve authoritative logical footprint and reach. |
| AT-32 | What if a pose cannot be solved? | Use bounded visual fallback with a degraded label; block full certification until corrected. |

### Animation authoring

| ID | Question | Recommended decision |
|---|---|---|
| AT-33 | What gets authored? | One original Blender Action per real source motion; retain mirrored/shared/procedural classification. |
| AT-34 | Do creators embed 150 clips in model files? | No. Static GLB; trusted shared motion pack separate and versioned. |
| AT-35 | How are actions named? | Immutable semantic IDs (no duplicate role names); clear human display names. |
| AT-36 | Must every mirrored action be verified? | Yes. Independently verify mirrored pose and actual contact. |
| AT-37 | How do we retarget? | Use real rest-relative basis and anatomical mapping with proportion and foot-plant correction. |
| AT-38 | What controls attack timing? | Authoritative accepted attack phases, not clip length or rendered FPS. |
| AT-39 | Is root motion allowed to move gameplay? | No. Game simulation owns position/yaw; clip transforms stay cosmetic below root. |
| AT-40 | Can original combat motions be replaced by signatures? | Only as validated cosmetic variants with identical event/timing/reach, and generic fallback. |

### State, emotes and presentation

| ID | Question | Recommended decision |
|---|---|---|
| AT-41 | How are state transitions decided? | Mechanical event identities and legal graph with fixed priority; KO/accepted attack supersede emote. |
| AT-42 | Can a combo clip add an extra attack? | No. Only existing accepted attacks, 24 combos and 3 abilities. |
| AT-43 | How many manual emotes per built-in? | 32 at first 100, 58 at full 150 including signatures. |
| AT-44 | Can emotes change score or recovery? | No. Cancel immediately on accepted action, movement, hit, KO or state exit. |
| AT-45 | Can custom models have exclusive emotes? | Later via separate safe, approved motion packs; no arbitrary embedded user animations. |
| AT-46 | Do we need Animation Book? | Yes. Search, categorize and preview actual role/model with isolated controls. |
| AT-47 | Can players select signature introductions and wins? | Yes, compatible cosmetic variants; no gameplay advantage; safe reset. |
| AT-48 | How do we honor the young audience? | Non-graphic KO, original funny motions, optional reduced motion, no harmful/sexual/offensive gestures. |

### Asset art, texture and optimization

| ID | Question | Recommended decision |
|---|---|---|
| AT-49 | What is the target visual style? | Premium tangible materials, clear expressive silhouette, intentionally absurd original characters. |
| AT-50 | How many triangles should a fighter aim for? | 15–25k proposed runtime target; measured exceptions require rationale, not arbitrary decimation. |
| AT-51 | What texture sizes should we prefer? | 1024–2048 where justified, max legal 4096 per side and aggregate limits intact. |
| AT-52 | What payload target? | Approx 4 MiB runtime fighter where possible; actual evidence overrides aspirational size with documented reason. |
| AT-53 | Can creators use external textures? | No external URLs in admitted GLB; embedded PNG/JPEG only under existing profile. |
| AT-54 | How to preserve quality? | Keep editable high quality Blender source and full material maps; optimize separate derivative. |
| AT-55 | What is the material rule? | Use supported PBR and existing profile; verify decoded texture/normal/color and no invisible/degenerate renders. |
| AT-56 | How to compare before/after? | Matched cameras/lighting with front, side, back and three-quarter plus growth extremes. |

### Security and portability

| ID | Question | Recommended decision |
|---|---|---|
| AT-57 | Can model or animation data execute scripts? | No. No custom executable data, network resources or arbitrary code. |
| AT-58 | What are hard GLB constraints? | Existing exact game limits in GLB_LIMITS; don't weaken them. |
| AT-59 | What about alternate rig names? | Later explicitly mapped full semantic tier with mechanical validation, never guess left/right. |
| AT-60 | Do lower-tier imports stop working? | No; keep verified legacy admission and fallback but don't advertise 150 support. |
| AT-61 | Do we require AI at runtime? | No. Deterministic mechanical engine, offline standalone, no LLM/ML. |
| AT-62 | Can we add a paid service or GPU? | No. Free cloud/public runners, no paid infrastructure or dependencies without authorization. |
| AT-63 | Where should templates run? | Existing Blender authoring tools cross-platform, Windows/Linux/macOS game matrix and offline browsers. |
| AT-64 | How is private asset security preserved? | Keep originals and approved derivative in authorized storage, source-controlled manifest; no upload outside scope. |

### Verification and evidence

| ID | Question | Recommended decision |
|---|---|---|
| AT-65 | What is the mechanical admission tool? | Reuse existing secure GLB plus master-rig validation; add Blender source and actual pose gates. |
| AT-66 | Does Khronos Validator alone prove gameplay? | No; format validator plus model-specific visual/mechanical runtime checks. |
| AT-67 | What can current BART inspection prove? | Metadata and file identity only in installed version; never claim topology from that result alone. |
| AT-68 | How many first/full qualification witnesses? | 400 fighter-role cells for first100, 600 for full150, all actual and independently labeled. |
| AT-69 | How many transition tests? | All declared reachable legal edges plus prohibited edges, not arbitrary Cartesian padding. |
| AT-70 | Which usage scenarios? | Survival, Boss Fight, Height Race, all legal combos/abilities, practice, emotes, pause, retries and camera. |
| AT-71 | What performance evidence? | Actual draw calls, memory, frame distributions, 100 lifecycle cycles, 12-match endurance; no synthetic FPS claims. |
| AT-72 | How are receipts retained? | Exact asset/source/clip/rig/profile/runner/artifact identities, tests and pictures linked from branch evidence. |

### Workflow and completion

| ID | Question | Recommended decision |
|---|---|---|
| AT-73 | Which files ship to the artist? | Editable .blend, static GLB reference, manifest, constraints, pose challenge, generator, validator, guide and receipts. |
| AT-74 | What is the simple command? | Propose a mechanical validate/review command that returns PASS/FAIL/UNQUALIFIED and a precise report; no LLM required. |
| AT-75 | How do we prevent silent errors? | Reject malformed or missing required witnesses, report missing capability, preserve source, no false green. |
| AT-76 | What happens before detailed art? | Pass neutral rig/pose preflight on a blockout; fix shape or rig now, then detail with guarded comparisons. |
| AT-77 | What does triple-check mean? | Implementation contract, actual runtime/artifacts and independent internal adversarial review, single lane. |
| AT-78 | When can we claim full-ready? | After all required roles, transitions, contacts, appearance, gameplay and platform gates pass. |
| AT-79 | When do we merge or release? | Only separate explicit owner approval after exact candidate verification; postmerge main checks required. |
| AT-80 | What is the immediate next stage? | Repair and qualify Frank/master-rig 00–02, then implement this creator kit and library only with authorized scope. |


## G. Execution plan (when approved)
| Phase | Deliverable | Exit evidence |
|---|---|---|
| CT-00 | Verify the existing master source, current exact game contract and Frank ground-fix baseline; record all locks. | Known 17+4 neutral witness; 17 Frank joints; no false quality claim; actual red/green proof. |
| CT-01 | Formalize versioned contract and manifest schema + role registry import. | 80 decisions traced, 12 gate definitions, original role IDs unchanged, positive and negative schema cases. |
| CT-02 | Build creator template on existing neutral rig, rig helpers/markers and safe reference pose challenges. | Source and export rest bind, correct orientation, all joint roles and optional policy. |
| CT-03 | Add mechanical source/export/preflight validator and creator-facing report. | Skeletal, weight, orientation, format, topology/material and resource checks; reproducible red/green cases. |
| CT-04 | Prove canonical and legacy tiers, Frank deformation, growth/contacts and alternatives. | Real mesh bounds and quality review; no arm-only body lift; no string/stretch, no arbitrary-GLB regressions. |
| CT-05 | Connect original shared motion library and template preview, no new gameplay. | Start 39, then 100 milestone, correct per-character source/retarget/contacts and Animation Book. |
| CT-06 | Integrate remaining original fighters as separately authorized; trace all per-character signatures, 150 target. | Actual 400 then 600 role witnesses; every legal transition, all modes and accessibility. |
| CT-07 | Run exact native qualification and security/CI, verify sources and BNAI records; publish creator guide internally. | Full 12 gates, 9/9 public runner checks and six matching builds; owner merge gate separate. |

## H. Current audit — what the existing template can and cannot prove
The exact Growbunga checkpoint [c11945e4](https://github.com/vixttha/Growbunga/commit/c11945e4c0bf2f7e6b9b9d31b222dfc1eaaa7eb6) includes the neutral 21-joint master and Frank 17-joint derivative, structural validator and negative cases. Native BART adopted-version inspection is metadata-only. Frank's actual original importer growth floor penetration reached about 0.678 m (arms) and 0.599 m (legs). A local prototype for a grounding fix passed 1,690 numeric floor checks, but visual review caught stretched, string-like limbs and poor high-growth silhouette. It is rejected, not committed or a game-ready claim. The proper solution is independently measured geometry and visual quality, not merely ground-bound numbers. Existing exact master is useful evidence; full template and shared motion pack are still implementation work.
 
## I. Verified source guidance
- [Blender 4.3 glTF 2.0 exporter](https://docs.blender.org/manual/en/4.3/addons/import_export/scene_gltf2.html): source Actions versus export, GLB and skinning format. Our static export policy is deliberately stricter.
- [Blender weight painting options](https://docs.blender.org/manual/en/4.3/sculpt_paint/weight_paint/tool_settings/options.html) and [deform groups](https://docs.blender.org/manual/en/4.3/animation/armatures/bones/properties/deform.html): normalized skin weights and deformation influence; actual game still validates source bytes.
- [Blender IK](https://docs.blender.org/manual/en/4.3/animation/constraints/tracking/ik_solver.html): end-effector/contact constraints are possible; must bake/measure approved visual motion, not claim working runtime IK from documentation.
- [Khronos glTF Validator](https://github.com/KhronosGroup/glTF-Validator/blob/main/README.md): real format validation, not sufficient for visual quality or our game's mechanics.
- [Three.js SkeletonUtils](https://threejs.org/docs/pages/module-SkeletonUtils) and [Godot rest-pose retargeting](https://docs.godotengine.org/en/4.3/tutorials/assets_pipeline/retargeting_3d_skeletons.html): cloning and semantic/rest-pose transfers; verify the exact pinned Three.js version and actual body proportions. No additional game engine dependency.
- [Growbunga native profile](https://github.com/vixttha/Growbunga/blob/c11945e4c0bf2f7e6b9b9d31b222dfc1eaaa7eb6/src/characters/glb-policy.ts), [canonical validator](https://github.com/vixttha/Growbunga/blob/c11945e4c0bf2f7e6b9b9d31b222dfc1eaaa7eb6/src/characters/master-rig.ts), and [rig checkpoint](https://github.com/vixttha/Growbunga/blob/c11945e4c0bf2f7e6b9b9d31b222dfc1eaaa7eb6/docs/characters/v0.1.7-rig-contract.md) are the actual project rules. External research informs design, not a substitute for runtime witnesses.
