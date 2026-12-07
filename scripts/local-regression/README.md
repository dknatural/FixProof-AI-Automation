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

Use `-Mode Full` for the complete Chromium regression. The launcher verifies
38 discovered cases in nine spec files, runs the suite without a test filter,
and writes the initial result under `results/full`.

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
