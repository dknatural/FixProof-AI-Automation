# FixProof AI coverage review

Provisional review of a4437a6, December 19, 2026. The repository declares an
Atlassian endpoint in .mcp.json. This session exposed neither Jira nor Playwright
MCP. Playwright CLI discovery was available. GitHub showed no open PRs and
two remote branches, main and feature/isolated-chromium-regression.

## What the matrix measures

[Traceability CSV](FPAI-traceability.csv) contains 65 test-to-reference links
across 37 tests and 57 distinct story/AC pairs, plus five story placeholders.
Area names come from the repository and requested scope. References come from
titles and annotations. Blocked means Jira comparison is pending for every row.
Baseline results belong to whole tests. StoryReview describes review points
across the story. No missing IDs were extrapolated.

Zero Jira issues retrieved. Project size, status, descriptions, business rules,
applicable AC count, coverage before and after, manual exemptions and full,
partial or absent story coverage remain unknown. No tests added or enhanced.
No new execution or confirmed application defects.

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
| FPAI-4 | 7 | JUnit details, aggregate counts, selection limit, invalid inputs and local analysis. Both JSON cases annotate AC-02 but only check completion and count. |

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
Extend shared checks first, validate changes in verified local isolation,
then run one consolidated Chromium regression. Keep Jira updates, pushes
and PR creation pending owner approval.
