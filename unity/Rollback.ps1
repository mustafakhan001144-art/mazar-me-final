#requires -Version 7.2
param([Parameter(Mandatory)][string]$Backup)
$ErrorActionPreference='Stop'
$Backup=(Get-Item -LiteralPath $Backup).FullName
$r=Get-Content -LiteralPath "$Backup/restore.json" -Raw | ConvertFrom-Json -AsHashtable
$t=$r.target
if(!$Backup.StartsWith("$t.backup-") -or (Get-Item -LiteralPath $t).LinkType){throw 'Backup and source do not match'}
& "$PSScriptRoot/Test.ps1" -Installed $t -IntegrityOnly
if($r.existed){
    $prior=Get-Item -LiteralPath "$Backup/previous"
    $files=@(Get-ChildItem -LiteralPath $prior.FullName -Force)
    if($prior.LinkType -or $files.Count -ne $r.previous.Count){throw 'Backup inventory mismatch'}
    foreach($file in $files){
        if($file.LinkType -or $file.PSIsContainer -or $r.previous[$file.Name] -ne (Get-FileHash -LiteralPath $file.FullName).Hash){throw 'Backup checksum mismatch'}
    }
}
[IO.Directory]::Move($t,"$Backup/replaced")
try {if($r.existed){[IO.Directory]::Move("$Backup/previous",$t)}}
catch {[IO.Directory]::Move("$Backup/replaced",$t);throw}
Write-Host "Local source restored. Candidate retained in $Backup/replaced"
