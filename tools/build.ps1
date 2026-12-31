#requires -Version 5.1
# Build with Windows' in-box .NET Framework compiler. No .NET SDK or NuGet CLI.
[CmdletBinding()]
param()

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
# Hosts that embed Windows PowerShell can inherit a different module search
# path. Use the framework directly so both hash checks work in those hosts.
function Get-PackageSha256([string]$FilePath) {
    $hash = [System.Security.Cryptography.SHA256]::Create()
    try {
        $file = [System.IO.File]::OpenRead($FilePath)
        try {
            return [BitConverter]::ToString($hash.ComputeHash($file)).Replace('-', '')
        } finally { $file.Dispose() }
    } finally { $hash.Dispose() }
}

$root = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$buildDir = Join-Path $root 'build'
$stageDir = Join-Path $buildDir 'portable'
$distDir = Join-Path $root 'dist'
$packageDir = Join-Path $distDir 'DoubaoSplash'
$compiler = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
$node = (Get-Command node.exe -CommandType Application | Select-Object -First 1).Source
if (-not [IO.File]::Exists($compiler)) { throw "Windows x64 Framework compiler missing at $compiler" }
foreach ($dir in @($stageDir, $packageDir)) {
    [void][IO.Directory]::CreateDirectory($dir)
}

$html = Join-Path $buildDir 'splash.html'
Push-Location -LiteralPath $root
try {
    & $node (Join-Path $PSScriptRoot 'bundle.mjs')
    if ($LASTEXITCODE -ne 0) { throw "Animation bundling failed with code $LASTEXITCODE" }
} finally {
    Pop-Location
}
if (-not [IO.File]::Exists($html) -or (Get-Item -LiteralPath $html).Length -eq 0) {
    throw "No animation was generated at $html"
}

# Verify the exact SDK archive on every build, including offline cache hits.
$sdkVersion = '1.0.3405.78'
$sdkHash = 'D035807B2AABA871E8C014759626F566E96934E6CE6F0587056EE81D5228C373'
$sdkPath = Join-Path $buildDir 'sdk.nupkg'
$source = $sdkPath
if (-not [IO.File]::Exists($sdkPath)) {
    $uri = "https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/$sdkVersion/microsoft.web.webview2.$sdkVersion.nupkg"
    $source = Join-Path $buildDir ("sdk-" + [Guid]::NewGuid().ToString('N') + '.partial')
    $oldProgress = $ProgressPreference
    $oldTls = [Net.ServicePointManager]::SecurityProtocol
    try {
        $ProgressPreference = 'SilentlyContinue'
        [Net.ServicePointManager]::SecurityProtocol = $oldTls -bor [Net.SecurityProtocolType]::Tls12
        Invoke-WebRequest -UseBasicParsing -Uri $uri -OutFile $source -TimeoutSec 120
    } finally {
        [Net.ServicePointManager]::SecurityProtocol = $oldTls
        $ProgressPreference = $oldProgress
    }
}
if ((Get-PackageSha256 $source) -ne $sdkHash) {
    throw "WebView2 $sdkVersion SHA256 mismatch. Refusing to use $source"
}
if ($source -ne $sdkPath) { [IO.File]::Move($source, $sdkPath) }

Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$sdkFiles = [ordered]@{
    'Microsoft.Web.WebView2.Core.dll'     = 'lib/net462/Microsoft.Web.WebView2.Core.dll'
    'Microsoft.Web.WebView2.WinForms.dll' = 'lib/net462/Microsoft.Web.WebView2.WinForms.dll'
    'WebView2Loader.dll'                  = 'runtimes/win-x64/native/WebView2Loader.dll'
    'WebView2.LICENSE.txt'                = 'LICENSE.txt'
    'WebView2.NOTICE.txt'                 = 'NOTICE.txt'
}
$sdk = [IO.Compression.ZipFile]::OpenRead($sdkPath)
try {
    foreach ($name in $sdkFiles.Keys) {
        $entry = $sdk.GetEntry($sdkFiles[$name])
        if ($null -eq $entry) { throw "SDK archive lacks $($sdkFiles[$name])" }
        [IO.Compression.ZipFileExtensions]::ExtractToFile($entry, (Join-Path $stageDir $name), $true)
    }
} finally {
    $sdk.Dispose()
}

$exeName = 'DoubaoSplash.exe'
$exe = Join-Path $stageDir $exeName
$sources = @(Get-ChildItem -LiteralPath (Join-Path $root 'src') -File -Filter '*.cs' |
    Sort-Object Name | Select-Object -ExpandProperty FullName)
if ($sources.Count -eq 0) { throw 'No C# files found in src.' }
$compilerArgs = @(
    '/nologo', '/noconfig', '/target:winexe', '/platform:x64', '/optimize+', '/codepage:65001',
    "/out:$exe",
    "/win32manifest:$(Join-Path $root 'art\app.manifest')",
    "/win32icon:$(Join-Path $root 'art\red.ico')",
    "/resource:$html,Splash.html",
    "/resource:$(Join-Path $root 'art\first.png'),First.png",
    '/reference:System.dll', '/reference:System.Core.dll', '/reference:Microsoft.CSharp.dll',
    '/reference:System.Windows.Forms.dll', '/reference:System.Drawing.dll', '/reference:System.Security.dll',
    "/reference:$(Join-Path $stageDir 'Microsoft.Web.WebView2.Core.dll')",
    "/reference:$(Join-Path $stageDir 'Microsoft.Web.WebView2.WinForms.dll')"
) + $sources
& $compiler @compilerArgs
if ($LASTEXITCODE -ne 0 -or -not [IO.File]::Exists($exe)) {
    throw "Compilation failed with code $LASTEXITCODE"
}
[IO.File]::Copy((Join-Path $root 'animation\vendor\three.LICENSE.txt'), (Join-Path $stageDir 'three.LICENSE.txt'), $true)
[IO.File]::Copy((Join-Path $root 'USAGE.txt'), (Join-Path $stageDir 'USAGE.txt'), $true)

# Explicit file list keeps local settings, logs and stale files out of the ZIP.
$files = @($exeName) + @($sdkFiles.Keys) + @('three.LICENSE.txt', 'USAGE.txt')
$zipName = 'DoubaoSplash-win-x64.zip'
$zipPath = Join-Path $distDir $zipName
$buffer = [IO.MemoryStream]::new()
try {
    $archive = [IO.Compression.ZipArchive]::new($buffer, [IO.Compression.ZipArchiveMode]::Create, $true)
    try {
        foreach ($name in $files) {
            $file = Join-Path $stageDir $name
            [IO.File]::Copy($file, (Join-Path $packageDir $name), $true)
            $item = $archive.CreateEntry("DoubaoSplash/$name")
            $item.LastWriteTime = [DateTimeOffset]::new(2000, 1, 1, 0, 0, 0, [TimeSpan]::Zero)
            $stream = $item.Open()
            try {
                $bytes = [IO.File]::ReadAllBytes($file)
                $stream.Write($bytes, 0, $bytes.Length)
            } finally {
                $stream.Dispose()
            }
        }
    } finally {
        $archive.Dispose()
    }
    [IO.File]::WriteAllBytes($zipPath, $buffer.ToArray())
} finally {
    $buffer.Dispose()
}
$digest = (Get-PackageSha256 $zipPath).ToLowerInvariant()
[IO.File]::WriteAllText("$zipPath.sha256", "$digest  $zipName" + [Environment]::NewLine, [Text.Encoding]::ASCII)
Write-Output "Portable app: $packageDir"
Write-Output "ZIP: $zipPath"
Write-Output "SHA256: $digest"
