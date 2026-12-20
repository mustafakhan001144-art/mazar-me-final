#requires -Version 7.2
# Read-only by default. Never publishes a version or updates a deployment.
param(
    [Parameter(Mandatory)][ValidateRange(1,2147483647)][int]$ProductionVersion,
    [ValidatePattern('^AKfy[A-Za-z0-9_-]+$')][string]$ProductionDeploymentId='AKfycbxU5J0uBmL2Z1HYtkPiwns4NjIBN9eSyqf_SoooPWQ-LyISB_cN2DM_MdcbQUhtdr7ReQ',
    [string]$ReviewedProductionInventory,
    [ValidatePattern('^[a-fA-F0-9]{64}$')][string]$ReviewedProductionSHA256,
    [string]$BackupRoot=(Join-Path $HOME '.unity-private'),
    [switch]$PushEditor,
    [switch]$HeadMaintenanceApproved
)
$ErrorActionPreference='Stop'
if($PushEditor -and (!$ReviewedProductionInventory -or !$ReviewedProductionSHA256 -or !$HeadMaintenanceApproved)){
    throw 'Editor sync requires the reviewed historical-inventory lock, its independent SHA256, and explicit approval of the live HEAD maintenance window. Do not use this as production acceptance.'
}
if([bool]$ReviewedProductionInventory -ne [bool]$ReviewedProductionSHA256){throw 'Provide both the reviewed inventory and its independently supplied checksum, or neither.'}
if($ReviewedProductionInventory){$ReviewedProductionInventory=(Resolve-Path -LiteralPath $ReviewedProductionInventory).Path}
& "$PSScriptRoot/Test.ps1" -IntegrityOnly
$project='1G2wqz-u_l5P68LJLjWCwGuksEnVrWxRwmn2y6yv_gRmj1seAAq10TKww'
$BackupRoot=$ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($BackupRoot)
if($BackupRoot.StartsWith($PSScriptRoot,[StringComparison]::OrdinalIgnoreCase)){throw 'Choose a private backup directory outside the package and repository.'}
$work=Join-Path $BackupRoot "unity-private-$([guid]::NewGuid().ToString('N'))"
New-Item -Path $work -ItemType Directory -Force | Out-Null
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
    $pattern='^\s*-\s*'+[regex]::Escape($ProductionDeploymentId)+'\s+@'+$ProductionVersion+'(\s|$)'
    if(@($list -match $pattern).Count -ne 1){throw 'Selected deployment is not at the expected live version. Do not guess the deployment ID.'}
}
function Assert-UnityInventory([string]$Name,[string]$Mode,[string]$Argument=''){
    if($Mode -eq 'reviewed'){
        & node "$PSScriptRoot/unity/inventory.mjs" "$work/$Name" $Mode $ReviewedProductionInventory $project $ProductionDeploymentId "$ProductionVersion" $ReviewedProductionSHA256
    } elseif($Mode -eq 'report'){
        & node "$PSScriptRoot/unity/inventory.mjs" "$work/$Name" $Mode | Set-Content -LiteralPath "$work/$Name-comparison.json"
    } else {
        & node "$PSScriptRoot/unity/inventory.mjs" "$work/$Name" $Mode $Argument
    }
    if($LASTEXITCODE){throw "Source inventory mismatch in $Name ($Mode). Backups retained at $work."}
}
New-UnityPull 'editor'
Assert-UnityDeployment
New-UnityPull 'production' @('pull','--versionNumber',"$ProductionVersion")
Write-Host "Private editor and deployed source backups: $work"
Assert-UnityInventory 'production' 'report'
Assert-UnityInventory 'editor' 'report'
Assert-UnityInventory 'editor' 'known'
Assert-UnityDeployment
if($ReviewedProductionInventory){Assert-UnityInventory 'production' 'reviewed'}
if(!$PushEditor){
    if(!$ReviewedProductionInventory){Write-Host 'READ-ONLY REPORT COMPLETE. Historical deployed source requires independent review before any editor push.' -ForegroundColor Yellow}
    else {Write-Host 'Read-only source comparison passed against the reviewed historical inventory. Live acceptance remains separate.' -ForegroundColor Green}
    Write-Host "Comparison reports: $work/production-comparison.json and $work/editor-comparison.json"
    return
}
# Changing HEAD may affect triggers, even without deploying a web-app version.
& "$PSScriptRoot/Test.ps1"
New-Item -ItemType Directory -Path "$work/candidate" | Out-Null
Copy-Item -LiteralPath "$work/editor/.clasp.json" -Destination "$work/candidate"
Get-ChildItem -LiteralPath "$PSScriptRoot/recovery/apps-script-editor" -File -Force | Copy-Item -Destination "$work/candidate"
Assert-UnityInventory 'candidate' 'candidate'
New-UnityPull 'latest'
Assert-UnityInventory 'latest' 'unchanged' "$work/editor"
Assert-UnityDeployment
Assert-UnityInventory 'production' 'reviewed'
Invoke-UnityClasp "$work/candidate" @('push') | Out-Null
New-UnityPull 'readback'
Assert-UnityInventory 'readback' 'candidate'
Assert-UnityDeployment
Write-Host 'Editor verified. Web-app deployment unchanged. Signed-in staging and mandatory live acceptance still required.'
