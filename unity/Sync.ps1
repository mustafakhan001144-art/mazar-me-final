#requires -Version 7.2
# Source-only synchronization. Never publishes a version or updates a deployment.
param([Parameter(Mandatory)][ValidateRange(1,2147483647)][int]$ProductionVersion,[switch]$PushEditor)
$ErrorActionPreference='Stop'
& "$PSScriptRoot/Test.ps1"
$project='1G2wqz-u_l5P68LJLjWCwGuksEnVrWxRwmn2y6yv_gRmj1seAAq10TKww'
$deployment='AKfycbx8Z5tKddlcYGvY95b7XoD3j9G54du4VM0lPM42mXcekxEXxw3hVEVzZgifRSGB7QL_gA'
$work=Join-Path $PWD "unity-private-$([guid]::NewGuid().ToString('N'))"
function Invoke-UnityClasp([string]$Folder,[string[]]$Command) {
    Push-Location -LiteralPath $Folder
    try {
        $result=& clasp @Command
        if($LASTEXITCODE){throw "CLASP failed during $($Command[0])"}
        return $result
    } finally {Pop-Location}
}
function New-UnityPull([string]$Name,[string[]]$Command=@('pull')){
    $path=Join-Path $work $Name
    New-Item -Path $path -ItemType Directory | Out-Null
    @{scriptId=$project;rootDir='.'} | ConvertTo-Json | Set-Content -LiteralPath "$path/.clasp.json"
    Invoke-UnityClasp $path $Command | Out-Null
}
function Assert-UnityDeployment {
    $list=Invoke-UnityClasp "$work/editor" @('deployments')
    if(!($list -match ([regex]::Escape($deployment)+'\s+@'+$ProductionVersion+'(\s|$)'))){throw 'Deployment version mismatch'}
}
function Assert-UnityInventory([string]$Name,[string]$Mode){
    & node "$PSScriptRoot/unity/inventory.mjs" "$work/$Name" $Mode "$work/editor"
    if($LASTEXITCODE){throw "Source inventory mismatch in $Name"}
}
New-UnityPull 'editor'
Assert-UnityDeployment
New-UnityPull 'production' @('pull','--versionNumber',"$ProductionVersion")
Write-Host "Private editor and production source backups in $work"
Assert-UnityInventory 'production' 'known'
Assert-UnityInventory 'editor' 'known'
if(!$PushEditor){Write-Host 'Read-only comparison passed';return}
New-Item -ItemType Directory -Path "$work/candidate" | Out-Null
Copy-Item -LiteralPath "$work/editor/.clasp.json" -Destination "$work/candidate"
Get-ChildItem -LiteralPath "$PSScriptRoot/recovery/apps-script-editor" -File | Copy-Item -Destination "$work/candidate"
Assert-UnityInventory 'candidate' 'candidate'
New-UnityPull 'latest'
Assert-UnityInventory 'latest' 'unchanged'
Assert-UnityDeployment
Invoke-UnityClasp "$work/candidate" @('push') | Out-Null
New-UnityPull 'readback'
Assert-UnityInventory 'readback' 'candidate'
Assert-UnityDeployment
Write-Host 'Editor verified. Deployment unchanged.'
