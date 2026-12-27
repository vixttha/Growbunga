# Growbunga Veraphify workspace

**Installed tool:** Veraphify v0.0.9.6 development candidate.

The portable tool is under [veraphify/](veraphify/). Start with [its README](veraphify/README.md), [architecture](veraphify/docs/architecture.md), [development snapshots](veraphify/docs/development-snapshots.md), and [relationship discoveries](veraphify/docs/relationship-discoveries.md).

## Use

Requirements: Node.js 24 and Git. CPython 3.12 is needed for the documented fixture/evidence-building workflows, not for basic CLI startup.

From the repository root:

```sh
node veraphify/veraphifiy.mjs --version
node veraphify/veraphifiy.mjs --help
node --test veraphify/tests/*.test.mjs
```

Veraphify can preserve version-bound evidence archives, verify exact source/archive pins, look up implementation citations, preserve development snapshots, compare revisions, and maintain explicitly recorded relationship discoveries. It is a local evidence tool, not a release authority, runtime defect detector, or automatic GitHub writer.

## Installation provenance

- Upstream: https://github.com/vixttha/Veraphify
- Exact source commit: 2ec33af2ed07168793f8ccd3f341596ae9260d54
- Exact source tree: 2fda10ada8061aeb016dbb2e8d4c524383e8072e
- Imported files: 41
- Excluded upstream workflows: .github/workflows/engineering-laws.yml and .github/workflows/test-vault.yml
- Source status: v0.0.9.6 development candidate; not a published stable release.
- The source MIT license and retained Lydite notice are included under veraphify/.

## Growbunga boundaries

Use exact Growbunga commits and independently retained source/archive digests. Treat imported records, graph edges, claims and receipts as evidence references, not authenticated facts. Keep private project evidence and secrets out of this public repository. Do not claim a feature is implemented or tested from a record alone. Work only on this Veraphify branch; do not modify or merge into main without separate owner approval.

Historical Growbunga v0.1.0 manual inventory is preserved in Git history. It is not current v0.1.4 verification.
