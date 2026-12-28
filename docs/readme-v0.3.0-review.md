# Growbunga README v0.3.0 — Unified Master 3.0

[Home](../README.md) · [Player guide](player-guide.md) · [Developer guide](developer-guide.md) · [281-technique continuity](readme-v0.3.0-techniques.md)

## Qualification boundary

Dedicated `readme-hq` authoring workspace, separate from the game v0.1.5 candidate. Exact reviewed game baseline [8419ec54](https://github.com/vixttha/Growbunga/commit/8419ec54a76ff92586e72b33445d711479b9876a), [nine-job public CI, attempt 1](https://github.com/vixttha/Growbunga/actions/runs/52179711741/attempts/1), all six cells 159 unit tests, 49 probes, byte-identical standalone builds. SHA-256 `0ed4719f6e190ec6b7fd684fea5794f54ee0d6da1b63b0147562d2ff985394b6`. This branch retains the exact game source for reader verification; the product version is not changed. Main, PR #8, source, package, CI and existing assets are untouched.

README HQ methodology uses the [pinned upstream technique library](https://github.com/vixttha/README-HQ/tree/792c4647fe7746206acf68627e82adaff1af7013). No published README HQ package was observed; this is an adopter-owned authoring branch, not an installation of an unreleased distribution. Source-trial checks are used independently of installation. No live game release or homepage publication approved, so the primary action says **Build and play** rather than linking to an imaginary playable build. Distribution and actual physical mobile/GPU qualification remain separate.

## Research reconciliation

100 high-star repositories (all above 100,000 verified stars, 127,011–571,511 at the audit) and 23 comparable games/engines were audited on December 27, 2026. [Ranking snapshot](https://github.com/nazsam/github-top-repos/blob/main/docs/most-starred.md), [2048](https://github.com/gabrielecirulli/2048), [Godot](https://github.com/godotengine/godot), [Scrcpy](https://github.com/Genymobile/scrcpy), [Knockback Arena](https://github.com/colelifts/knockback-arena) are concrete source references; the audit report and CSV were delivered separately. Stars do not prove documentation effectiveness. Adopt the useful reader routes and evidence practices, not the other projects' artwork or wording.

| Finding | Treatment |
| --- | --- |
| 1. No real official play/download route | Truthful source-build route; publication separate |
| 2. Source vs release ambiguity | Explicit separate independent documentation and game versions |
| 3. Outdated visual | Authentic v0.1.5 screenshot, older history preserved |
| 4. Unclear first action | First keyboard-focusable link is Build and play |
| 5. No growth proof | Start and real KO screenshots with actual state witness |
| 6. Roster ambiguity | Procedural current built-ins clearly separated from later high-detail assets |
| 7. Mobile evidence | Actual emulated portrait capture and controls |
| 8. Long controls | Compact desktop groups, full guide retained |
| 9. GLB onboarding | Local file, five joint map, preview, use and explicit animation boundary |
| 10. Performance claim | Actual quality options and separate measured evidence guide |
| 11. BNAI visibility | Developer route, seven BNAI tools plus separate Brand Identity workspace; status and installation limits |
| 12. Current vs future | Actual mechanics and separate pending animation/combat roadmap |
| 13. Immediate help | Camera/quality hints and player troubleshooting |
| 14. Drifting evidence | Named immutable game source, run and hashes; separate current docs gate |
| 15. License | Accurate existing source-available terms, unchanged license |
| 16. Brand asset readiness | No approved logo found; original in-game visuals only |

All 281 earlier technique IDs are carried in the [continuity ledger](readme-v0.3.0-techniques.md): 17 refreshed, 153 inherited, 5 newly applicable, 101 conditional and 5 verification obligations. Inherited is not a claim of 153 new independent tests.

## Capture evidence

Built from the exact 63-file game baseline with Node 24.24.0; local standalone SHA-256 matches the qualified public build. Actual Chromium 158.0.8127.0 software-rendered offline browser, no HTTP(S) requests and no console/page errors during capture. Existing manual-clock test hook and normal input used for reproducible game states; no edited gameplay/artwork. WebP quality 86 encoding, original image dimensions preserved.

| Asset | View and actual state | WebP SHA-256 |
| --- | --- | --- |
| [Desktop start](assets/gameplay-v0.1.5-desktop.webp) | 1280×720, Survival, Frank, 1.80 m, 0 KOs | `75e2bc8d7bd8c81e00a8b1cbc012943062de22052b946371b4ac278afbe66c20` |
| [Desktop KO](assets/gameplay-v0.1.5-growth.webp) | Same viewport/match, 2.01 m, 1 KO, neck level 1, simulation clock 0.9833 s | `50b04b03805b908a7ad9769493aa0a505ffe76bb0951efe70cecc7b5afe6510e` |
| [Portrait touch](assets/gameplay-v0.1.5-touch.webp) | Emulated 390×844, Survival, touch joystick and five attack controls visible, 1.80 m | `d37d4db6cb24c01d564b92e52730e70bae5c8d6fa871da3ecbc5f9ee1be75d14` |

The three roster portraits come from the exact same 1280×720 main-menu capture, selecting each character via Next. Each crop uses the same rectangle (638,146)–(1070,610), 432×464 px. The lineup composite places those same unmodified crops side by side with plain names; the growth comparison resizes the two authentic actual gameplay images and adds state labels. No new model, pose, or environment is generated.

| Additional asset | WebP SHA-256 |
| --- | --- |
| [fighter-v0.1.5-bun-diesel.webp](assets/fighter-v0.1.5-bun-diesel.webp) | `df64042c523e4a8ce9dd4ae8a33d0888c96aa8d80f51e226aa11970a51fdb624` |
| [fighter-v0.1.5-fizz-kid.webp](assets/fighter-v0.1.5-fizz-kid.webp) | `841f7f3f1495b19c9a162c8f9d097e375b34e003be908e3635aae58f4ef14d84` |
| [fighter-v0.1.5-frank.webp](assets/fighter-v0.1.5-frank.webp) | `d229457fa0eba71dcf2e5dd4bf0fb3b0dd732cdb9407f07ce8794d24b7f83c45` |
| [fighter-lineup-v0.1.5.webp](assets/fighter-lineup-v0.1.5.webp) | `d74c6625cb36a026f653c7d421909fb53ce20a40bc97cc488686aef356b71de3` |
| [growth-comparison-v0.1.5.webp](assets/growth-comparison-v0.1.5.webp) | `33daa7d15beabfb194ae03636d5eac1233fe8661fec6758f666addbe56ce794a` |

The desktop camera follows actual fighter bounds; the images are not pixel-matched pose or physical hardware benchmarks. The prior v0.1.4 capture is preserved in history and the existing tree.

## Acceptance gates

| Gate | Required evidence |
| --- | --- |
| G01 | Honest primary action goes to build instructions; no official release to link as a playable download |
| G02 | README v0.3.0 vs game v0.1.5 source and unchanged version |
| G03 | Three gameplay captures, three actual menu portraits, two labeled composites, digests and alt text; old capture preserved |
| G04 | Existing mode list, roster, 21 cm KO and limb rules maintained |
| G05 | Desktop and touch control routes match source and full player guide |
| G06 | Actual GLB instructions, limits and authoring boundary |
| G07 | Quality/reduced-motion guidance and measured limitation |
| G08 | Changed documents local links, anchors, and assets validation |
| G09 | Representative narrow and wide browser render and keyboard first action |
| G10 | All named BNAI workspaces, exact observed evidence vs claimed installation |
| G11 | Exact unchanged license and original screenshot provenance |
| G12 | Documentation-only delta, actual game digest unchanged, prior public qualification/own branch evidence distinguished; merge/publication separate |

## Verification receipt

Local verification, December 27, 2026:

- All 63 pre-existing tracked baseline blob identities verified before editing. Local Node 24.24.0: 159/159 unit tests, 49/49 executable probes, offline browser zero console/page errors, 4/4 Chromium mobile layouts, static security scan zero findings, and two matching build hashes. No gameplay code, dependency or verification workflow changes.
- Permanent documentation checker: 6 Markdown documents, 652 relative link occurrences, 281 unique preserved technique IDs, all 8 capture SHA-256 checks, 3 negative controls (missing file, missing anchor and duplicate ID), unchanged actual build hash. Inspected 27 unique external GitHub destinations in the modified documents by direct connector reads, including actual empty release list, branch refs and exact historical CI.
- Pinned README HQ source-trial reader (87f61d20778dd6acd7e5d3b135225d25872f8441, locked Python dependencies) verified the local content snapshot: 21 local navigation links, first-action route to the player guide and the in-repository images. Its isolated clean-install/build smoke initially failed under the executor's npm cache; specifying a fresh writable cache produced exit 0 and the exact expected standalone HTML hash. The source-trial CLI correctly marked the combined smoke receipt incomplete (exit 2) because the build command is supplemental to the linked guide and the external/editorial review is outside its automatic scope. Those observations were checked separately, not represented as native full PASS. The public branch does not contain the upstream tool or private local receipts.
- Representative Pandoc GFM + Chromium render of the six documents at 320, 390 and 1280 px: 18/18 combinations, no page horizontal overflow, broken/missing-alt images, keyboard primary action reached at all three widths. Actual desktop and mobile root previews were inspected. This is not live GitHub UI or formal accessibility certification.

Final review on this dedicated branch compares exact committed bytes and all scope constraints. No homepage publication or owner merge authority is implied. Actual public CI for a new integration commit is a separate gate; no historical public run is attributed to README v0.3.0. The docs-only checker may be run from the source root with `node docs/readme-v0.3.0-check.mjs`; use `--build` after a local build to check the actual HTML digest. This initial receipt predates the owner's subsequent integration approval; publication still requires fresh exact-commit qualification.

## Integration correction

The owner approved sequential integration on December 27, 2026. Game v0.1.5 merged and passed exact main run 52192916598 (attempt 2), before README PR #10 was opened. The first README PR matrix, run 52196500341, identified two CodeQL findings in the new documentation checker, not game runtime code: incomplete comment-delimiter removal and a check/read file-system race. The strict security gate correctly failed.

The corrected checker masks comment spans with a separator rather than concatenating the surrounding text, and validates and reads anchor files through one open descriptor. The original delimiter reconstruction and an adversarial file-replacement witness were reproduced before repair and passed afterward. Five permanent negative controls, all 652 relative link occurrences, 281 IDs, 8 capture digests and the unchanged game build hash passed locally; all 159 existing unit tests passed. The rendered documentation and screenshots are unchanged except for this evidence addendum. Fresh public CodeQL and the complete cross-platform matrix remain required; no finding is suppressed and no security gate is weakened.
