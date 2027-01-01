# FixProof AI coverage review

## January 1, 2027 targeted V1 commercial validation — PASS

The [accepted local report](V1-commercial-readiness.md) records the initial
failures, focused follow-ups and 23 unselected Playwright cases. The December
matrix remains a historical snapshot. Current additions are mapped below.

| Scenario | Existing story links | Case | Jira AC |
| --- | --- | --- | --- |
| Foreign origin rejection and recovery address privacy | FPAI-2 | [Recovery](tests/fixproof/commercial-recovery.spec.ts) | Pending |
| Confirmation replay and single-use reset with replacement login | FPAI-3, FPAI-2 | [L03-01](tests/fixproof/fpai3-registration.spec.ts) | Pending |
| Annual renewal, old and current invoice refunds, repeated and late deliveries | FPAI-12, FPAI-13 | [L12-04](tests/fixproof/paid-access.spec.ts) | Pending |
| Paid AI consent denial before provider dispatch | FPAI-6, FPAI-9, FPAI-10 | [L09-01](tests/fixproof/paid-access.spec.ts) | Pending |

The [approved criteria](zephyr/approved-criteria.md) map FPAI-2 AC-08 to
dashboard access and FPAI-3 AC-07 to signup password mismatch. Both passed
in the targeted run. FPAI-7 AC-17 covers explicit skip reasons and was
outside this selection. None of these criteria covers the additions.
Authoritative Jira descriptions were unavailable during review.

## Official Chromium baseline, December 19, 2026 — PASS

The suite contains 61 cases across 15 specs. Of these, 60 have story
links and one is smoke. All 13 locally identified stories have at least one
test. The [matrix](FPAI-traceability.csv) uses one row per story/reference
link plus one smoke row. Count distinct test titles to avoid double counting.
Consolidated records the official run. Earlier execution columns are historical.
Incomplete means no final result was recorded in that earlier run.

### Execution evidence

**Milestone complete.** All 61 tests passed (100%) in 3 minutes 29.41 seconds
on one Chromium worker. Zero failures, errors, skips, retries, flaky results
or incomplete cases were recorded. Both FPAI-3 legal popup cases passed.
Playwright, Allure and JUnit independently confirmed the same result.
The disposable database checks confirmed five usage records for the paid
customer, renewal and cancellation. Only the outer Docker timeout was
extended for this run. Test timeouts and assertions were unchanged.

The local run directory is `local-regression-b628979caeb2423bb64bdd1c0e337f93/results/full/`.
It contains `html/index.html`, `allure-html/index.html`, `junit.xml` and
`results.json`. Generated artifacts are excluded from Git.

### Earlier runs before acceptance

| Run | Passed | Failed | Skipped | Incomplete | Local reports |
|---|---:|---:|---:|---:|---|
| GapCheck | 13 | 0 | 0 | 0 | [Playwright](local-regression-1b75c38b0d8942aebfe61303e1e5f251/results/gaps/html/index.html), [JUnit](local-regression-1b75c38b0d8942aebfe61303e1e5f251/results/gaps/junit.xml), [Allure](local-regression-1b75c38b0d8942aebfe61303e1e5f251/results/gaps/allure-html/index.html) |
| ExpandedCheck | 11 | 1 | 0 recorded | 1 | [Partial Allure](local-regression-4c10f7e27b914e22ac3540afe471857d/results/gaps/allure-html/index.html) |
| InterruptedFull | 6 | 0 recorded | 0 recorded | 55 | [Partial Allure](local-regression-b87b7fc154e14c348bcfd702021e0737/results/full/allure-html/index.html) |

GapCheck completed both popup cases and [database accounting](local-regression-1b75c38b0d8942aebfe61303e1e5f251/results/accounting.txt).
ExpandedCheck added declined PaymentIntent and wrong invoice amount rejection
plus failure events 71 and 73 hours old around the 72-hour grace limit.
These passed. The Terms case timed out reaching /signup from /login before
opening the popup. Privacy had no final result. The helper now checks the
signup href and waits for navigation alongside the click. The full run
ended before this change could be exercised. The two interrupted runs did
not finalize Playwright HTML, JUnit or post-run database assertions.

### Evidence and requirements

Jira MCP was unavailable. No new AC numbers were assigned. The only locally
approved mappings are [FPAI-2 AC-08, FPAI-3 AC-07 and FPAI-7 AC-17](zephyr/approved-criteria.md).
Other references are inherited or pending. A Jira AC percentage cannot be
computed without the applicable criteria. The local IDs identify tests.

The legal-page failures were outdated automation. Application commit
`e59841f` explicitly changed both return links from /signup to /login.
Both popup tests check the exact accessible name, href and login destination,
then verify every original form value and consent after closing the popup.

| Test | Story links | Business behavior exercised |
|---|---|---|
| L03-01 | FPAI-3 | Submit a fresh synthetic account, retrieve its Mailpit confirmation, confirm, clear cookies, sign in and sign out |
| L05-01 | FPAI-5 | Keep two unrelated failures in distinct groups with one affected execution each |
| L09-01 | FPAI-6, 9, 10, 11, 13 | Reject Free access, confirm payment, replay completion, isolate the other customer, preserve valid repairs and suppress unmatched or ambiguous ones, account for five calls and reject the sixth |
| L11-05 | FPAI-11 | Follow the intercepted checkout redirect, process unpaid completion, return on cancellation and retain Free access with resumable checkout |
| L12-04 | FPAI-12, 13 | Verify grace and recovery, late events, renewed invoice persistence and customer-specific portal destination |
| L12-05 | FPAI-12, 13 | Ended subscription overrides a future invoice end date, returns to Free and denies AI |

Existing FPAI-7 AC-18 now verifies the exact missing-reason evidence and
unknown intent. FPAI-8 checks the source, counts, pass rate, failure and
suite attribution in the exporter's uncompressed PDF text operators. FPAI-14
checks the copied email and live status message for each tested dialog.

The runner uses disposable Mailpit, Auth and PostgreSQL. Stripe resources
are synthetic snapshots keyed to individual checkout attempts. Provider
usage is mocked. The driver checks usage ownership, renewal and canceled
periods with read-only SQL. The public and billing apps remain separate.

Remaining limits include hosted payment and portal screens, customer
invoice download and email receipts, initiating subscription cancellation
inside Stripe, actual provider quality, a full PDF renderer and a formal
accessibility audit. The request limit is local to the server process.
Budget exhaustion and limits for hosted plans remain unverified.

## Historical billing and support automation, December 19, 2026

Chromium discovers 55 cases in 14 files. Of these, 54 link to the 13 stories
in the local matrix and one is unlinked smoke. Story presence rose from
8/13 to 13/13. All five new stories have partial scenario coverage.
Jira MCP was unavailable. The approved criteria file contains no criteria
for these five stories. Local IDs below identify tests, not Jira criteria.
No new Jira AC was verified. The denominator and AC coverage percentage
remain unknown. Expected behavior comes from the requested scenarios and
the local application implementation. See [traceability](FPAI-traceability.csv)
for individual test titles, paths and outcomes.

| Story | Jira AC | Local IDs | Automated behavior | Remaining gaps |
|---|---|---|---|---|
| FPAI-10 | Pending | L10-01–02 | Login restriction, Free limits shown, Individual features, $5.99 monthly, $59.99 annual and savings | Actual limit enforcement and paid access |
| FPAI-11 | Pending | L11-01–04 | Anonymous, invalid interval and origin denials, both mock USD checkout sessions, reuse, conflicting interval, repeated expiration and return to Free options | Paid and declined transactions, cancellation and browser redirects |
| FPAI-12 | Pending | L12-01–03 | Portal denial for anonymous, foreign origin and Free customer requests | Paid portal, cancellation, paid-through access, renewal, grace period, downgrade, resubscription and receipts |
| FPAI-13 | Pending | L13-01–05 | Signed unrelated event redelivery, tampering, old and future timestamps and live-mode rejection. L11-03/04 also exercise signed expiration twice. | Paid event replay and ordering, persistent entitlement updates and cross-user isolation |
| FPAI-14 | Pending | L14-01–03 | Login and mobile signup contact, support and billing destinations, authenticated billing dialog, keyboard focus and accessible description | Clipboard contents, workspace support and broader accessibility checks |

The isolated runner loads the existing sandbox SQL fixture in disposable
PostgreSQL and intercepts Stripe API calls locally. The mock validates the
session request and supplies synthetic prices and URLs. No hosted payment
page opens. Contact actions open dialogs and do not send mail.

Targeted run `local-regression-2ee474f045a443339fe81e238bd51b4c/results/billing/`
recorded 14 passes and three failures (L11-03, L11-04, L12-03). Next.js
returned additional cache directives. The shared assertion now checks for
the no-store directive within the list. The original failures remain in
the Focused column. For FPAI-2 through FPAI-9 the CSV retains historical
results from the earlier assessment.

The single consolidated Chromium run at
`local-regression-947c2469680e4a438f1eaa7a31fad1c4/results/full/`
completed 55 tests in 416.6 seconds. All 17 new cases passed. JUnit recorded
35 passes, two existing FPAI-3 legal-link failures and 18 workspace errors.
Enabling sandbox billing on the public server introduced a login redirect
before FPAI-4 through FPAI-8 could upload reports. These were runner errors.

The corrected launcher keeps the public server on port 3000 and runs billing
on port 3001 in the same isolated container. A separate compatibility check at
`local-regression-72cb1b12b9ee44b1bbbc17d96dbb9ba5/results/workspace/`
passed all 36 cases in 102.3 seconds (17 new, 18 affected workspace and
one smoke). No second full regression was run. All runs finalized Playwright
HTML, Allure HTML and JUnit with zero skipped, flaky or incomplete tests.
No implemented case remained blocked. Jira AC mapping remains blocked.

## Previous assessment before billing and support

Implementation update for 2b5d049, December 19, 2026. The Atlassian endpoint
in .mcp.json and .vscode/mcp.json returned `not_logged_in` in Codex. The
isolated launcher used Playwright CLI. FPAI-10 through FPAI-14 remain
blocked pending Jira descriptions, acceptance criteria and business rules.

### Earlier implementation and execution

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

### Earlier matrix scope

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

### Earlier assertion evidence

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

## Jira reconciliation

Map the local IDs to approved criteria when available. Count each applicable
criterion once, including where multiple tests exercise the same behavior.
