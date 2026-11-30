# FixProof AI automation framework guide

## Purpose and boundaries

This repository contains the Playwright TypeScript automation framework for
FixProof AI. The framework uses the verified local application URL
`http://localhost:3000`. New UI behavior must be based on a real Jira story and
inspection of the running application; generic API or database helpers do not
define the application's contracts.

No assumptions about unverified FixProof routes, selectors, database tables,
or workflows are encoded in the framework.

## Project layout

```text
.github/
|-- agents/                 # Master, Test Generator, and Healer instructions
`-- workflows/              # GitHub Actions
config/                     # Environment loading and defaults
scripts/                    # Jira/Zephyr sync and execution scripts
src/
|-- api/                    # Playwright API client
|-- db/                     # PostgreSQL utility
|-- fixtures/               # Shared Playwright fixtures
|-- models/                 # Shared request/response types
|-- pages/                  # Reusable page-object base
|-- reporters/              # Verified Zephyr result publisher
`-- utils/                  # Test data helpers
tests/
`-- fixproof/               # FixProof AI specs and smoke test
zephyr/
`-- <STORY-KEY>/             # Jira-linked case manifests
playwright.config.ts
Jenkinsfile
```

Generated test output is written to `test-results/`, `playwright-report/`,
`allure-results/`, and `allure-report/`; these paths are ignored by Git.

## Configuration and safety

- `playwright.config.ts` runs only tests under `tests/fixproof/`.
- `config/env.ts` loads `.env.<TEST_ENV>` and then `.env`. Shell/CI variables
  retain precedence.
- `.env.example` contains placeholders only. Keep real credentials in local
  ignored `.env` files or a CI secret store.
- Use only local or dedicated non-production application and database
  environments. Do not target production.
- Never expose a Supabase service-role key to browser tests. Use restricted
  credentials and least privilege.
- Mock AI responses for routine regression when supported. Enable real AI
  requests only for explicitly designated integration tests.

## Adding tests from a Jira story

1. Retrieve the issue and acceptance criteria through the configured Atlassian
   MCP connection.
2. Ask the user about unclear acceptance criteria; don't infer product behavior.
3. Inspect the running FixProof AI app before selecting locators, routes, or
   expected UI behavior.
4. Map criteria to positive/negative scenarios, test data, environment
   requirements, and cleanup.
5. Add a focused `.spec.ts` under `tests/fixproof/`. Use existing fixtures and
   helpers only where their behavior matches verified app contracts.
6. Prepare Zephyr manifests under `zephyr/<STORY-KEY>/`. Confirm the real
   Jira/Zephyr project key and Zephyr edition before creating records.
7. Type-check and run only the focused test against a confirmed safe
   environment. Report actual results; never infer a pass.

Example focused commands:

```powershell
npm run typecheck
npx playwright test tests/fixproof/<story>.spec.ts --project=chromium
```

## Existing reusable components

- `src/fixtures/base.test.ts` exposes the Playwright API client and database
  fixtures.
- `src/api/api.client.ts` wraps Playwright request operations.
- `src/db/db.util.ts` provides parameterized PostgreSQL queries and transactions.
- `src/pages/base.page.ts` provides small shared page helpers; add concrete
  page objects only after UI inspection.
- `src/reporters/zephyr.reporter.ts` publishes and verifies annotated test
  outcomes.
- `scripts/sync-zephyr-test-case.mjs` creates/reuses a Zephyr case from a
  manifest and verifies its Jira link and steps.
- `scripts/run-zephyr.mjs` creates an execution cycle and runs the specified
  tests. It requires explicit project key, story key, and test path.
- `.github/agents/` contains the Jira orchestration, test-generation, and
  failure-diagnosis instructions.

## Reports and CI

Playwright produces HTML, native JSON, and JUnit reports. Allure output is
available when generated from `allure-results/`. Screenshots and traces are
retained on failure. GitHub Actions and Jenkins install dependencies, validate
TypeScript, run Playwright, and archive reports. Keep CI secrets scoped to
non-production environments and do not enable paid AI requests by default.
