# Growbunga Code Stack readiness

**Status: BLOCKED — not installed.**

## Observed state

- Growbunga branch: Code-Stack
- Branch contents: manual technology inventory README only; no Code Stack runtime, tools, skills or state package is installed.
- Baseline at the original readiness review: v0.1.4, commit 402c6e218e1aed6b707ae323bdf449ea068034c5.
- Upstream source: vixttha/Code-Stack, v0.0.3.1 licensing candidate / v0.0.3.4 development candidate.
- No published upstream release was found.

## Blocking conditions

The upstream lifecycle explicitly requires an owner-approved, reviewed and published package revision, not a draft candidate.

The upstream NOTICE states that the proposed supplemental installation permission is pending publication approval. The candidate uses PolyForm Strict for new original contributions, while historical MIT material retains its prior terms. The proposed permission is narrow and does not become effective merely because a candidate README describes it.

Because Growbunga is a public repository, copying the unreleased candidate before the required publication and permission approval would exceed the currently documented installation basis. No source files have been copied.

## Required before installation

1. Publish an exact revision-pinned package approved for adopter installation.
2. Finalize and publish the supplemental installation permission and complete applicable rights/notice bundle.
3. Provide a manifest with exact file paths, blob identities and modes.
4. Review the target namespace and confirm a dedicated Code-Stack branch with no collisions.
5. Copy only the approved portable files; do not import upstream CI workflows, development history, examples containing foreign state or another adopter's records.
6. Verify the exact branch tree and run the documented host-specific checks.

## Safety boundary

No changes were made to Growbunga main or this branch's existing history. Do not describe this README inventory as an installed Code Stack tool. Do not bypass the publication or licensing gate with a manual copy.

Current candidate observation: see [README.md](README.md#candidate-technology-observation--2026-12-28). The documented original installation blockers remain open; current project evidence is not native installation verification.

Latest exact merged-main observation and receipts: [README.md](README.md#merged-main-observation--2026-12-28). Installation prerequisites remain unchanged.
