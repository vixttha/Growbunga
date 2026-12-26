# Growbunga test catalog

DOCS-001 checks this catalog. The game checks and known failures are recorded against the exact source revision in the [v0.1.0 run](../runs/fd752b6.md). The [issue review](../issues/1.md) maps the 21 findings to source and tests.

| Case | Area | Priority | Suggested implementation | Expected outcome |
|---|---|---|---|---|
| DOCS-001 | Catalog | P0 | Python standard library | The validator accepts a well-formed catalog and exits successfully. |
| GROWTH-001 | Independent growth | P0 | Game logic test | Ten kills with any move give the same height as ten mixed kills. Three kills from one right punch grow the right arm three times. |
| COMBAT-001 | Five attacks and mouse aim | P0 | Browser playthrough | Each input selects the matching part. A short jab can land during a long windup. Longer parts hit harder and farther with a slower windup. |
| CAMERA-001 | Camera and stance | P0 | Browser playthrough | At 0, 10 and 30 kills with each move, both feet touch the ground at rest and the player can see and hit a nearby target. |
| ROSTER-001 | Shared fighter roster | P1 | Game logic test | Two fighters using the same model can grow independently. Each of the five moves changes the correct part on each model. |
| IMPORT-001 | Custom GLB fighters | P0 | Browser playthrough | Correct a swapped arm, preview all five moves and start at the standard height. A missing joint produces a useful message. |
| SURVIVAL-001 | Survival | P0 | Game logic test | An enemy kill grows only the attacker. Defeat ends the run. Restart resets growth and retains the best height. |
| BOSS-001 | Boss Fight | P0 | Game logic test | Enemies cannot damage one another. A boss kill grants growth before victory and remains possible with a single upgraded limb. |
| RACE-001 | Height Race | P0 | Game logic test | A tie or attack pose keeps the clock running. The first kill that clears the roof stops it. Enemy attacks cannot remove other targets. |
| EFFECTS-001 | Cartoon spectacle | P1 | Browser playthrough | A crowded fight stays readable with effects on. Captions leave the aim point visible and slow motion preserves elapsed race time. |
| OFFLINE-001 | Offline browser build | P0 | Browser playthrough | Open the file offline, play all modes, punch with right click, start audio by interaction and pause on focus loss. |
| GROWTH-002 | Kill credit | P0 | Game logic test | Two attacks on one opponent grant only one kill. A sweep cannot grow into a fourth target outside its starting reach. |
| IMPORT-002 | Invalid files | P1 | Browser playthrough | A truncated model or missing texture leaves the selected fighter available and explains the error. |
| OFFLINE-002 | Record storage | P1 | Browser playthrough | Reopen the game and check the best height. If storage is blocked, show a session-only record. |
| RACE-002 | Timer | P1 | Game logic test | A slow-motion impact does not delay the race clock. Pause stops the clock. |
| GB-001 | Simultaneous strikes | P1 | Arena regression | A dead attacker cannot damage the player or win a final exchange. |
| GB-002 | Impact targets | P1 | Arena regression | Each victim receives its own impact and the lethal event identifies the correct victim. |
| GB-003 | Boundaries and aim | P2 | Arena regression | Knockback stays inside the arena and only stomps can hit directly behind the attacker. |
| GB-004 | Camera framing | P1 | Three.js projection | Auto framing keeps the fighter and nearby threats in the frustum through 1,000 kills. |
| GB-005 | Knockout lifecycle | P1 | Browser playthrough | Death immediately removes combat eligibility and the final animation finishes before despawn. |
| GB-006 | Import integrity | P2 | Browser regression | Reject incompatible joint mappings and ignore stale import completions. |
| GB-007 | Input and audio | P2 | Browser regression | Extra mouse buttons never punch and audio failure leaves the game playable. |
| GB-008 | Clock and viewport | P2 | Browser regression | Frame stalls do not desynchronize gameplay and the desktop HUD fits supported viewports. |
