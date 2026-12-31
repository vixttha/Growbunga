# Batch 03: immutable same-growth strain reference

Integrated draft run [52897564584](https://github.com/vixttha/Growbunga/actions/runs/52897564584), Ubuntu Node 24 job 163764272878, exposed nine prior dense-strain test failures after M01 became a repaired animation. All failures used the same asymmetric growth profile, [0,9,0,9,9]. Measurements divided candidate edge lengths by current M01 phase-zero edge lengths, so changing M01 also changed the reference denominator for other, unchanged poses.

The original calibrated reference is now frozen from the previously development-qualified exact parent 0ce43c3ffcff7b719f6d8618ab173a948a014dbf: M01 phase zero, eight growth profiles, 25 transform nodes per profile. The fixture was independently generated twice and produced matching SHA-256 312493d12c9eedecabb35accb45e0312c1e7f3d43223330cfdf9c6d741e8122f.

Frank GLB SHA-256 remains 6e0726501a1a994b3bb629cfb0278bb8e8f1e1ef5fa1bad64bc1da26b606968b.

On that exact parent, reapplying the frozen transforms independently reproduced all 33,789 actual posed vertices per profile exactly (270,312 vertex positions total). The test helper verifies the pinned fixture hash, asset hash, hierarchy, growth profile and node count. It restores current transforms after measuring the reference. The same 55 role tests and 7,480 individual role/profile/phase samples are retained; identical maximum edge ratio 4, stretch-count cap 100 and p99 ratio 1.65. They now measure against the original stable reference rather than a moving choreography target. All 55 passed in the first local replay, including M01 itself. Requalification of the exact successor is required, not assumed.

No game code, source motion, canonical asset, or previously recorded visual evidence changed. This corrects the test measurement contract and prevents future idle animation changes from silently redefining the strain gate for other roles.
