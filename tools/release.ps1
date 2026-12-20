$ErrorActionPreference='Stop'
Set-Location (Split-Path $PSScriptRoot)
$version=(Get-Content package.json -Raw -Encoding UTF8 | ConvertFrom-Json).version
if ((Get-Item dist/PetitPixel.exe).VersionInfo.FileVersion -ne "$version.0") { throw 'Version mismatch' }
$base="PetitPixel-v$version"
$stage=".build/release-"+[guid]::NewGuid().ToString("N")
$bin="$stage/windows"
$src="$stage/source"
New-Item -ItemType Directory -Path $bin,$src -Force | Out-Null
New-Item -ItemType Directory -Path "$bin/docs" -Force | Out-Null
Copy-Item -LiteralPath docs/preview.png -Destination "$bin/docs"
Copy-Item -LiteralPath dist/PetitPixel.exe,README.md,NOTICE.md,CHANGELOG.md -Destination $bin
Copy-Item -LiteralPath .build/sdk/LICENSE.txt -Destination "$bin/WebView2-LICENSE.txt"
Copy-Item -LiteralPath .build/sdk/NOTICE.txt -Destination "$bin/WebView2-NOTICE.txt"
$examples=@(
    'docs/examples/cottage-compare.png',
    'docs/examples/cottage-ground.png',
    'docs/examples/cottage-input.png',
    'docs/examples/cottage-preview.png',
    'docs/examples/cottage-prints.png',
    'docs/examples/cottage.csv',
    'docs/examples/cottage.ppix',
    'docs/examples/trail-ground.png',
    'docs/examples/trail-input.png',
    'docs/examples/trail-preview.png',
    'docs/examples/trail.csv',
    'docs/examples/trail.ppix',
    'docs/examples/windmill-ground.png',
    'docs/examples/windmill-input.png',
    'docs/examples/windmill-preview.png',
    'docs/examples/windmill-prints.png',
    'docs/examples/windmill.csv',
    'docs/examples/windmill.ppix',
    'docs/examples/winter-ground.png',
    'docs/examples/winter-preview.png',
    'docs/examples/winter.csv',
    'docs/examples/winter.ppix'
)
New-Item -ItemType Directory -Path "$bin/docs/examples" -Force | Out-Null
Copy-Item -LiteralPath $examples -Destination "$bin/docs/examples"
# Do not stage the working directory or arbitrary user files.
$files=@('.gitattributes','.gitignore','.github/workflows/windows.yml','package.json','README.md','NOTICE.md','CHANGELOG.md',
    'desktop/Program.cs','desktop/Studio.cs','desktop/app.manifest','docs/preview.png',
    'tools/build.ps1','tools/release.ps1','tools/icon.ps1','tools/build-web.cjs',
    'tests/Smoke.cs','tests/project.test.cjs','tests/engine.test.cjs','src/index.html','src/style.css')
$files+=[regex]::Matches((Get-Content src/index.html -Raw -Encoding UTF8),'<script src="([a-z-]+\.js)">') | ForEach-Object {"src/"+$_.Groups[1].Value}
$files+=$examples
foreach($file in $files){
    $path=Join-Path $src $file
    New-Item -ItemType Directory -Path (Split-Path $path) -Force | Out-Null
    Copy-Item -LiteralPath $file -Destination $path
}
Add-Type -AssemblyName System.IO.Compression.FileSystem
foreach ($item in @(@($src,'source'),@($bin,'windows-x64'))) {
    $archive="dist/$base-$($item[1]).zip"
    $tmp=Join-Path (Get-Location) "$stage/$($item[1]).zip"
    [IO.Compression.ZipFile]::CreateFromDirectory((Resolve-Path $item[0]).Path,$tmp)
    Move-Item -LiteralPath $tmp -Destination $archive -Force
}
$lines=foreach($name in 'PetitPixel.exe',"$base-windows-x64.zip","$base-source.zip"){
    $hash=(Get-FileHash "dist/$name" -Algorithm SHA256).Hash.ToLowerInvariant()
    "$hash  $name"
}
$lines | Set-Content dist/SHA256SUMS.txt -Encoding ascii
$lines
