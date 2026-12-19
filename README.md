# FixProof AI Playwright automation

This repository is the TypeScript and Playwright automation project for FixProof
AI. It reuses the existing fixtures, API/PostgreSQL utilities, reporting, and
Jira/Zephyr integrations.

## Official pre-production functional QA sign-off

**December 19, 2026 — PASS.** All 61 tests across 15 specifications passed
in one isolated Chromium run (100%) in 3 minutes 29.41 seconds. There were
zero failures, skips, retries, flaky results or incomplete tests. Playwright,
Allure and JUnit agree. All 13 identified Jira stories have linked automation.
Functional regression is **COMPLETE and accepted** for production readiness,
subject to the remaining mandatory deployment gates. Authoritative Jira
acceptance criteria mappings remain pending. Story coverage does not establish
complete acceptance criteria coverage.

The accepted [automation revision](https://github.com/dknatural/FixProof-AI-Automation/commit/432c87b37fba24924621ea3ddb237f83bf3d7ab5)
is `432c87b37fba24924621ea3ddb237f83bf3d7ab5`. The application checkout
was based on `f409351d1d541fd287932f96717992600e49fbba` with local changes.
No immutable application release candidate SHA was captured. See the
[application readiness record](https://github.com/dknatural/fixproof-ai/blob/feature/v8-production-readiness/database/commercial-release-preparation.md#pre-production-functional-qa-sign-off)
for source reconciliation and deployment traceability.

The run used mocked Stripe and AI services. Live billing and production AI
remain unverified. This acceptance grants no deployment, live payment, AI
activation or merge authority. For subsequent functional changes, run only
affected regression checks. After an independently authorized deployment,
require a minimal hosted smoke check of connectivity, authentication, private
ingress and critical application availability.

See the [verified results](FPAI-coverage.md) and [test mappings](FPAI-traceability.csv).
The [isolated launcher](scripts/local-regression/README.md) uses disposable
local services and mocked providers. Generated reports remain local.
The preserved evidence is under
`local-regression-b628979caeb2423bb64bdd1c0e337f93/results/full/`.

## Quick start

1. Use Node.js 22 or newer.
2. Start the FixProof AI application in a dedicated local or non-production
   environment. The verified local URL is `http://localhost:3000`.
3. Install dependencies with `npm ci` and install the needed browsers with
   `npx playwright install`.
4. Copy `.env.example` to `.env` and set only values for a safe test environment.
   Never commit credentials or tokens.
5. Run `npm run typecheck` and `npm test`.

New tests belong under `tests/fixproof/`. The smoke test checks the verified
FixProof AI home page; add feature-specific flows only after reviewing the
running application and acceptance criteria from the Jira story.

## Commands

- `npm test` — run FixProof AI tests in Chromium.
- `npx playwright test --project=firefox` — run in Firefox.
- `npx playwright test --project=webkit` — run in WebKit.
- `npm run test:headed` — run Chromium visibly with one worker.
- `npm run test:debug` — open Playwright Inspector.
- `npm run test:staging` — load `.env.staging` and run the suite.
- `npm run typecheck` — compile-check TypeScript without running tests.
- `npm run report` — open the Playwright HTML report.
- `npm run allure:generate` / `npm run allure:open` — generate/open Allure
  output from the latest results.
- `npm run zephyr:sync-case -- zephyr/<STORY-KEY>/<manifest>.json` — create or
  verify a Zephyr test case from a reviewed Jira story manifest.
- `npm run test:zephyr -- tests/fixproof/<story>.spec.ts --project=chromium` —
  run selected tests and publish actual results to a Zephyr cycle.

Playwright writes HTML, native JSON, and JUnit reports under `playwright-report/`
and `test-results/`. Allure results are written under `allure-results/`.
Screenshots and traces are retained on test failure. Generated output is
gitignored.

## Environment configuration

`config/env.ts` loads `.env.<TEST_ENV>` first, then `.env`; environment variables
already set by the shell or CI take precedence. Configure local and test
environments with their own URLs and credentials. Production is not a test
target. Use a dedicated non-production Supabase/PostgreSQL database, and never
use a service-role key in browser automation.

See [.env.example](./.env.example) for placeholder variable names. Never place
real secrets in that file, manifests, tests, or logs.

## Local investigation authorization checks

Set `FIXPROOF_LOCAL_ISOLATION_VERIFIED=true` for the test process only after
verifying the application's local Supabase configuration, outbound isolation,
and active deterministic provider mock. Supply
`FIXPROOF_TEST_PROVIDER_CALLS` as the absolute path to the same append-only
counter file used by that mock. The launcher must initialize the file before
these checks and keep it available for the run. Run the authorization checks
without concurrent provider-generating traffic against that counter.
The checks require the local profile and the application on
`http://localhost:3000` or `http://127.0.0.1:3000`. They verify the exact
HTTP 401 result and check that the counter is unchanged.

## Jira and Zephyr workflow

1. Retrieve the actual Jira story and acceptance criteria through the configured
   Atlassian MCP integration.
2. Ask the user to clarify ambiguous acceptance criteria; do not infer missing
   behavior.
3. Inspect the running FixProof AI app before writing UI selectors or routes.
4. Prepare Zephyr case manifests under `zephyr/<STORY-KEY>/` and use the issue
   ID returned by Jira.
5. Confirm the actual Jira/Zephyr project key and Zephyr edition before
   creating or publishing records. Set `JIRA_PROJECT_KEY` and
   `ZEPHYR_PROJECT_KEY` explicitly; neither is assumed by the framework.
6. Publish only test results that were actually executed and verified.

Configure `ZEPHYR_SCALE_API_TOKEN` and `ZEPHYR_SCALE_API_BASE_URL` as secrets.
The Zephyr runner additionally requires explicit `ZEPHYR_PROJECT_KEY` and
`ZEPHYR_STORY_KEY`, and a specific FixProof test path. It will not use a
hard-coded sample project/story.

The Atlassian MCP definitions in `.vscode/mcp.json` and `.mcp.json` are retained.
No Jira project or issue was created or modified as part of this cleanup.

## Framework structure

- `config/` — environment configuration.
- `src/api/`, `src/db/`, `src/fixtures/`, `src/models/`, `src/utils/` — reusable
  framework utilities.
- `src/pages/` — shared page-object base; add screen-specific page objects only
  from observed FixProof AI UI.
- `src/reporters/` and `scripts/` — Zephyr reporting and case/run integration.
- `tests/fixproof/` — FixProof AI Playwright specs.
- `zephyr/<STORY-KEY>/` — Jira-linked Zephyr case manifests.
- `.github/agents/` — Master, Test Generator, and Healer instructions.
- `.github/workflows/playwright.yml` and `Jenkinsfile` — CI pipelines.

API and database helpers are framework utilities, not documentation of the
FixProof AI service contract. Verify real endpoints, schemas, and safe test
data before using them in tests. Routine AI behavior should use mocks where
supported; real AI requests must be explicitly enabled for dedicated tests.
