# Isolated Chromium regression

Run from the automation checkout on a machine with Docker Desktop in Linux
container mode, the cached Supabase CLI, and both repositories available.
The application checkout needs the test-only Docker driver hook in
`database/tests/customer-lifecycle.mjs` and cached Next.js development font
stylesheets and assets for Geist and Geist Mono.

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\local-regression\run.ps1 -ApplicationRepository 'C:\Users\nitus\TestGen Evidence AI\testgen-evidence-ai'
```

Use `-PrepareOnly` to build the Linux runner from the two lockfiles without
starting any application or database services. Preparation may use the public
package registry. The regression container has no published ports, shares an
internal Docker network with disposable PostgreSQL, GoTrue and Mailpit.
Next.js listens on loopback port 3000 and the Auth gateway listens on
loopback port 55421. The gateway accepts browser preflights from the
application origin. The existing Windows listener can continue running
independently.

The launcher verifies the network, serves the cached fonts, checks local Auth,
starts the actual Next.js UI, creates two confirmed synthetic accounts, and
probes the provider mock and its counter. It supplies the isolation flag to
Playwright only after those checks. The default focused mode executes FPAI-9
AC-01 first, then runs the login case and, if it passes, refresh and logout.
Use a separate launcher invocation for a fresh stack. After reproducible
passes, use `-Mode Targeted` to run FPAI-9 followed by the 11 historical
Chromium failures. Each stage verifies its discovery count and uses one
worker and zero retries.

Use `-Mode Billing` for the 18 FPAI-10 through FPAI-14 cases in five files.
Use `-Mode WorkspaceCheck` to verify those cases together with FPAI-4
through FPAI-8 and smoke (38 tests). Billing, WorkspaceCheck, Gaps and Full
load the application's unchanged billing-sandbox.sql fixture
over the disposable database's Unix socket after isolation checks. Next.js
uses an offline Stripe fetch mock and a per-run webhook secret. No hosted
checkout page is opened. Enabling the sandbox requires authentication on the home
route. Only billing and support tests use the sandbox server on loopback
port 3001. The public workspace stays on port 3000. Both processes use
the same isolated Auth gateway and disposable database.
Use `-SupabaseCliPath` to select a cached CLI
executable when offline npx cannot resolve the installed package.

Use `-Mode Gaps` for 13 registration, reporting, contact and subscription
checks. Gaps, Commercial and Full provision two additional disposable accounts for
renewal and cancellation. The signup case uses a fifth account. The paid
AI scenario uses the secondary customer, the same browser cookies on port
3000, and exactly five calls to the local mock. After Playwright succeeds,
the driver verifies usage ownership, renewal and cancellation via read-only
queries on the isolated database and records the result in `results/accounting.txt`.

Use `-Mode Commercial` for 39 cases across nine files covering authentication,
signup, password recovery, paid access, billing and AI usage. Results go to
`results/commercial`. Mailpit receives disposable reset links. The renewal
fixture models an annual subscription and checks refunds against both
the original and renewed invoices. Stripe and AI remain mocked.
Use `-Mode CommercialCore` for just login and the three paid lifecycle
cases required by the database accounting check.

Use `-Mode Full` for the complete Chromium regression. The launcher verifies
62 discovered cases in 16 spec files, runs the suite without a test filter,
and writes the initial result under `results/full`.

Use `-Mode Coverage` for the six enhanced checks across five files. This
batch exercises password mismatch handling, both JSON parsers, dashboard
filtering, skipped evidence and PDF structure. It verifies that the provider
counter contains only the startup probe. Reports go to `results/coverage`.

## Verified single-run Chromium baseline

On December 8, 2026 (America/New_York), the full isolated Docker run
`local-regression-4afa27f27bb14515bcbccf156c103eaa` passed all 38 Chromium
cases across nine user stories in one execution with one worker.

| Passed | Failed | Skipped | Flaky | Playwright duration |
| ---: | ---: | ---: | ---: | ---: |
| 38 | 0 | 0 | 0 | 2 min 0.556 sec |

The duration comes from Playwright `results.json` and covers the test run.
Isolated lifecycle validation succeeded, including local Next.js and Auth
readiness, the provider mock check, and confirmation of two synthetic customer
accounts. The provider counter recorded one startup probe and zero AI provider
mock calls during regression.

The launcher generated Allure HTML (`results/full/allure-html/index.html`),
Playwright HTML (`results/full/html/index.html`), and JUnit XML
(`results/full/junit.xml`). The JUnit report records 38 tests with zero
failures, errors, or skips.

## Earlier consolidated Chromium results

The December 8, 2026 local checkpoint covers 38 test cases across nine user
stories. These results combine two executions.

| Execution | Passed | Failed | Skipped | Flaky |
| --- | ---: | ---: | ---: | ---: |
| Full sequential Chromium regression (`--workers=1`) | 36 | 0 | 2 | 0 |
| Verified isolated Docker run of the two security cases | 2 | 0 | 0 | 0 |

All 38 distinct cases have passing evidence across the two runs. There are
zero outstanding failures or skips. This checkpoint is a consolidation of
the sequential full run and the targeted follow-up.

FPAI-2 AC-09 and FPAI-9 AC-01 intentionally skip unless Playwright has a
verified local isolation environment and a deterministic provider mock. Both
passed in the isolated runner. Each unauthenticated `POST /api/investigate`
returned HTTP 401 and added zero AI provider calls.

Repeated parallel runs showed intermittent signup test instability. The
single-worker full run completed with zero failures, including the signup
cases. Use `--workers=1` for the sequential baseline. The parallel instability
was observed without establishing its underlying cause.

## Run only the two security cases

Use `-Mode Security` to execute FPAI-2 AC-09 and FPAI-9 AC-01 with one Chromium
worker and zero retries. The launcher verifies outbound isolation and the
provider mock before setting the isolation flag for Playwright. With a
prepared image matching both lockfiles, run from the automation checkout:

```powershell
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\scripts\local-regression\run.ps1 `
  -ApplicationRepository '<path-to-local-application-checkout>' `
  -Mode Security -UsePreparedImage
```

The runner uses disposable local services on the internal Docker network.
The managed database freezes and production security controls remain in place.
Find the targeted Playwright JSON, JUnit XML, Playwright HTML, and available
Allure reports under the run's `results/security` directory.

The command shuts down its disposable stack after success or failure.
Reports are written below the printed `local-regression-*` directory, in
named stage directories under `results`. The Auth request log contains
methods, path names, status codes, and an origin classification. Treat the
run directories as local test evidence. They can contain synthetic session
data in traces.

## Jenkins

Point the Pipeline-from-SCM job at the automation feature branch. Label a
Windows agent with Linux Docker access as `windows`, or select its existing
label in the build parameters. The agent account must have Node.js, Java,
Git for Windows with OpenSSL, a cached Supabase CLI, and a complete offline
npm cache for the automation lockfile. Cache the three Supabase images used
by the lifecycle harness and prepare the Linux runner image under that
account using `run.ps1 -ApplicationRepository <checkout> -PrepareOnly`.
The prepared image records both lockfile hashes and the Jenkins run checks
them before it starts the disposable stack.

Set `APP_REVISION` to a full SHA in the private application repository that
contains the isolated lifecycle hook. Set `APP_SCM_CREDENTIALS_ID` to a
checkout credential in Jenkins. Set `FONT_CACHE_PATH` to an agent directory
containing the pinned revision's `.next/dev/static/chunks` and
`.next/dev/static/media` directories as `chunks` and `media`. Put the
application SHA in `app-revision.txt` at the cache root.

The job uses the isolated launcher in Full mode. It records both resolved
commits and publishes available reports even after test failure. Jenkins
requires the JUnit and HTML Publisher plugins. To send a build summary with
report links, configure SMTP in Jenkins and supply the ID of a Secret Text
credential containing an approved recipient. The optional email step uses
the Email Extension plugin.

The Jenkins post step can remove only the Docker resources for its recorded
run identity. The launcher checks that those names are unused before it
authorizes cleanup. Normal teardown still runs through the local validation
harness.
