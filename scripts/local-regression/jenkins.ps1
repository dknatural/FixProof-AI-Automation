$ErrorActionPreference = 'Stop'
if ($env:REGRESSION_RUN_ID -cnotmatch '^[a-f0-9]{32}$' -or $env:APP_DIRECTORY -cne "jenkins-regression-$env:REGRESSION_RUN_ID") {
    throw 'The Jenkins run identity is missing or invalid.'
}
$application = (Resolve-Path -LiteralPath $env:APP_DIRECTORY).ProviderPath
$full = Join-Path $PWD "local-regression-$env:REGRESSION_RUN_ID/results/full"
$revision = (git -C $application rev-parse HEAD).Trim()
if ($LASTEXITCODE -ne 0 -or $revision -cnotmatch '^[a-f0-9]{40}$') { throw 'Cannot verify the application revision.' }
if (!(Select-String -Quiet -SimpleMatch -LiteralPath (Join-Path $application 'database/tests/customer-lifecycle.mjs') -Pattern 'FIXPROOF_REGRESSION_DRIVER')) {
    throw 'The application commit does not contain the test-only isolated lifecycle hook.'
}
$migrations = @(Get-ChildItem -LiteralPath (Join-Path $application 'supabase/migrations') -Filter '*.sql' -File |
    Sort-Object Name | ForEach-Object { ($_.BaseName -split '_', 2)[0] })
if (($migrations -join ',') -cne '202611270001,202611270002,202611280003,202611280004,202611280005,202611280006') {
    throw 'The pinned application checkout does not contain the six approved migrations.'
}

$engine = docker info --format '{{.OSType}}'
if ($LASTEXITCODE -ne 0 -or $engine -cne 'linux') { throw 'The Jenkins agent needs access to Docker in Linux container mode.' }
foreach ($image in @(
    'fixproof-local-regression:playwright-1.65.1',
    'public.ecr.aws/supabase/postgres:17.12.0.006',
    'public.ecr.aws/supabase/gotrue:v2.199.0',
    'public.ecr.aws/supabase/mailpit:v1.31.3'
)) {
    docker image inspect --format '{{.Id}}' $image | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "Required cached Docker image missing: $image" }
}
$env:npm_config_offline = 'true'
node --version
if ($LASTEXITCODE -ne 0) { throw 'Node.js is unavailable.' }
java -version
if ($LASTEXITCODE -ne 0) { throw 'Java is required for the Allure dashboard.' }
npx.cmd --no-install supabase --version
if ($LASTEXITCODE -ne 0) { throw 'The Jenkins agent needs its cached Supabase CLI.' }
npm.cmd ci --offline --no-audit --no-fund
if ($LASTEXITCODE -ne 0) { throw 'The Jenkins agent npm cache is incomplete for the automation lockfile.' }
npm.cmd run typecheck
if ($LASTEXITCODE -ne 0) { throw 'TypeScript validation failed.' }

$cache = (Resolve-Path -LiteralPath $env:FIXPROOF_FONT_CACHE).ProviderPath
$marker = (Get-Content -LiteralPath (Join-Path $cache 'app-revision.txt') -Raw).Trim()
if ($marker -cne $revision) { throw 'The offline font cache revision does not match the application checkout.' }
$chunks = Join-Path $cache 'chunks'
$media = Join-Path $cache 'media'
$stylesheets = @(Get-ChildItem -LiteralPath $chunks -Filter '*_google_geist_*.single.css' -File)
if (!($stylesheets | Where-Object Name -Match '_google_geist_mono_') -or
    !($stylesheets | Where-Object Name -NotMatch '_google_geist_mono_')) {
    throw 'A required cached font stylesheet is missing.'
}
$fontFiles = @(Get-ChildItem -LiteralPath $media -Filter '*.woff2' -File)
if (!$fontFiles.Count) { throw 'The offline font files are missing.' }
$fonts = Join-Path $application '.next/dev/static'
New-Item -ItemType Directory -Path (Join-Path $fonts 'chunks'), (Join-Path $fonts 'media') -Force | Out-Null
Copy-Item -LiteralPath $stylesheets.FullName -Destination (Join-Path $fonts 'chunks')
Copy-Item -LiteralPath $fontFiles.FullName -Destination (Join-Path $fonts 'media')

try {
    & (Join-Path $PSScriptRoot 'run.ps1') -ApplicationRepository $application -Mode Full -RunId $env:REGRESSION_RUN_ID -UsePreparedImage
} finally {
    $json = Join-Path $full 'results.json'
    if (Test-Path -LiteralPath $json) {
        $stats = (Get-Content -LiteralPath $json -Raw | ConvertFrom-Json).stats
        $total = $stats.expected + $stats.unexpected + $stats.skipped + $stats.flaky
        $rate = if ($total) { 100.0 * $stats.expected / $total } else { 0 }
        $summary = 'Chromium {0}/{1} passed ({2:N2}%), {3} failed, {4} skipped, {5} flaky, {6:N2}s' -f
            $stats.expected, $total, $rate, $stats.unexpected, $stats.skipped, $stats.flaky, ($stats.duration / 1000)
        Set-Content -LiteralPath (Join-Path $full 'summary.txt') -Value $summary -Encoding ascii
    }
}
foreach ($report in @('results.json', 'junit.xml', 'html/index.html', 'allure-html/index.html')) {
    if (!(Test-Path -LiteralPath (Join-Path $full $report))) { throw "Required regression report missing: $report" }
}
