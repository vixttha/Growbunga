# Growbunga test vault

Start with the [case catalog](test-vault/cases.md). This branch uses the [Lydite v0.0.4 release](https://github.com/vixttha/Lydite-Test-Vault-Template/releases/tag/v0.0.4) and its v0.0.3 starter kit at source commit `87d25d80d3154d295052412b64b29a0f0f152c27`.

Run `python -B test-vault/validate_catalog.py` from the vault root with Python 3.12. The catalog check covers the case definitions. The executable game tests belong in the game repository's test directory. Link each result to its build and environment using the [receipt guide](test-vault/case-and-receipt.md).

The [initial game revision](https://github.com/vixttha/Growbunga/commit/e4b70e22c0aa84dda92bfbc4a55e819478675f77) contains only a README. All game cases await implementation.
