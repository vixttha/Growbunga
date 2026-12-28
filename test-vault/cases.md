# Growbunga test catalog

DOCS-001 checks this catalog. The game checks and known failures are recorded against the exact source revision in the [v0.1.0 run](../runs/fd752b6.md). The [issue review](../issues/1.md) maps the 21 findings to source and tests. The original v0.1.0 evidence remains historical. For v0.1.6, COMBAT-001, EFFECTS-001 and RACE-002 are intentionally reconciled with the approved single-action and presentation-only mechanics; historical checkout semantics and receipts are unchanged.

| Case | Area | Priority | Suggested implementation | Expected outcome |
|---|---|---|---|---|
| DOCS-001 | Catalog | P0 | Python standard library | The validator accepts a well-formed catalog and exits successfully. |
| GROWTH-001 | Independent growth | P0 | Game logic test | Ten kills with any move give the same height as ten mixed kills. Three kills from one right punch grow the right arm three times. |
| COMBAT-001 | Five attacks and mouse aim | P0 | Browser playthrough | Each input selects the matching part. One authoritative active player attack; deliberate buffered inputs and held repetitions respect recovery. Longer parts change reach and windup; damage is capped and fatigue-aware. |
| CAMERA-001 | Camera and stance | P0 | Browser playthrough | At 0, 10 and 30 kills with each move, both feet touch the ground at rest and the player can see and hit a nearby target. |
| ROSTER-001 | Shared fighter roster | P1 | Game logic test | Two fighters using the same model can grow independently. Each of the five moves changes the correct part on each model. |
| IMPORT-001 | Custom GLB fighters | P0 | Browser playthrough | Correct a swapped arm, preview all five moves and start at the standard height. A missing joint produces a useful message. |
| SURVIVAL-001 | Survival | P0 | Game logic test | An enemy kill grows only the attacker. Defeat ends the run. Restart resets growth and retains the best height. |
| BOSS-001 | Boss Fight | P0 | Game logic test | Enemies cannot damage one another. A boss kill grants growth before victory and remains possible with a single upgraded limb. |
| RACE-001 | Height Race | P0 | Game logic test | A tie or attack pose keeps the clock running. The first kill that clears the roof stops it. Enemy attacks cannot remove other targets. |
| EFFECTS-001 | Cartoon spectacle | P1 | Browser playthrough | A crowded fight stays readable with effects on. Captions leave the aim point visible; presentation-only impact effects and reduced motion cannot change the combat or race clock. |
| OFFLINE-001 | Offline browser build | P0 | Browser playthrough | Open the file offline, play all modes, punch with right click, start audio by interaction and pause on focus loss. |
| GROWTH-002 | Kill credit | P0 | Game logic test | Two attacks on one opponent grant only one kill. A sweep cannot grow into a fourth target outside its starting reach. |
| IMPORT-002 | Invalid files | P1 | Browser playthrough | A truncated model or missing texture leaves the selected fighter available and explains the error. |
| OFFLINE-002 | Record storage | P1 | Browser playthrough | Reopen the game and check the best height. If storage is blocked, show a session-only record. |
| RACE-002 | Timer | P1 | Game logic test | Impact presentation does not delay the combat or race clock. Pause stops the clock. |
| GB-001 | Simultaneous strikes | P1 | Arena regression | A dead attacker cannot damage the player or win a final exchange. |
| GB-002 | Impact targets | P1 | Arena regression | Each victim receives its own impact and the lethal event identifies the correct victim. |
| GB-003 | Boundaries and aim | P2 | Arena regression | Knockback stays inside the arena and only stomps can hit directly behind the attacker. |
| GB-004 | Camera framing | P1 | Three.js projection | Auto framing keeps the fighter and nearby threats in the frustum through 1,000 kills. |
| GB-005 | Knockout lifecycle | P1 | Browser playthrough | Death immediately removes combat eligibility and the final animation finishes before despawn. |
| GB-006 | Import integrity | P2 | Browser regression | Reject incompatible joint mappings and ignore stale import completions. |
| GB-007 | Input and audio | P2 | Browser regression | Extra mouse buttons never punch and audio failure leaves the game playable. |
| GB-008 | Clock and viewport | P2 | Browser regression | Frame stalls do not desynchronize gameplay and the desktop HUD fits supported viewports. |
| P16-001 | Combat authority and geometry safeguards | P0 | Node arena and import probes | Exact DF safeguards, stable input order, immutable requested aim, bounded attacks and preserved import/pose. |
| P16-002 | Fixed-step combat and fatigue | P0 | Node arithmetic, command and arena tests | Exact active tick and recovery, one accepted deliberate command, no head one-shot at initial level, independent growth and fatigue. |
| P16-003 | Canonical combo recipes | P0 | Node and browser replay | All 24 stable recipes, 12 mirrored pairs, primary/KO relay eligibility, expired and invalid sequence rejection. |
| P16-004 | Three abilities | P0 | Node live-impact tests | Three independent thresholds, exact cooldown boundary, bounded primary-only effects, no extra KO reward. |
| P16-005 | Combo Book and practice isolation | P0 | Browser and record regression | All recipes learnable, real keyboard and touch, no practice persistence, exact pause restoration. |
| P16-006 | Cross-device cadence and comfort | P0 | Real browser playback | 30/60/display parity, normal/reduced motion, portrait/landscape, bounded lifecycle and actual on-screen markers. |
| P16-007 | Clackodile and shared fighter contract | P0 | Actual rigid GLB import and pose test | Stable fourth built-in, exact shared mechanics, repeatable export and canonical float32 material colors; visible mesh and five joints. |
| P16-008 | Paired ordinary mode balance | P0 | Deterministic real arena simulation | 1320 paired matches, held-out mixed rotation median at least 15 percent above head-only across all three modes. |
| P16-009 | Offline security and reproducible build | P0 | Exact CI and artifact readback | No dependency, static or CodeQL findings; exact CSP hash; six standalone bytes identical. |
| P16-010 | Candidate and release authority | P0 | Exact source and run review | All nine required jobs, artifact digests and exact checkout verified; explicit owner merge approval and post-merge qualification separately required. |
