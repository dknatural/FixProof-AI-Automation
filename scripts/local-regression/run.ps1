param(
    [Parameter(Mandatory)][string]$ApplicationRepository,
    [ValidateSet('Focused', 'Targeted', 'Full')][string]$Mode = 'Focused',
    [switch]$PrepareOnly
)

$ErrorActionPreference = 'Stop'
$automation = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '../..')).ProviderPath
$application = (Resolve-Path -LiteralPath $ApplicationRepository).ProviderPath
$run = Join-Path $automation ("local-regression-" + [guid]::NewGuid().ToString('N'))
$context = Join-Path $run 'build'
$null = New-Item -ItemType Directory -Path (Join-Path $context 'app'), (Join-Path $context 'automation')
Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'Dockerfile') -Destination $context
foreach ($name in @('package.json','package-lock.json')) {
    Copy-Item -LiteralPath (Join-Path $application $name) -Destination (Join-Path $context "app/$name")
    Copy-Item -LiteralPath (Join-Path $automation $name) -Destination (Join-Path $context "automation/$name")
}

docker build --pull=false -t fixproof-local-regression:playwright-1.65.1 $context
if ($LASTEXITCODE -ne 0) { throw 'Linux dependency image build failed.' }
if ($PrepareOnly) { return }

$env:FIXPROOF_REGRESSION_DRIVER = Join-Path $PSScriptRoot 'driver.mjs'
$env:FIXPROOF_REGRESSION_RUN = $run
$env:FIXPROOF_REGRESSION_AUTOMATION = $automation
$env:FIXPROOF_REGRESSION_MODE = $Mode
$env:npm_config_offline = 'true'
Get-ChildItem Env: | Where-Object Name -Match '^(SUPABASE_|PG[A-Z]|DATABASE_URL$|FIXPROOF_DATABASE_URL$|FIXPROOF_LOCAL_ISOLATION_VERIFIED$|ZEPHYR_)' |
    ForEach-Object { Remove-Item -LiteralPath ("Env:" + $_.Name) }
Write-Output "Local regression artifacts: $run"
try {
    & (Join-Path $application 'database/validate-local.ps1') -Baseline Absent -Suite Replay,Lifecycle
} finally {
    $allure = Join-Path $automation 'node_modules/.bin/allure.cmd'
    if ((Test-Path -LiteralPath $allure) -and (Get-Command java -ErrorAction SilentlyContinue)) {
        $env:ALLURE_NO_ANALYTICS = '1'
        foreach ($stage in @('security', 'login', 'refresh', 'logout', 'targeted', 'full')) {
            $results = Join-Path $run "results/$stage/allure-results"
            if (Test-Path -LiteralPath $results) {
                & $allure generate $results -o (Join-Path $run "results/$stage/allure-html")
                if ($LASTEXITCODE -ne 0) { Write-Warning "Allure HTML generation failed for $stage." }
            }
        }
    }
}
