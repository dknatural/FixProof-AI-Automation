param(
    [Parameter(Mandatory)][string]$ApplicationRepository,
    [ValidateSet('Focused', 'Targeted', 'Full', 'Security', 'Coverage', 'Billing', 'WorkspaceCheck', 'Gaps', 'Commercial', 'CommercialCore')][string]$Mode = 'Focused',
    [string]$SupabaseCliPath,
    [ValidatePattern('^[a-f0-9]{32}$')][string]$RunId,
    [switch]$UsePreparedImage,
    [switch]$PrepareOnly
)

$ErrorActionPreference = 'Stop'
$automation = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '../..')).ProviderPath
$application = (Resolve-Path -LiteralPath $ApplicationRepository).ProviderPath
$runName = if ($RunId) { $RunId } else { [guid]::NewGuid().ToString('N') }
$run = Join-Path $automation ("local-regression-" + $runName)
$launcher = Join-Path $application 'database/validate-local.ps1'
if (!$PrepareOnly -and !(Select-String -Quiet -SimpleMatch -LiteralPath (Join-Path $application 'database/tests/customer-lifecycle.mjs') -Pattern 'FIXPROOF_REGRESSION_DRIVER')) {
    throw 'The pinned application revision does not support the isolated Docker driver.'
}
$appLock = (Get-FileHash -LiteralPath (Join-Path $application 'package-lock.json')).Hash.ToLowerInvariant()
$automationLock = (Get-FileHash -LiteralPath (Join-Path $automation 'package-lock.json')).Hash.ToLowerInvariant()
$image = 'fixproof-local-regression:playwright-1.65.1'
if ($UsePreparedImage) {
    $labels = docker image inspect --format '{{json .Config.Labels}}' $image
    if ($LASTEXITCODE -ne 0) { throw 'The prepared Linux runner image is missing.' }
    $labels = $labels | ConvertFrom-Json
    if ($labels.'fixproof.app-lock' -cne $appLock -or $labels.'fixproof.automation-lock' -cne $automationLock) {
        throw 'The prepared runner image does not match both checkout lockfiles. Run PrepareOnly on the Jenkins agent.'
    }
    $null = New-Item -ItemType Directory -Path $run
} else {
    $context = Join-Path $run 'build'
    $null = New-Item -ItemType Directory -Path (Join-Path $context 'app'), (Join-Path $context 'automation')
    Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'Dockerfile') -Destination $context
    foreach ($name in @('package.json','package-lock.json')) {
        Copy-Item -LiteralPath (Join-Path $application $name) -Destination (Join-Path $context "app/$name")
        Copy-Item -LiteralPath (Join-Path $automation $name) -Destination (Join-Path $context "automation/$name")
    }

    docker build --pull=false --label "fixproof.app-lock=$appLock" --label "fixproof.automation-lock=$automationLock" -t $image $context
    if ($LASTEXITCODE -ne 0) { throw 'Linux dependency image build failed.' }
}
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
    if ($RunId) {
        $project = 'fixproof-recovery-' + $RunId.Substring(0,12)
        & (Join-Path $PSScriptRoot 'cleanup.ps1') -Project $project -VerifyUnused
        $contents = [IO.File]::ReadAllText($launcher)
        $assignment = '$project = ''fixproof-recovery-'' + [guid]::NewGuid().ToString(''N'').Substring(0, 12)'
        if ([regex]::Matches($contents, [regex]::Escape($assignment)).Count -ne 1) {
            throw 'The pinned validation harness project assignment changed. Review the compatibility check.'
        }
        $wrapperPath = Join-Path $application "database/validate-jenkins-$RunId.ps1"
        if (Test-Path -LiteralPath $wrapperPath) { throw 'Run-owned wrapper already exists.' }
        $temporary = $wrapperPath
        New-Item -ItemType File -Path (Join-Path $run 'cleanup-authorized') -ErrorAction Stop | Out-Null
        [IO.File]::WriteAllText($temporary, $contents.Replace($assignment, ('$project = ''' + $project + '''')))
        $launcher = $temporary
    }
    $cliOptions = @{}
    if ($SupabaseCliPath) { $cliOptions.SupabaseCliPath = $SupabaseCliPath }
    & $launcher -Baseline Absent -Suite Replay,Lifecycle @cliOptions
} finally {
    if ($temporary -and (Test-Path -LiteralPath $temporary)) { Remove-Item -LiteralPath $temporary }
    $allure = Join-Path $automation 'node_modules/.bin/allure.cmd'
    if ((Test-Path -LiteralPath $allure) -and (Get-Command java -ErrorAction SilentlyContinue)) {
        $env:ALLURE_NO_ANALYTICS = '1'
        foreach ($stage in @('security', 'login', 'refresh', 'logout', 'targeted', 'coverage', 'billing', 'workspace', 'gaps', 'commercial', 'commercial-core', 'full')) {
            $results = Join-Path $run "results/$stage/allure-results"
            if (Test-Path -LiteralPath $results) {
                & $allure generate $results -o (Join-Path $run "results/$stage/allure-html")
                if ($LASTEXITCODE -ne 0) { Write-Warning "Allure HTML generation failed for $stage." }
            }
        }
    }
}
