# Animation revision v0.0.2.6 — E29 polite applause

Parent: `cafc3d848886998e94290336f4306acbc23943ce`, E08 slow clap.
E29 is a separate three-beat courtesy applause emote, not the two-beat
awkward clap.

## Actual defect and repair

All three intended taps (.29, .51, .73) missed actual skin contact:
neutral hand-dominant vertices had 0.504 m separation, 0.936 m with
one arm at max, 1.037 m with both at max. The original open gestures
were at .18, .40, .62. The first red replay also exposed a missing
outgoing contact layer on interruption.

Independent experimentation with a fresh contact target from the E29
pose caused unacceptable grown skin strain. Instead, reuse the verified
anatomical glove-contact pose developed in E08 as a physical contact
primitive. E29 retains its own three quick taps, original open poses,
head nod, torso posture, duration and end pose. Independent calibration
cache and transition metadata keep E08's evaluated animation intact,
even when E29 is played first. No new native Action, skin, geometry,
texture, rig, model, hit authority, or gameplay changes.

The bounded contact layer applies smoothly to E29's individual peaks,
releases between them, and fades out on movement/attack interruption;
it does not mask attack impact or KO. Reduced-motion handling remains
respected.

## Verification

Actual real Frank near-contact at all three beats and separation at all
three open poses, eleven growth profiles, floor/plane/loop checks and
real Arena movement/attack interruption. Independent cache regression
replays E29 then E08 against a fresh E08 costume and verifies exact
matrices, plus distinct open poses.

All 507 actual arm-level grid cases in three leg/head contexts, 143
phased growth samples, and 108 template contact cases (six body
templates, six growth profiles, three beats) use the unchanged skin
quality limits max4x, <=100 edges over2x, p99<=1.65, with actual
hand-dominant vertex distance <=25 mm, separation >=-3 mm. No tolerance
relaxed.

Compare identical `tests/e29-isolation-probe.mjs` runs on parent and
candidate: 42 E29 interior target transforms changed, 28 E29 neutral
endpoints exact, and 8,455 other-role transforms byte-identical (all
149 other Frank roles, 119 other template roles). Including E08.

`tests/e29-render-export.mjs` exports actual runtime posed mesh at
eight phases per neutral/grown profile, not an authored Action bake.
Public evidence adds 63 new fixed-camera images (3 taps ×3 views ×7
models); original E29 midpoint images may change. All other role
images, receipts, native source and main remain unchanged.

Local candidate: 472/472 tests, 22/22 focused non-browser probes,
static security clear, two identical builds (SHA-256
`1a324c01cbc282b246d158a7f586ecd8032f6a570cd80c90871ba034db3a7a69`).
Inspected all 48 actual mesh Workbench renders from the fixed-camera
neutral front/oblique and grown front views: three distinct closed beats
alternate with three open positions; the unchanged start/end, nod and
body pose remain recognizable. Public qualification remains separate.
