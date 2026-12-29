# Growbunga v0.1.7 — Universal Animation & Emote Expansion
**Proposed design / deep audit • Revision 3.1 • 28 December 2026 • Owner-locked design target**  
**Status: 150-role design target LOCKED by owner; animation implementation not yet authorized.** No motion clips, emote features, character replacements, game changes, roadmap advancement or merges authorized by this document. The separately authorized P17-00–02 Frank/master-rig work continues. This expands the proposed P17-03 39-role library; no implementation of P17-03 until the owner approves.

> Implementation checkpoint (29 December): the owner subsequently approved the initial 39-role foundation. See [`authoring/motion/README.md`](../motion/README.md). The 100/150-role target remains a staged design; qualification is not implied by this document.

## 1. Locked target and implementation sequence
The approved design target is 150 motion roles per fighter. The initial 100-role quality milestone is unchanged; the system must grow to the locked 150 without breaking earlier roles. Do not increase the count without an owner decision. Quality and individual evidence matter more than counting near-identical clips. Every role must have a distinct purpose or actual variation and an individually verified runtime witness. Counts refer to **semantic motion roles**, including mirrored, shared, transition, additive and procedural roles; not the number of hand-authored full-length files.

| Lane | First 100 | Long-term 150 |
|---|---:|---:|
| Existing 39 universal gameplay roles (IDs unchanged) | 39 | 39 |
| Additional shared gameplay/presentation roles | 25 | 45 |
| Universal selectable emotes | 24 | 36 |
| Per-character exclusive motions | 12 | 30 |
| **Per built-in fighter** | **100** | **150** |
| **Four fighter/role witnesses** | **400** | **600** |
| **Distinct registry IDs across four fighters** | **136** | **240** |

First milestone: 39+25+24 = 88 shared IDs; 88 + 4×12 = **136**, and 4×100 = 400. Long-term: 120 shared + 4×30 = 240. The registry and counting audit are the authority, not a prose estimate. Shared compatible custom rigs can qualify for 88 or 120 roles respectively; custom-specific motions require an approved optional pack and must not be silently counted. A new fifth built-in adds twelve (later thirty) signature IDs and requalification on the shared set.

### Alternatives
1. Hand-author all motions for every fighter separately: best bespoke control but four times the duplication and drift risk. Reject as default.
2. Generic procedural library only: small, portable and cheap, but visually monotonous and poor at personality. Retain for fallbacks and continuous growth.
3. Hybrid (recommended): original Blender Actions on the master, deterministic mirroring/retargeting, measured growth and IK, shared validated transitions and overlays, character-specific motion layers. Reuse shared source; do not count a motion merely because the rig exists.

## 2. Deep audit — exact code and current proof
Inspected exact development checkpoint [c11945e4](https://github.com/vixttha/Growbunga/commit/c11945e4c0bf2f7e6b9b9d31b222dfc1eaaa7eb6), based on verified main [97b60d65](https://github.com/vixttha/Growbunga/commit/97b60d65bb4bff702a1ca4e72090b7165114c509). Existing main CI [52406534118](https://github.com/vixttha/Growbunga/actions/runs/52406534118) qualified v0.1.6: nine checks, six identical builds, 257 tests per configuration. It does not qualify the new library. The 17-joint Frank candidate and 21-joint neutral template exist, 7 canonical tests passed locally and 264 total local tests passed. Actual custom GLB preview rendered in three offline Chromium viewport layouts. Imported Frank still clips below the floor at high arm/leg growth. No universal authored pack or emotes exist yet.

| Audit ID | Risk / current evidence | Proposed treatment |
|---|---|---|
| AX01 | Prior 39-role draft allows simultaneous player attacks; current Arena accepts one authoritative player attack and recovery. | Animation reads accepted attack ID and phase only; no parallel damage tracks. |
| AX02 | Five Mapped limb roots are not a full animation contract. Current public GLB accepts legacy rigid/reduced rigs and rejects authored clips. | Preserve importer. Separate strict 17 required + four optional authoring tier and trusted packs; don't weaken public input. |
| AX03 | Frank arm/leg growth causes actual skinned mesh floor intersection (up to 0.678 / 0.599 m). | Block full library until grounded visual growth succeeds with measured mesh/contacts; no body lift for arm-only growth. |
| AX04 | Identical bone names are not identical rest axes / proportions. | Compute bind/rest-basis maps, axis-aware mirroring, retarget and verify per model; keep foot-plant/stride solver bounded. |
| AX05 | Current Fighter exposes movement flag/walk scalar, not a complete local directional snapshot. | Derive velocity from authoritative fixed-tick positions and rotate relative to game yaw; do not let clips drive motion. |
| AX06 | Current Impact observer exposes attacker/target/part/stomp/angle/killed, but animation requires exactly-once event identity for collisions, combos and abilities. | Read-only bounded presentation event IDs (match, fighter, tick, attack/event sequence); no callback affects combat or authority. Stale/duplicate events rejected. |
| AX07 | Combo state can persist the last name; rendering the same value every frame would replay feedback. | Consume event edge once; starter feedback may occur before advanced combo resolution; no duplicate effects or rewards. |
| AX08 | Active attack/KO/terminal state can conflict with emotes. | Cancel or suppress cosmetic motion instantly on accepted combat input, movement, hit, KO, focus loss, mode switch and reset. No immunity, lock or delay. |
| AX09 | Signature motion must not change timing, reach or imply different hit strength. | Character-specific visual variant for the same semantic event, same normalized impact/recovery window; never replace move statistics. |
| AX10 | 24 combo names + 3 abilities do not require 27 separate attack simulations or cloned full-body clips. | Recognize existing legal combos; reuse attack clips and bounded links plus distinct tier/ability accents. Keep all 24 named recipes and book unchanged. |
| AX11 | Accessories, facial features, fingers, tails and props are not guaranteed by 17-joint skeleton. | Core emotes use broad body motion; add optional typed attachment channels only where genuine model capability exists. No new weighted core role requirement. |
| AX12 | Growth scale plus skeletal rotation can introduce shear, self-intersection and camera aim feedback. | Compose growth independently; solve stance/hand clearance; actual posed bounds for visual camera; logical aim camera and reach unchanged. |
| AX13 | Current 30/60/display-rate parity must survive animations and paused/reduced-motion settings. | Fixed-step deterministic motion event clocks, render-only interpolation, no wall-clock attacks; compare authoritative traces. |
| AX14 | Large clip packs, per-instance skeleton/actions and repeated retargeting can degrade memory/CPU. | Immutable shared pack once, bounded cache keyed by exact asset/rig/pack/algorithm, independent mutable state; lazy decode, disposal, actual benchmark. |
| AX15 | Desktop F/P/R/V/J/K/Q/E/Space and WASD already reserved; touch HUD tight in portrait. | Add emote control only in safe layout; keyboard candidate B only after exact conflict test, dedicated touch button and accessible list. Pointer events never become attacks. |
| AX16 | Existing record/practice isolation can be breached by new cosmetic menus. | No emote XP/timer rewards, purchases, records, combo credit, unlocking skills or stat persistence. Favorite emote preferences only if storage is supported. |
| AX17 | Existing KO presentation may be mistaken for death/gore; young audience and accessibility. | Cartoon rests, no graphic damage, no offensive or suggestive gestures, no forced camera motion/strobe, silent by default and reduced motion poses. |
| AX18 | Custom model assets may contain hostile names or malformed animation payloads. | No arbitrary URLs, embedded animation, scripts, imported actions or unbounded keys. Validate trusted pack separately, fail closed with honest capability label. |
| AX19 | Counting 150 by padding slight variants undermines quality. | Role IDs unique, each authored role meaningfully distinct, mirrored/shared/hold explicitly classified. Reject placeholders and visually interchangeable duplicates. |
| AX20 | Green baseline CI doesn't verify 400/600 actual character-role witnesses. | Keep baseline gates and add role coverage, real browser visuals, six exact receipts and 9/9 candidate CI before merge review. |

Audit references: [arena.ts](https://github.com/vixttha/Growbunga/blob/c11945e4c0bf2f7e6b9b9d31b222dfc1eaaa7eb6/src/game/arena.ts), [combat.ts](https://github.com/vixttha/Growbunga/blob/c11945e4c0bf2f7e6b9b9d31b222dfc1eaaa7eb6/src/game/combat.ts), [main.ts](https://github.com/vixttha/Growbunga/blob/c11945e4c0bf2f7e6b9b9d31b222dfc1eaaa7eb6/src/main.ts), [rig qualification](https://github.com/vixttha/Growbunga/blob/c11945e4c0bf2f7e6b9b9d31b222dfc1eaaa7eb6/docs/characters/v0.1.7-rig-contract.md). AX03 is a confirmed reproduced bug; other items distinguish verified architectural conditions and predicted risks. This is not an assertion that new features already malfunction.

## 3. Architecture
- **Authoring:** one master Blender action per original motion, named immutable source ID, separate editable .blend and versioned export. Use the existing installed Blender version and exporter; confirm native support rather than relying on a newer manual's feature set. Store original rights/reference receipts. Original choreography only, no recreating viral dances or recognizable third-party animation.
- **Trusted motion format:** strict bounded numeric canonical tracks (quaternions, explicitly bounded cosmetic translation for pelvis, optional typed prop transforms). No game-root translation or scale keys. Every role declares class, trigger, priority, masks, looping/hold policy, normalized timing, optional requirements, mirror-source ID and fallback. Content hash and exact schema/version. No new runtime library dependencies.
- **Composition:** terminal KO > accepted active attack/impact telegraph > mandatory reaction > legal transition/locomotion > voluntary emote > idle. Growth is persistent and orthogonal. Additive ability/combo accents can blend only on unowned joints and never obscure attack timing. Manual emotes cancel before an authoritative action is displayed. Hit and KO visuals never emit damage. Retarget source rest-relative deltas to target rest basis; validate handedness, planted feet and independent limb growth, then cache. Recompute only for changed rig/pack identity.
- **Timing:** v0.1.6 fixed-step ticks, actual attack windup/impact/recovery, no new attack, block, dodge, jump mechanic, buff, stun, movement or collider effect. Use actual mode, wave, event and state snapshots. Normalize animation segment to authoritative durations. Combo links show only when the next legal attack is accepted; don't extend recovery, queue input or consume a hit. For multiple qualifying cosmetic overlays use deterministic priority.
- **Resources:** share immutable tracks once per master and retargeted pack, independent clone pose/mixer/controller. Keep 32 MiB file limit, 250k vertices, 500k triangles, 16 Mi texture pixels, 4 custom / 8 sources / 128 MiB source / 256 MiB estimated resource limits; additional motion allocation explicitly budgeted rather than hidden. Proposed <=2 MiB shared motion bytes and <=0.5 MiB signature pack per fighter; measure and adjust using owner-reviewed evidence, not a false guarantee. Offline standalone HTML, hash-CSP, no external calls, no runtime LLM or ML.
- **Capability tiers:** canonical full → alternate validated full semantic rig → reduced skin or rigid with honest per-role procedural fallback → reject malformed/unusable; static preview where allowed. Rig admission is not animation certification. Custom artists may later provide original signature motion via an independently approved safe format; public GLB animation rejection stays intact.

## 4. Emote system
Recommend 24 shared emotes + 8 manual signature emotes per built-in at first milestone (32 selectable); the other four signature roles are contextual idle, intro, win and KO, not extra menu buttons. At 150, provisional 36 shared + 22 manual signature emotes = 58 selectable, plus eight contextual signature variants. Label favorites, category, preview, and character badge; no paywall, no points or benefit. Native controls: a wheel of eight favorite slots with a searchable accessible list to avoid 32 cramped buttons, preview in character gallery. Use B key if conflict check clears; on touch use separated Emotes control with 44px target, portrait and landscape. Keyboard focus, Escape close, no hover-only and no control interference with movement. Keep animation previews bounded and stop playback on close.

Safe states: menu/gallery, isolated practice preview, post-match; live match optional safe idle only, while alive, no pending or active attack/recovery. Opening menu/emoting does not pause live simulation or prevent incoming hits. Movement, new combat input, incoming hit, KO or state exit cancels immediately; player can turn off voluntary cosmetic motion. No taunts that mislead opponent telegraph, no imitation of trademarked characters/viral choreography, no offensive/finger gestures. Prefer original absurdity, physical movement and silent reactions; no new music or borrowed audio. Respect existing reduced-motion, controls and accessibility.

## 5. Execution sequence (after approval)
| Stage | Deliverable / exit gate |
|---|---|
| A00 | Finish prior 00–02: actual Frank grounding, independent regions, qualified template; no new library until stable. |
| A01 | Freeze 100-role manifest/schema, source ownership, rest-basis and event priority. Mechanically validate IDs, mirrors, triggers, fallbacks and no duplicate roles. |
| A02 | First original motion vertical slice: guard, locomotion and five attacks, actual source/target pose, ground tests. Verify 30/60/display parity and no hidden combat changes. |
| A03 | Complete original 39 roles with real, individually labeled authored/mirror/shared/procedural witnesses on master and Frank. |
| A04 | Add 25 shared roles: 6 movement, 10 links, 3 abilities, 3 combo accents, 3 contextual match transitions; prove all 24 combo recipes, three abilities, all game modes. |
| A05 | Add original 24 shared emotes, accessible wheel/list plus safe interruption policy. Test input races, cancel, focus, reset, no records or stats. |
| A06 | Create and qualify twelve Frank signature motions using only approved art. All 100 canonical Frank roles witnessed; real before/after poses and reviewed reel. |
| A07 | Build remaining three original game-ready fighters one at a time under separately confirmed asset scope (P17-04); qualify shared motions and unique 12 each. 400/400 first-stage witnesses, not 400 independent files. |
| A08 | Integrate with performance, camera, legacy and alternative rigs, resource lifecycle, security, UI, accessibility; independently validate actual platform and quality settings. |
| A09 | Reconcile BNAI and documentation, exact source/asset/clip hashes; one full non-overlapping nine-check public CI matrix and six identical builds. Final merge review; owner approval separate. |
| A10 | Only after the first 100 pass and the owner authorizes the expansion stage, implement the remaining 50 roles to reach the locked target of 150. Validate each added role and repeat relevant full qualification. No version/release advancement from a design count. |

### Locked build order — 150-role target
| Order | Scope | Completion evidence |
|---|---|---|
| 1 | P17-00–02 existing assignment: baseline, master rig, Frank growth and actual game-ready derivative | Grounding, mesh/contact, gameplay and asset evidence; no authoring library yet |
| 2 | Shared foundation | Freeze 150-capable schema, author the initial 39 shared roles, normalized timing, verified source actions, deterministic controller and legal transitions |
| 3 | First 100 per fighter | Add 25 shared gameplay roles, 24 universal emotes and 12 character-exclusive motions; include approved animation-book, profile, expression/secondary and selection contracts |
| 4 | First milestone qualification | Four models × 100 actual role witnesses plus mode/cadence, accessibility, lifecycle, growth, transition and security checks; fix defects before expansion |
| 5 | Remaining fifty per fighter | Add 20 shared gameplay, 12 universal emotes and 18 character-exclusive roles; preserve all 100 earlier roles, with individually meaningful variations |
| 6 | Full target qualification | Four models × 150 roles = 600 witnesses; 240 distinct IDs; optional layers separate; full transition and legal state coverage; six genuine matching builds/nine CI checks |
| 7 | Final review | BNAI evidence, README/creator documentation, visual reel, independent internal audit, exact candidate merge review and separate owner merge approval; postmerge qualification |

Ordinary engineering decisions are delegated within an authorized stage. No automatic new feature scope, character, map, deployment, paid service, or merge. The user requested design/plan only in this turn; the separate already-authorized P17-00–02 work is not suspended. Shared system must retain support for compatible custom rigs with correctly labeled fallback and avoid claiming all arbitrary 3D models can do every role.

## 6. Triple-check acceptance
1. **Implementation:** verify manifest cardinality (39 preserved, 88 shared +12 per fighter, 100 per fighter), declared source mapping, unique keys, finite normalized transforms, no missing refs, normalized weights, parent/bind validity, asset/clip hashes, original source provenance. Test malformed input, mirror rest basis, optional omissions, wrong target, stray scale/root key, duplicate event and compromised pack.
2. **Runtime:** actual skin/pose and real rendered frames, individually per role. Base 400 receipts plus growth levels 0/4/8/12 and uneven combinations, tall characters, ground points, actual mesh self-intersections/clipping, camera framing, phase timing, input interruption, boss/race/survival, pause/KO/terminal, practice isolation. For links test current accepted combo sequences and interruptions rather than inventing mechanics. Emote admissions and controls in portrait/landscape/mobile/keyboard/mouse, no unauthorized input. Every mirror/shared role independently witnessed. Profile 100 repeated lifecycle cycles, 12-match endurance, actual render budgets, 30/60/display parity, six OS/Node builds including macOS real Node22+24 on one allocation and WebKit/Chromium. No physical-device FPS claim from CI only.
3. **Independent internal audit:** compare exact baseline/current authority traces for game state, move damage/reach/cooldown, combo/ability, position, collision, growth, record isolation. Spot visual defects that numbers miss in front/side/back/3-quarter, high growth and reduced-motion. Confirm no fake or duplicated role, no default/legacy regression, no extra external service, no branch/main unrelated changes. HOLD if any required witness fails. CodeQL/security/static and exact CI 9/9 independently read, no skips/bypass.

Suggested acceptance report per role: ID, exact source action/hash, model hash, rest adapter/engine version, source kind, event clock/trigger, rendered frame/clip evidence, contact test, bounds, memory, input parity, result, limitations. Keep the original 39 roles traceable and do not relabel the previous limited preview as complete.

## 7. Verified primary source guidance
- [Blender Actions manual](https://docs.blender.org/manual/en/5.1/animation/actions.html): separate Actions are a reusable authoring mechanism. Use installed-version-compatible API and test export.
- [Three.js Animation System](https://threejs.org/manual/pages/animation-system.html), [AnimationClip](https://threejs.org/docs/pages/AnimationClip), [AnimationMixer](https://threejs.org/docs/pages/AnimationMixer.html), [SkeletonUtils](https://threejs.org/docs/pages/module-SkeletonUtils): reusable clips, independent controlling roots and correctly skinned clones are documented; verify exact pinned game version and different rest shapes. These docs do not automatically guarantee our retargeter.
- [Godot skeleton retargeting documentation](https://docs.godotengine.org/en/4.3/tutorials/assets_pipeline/retargeting_3d_skeletons.html): rest orientation and proportion differences must be considered in cross-rig transfer. Design guidance only; no Godot dependency.
- [Khronos glTF animation tutorial](https://github.com/KhronosGroup/glTF-Tutorials/blob/main/gltfTutorial/gltfTutorial_007_Animations.md): standard animation channels/samplers distinguish animated transforms; not permission to accept untrusted animation.
- [Epic official emote wheel](https://www.epicgames.com/help/c-34254770/c-33726977/fortnite-a23226635) and [built-in emotes](https://www.epicgames.com/help/c-34254770/c-33726977/a12959995?lang=en-US): shared favorites and item-specific emote repertoire are established UX mechanisms. We borrow interaction principles, not choreography, names, brands or assets.
- [Xbox accessibility guideline 117](https://learn.microsoft.com/en-us/xbox/accessibility/xbox-accessibility-guidelines/117): avoid distracting motion or allow customization; informs reduced-motion and optional emotes.

## 8. Owner-approved additions to the design (Revision 3.0)
These five additions make the planned library more expressive and usable. They are separate from the 150 motion-role count; no extra roles are minted just to inflate it. User approval here is for adding them to the design and verifying the roster, not building the runtime before the existing rig qualification.

### ADD-01 — Expression and secondary-motion layers
- Add optional face capabilities (blink, eye look, brow/cheek/mouth expressions only where a model genuinely supports those controls). The current 17-joint master does not imply face joints, fingers, morph targets or accessory rigs. Keep them optional and separately validated, never mandatory for shared body characters.
- Add restrained breathing, body-material-specific settling, and bounded accessory motion (headband, straw, paper, tail only where actual model includes suitable controls). Default body motions remain complete without them. Character-specific shape keys/rigs need separate asset qualification, not fake labels or untrusted GLB animation.
- Metadata defines layer owner, allowed channels, maximum displacement/angles, reduced-motion behavior, and fallback. Layer order follows existing KO/hit/attack priority. Secondary motion never updates collision/aim/height, cannot hide attack telegraphs, and is disabled or simplified under reduced motion / low quality as appropriate.
- Verify real face/secondary controls on each adopted model, absence handling for reduced/custom rigs, clip bounds, pose continuity, repeat determinism, no unsupported mesh deformation. Keep separate expression and secondary-motion capability receipts instead of counting the same animation again.

### ADD-02 — Animation Book
- A separate menu/gallery page, not a replacement for Combo Book. Show fighter selector, searchable and filterable motion catalog (movement, attack, reactions, KO, growth, match, emote, exclusive), stable role ID, description and context. Use real pose previews from the actual selected asset; clearly mark proposed, unsupported, degraded and verified. A neutral rig render is not evidence for a finished fighter.
- Preview controls: play/pause/restart, frame stepping and slow playback (0.25x, 0.5x, 1x), rotate/zoom camera and front/side/back views, inspect five region levels (0/4/8/12 and mixed); reset camera and pose. The preview clock is independent and isolated, no match rewards, records, combo recognition, attacks or gameplay state changes. Preview resources released when leaving or switching.
- Accessible list alternative to radial wheel, labeled controls, keyboard focus, non-color-only statuses, 44px touch targets, portrait and landscape. Reduced motion allows static key poses. Gallery never starts motion that affects active match. Use generated thumbnails from actual verified builds, not fabricated renders.
- Acceptance: every planned role is discoverable, selected role plays exactly once or loops as declared on correct model, changing fighter cannot reuse stale clip bindings, playback controls and screenshots reflect the actual pose, offline preview passes all viewport layouts.

### ADD-03 — Personality profiles
These are working motion directions, not new canon or distinct combat statistics. Each model must satisfy the same telegraph/impact/recovery windows. Personality may change silhouette and style outside those immutable windows.
| Fighter | Posture and motion identity | Signature personality | Optional secondary layer direction |
|---|---|---|---|
| Frank the Tank | Grounded heavyweight guard, deliberate broad chest, expressive glove movement | Earnest snack boxer determined to prove himself | Headband and glove settle, angry-to-proud expression if rig supports |
| Bun Diesel | Confident stacked-body sway, bouncy but stable step | Boastful overachiever with comic composure | Bun/lettuce rebound only if supported by approved geometry |
| Fizz Kid | Springy steps and quick readable idle energy | Excitable soda character learning patience | Straw/cup accessory sway if present, not new liquid simulation |
| Clackodile | Tense, purposeful stance, abrupt precise gestures | Frustrated writer who turns deadlines into sporting motivation | Paper and tail settle only if defined and bounded |
Each profile records pose silhouettes, rhythm, neutral stance, gesture range, comfort/age rules, no-go deformations, reusable shared mapping, signature motion evidence and optional layer capabilities. Compare front/side/back/three-quarter and prevent personality drift as models grow. No different reach, damage, movement speed, hitbox, cooldown, combo rule or ability.

### ADD-04 — Mechanical transition coverage
Create a declared legal transition graph over states and role classes (neutral, movement, accepted attack startup/impact/recovery, additive reaction, link, ability accent, growth, KO, context variant, manual emote, terminal). Build concrete legal edges from authoritative event/role guards; enumerate all reachable pairs and boundary interruptions. Invalid transitions (KO → attack, emote → immunity, unaccepted attack → hit, role mismatch → signature playback) must fail closed. Do not blindly require all 150×150 pairs when the game makes them unreachable.
- Every legal edge has declared blend duration, owned joints, interruption priority, timing source and fallback. Atomically consume event identity once. When facing/quality/level changes during animation, sample from correct current pose with no stale or duplicate action state.
- Replay movement→attack→hit→KO; alternate combo links and mismatches; all legal role edges; high/mixed growth; canceled emote; pause/focus/resize; match resets and roster swaps. Check finite transforms, discontinuity/foot sliding, no skipped/multiple impacts, no unfair movement, no old clip or resource retention. Compare simulation traces across 30/60/display-rate presentation. Use actual rendered witnesses and log any degraded fallback.
- Capture coverage by edge ID as well as role ID. Passing the 400/600 role count alone cannot pass transition coverage.

### ADD-05 — Signature selection
- Players can choose favorite compatible manual emotes and permitted intro/victory/idle contextual variants per fighter, with preview, default reset, and clear character-exclusive badges. At the first milestone 32 manual emotes per fighter (24 universal + 8 signature); the other four signature slots are context-triggered. At full target 58 manual emotes (36 + 22), eight context variants. If a category only has one available option, show a default rather than inventing another clip.
- KO variants are contextual and match the authoritative finisher/event; no ability to force a misleading KO or override competitive telegraph. Emote selection never changes attack behavior, rewards, unlocks, stats or game simulation. No unlock via payment. Preferences can be local and versioned; safe default when asset/role is missing, corrupt, unsupported or retired. No untrusted file content executes.
- Verify per-fighter identity isolation, default restore, invalid/stale IDs, missing-bone fallback, preview cancel, selection persistence only when storage works, no leakage into custom fighters or combat. Favorites and cosmetic preferences cannot change effective gameplay inputs.

### Additions acceptance gates and implementation ordering
| Gate | Must pass | Stage |
|---|---|---|
| ADD-G01 | Optional expression/secondary tracks verified, absent capabilities safe; no count inflation or unsafe payload. | A01/A02/A06–07/A08 |
| ADD-G02 | Complete Animation Book role lookup, real previews and controls on desktop/mobile; idle/preview isolated. | A03–A05/A08 |
| ADD-G03 | Four reviewed personality profiles and per-fighter visual comparisons; combat parity. | A02/A06–A07 |
| ADD-G04 | 100% of declared reachable legal transition edges individually witnessed, prohibited edges rejected. | A03–A08 |
| ADD-G05 | Signature selection/restore/fallback/input/record tests; no gameplay advantage. | A05–A08 |
These supplement AX01–20 and the original 39-source contract. The existing 150-role registry remains byte-identical. First 100 is the initial quality milestone; 150 is the owner-locked target, not 150 already built. No mandatory facial-rig extension, no new music, no root-motion gameplay, no published asset, no implementation without separate owner authorization.

## 9. Count reconciliation and actual state
| Fighter | Shared gameplay | Shared manual emotes | Signature contextual | Signature manual emotes | First milestone | Full target |
|---|---:|---:|---:|---:|---:|---:|
| Frank the Tank | 84 | 36 | 8 | 22 | 100 | 150 |
| Bun Diesel | 84 | 36 | 8 | 22 | 100 | 150 |
| Fizz Kid | 84 | 36 | 8 | 22 | 100 | 150 |
| Clackodile | 84 | 36 | 8 | 22 | 100 | 150 |
| **Roster totals** | **336** | **144** | **32** | **88** | **400** | **600** |

First milestone per fighter is 64 + 24 + 4 + 8 = 100; 136 distinct IDs, 400 playable slots, 128 selectable emote slots across roster. Full target per fighter is 84 + 36 + 8 + 22 = 150; 240 distinct IDs (120 universal, 120 signature), 600 playable slots, 232 selectable emote slots across roster. No additional independently authored motion count claimed; unique IDs may refer to mirrored, shared, procedural, overlay or held roles. Existing procedural baseline visuals are not these newly qualified library roles. **New universal-library roles fully certified: 0.** Frank/master rig work is separately underway. Applicable open blockers: confirmed ground clipping, three additional game-ready rigs, original actions and retargeting, actual motion/transition and visual evidence, mobile/performance and exact cross-platform CI.

Three distinct design checks executed: (1) role manifest unique IDs and bucket totals; (2) independent character×role expansion with no duplicate pairs and exact count of manual slots; (3) compare all original 39 IDs and exact names with prior draft and ensure optional layers are not counted. All three pass. The chart and CSV are derived from the exact registry, not manually estimated. Runtime qualification was not performed on new roles.

## Appendix A. Existing 39 roles (IDs preserved)

| ID | Role | Mode | Method | Trigger |
|---|---|---|---|---|
| M01 | Idle / boxing guard | L | authored | living, neutral |
| M02 | Walk start | O | authored | movement begins |
| M03 | Walk forward | L | authored | forward relative to facing |
| M04 | Walk backward | L | authored | backward relative to facing |
| M05 | Strafe left | L | authored | lateral left input |
| M06 | Strafe right | L | mirror | lateral right input |
| M07 | Turn left | O | authored | negative semantic yaw turn |
| M08 | Turn right | O | mirror | positive semantic yaw turn |
| M09 | Walk stop | O | authored | movement ceases |
| A01 | Left punch | O | authored | part 0 attack accepted |
| A02 | Right punch | O | mirror | part 1 attack accepted |
| A03 | Left kick | O | authored | part 2, stomp false |
| A04 | Right kick | O | mirror | part 3, stomp false |
| A05 | Headbutt | O | authored | part 4 |
| A06 | Left stomp | O | authored | part 2, stomp true |
| A07 | Right stomp | O | mirror | part 3, stomp true |
| H01 | Left punch recoil | O | authored | nonfatal hit part 0 |
| H02 | Right punch recoil | O | mirror | nonfatal hit part 1 |
| H03 | Left kick recoil | O | authored | nonfatal hit part 2, no stomp |
| H04 | Right kick recoil | O | mirror | nonfatal hit part 3, no stomp |
| H05 | Headbutt recoil | O | authored | nonfatal hit part 4 |
| H06 | Left stomp recoil | O | authored | nonfatal hit part 2, stomp |
| H07 | Right stomp recoil | O | mirror | nonfatal hit part 3, stomp |
| K01 | Left punch spin | O | authored | death part 0 |
| K02 | Right punch spin | O | mirror | death part 1 |
| K03 | Left kick tumble | O | authored | death part 2, no stomp |
| K04 | Right kick tumble | O | mirror | death part 3, no stomp |
| K05 | Headbutt collapse | O | authored | death part 4 |
| K06 | Left stomp squash | O | authored | death part 2, stomp |
| K07 | Right stomp squash | O | shared | death part 3, stomp |
| G01 | Left arm growth | P | procedural | confirmed kill part 0 |
| G02 | Right arm growth | P | procedural | confirmed kill part 1 |
| G03 | Left leg growth | P | procedural | confirmed kill part 2 |
| G04 | Right leg growth | P | procedural | confirmed kill part 3 |
| G05 | Neck growth | P | procedural | confirmed kill part 4 |
| S01 | Spawn | O | authored | fighter creation |
| S02 | Ready stance | H | shared | ready/preview/neutral gate |
| S03 | Victory celebration | O | authored | authoritative win |
| S04 | Defeated hold | H | procedural | KO end for visible defeated player |

## Appendix B. New 25 shared gameplay and presentation roles

| ID | Role | Mode | Method | Trigger |
|---|---|---|---|---|
| M10 | Forward-left diagonal gait | loop | authored | actual local movement vector |
| M11 | Forward-right diagonal gait | loop | mirror | actual local movement vector |
| M12 | Backward-left diagonal gait | loop | authored | actual local movement vector |
| M13 | Backward-right diagonal gait | loop | mirror | actual local movement vector |
| M14 | Relaxed lobby idle | loop | authored | menu or neutral preview only |
| M15 | Curious idle glance | one-shot | authored | neutral presentation timer; no aim change |
| T01 | Left-to-right arm link | transition | authored | accepted successive arm attacks |
| T02 | Right-to-left arm link | transition | mirror | accepted successive arm attacks |
| T03 | Arm-to-left-foot link | transition | authored | accepted next foot attack |
| T04 | Arm-to-right-foot link | transition | mirror | accepted next foot attack |
| T05 | Foot-to-left-arm link | transition | authored | accepted next arm attack |
| T06 | Foot-to-right-arm link | transition | mirror | accepted next arm attack |
| T07 | Left-to-right foot link | transition | authored | accepted successive foot attacks |
| T08 | Right-to-left foot link | transition | mirror | accepted successive foot attacks |
| T09 | Into headbutt link | transition | authored | accepted next headbutt |
| T10 | Out of headbutt link | transition | authored | accepted next arm or foot attack |
| B01 | Momentum activation accent | overlay | authored | actual Momentum applied |
| B02 | Crowd Breaker activation accent | overlay | authored | actual Crowd Breaker applied |
| B03 | Big Finale activation accent | overlay | authored | actual Big Finale applied |
| C01 | Two-hit completion accent | overlay | authored | recognized starter combo |
| C02 | Three-hit completion accent | overlay | authored | recognized intermediate combo |
| C03 | Four-hit completion accent | overlay | authored | recognized advanced combo |
| S05 | Boss entrance stance | one-shot | authored | actual boss spawn |
| S06 | Wave transition ready | one-shot | authored | actual live wave increment |
| S07 | Practice reset pose | one-shot | authored | actual practice target reset |

## Appendix C. Twenty-four shared user-triggered emotes

| ID | Name | Category |
|---|---|---|
| E01 | Friendly wave | Greet |
| E02 | Proud salute | Greet |
| E03 | Courteous bow | Greet |
| E04 | Fist-to-chest thanks | Greet |
| E05 | Exaggerated shrug | Comedy |
| E06 | Boxing-glove facepalm | Comedy |
| E07 | Confused double-take | Comedy |
| E08 | Awkward slow clap | Comedy |
| E09 | Double fist cheer | Celebrate |
| E10 | Bicep flex | Celebrate |
| E11 | Heel-toe shuffle | Dance |
| E12 | Shoulder shimmy | Dance |
| E13 | Tiny robot routine | Dance |
| E14 | Freeze-and-peek | Comedy |
| E15 | Impatient toe tap | Comedy |
| E16 | Hands-up surprise | Reaction |
| E17 | Relieved exhale | Reaction |
| E18 | Wobbly knees | Reaction |
| E19 | Theatrical disbelief | Reaction |
| E20 | Air drumroll | Performance |
| E21 | Windmill arms | Performance |
| E22 | Invisible box mime | Performance |
| E23 | March-in-place | Performance |
| E24 | Grand stage flourish | Performance |

## Appendix D. Twelve character-exclusive roles per fighter
The first four are automatic contextual variants, the next eight are selectable emotes. All are proposed motion concepts, not canon lore or legally cleared names.

### Frank the Tank

| ID | Working name | Context |
|---|---|---|
| FRK01 | Bun Guard | context idle |
| FRK02 | Weigh-In Walk | context intro |
| FRK03 | Snack Champion | context victory |
| FRK04 | Toasted Tumble | context KO |
| FRK05 | Mustard Mix-Up | manual emote |
| FRK06 | Glove Check | manual emote |
| FRK07 | Bun Hug | manual emote |
| FRK08 | Sauce Dilemma | manual emote |
| FRK09 | Sneaker Inspection | manual emote |
| FRK10 | Grill Sizzle | manual emote |
| FRK11 | Tiny Trophy Flex | manual emote |
| FRK12 | Snack Break Mime | manual emote |

### Bun Diesel

| ID | Working name | Context |
|---|---|---|
| BUN01 | Stacked Stance | context idle |
| BUN02 | Patty Parade | context intro |
| BUN03 | Triple Stack Triumph | context victory |
| BUN04 | Soft Bun Flop | context KO |
| BUN05 | Lettuce Check | manual emote |
| BUN06 | Pickle Panic | manual emote |
| BUN07 | Sesame Shake | manual emote |
| BUN08 | Burger Balancing Act | manual emote |
| BUN09 | Order Up | manual emote |
| BUN10 | Sizzle Shuffle | manual emote |
| BUN11 | Drive-Thru Wave | manual emote |
| BUN12 | Secret Sauce Routine | manual emote |

### Fizz Kid

| ID | Working name | Context |
|---|---|---|
| FIZ01 | Carbonated Bounce | context idle |
| FIZ02 | Pop-Top Entrance | context intro |
| FIZ03 | Fizz Fountain Cheer | context victory |
| FIZ04 | Flat Soda Slump | context KO |
| FIZ05 | Straw Signal | manual emote |
| FIZ06 | Shake But Do Not Open | manual emote |
| FIZ07 | Bubble Bounce | manual emote |
| FIZ08 | Zero-Sugar Flex | manual emote |
| FIZ09 | Cupholder Wiggle | manual emote |
| FIZ10 | Sip Check Mime | manual emote |
| FIZ11 | Bubbly Giggle | manual emote |
| FIZ12 | Overflow Alarm | manual emote |

### Clackodile

| ID | Working name | Context |
|---|---|---|
| CLK01 | Deadline Guard | context idle |
| CLK02 | Deadline Arrival | context intro |
| CLK03 | Final Draft Victory | context victory |
| CLK04 | Paper Jam KO | context KO |
| CLK05 | Clack Clap | manual emote |
| CLK06 | Writer’s Block | manual emote |
| CLK07 | Proofread Pose | manual emote |
| CLK08 | Typewriter Shuffle | manual emote |
| CLK09 | Bad Review Shrug | manual emote |
| CLK10 | Return Carriage | manual emote |
| CLK11 | Page Flip Mime | manual emote |
| CLK12 | Stamp of Approval | manual emote |

## Appendix E. Expansion reserve to 150 (not implementation authorization)

| ID | Role | Mode | Method | Trigger |
|---|---|---|---|---|
| M16 | Guard switch left lead | pose | authored | neutral stance transition; cosmetics only |
| M17 | Guard switch right lead | pose | mirror | neutral stance transition; cosmetics only |
| M18 | Forward-to-left direction change | transition | authored | fixed displacement direction change |
| M19 | Forward-to-right direction change | transition | mirror | fixed displacement direction change |
| M20 | Backward-to-left direction change | transition | authored | fixed displacement direction change |
| M21 | Backward-to-right direction change | transition | mirror | fixed displacement direction change |
| H08 | Front-impact brace overlay | overlay | authored | actual impact direction |
| H09 | Rear-impact catch overlay | overlay | authored | actual impact direction |
| H10 | Left-side impact brace overlay | overlay | authored | actual impact direction |
| H11 | Right-side impact brace overlay | overlay | mirror | actual impact direction |
| H12 | Stun release settle | transition | authored | actual stun ends |
| H13 | Low-health guarded breathing | loop | authored | derived cosmetic health threshold |
| S08 | Boss victory salute | one-shot | authored | actual Boss Fight win |
| S09 | Roof race finale | one-shot | authored | actual Height Race win |
| S10 | Survival wave milestone nod | overlay | authored | actual defined wave threshold, no award |
| S11 | Retry-ready gesture | one-shot | authored | end screen retry selection; not a new state |
| U01 | Momentum unlocked cue | overlay | authored | actual ability unlocked edge |
| U02 | Crowd Breaker unlocked cue | overlay | authored | actual ability unlocked edge |
| U03 | Big Finale unlocked cue | overlay | authored | actual ability unlocked edge |
| U04 | Stomp-ready cue | overlay | authored | actual first level-four foot transition |

Twelve more shared emotes: E25 Gentle handshake offer, E26 Overdramatic faint mime, E27 One-legged balance pose, E28 Slow-motion air high five, E29 Polite applause, E30 Pretend invisible umbrella, E31 Air sketch, E32 Tiny parade turn, E33 Disco point original routine, E34 Air guitar mime without music, E35 Dramatic detective look, E36 Quiet meditation pose.

**Frank the Tank**: FRK13 Grill Captain Entrance, FRK14 Training Camp Idle, FRK15 Bun Shield Pose, FRK16 Mustard Medallion Victory, FRK17 Sneaker Lace Mime, FRK18 Heavyweight Weighing, FRK19 Glove Polishing, FRK20 Hotdog Stretch, FRK21 Condiment Conveyor, FRK22 Bun Side Shuffle, FRK23 Trophy Inspection, FRK24 Snack Stand Salute, FRK25 Grill Master Bow, FRK26 Overcooked Surprise, FRK27 Festival Footwork, FRK28 Perfect Toast Pose, FRK29 Picnic Parade, FRK30 Champion Reflection.

**Bun Diesel**: BUN13 Stack Inspector Idle, BUN14 Diner Door Entrance, BUN15 Burger Tower Brace, BUN16 Golden Bun Victory, BUN17 Patty Flip Mime, BUN18 Cheese Melt Sway, BUN19 Pickle Balance, BUN20 Lettuce Fan Mime, BUN21 Sesame Drumroll, BUN22 Kitchen Ticket Tap, BUN23 Diner Seat Mime, BUN24 Delivery Bag Balance, BUN25 Receipt Reading, BUN26 Extra Sauce Surprise, BUN27 Slider Steps, BUN28 Bun Wobble, BUN29 Midnight Snack Parade, BUN30 Diner Closing Bow.

**Fizz Kid**: FIZ13 Bottle Rocket Guard, FIZ14 Soda Stand Entrance, FIZ15 Cup Stabilizer Brace, FIZ16 Pop-Fizz Victory, FIZ17 Bubble Counting, FIZ18 Straw Telescope Mime, FIZ19 Sugar Rush Shuffle, FIZ20 Cap Twist Mime, FIZ21 Cola Swirl, FIZ22 Cupholder Salute, FIZ23 Lemon-Lime Wiggle, FIZ24 Ice Cube Shiver, FIZ25 Fizz Meter Reading, FIZ26 Soda Spill Panic Mime, FIZ27 Bubble Pop Pose, FIZ28 Slushie Shimmy, FIZ29 Soda Counter Parade, FIZ30 Last Sip Bow.

**Clackodile**: CLK13 Midnight Draft Idle, CLK14 Press Room Entrance, CLK15 Editor Brace, CLK16 Bestseller Victory, CLK17 Keyboard Tap Mime, CLK18 Marginalia Gesture, CLK19 Archive Shuffle, CLK20 Ink Spill Panic Mime, CLK21 Proofreading Lens Mime, CLK22 Desk Drawer Mime, CLK23 Late Submission Salute, CLK24 Paper Stack Balance, CLK25 Typewriter Rhythm, CLK26 Rejected Draft Sigh, CLK27 Deadline Sidestep, CLK28 Editorial Flourish, CLK29 Library Parade, CLK30 Author Signing Bow.

