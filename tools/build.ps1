param([switch]$Smoke)
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path $PSScriptRoot)
$root=(Get-Location).Path
$sdkVersion='1.0.4129.50'
$sha='D3934F482D484B89FB4825DF720C710664E1143A1E90F7B3A60794EF33F473D2'
New-Item -ItemType Directory -Force -Path .build,dist | Out-Null
$archive=".build/WebView2-$sdkVersion.zip"
if (!(Test-Path $archive)) {
    $url="https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/$sdkVersion/microsoft.web.webview2.$sdkVersion.nupkg"
    Invoke-WebRequest -UseBasicParsing -Uri $url -OutFile "$archive.part"
    Move-Item -LiteralPath "$archive.part" -Destination $archive -Force
}
if ((Get-FileHash $archive -Algorithm SHA256).Hash -ne $sha) { throw "Invalid SDK hash: $archive" }
Expand-Archive -LiteralPath $archive -DestinationPath .build/sdk -Force
$lib='.build/sdk/lib/net462'
$compiler="$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
& "$PSScriptRoot/icon.ps1" -Path "$root/.build/app.ico"
$target='dist/PetitPixel.exe'
if ($Smoke) {
    $testPath=".build/smoke-"+[guid]::NewGuid().ToString("N")
    New-Item -ItemType Directory -Path $testPath | Out-Null
    $target="$testPath/Check.exe"
}
$flags=@('/nologo','/codepage:65001','/target:winexe','/platform:x64','/optimize+',
    "/out:$target",'/win32icon:.build/app.ico','/win32manifest:desktop/app.manifest',
    '/r:System.Windows.Forms.dll','/r:System.Drawing.dll','/r:System.Core.dll',
    '/resource:.build/sdk/runtimes/win-x64/native/WebView2Loader.dll,WebView2Loader.dll')
foreach($name in 'Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.WinForms.dll') {
    $flags+="/r:$lib/$name"
    $flags+="/resource:$lib/$name,$name"
}
$files=@('index.html','style.css')
$files+=[regex]::Matches((Get-Content src/index.html -Raw -Encoding UTF8),'<script src="([a-z-]+\.js)">') | ForEach-Object { $_.Groups[1].Value }
foreach ($name in $files) { $flags+="/resource:src/$name,app.$name" }
if ($Smoke) { $flags+=@('/define:SMOKE','tests\Smoke.cs') }
& $compiler @flags desktop\Program.cs desktop\Studio.cs
if ($LASTEXITCODE) { throw 'C# compilation failed' }
Write-Host "Built $target"
if ($Smoke) {
    $p=Start-Process -FilePath "$root/$target" -PassThru -WindowStyle Hidden
    if (!$p.WaitForExit(95000)) { $p.Kill(); throw "Smoke test timeout: $testPath" }
    if (Test-Path "$testPath/error.txt") { throw (Get-Content "$testPath/error.txt" -Raw -Encoding UTF8) }
    if ($p.ExitCode -ne 0 -or !(Test-Path "$testPath/ok.txt")) { throw "Smoke failed: $testPath" }
    Copy-Item -LiteralPath "$testPath/preview.png" -Destination .build/preview.png -Force
    Get-Content "$testPath/ok.txt" -Encoding UTF8
}
