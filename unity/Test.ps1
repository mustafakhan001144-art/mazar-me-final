#requires -Version 7.2
param([string]$Installed, [switch]$IntegrityOnly)
$ErrorActionPreference='Stop'
$manifest=Get-Content -LiteralPath "$PSScriptRoot/manifest.json" -Raw | ConvertFrom-Json -AsHashtable
foreach($name in $manifest.sha256.Keys){
    if($name -notmatch '^[A-Za-z0-9_.-]+(/[A-Za-z0-9_.-]+)*$' -or $name.Contains('..')){throw 'Unsafe manifest path'}
    $file=Get-Item -LiteralPath "$PSScriptRoot/$name" -Force
    if($file.LinkType -or (Get-FileHash -LiteralPath $file.FullName).Hash -ne $manifest.sha256[$name]){throw "Checksum mismatch $name"}
}
$source=$manifest.sourceDirectory
$paths=@($manifest.sha256.Keys | Where-Object {$_.StartsWith($source)})
if($paths.Count -lt 1 -or !$manifest.sha256.Contains($source+'appsscript.json')){throw 'Missing project'}
foreach($folder in @("$PSScriptRoot/$source",$Installed)){
    if(!$folder){continue}
    $items=@(Get-ChildItem -LiteralPath $folder -Force)
    if($items.Count -ne $paths.Count){throw 'Unexpected source file count'}
    foreach($item in $items){
        if($item.PSIsContainer -or $item.LinkType -or $manifest.sha256[$source+$item.Name] -ne (Get-FileHash -LiteralPath $item.FullName).Hash){throw "Unexpected file $item"}
    }
}
if($IntegrityOnly){return}
if([int](& node -p 'process.versions.node.split(".")[0]') -lt 22){throw 'Node 22+ required'}
& node --test "$PSScriptRoot/unity/acceptance.test.mjs" "$PSScriptRoot/unity/inventory.test.mjs"
if($LASTEXITCODE){throw 'Runtime acceptance failed'}
$python=if(Get-Command python -ErrorAction SilentlyContinue){'python'}else{'python3'}
& $python "$PSScriptRoot/unity/browser.py"
if($LASTEXITCODE){throw 'Browser acceptance failed'}
Write-Host 'Local acceptance passed. Production remains blocked pending the live checks in ACCEPTANCE.md.'
