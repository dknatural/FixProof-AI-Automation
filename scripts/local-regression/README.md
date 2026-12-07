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
