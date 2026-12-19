# FPAI-2 Requirement Traceability Matrix

| Acceptance Criterion | Test Scenario | Playwright Test | Zephyr Case Manifest | Zephyr Key |
|---|---|---|---|---|
| AC-01 | Login page controls | AC-01 validates login page elements | AC-01.json | FPAI-T1 |
| AC-02 | Valid login | AC-02 validates successful login with valid credentials | AC-02.json | FPAI-T2 |
| AC-03 | Invalid password | AC-03 validates login with an incorrect password | AC-03.json | FPAI-T3 |
| AC-04 | Unregistered email | AC-04 validates login with an unregistered email | AC-04.json | FPAI-T4 |
| AC-05 | Required fields | AC-05 validates required email and password fields | AC-05.json | FPAI-T5 |
| AC-06 | Session refresh | AC-06 validates session persistence after browser refresh | AC-06.json | FPAI-T6 |
| AC-07 | Logout | AC-07 validates successful logout | AC-07.json | FPAI-T7 |
| AC-08 | Unauthenticated `/dashboard` returns HTTP 404 without a redirect | AC-08 validates unauthorized dashboard access | AC-08.json | FPAI-T8 |
| AC-09 | Unauthorized API | AC-09 validates unauthorized investigation API access | AC-09.json | FPAI-T9 |

The product owner supplied the approved AC-08 wording directly. This check
covers the response and navigation for `/dashboard` only.
