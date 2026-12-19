# FixProof AI coverage review

Implementation update for 2b5d049, December 19, 2026. The Atlassian endpoint
in .mcp.json and .vscode/mcp.json returned `not_logged_in` in Codex. The
isolated launcher used Playwright CLI. FPAI-10 through FPAI-14 remain
blocked pending Jira descriptions, acceptance criteria and business rules.

## Implementation and execution

Six existing tests were enhanced on feature/fpai-coverage-assessment.
The focused batch passed all six in 26.2 seconds with zero failed, skipped
or flaky cases and no additional mock provider calls. Artifacts are under
`local-regression-f53d700d8a96484b9c1f331f893f9777/results/coverage/`.
The initial offline startup requested uncached Supabase CLI 3.6.0. Local
validation used cached 3.5.0 via a process-scoped wrapper for disposable
projects. No dependency or application changes were made.

The single consolidated run hit the 900-second Docker driver timeout.
Allure recorded 28 passes, two failures and no skipped or flaky results.
Eight cases have no final result (five FPAI-7, FPAI-8, FPAI-9 and smoke).
The CSV omits unlinked smoke. Focused results are separate and do not
fill in missing full-run results. Partial Allure evidence is under
`local-regression-871f7a24729c4b9aba8c2727be5f21ad/results/full/allure-html/index.html`.
Playwright HTML and JUnit finalized only for the focused batch.

Both FPAI-3 legal popup tests (AC-10 and AC-11) failed before checking
form retention. The Terms and Privacy snapshots in the full run's
`artifacts/*/error-context.md` show “Back to sign in” pointing to
`/login`. The baseline expects “Back to registration” pointing to
`/signup`. Confirm the intended destination in Jira before classifying
this as an application defect or changing either assertion.

| Existing reference | Additional assertions |
|---|---|
| FPAI-3 AC-07 | A second mismatched confirmation submitted with Enter retains the error and sends no signup POST. |
| FPAI-4 AC-01 and AC-02 | Both JSON formats must show one passed test and the exact fixture title in the results table. |
| FPAI-5 AC-05, AC-07 and AC-09 | The failed filter excludes skipped and passed rows. Clearing it restores all three named outcomes. |
| FPAI-7 AC-17 | The evidence drawer must reproduce two different supplied skip reasons across separate uploads. |
| FPAI-8 AC-01 through AC-03 and AC-22 | The PDF must end with a cross-reference pointer and EOF marker. The pointer must lead to a table or indirect object. |

## What the matrix measures

[Traceability CSV](FPAI-traceability.csv) contains 65 test-to-reference links
across 37 tests and 57 distinct story/AC pairs, plus five story placeholders.
Area names come from the repository and requested scope. References come from
titles and annotations. Blocked means Jira comparison is pending for every row.
Baseline results belong to whole tests. StoryReview describes review points
across the story. No missing IDs were extrapolated.

Zero Jira issues retrieved. Project size, status, descriptions, business rules,
applicable AC count, coverage before and after, manual exemptions and full,
partial or absent story coverage remain unknown. Both before and after,
38 tests include 37 linked to eight stories. No new cases, newly verified
criteria or newly automated stories are claimed. No confirmed application defects.

## Assertion evidence and next review

| Scope | Tests | Observed checks and limits |
|---|---:|---|
| P1 FPAI-9 | 1 | Same helper as FPAI-2 AC-09. HTTP 401 and unchanged mock provider counter with triggerAI false. No quota boundary or authenticated cost accounting check found. |
| P1 FPAI-6 | 1 | Two warnings and no investigation request during local analysis. Does not exercise a mocked recommendation or independently detect code changes. |
| P1 FPAI-8 | 1 | Download name, PDF prefix, size above 100 bytes, retained result count and no investigation request. A corrupt or unrelated PDF could pass. Check parsed evidence against synthetic input once requirements are available. |
| P2 FPAI-10 through 13 | 0 linked | No matching pricing, checkout, lifecycle or webhook assertions found. Verify entitlements and billing rules before defining isolated mock scenarios. |
| P3 FPAI-5 | 4 | Counts, pass rate, filtering, one failure group, suite display and repeated metrics. Multiple distinct failure groups remain unproven. |
| P3 FPAI-7 | 5 | Local analysis notices, all-pass state, skipped counts and explicit drawer evidence. Unknown count alone cannot rule out invented drawer text. |
| P3 FPAI-3 | 9 | Required attributes, password controls, mismatch, consent, legal links and retained values. No successful account creation asserted. |
| P3 FPAI-14 | 0 linked | No matching contact or support flow found. Verify submission rules before mocking delivery. |
| FPAI-2 | 9 | Login controls, rejected credentials, required fields, refresh, logout, dashboard 404 and API denial. Leaving login alone cannot establish identity. Four cases depend on configured credentials. |
| FPAI-4 | 7 | JUnit details, aggregate counts, selection limit, invalid inputs and local analysis. Both JSON cases now verify title and pass count. |

The authentication page object encapsulates login controls. Report tests share
synthetic fixtures and analysis helpers. API denial uses Playwright request
directly. No database assertions or use of the generic API client found in specs.
The [owner criteria](zephyr/approved-criteria.md) align with observed checks
for FPAI-2 AC-08 (404, unchanged dashboard URL, no redirect), FPAI-3 AC-07
(exact mismatch, signup retained, no POST) and FPAI-7 AC-17 (exact reason
and no investigation request). Jira wording remains unverified.

## Historical execution

December 9, 2026 UTC isolated Chromium run recorded 38 passed, 0 failed,
0 skipped and 0 flaky including one unlinked homepage smoke test. Current
Chromium discovery matched all 37 story test names in JUnit. Local artifacts
under `local-regression-4afa27f27bb14515bcbccf156c103eaa/results/full/`
include `html/index.html`, `allure-html/index.html`, `junit.xml` and
`results.json`. These remain local.

## Resume

Retrieve all FPAI stories across statuses and sprints, including additional
stories. Replace placeholders with Jira text and compare each required outcome
against assertions across files. Count each applicable AC once and report
fully covered ACs divided by applicable automatable ACs with exclusions listed.
Investigate the runtime timeout before the next regression. Keep Jira updates,
pushes and PR creation pending owner approval.
