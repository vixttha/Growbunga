# Growbunga test vault

The [case catalog](test-vault/cases.md) uses the starter vault from [Lydite v0.0.4](https://github.com/vixttha/Lydite-Test-Vault-Template/releases/tag/v0.0.4) at source commit `87d25d80d3154d295052412b64b29a0f0f152c27`. The starter's own version is v0.0.3. The [v0.1.0 baseline run](runs/fd752b6.md) and [issue review](issues/1.md) cover the first playable build.

## Reproduce the baseline

Use Python 3.12 and Node.js 24. In a clean game checkout at `fd752b603e7b0b341709de622b073e0a6188f474`, run these commands.

```sh
npm ci
npm test
npm run build
npx playwright install chromium-headless-shell
```

From the vault root, run the catalog validator and the project-specific probes. Substitute the game checkout path for the argument below.

```sh
python -B test-vault/validate_catalog.py
node --experimental-transform-types checks/run.mjs /path/to/game
```

The runner checks the pinned game SHA and build digest, loads the game's modules and uses the game checkout's Playwright installation. It runs the browser offline. Known defects produce a nonzero exit code. For a future candidate, preserve this baseline and record a new source pin, digest and results using the [case and receipt guide](test-vault/case-and-receipt.md).

The starter workflow validates the catalog on default-branch pushes. Its skipped jobs on this dedicated branch are separate from the local game results.
