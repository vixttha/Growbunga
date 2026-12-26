# v0.1.1 Release Qualification Branch

This branch is an isolated copy of the completed hardening candidate for final release qualification.

- Initial source baseline: `a8936a4ab1b8902825bd87574708e7224c8ed3fb`
- Final qualified candidate: `2278635585054b210ee9874e1e72b462ba56b47b`
- Final CI receipt: [run 51925220231](https://github.com/vixttha/Growbunga/actions/runs/51925220231)
- Final report: [docs/merge-readiness.md](merge-readiness.md)
- Development branch retained: `pipeline/v0.1.1-hardening`
- Main remains untouched.
- Required gates: six OS/Node CI cells, offline browser smoke, dependency audit, deterministic double-build, and exact cross-platform SHA-256 reconciliation.
- Merge/release is not authorized by this document. Owner approval is required after the final merge-readiness report.
