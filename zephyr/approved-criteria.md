# Product-owner supplied acceptance criteria

The product owner supplied these approved criteria directly. The wording has
not been independently retrieved from Jira. Runtime verification is pending
for all three updated cases.

| Story and criterion | Approved outcome | Existing Playwright case |
|---|---|---|
| FPAI-2 AC-08 | An unauthenticated request to `/dashboard` returns exactly HTTP 404 and stays at that URL without a login redirect. This criterion is scoped to `/dashboard`. | [FPAI-T8](../tests/fixproof/fpai2-authentication.spec.ts) and [local manifest](FPAI-2/AC-08.json) |
| FPAI-3 AC-07 | A valid password with a different confirmation displays a password mismatch message and prevents registration. The test checks the exact message, absence of a signup POST, and that signup does not succeed. | [AC-07 prevents submitting mismatched passwords](../tests/fixproof/fpai3-registration.spec.ts) |
| FPAI-7 AC-17 | When a skipped test with an explicit reason is analyzed, the available reason is accurately represented. The test checks for the fixture's exact reason in the investigation drawer's Evidence section and verifies that no AI investigation request is initiated. | [AC-17 preserves an explicit skipped-test reason](../tests/fixproof/fpai7-business-impact-skipped.spec.ts) |
