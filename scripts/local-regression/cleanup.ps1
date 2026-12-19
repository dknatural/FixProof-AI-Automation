param(
    [Parameter(Mandatory)][ValidatePattern('^fixproof-recovery-[a-f0-9]{12}$')][string]$Project,
    [switch]$VerifyUnused
)
$ErrorActionPreference = 'Stop'
$containers = @("supabase_db_$Project", "$Project-proxy", "$Project-auth", "$Project-mail", "$Project-auth-proxy", "$Project-regression")
$network = "fixproof-recovery-net-$Project"
$volume = "supabase_db_$Project"
$existingContainers = @(docker ps -a --format '{{.Names}}')
if ($LASTEXITCODE -ne 0) { throw 'Cannot inventory Docker containers.' }
$existingNetworks = @(docker network ls --format '{{.Name}}')
if ($LASTEXITCODE -ne 0) { throw 'Cannot inventory Docker networks.' }
$existingVolumes = @(docker volume ls -q)
if ($LASTEXITCODE -ne 0) { throw 'Cannot inventory Docker volumes.' }
$owned = @($containers | Where-Object { $_ -cin $existingContainers })
if ($VerifyUnused) {
    if ($owned.Count -or $network -cin $existingNetworks -or $volume -cin $existingVolumes) {
        throw 'A Docker resource already uses the proposed run identity.'
    }
    return
}
foreach ($name in $owned) {
    docker rm -f $name | Out-Null
    if ($LASTEXITCODE -ne 0) { throw 'Run-owned container cleanup failed.' }
}
if ($network -cin $existingNetworks) {
    docker network rm $network | Out-Null
    if ($LASTEXITCODE -ne 0) { throw 'Run-owned network cleanup failed.' }
}
if ($volume -cin $existingVolumes) {
    docker volume rm $volume | Out-Null
    if ($LASTEXITCODE -ne 0) { throw 'Run-owned database volume cleanup failed.' }
}
