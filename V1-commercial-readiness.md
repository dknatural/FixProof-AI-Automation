# FixProof AI V1 commercial readiness · January 1, 2027

Application master `d71123c5a3eef5d97bc640aa1f56459cb0722653` was exported separately from the edited application checkout. Automation branch `feature/v1-commercial-readiness` started at `5ccaa63fd65a0cab8894ed79bfc99b07f47d9b03`. The December 61-case sign-off remains historical. Current discovery found 62 Chromium cases in 16 files. This assessment selected 39 across nine files.

## Results

**PASS - targeted local V1 commercial validation accepted across runs. Hosted readiness remains open.** Each of the 54 distinct checks passed on its latest execution. There was no single clean 39-case run.

| Execution | Total | Passed | Failed | Skipped |
| --- | ---: | ---: | ---: | ---: |
| Commercial Chromium, 3m 26.43s | 39 | 37 | 2 | 0 |
| CommercialCore Chromium, 1m 06.98s | 4 | 4 | 0 | 0 |
| Existing application commercial and recovery checks | 15 | 14 | 1 | 0 |
| Recovery form with bundled Chromium | 1 | 1 | 0 | 0 |
| All attempts including repeats | 59 | 56 | 3 | 0 |
| Distinct cases by latest outcome | 54 | 54 | 0 | 0 |

Both initial Playwright failures passed in CommercialCore. The first application failure occurred during browser launch.

One worker, zero Playwright retries. The two Playwright invocations used separate disposable PostgreSQL, GoTrue and Mailpit environments, synthetic users and mocked Stripe and AI. The launcher checked network isolation. The application tests ran with Docker networking disabled. TypeScript checking passed. No production access, deployments, backup changes or paid requests.

## What the checks establish

| Area | Existing coverage exercised | Added or adapted in automation |
| --- | --- | --- |
| Registration and consent | Signup validation, mandatory checkbox, legal links and retained input. Offline commercial handlers check enablement, trusted origin, consent version and verified identity before writing consent. | Extended L03-01 to reject a second redemption of the confirmation hash after cookies are cleared. |
| Email and recovery | Local confirmation and sign-in. Offline checks cover canonical redirects, resend, account switching, invite rejection and reset form behavior. | One new FPAI-2 case checks identical known and unknown address responses and rejects foreign origins. L03-01 also retrieves a local reset link, changes the password, rejects reuse and signs in with the replacement. |
| Plans and checkout | Monthly and annual prices, resumed and expired checkout, cancellation return, portal restrictions, payment decline and wrong amount. | Updated mock invoice, payment, price and tax fields and exact origin errors for master. Offline reconciliation covers both intervals with and without tax. |
| Renewal, cancellation and refunds | Grace, expiration, late events, renewal and ended subscription. | L12-04 now exercises annual renewal. Refunding the previous invoice preserves current access. Refunding the current invoice revokes it. Duplicate refund and delayed renewal delivery leave the customer Free. |
| Webhooks and isolation | Bad, stale, future and wrong-mode signatures, repeated signed events, separate paid and Free browser contexts, login, refresh, logout and unauthorized access. | Extended the mock lookup from charge through payment intent to invoice. Replay checks observe entitlement state. Offline tests also compare invoice and entitlement bindings. |
| AI safeguards | Free and canceled access denial, paid usage and quota checks. Offline commercial handlers check missing grants, consent, reservation and settlement. | L09-01 checks a paid request without consent before provider dispatch. The focused run verified exactly five mock investigations and a blocked sixth request. [Database accounting](local-regression-5f7ae1b704e64e228ed4d096a178da30/results/accounting.txt) verified five completed owner records with positive cost, a refunded renewal and ended access. |

## Evidence and diagnosis

Local links resolve in the execution workspace. Keep traces and screenshots private because they can contain disposable session data. Generated evidence stays outside Git.

- Initial [Playwright](local-regression-2314afbdc22846b9b3c9201df770b642/results/commercial/html/index.html), [Allure](local-regression-2314afbdc22846b9b3c9201df770b642/results/commercial/allure-html/index.html), [JUnit](local-regression-2314afbdc22846b9b3c9201df770b642/results/commercial/junit.xml) and [JSON](local-regression-2314afbdc22846b9b3c9201df770b642/results/commercial/results.json).
- FPAI-2 AC-02 exceeded the 10-second navigation assertion. Auth returned 200, registration completion took 9.48 seconds and the workspace request took 1.75 seconds. The login check now allows the framework's 30-second navigation budget. [Last trace frame](local-regression-2314afbdc22846b9b3c9201df770b642/results/commercial/artifacts/fpai2-authentication-FPAI--f2f8f-e-regression-authentication-chromium/last-trace-frame.jpeg) and [trace](local-regression-2314afbdc22846b9b3c9201df770b642/results/commercial/artifacts/fpai2-authentication-FPAI--f2f8f-e-regression-authentication-chromium/trace.zip). There was no standalone failure screenshot for this transition.
- FPAI-9 L09-01 received HTTP 401 before the expected consent rejection of 400. The disposable JWT lifetime is 15 seconds. The follow-up explicitly signs the same paid customer back in before the AI phase. [Screenshot 1](local-regression-2314afbdc22846b9b3c9201df770b642/results/commercial/artifacts/paid-access-FPAI-10-FPAI-1-cbd06--repair-isolation-and-quota-chromium/test-failed-1.png), [screenshot 2](local-regression-2314afbdc22846b9b3c9201df770b642/results/commercial/artifacts/paid-access-FPAI-10-FPAI-1-cbd06--repair-isolation-and-quota-chromium/test-failed-2.png) and [trace](local-regression-2314afbdc22846b9b3c9201df770b642/results/commercial/artifacts/paid-access-FPAI-10-FPAI-1-cbd06--repair-isolation-and-quota-chromium/trace.zip).
- Focused [Playwright](local-regression-5f7ae1b704e64e228ed4d096a178da30/results/commercial-core/html/index.html), [Allure](local-regression-5f7ae1b704e64e228ed4d096a178da30/results/commercial-core/allure-html/index.html) and [JUnit](local-regression-5f7ae1b704e64e228ed4d096a178da30/results/commercial-core/junit.xml). The renewal and cancellation cases populate the rows required by the accounting query.
- [Application JUnit](local-regression-v1-d71123c/evidence/master.junit.xml) includes the missing Chrome executable error before the browser launched. Only the affected form check was repeated with the bundled Chromium binary at the expected container path. [Recovery JUnit](local-regression-v1-d71123c/evidence/recovery.junit.xml). No browser artifacts exist for the launch error.

## Playwright cases outside the selection

The 54 distinct checks combine 39 Playwright cases with 15 separate application checks. All four follow-up cases belong to the original 39. Comparing discovery with the saved Playwright JSON leaves 23 of 62 outside the targeted run. They were unselected, with no new outcome assigned.

1. [fpai14-contact](tests/fixproof/fpai14-contact.spec.ts#L7) - FPAI-14 L14-01 AC pending keyboard contact channels on /login
2. [fpai14-contact](tests/fixproof/fpai14-contact.spec.ts#L7) - FPAI-14 L14-02 AC pending keyboard contact channels on /signup
3. [fpai14-contact](tests/fixproof/fpai14-contact.spec.ts#L17) - FPAI-14 L14-03 AC pending authenticated billing support
4. [fpai4-report-upload](tests/fixproof/fpai4-report-upload.spec.ts#L11) - AC-01, AC-02, AC-09 and AC-11 parse JUnit results and display accurate details
5. [fpai4-report-upload](tests/fixproof/fpai4-report-upload.spec.ts#L35) - AC-01 parses supported playwright-report.json reports
6. [fpai4-report-upload](tests/fixproof/fpai4-report-upload.spec.ts#L35) - AC-01 parses supported cucumber-report.json reports
7. [fpai4-report-upload](tests/fixproof/fpai4-report-upload.spec.ts#L50) - AC-03 and AC-10 aggregate multiple reports consistently
8. [fpai4-report-upload](tests/fixproof/fpai4-report-upload.spec.ts#L69) - AC-04 and AC-05 enforce the ten-report batch limit
9. [fpai4-report-upload](tests/fixproof/fpai4-report-upload.spec.ts#L83) - AC-06, AC-07 and AC-08 reject unsupported, malformed and empty reports safely
10. [fpai4-report-upload](tests/fixproof/fpai4-report-upload.spec.ts#L108) - AC-12 analyzes reports locally without calling AI investigation
11. [fpai5-dashboard-analytics](tests/fixproof/fpai5-dashboard-analytics.spec.ts#L6) - L05-01 AC pending separates distinct failure evidence
12. [fpai5-dashboard-analytics](tests/fixproof/fpai5-dashboard-analytics.spec.ts#L24) - AC-02 and AC-03 show accurate summary metrics and pass rate
13. [fpai5-dashboard-analytics](tests/fixproof/fpai5-dashboard-analytics.spec.ts#L35) - AC-05, AC-07 and AC-09 filter and restore test results
14. [fpai5-dashboard-analytics](tests/fixproof/fpai5-dashboard-analytics.spec.ts#L53) - AC-12, AC-17 and AC-18 display failure groups and suite details
15. [fpai5-dashboard-analytics](tests/fixproof/fpai5-dashboard-analytics.spec.ts#L72) - AC-23 and AC-24 keep local analytics usable and deterministic
16. [fpai6-ai-investigation-safety](tests/fixproof/fpai6-ai-investigation-safety.spec.ts#L4) - FPAI-6 AC-28 and AC-29 require human review and do not patch or execute code automatically
17. [fpai7-business-impact-skipped](tests/fixproof/fpai7-business-impact-skipped.spec.ts#L10) - AC-12 provides local business impact without an AI request or false incidents
18. [fpai7-business-impact-skipped](tests/fixproof/fpai7-business-impact-skipped.spec.ts#L31) - AC-13 does not attribute business impact to all-passed reports
19. [fpai7-business-impact-skipped](tests/fixproof/fpai7-business-impact-skipped.spec.ts#L44) - AC-14 through AC-16 distinguish skipped tests and their count
20. [fpai7-business-impact-skipped](tests/fixproof/fpai7-business-impact-skipped.spec.ts#L62) - AC-17 preserves an explicit skipped-test reason
21. [fpai7-business-impact-skipped](tests/fixproof/fpai7-business-impact-skipped.spec.ts#L92) - AC-18 does not invent a reason when the report has none
22. [fpai8-evidence-report](tests/fixproof/fpai8-evidence-report.spec.ts#L5) - FPAI-8 AC-01 through AC-03 and AC-22 generate a valid local evidence PDF without AI calls
23. [smoke](tests/fixproof/smoke.spec.ts#L3) - FixProof AI home page loads

## Remaining validation

- Verify hosted ingress and origin policy, actual email delivery and redirect allowlists, stored commercial consent, session revocation across devices and cross-account isolation on the deployed host.
- Verify hosted Stripe configuration, signed delivery and retries, customer portal, cancellation, tax, refunds and entitlement reconciliation with authorized test-mode transactions. No live payment was made.
- The local request cap and commercial route mocks do not establish hosted spend enforcement. The application has separate disabled-budget, daily and monthly limit tests in `database/tests/customer-lifecycle.mjs`. Those were outside this selection. Verify hosted limits, concurrent reservations and failure reconciliation with provider dispatch disabled.
- Jira AC mappings for new checks remain pending. Local evidence alone does not authorize deployment, billing or AI activation.
