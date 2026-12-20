#requires -Version 7.2
param([string]$Target=(Join-Path $PWD 'MAZAR-ASI'),[int]$CompareProductionVersion=0,[switch]$PushEditor)
$ErrorActionPreference='Stop'
& "$PSScriptRoot/Test.ps1" -IntegrityOnly
if($PushEditor){throw 'Use Sync.ps1 directly with the reviewed historical inventory checksum and live HEAD maintenance approval. Apply.ps1 only installs locally or generates a read-only comparison.'}
$m=Get-Content -Raw -LiteralPath "$PSScriptRoot/manifest.json" | ConvertFrom-Json -AsHashtable
$Target=$ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($Target).TrimEnd('/','\')
if(!$Target -or $Target.StartsWith($PSScriptRoot,[StringComparison]::OrdinalIgnoreCase)){throw 'Choose a separate source directory'}
$exists=Test-Path -LiteralPath $Target
$previous=@{}
if($exists){
    $dir=Get-Item -LiteralPath $Target -Force
    if(!$dir.PSIsContainer -or $dir.LinkType){throw 'Target must be a regular source directory'}
    foreach($file in Get-ChildItem -LiteralPath $Target -Force){
        if($file.LinkType -or $file.PSIsContainer){throw "Unsupported target entry $file"}
        $hash=(Get-FileHash -LiteralPath $file.FullName).Hash
        $normalized=[IO.File]::ReadAllText($file.FullName).Replace("`r`n","`n")
        $textHash=[Convert]::ToHexString([Security.Cryptography.SHA256]::HashData([Text.Encoding]::UTF8.GetBytes($normalized)))
        if($hash -ne $m.sha256[$m.sourceDirectory+$file.Name] -and $textHash -ne $m.baseline[$file.Name]){throw "Unreconciled source $file"}
        $previous[$file.Name]=$hash
    }
}
$backup="$Target.backup-$([guid]::NewGuid().ToString('N'))"
New-Item -ItemType Directory -Path $backup | Out-Null
@{target=$Target;existed=$exists;previous=$previous;version=$m.source}|ConvertTo-Json -Depth 5|Set-Content -LiteralPath "$backup/restore.json"
$stage="$backup/candidate"
Copy-Item -LiteralPath "$PSScriptRoot/$($m.sourceDirectory)" -Destination $stage -Recurse
& "$PSScriptRoot/Test.ps1" -Installed $stage
if($exists){[IO.Directory]::Move($Target,"$backup/previous")}
try {
    [IO.Directory]::Move($stage,$Target)
    & "$PSScriptRoot/Test.ps1" -Installed $Target -IntegrityOnly
} catch {
    if(Test-Path -LiteralPath $Target){[IO.Directory]::Move($Target,"$backup/failed")}
    if($exists){[IO.Directory]::Move("$backup/previous",$Target)}
    throw
}
Write-Host "Installed $Target"
Write-Host "Rollback with & '$PSScriptRoot/Rollback.ps1' -Backup '$backup'"
if($CompareProductionVersion -gt 0){
    & "$PSScriptRoot/Sync.ps1" -ProductionVersion $CompareProductionVersion
}
