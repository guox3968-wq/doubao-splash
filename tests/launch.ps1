#requires -Version 5.1
<#
Run manually after tools/build.ps1 on an interactive Windows desktop with
WebView2 installed and animations enabled. Leave the two test windows alone.
The launcher appends to its usual trace and uses its own WebView2 profile.
This script only reads the new bytes after each saved offset. It never edits
settings or shortcuts. Probe binaries and markers stay in a new build folder.
#>
[CmdletBinding()]
param()

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$root = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$launcher = Join-Path $root 'dist\DoubaoSplash\DoubaoSplash.exe'
$compiler = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
$trace = Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) 'DoubaoSplash\last-run.log'
if (-not [IO.File]::Exists($launcher)) { throw "Build the portable package first: $launcher" }
if (-not [IO.File]::Exists($compiler)) { throw "Missing compiler: $compiler" }
if ($root -notmatch '^[A-Za-z]:\\') { throw 'Use a local drive for the test client.' }
$work = Join-Path $root ('build\launch-' + [Guid]::NewGuid().ToString('N'))
[void](New-Item -ItemType Directory -Path $work)
Write-Output "Test files: $work"

function Read-TraceDelta([long]$Offset) {
    $stream = [IO.File]::Open($trace, 'Open', 'Read', 'ReadWrite')
    try {
        if ($stream.Length -lt $Offset) { throw 'Launcher trace was truncated during the test.' }
        $stream.Position = $Offset
        $reader = [IO.StreamReader]::new($stream, [Text.Encoding]::UTF8, $true)
        try { return $reader.ReadToEnd() } finally { $reader.Dispose() }
    } finally {
        $stream.Dispose()
    }
}

function Test-Launch([string]$Name, [switch]$CloseEarly) {
    # A space in both absolute paths also checks command-line quoting.
    $dir = (New-Item -ItemType Directory -Path (Join-Path $work $Name)).FullName
    $probe = Join-Path $dir 'Doubao.exe'
    & $compiler /nologo /target:winexe /platform:x64 /codepage:65001 "/out:$probe" (Join-Path $PSScriptRoot 'Probe.cs')
    if ($LASTEXITCODE -ne 0 -or -not [IO.File]::Exists($probe)) { throw "Probe build failed: $probe" }

    $start = [Diagnostics.ProcessStartInfo]::new()
    $start.FileName = $launcher
    $start.WorkingDirectory = [IO.Path]::GetDirectoryName($launcher)
    $start.UseShellExecute = $false
    $start.Arguments = '--windowed --client "' + $probe + '" --trace'
    $start.EnvironmentVariables['DOUBAO_SPLASH_PROBE_DIR'] = $dir
    $offset = if ([IO.File]::Exists($trace)) { [IO.FileInfo]::new($trace).Length } else { 0 }
    $timer = [Diagnostics.Stopwatch]::StartNew()
    $process = [Diagnostics.Process]::Start($start)
    try {
        if ($CloseEarly) {
            # Close only our launcher, after the client has already run. Both
            # OnFormClosing and Main's finally must leave that dispatch alone.
            while (-not $process.HasExited -and $timer.ElapsedMilliseconds -lt 10000) {
                if ([IO.Directory]::GetFiles($dir, 'probe-*.txt').Length -gt 0) {
                    $process.Refresh()
                    if (-not $process.CloseMainWindow()) { throw 'Could not close the test window.' }
                    break
                }
                Start-Sleep -Milliseconds 40
            }
        }
        if (-not $process.WaitForExit(20000)) {
            [void]$process.CloseMainWindow()
            throw "Test launcher PID $($process.Id) timed out."
        }
        if ($process.ExitCode -ne 0) { throw "$Name exited with code $($process.ExitCode)." }
    } finally {
        $process.Dispose()
    }

    # Allow a mistakenly dispatched second process to reach its entry point.
    Start-Sleep -Milliseconds 700
    $count = [IO.Directory]::GetFiles($dir, 'probe-*.txt').Length
    $delta = Read-TraceDelta $offset
    Write-Output "$Name ($count probe launches)"
    Write-Output $delta.TrimEnd()
    if ($delta -match '(?m)^\d+ ms  reduced\r?$') { throw 'Enable Windows animations for this timing test.' }
    $events = [regex]::Matches($delta, '(?m)^(\d+) ms  (begin|playing|opened client|ended|closed)\r?$')
    $end = if ($CloseEarly) { 'closed' } else { 'ended' }
    $sequence = @($events | ForEach-Object { $_.Groups[2].Value }) -join ','
    if ($count -ne 1 -or $sequence -ne "begin,playing,opened client,$end") {
        throw "$Name expected exactly one probe launch and a '$end' event. Is another launcher running?"
    }
    $elapsed = [long]$events[3].Groups[1].Value - [long]$events[1].Groups[1].Value
    if ($CloseEarly) {
        if ($elapsed -lt 0 -or $elapsed -ge 7500) { throw "Window did not close early: $elapsed ms." }
    } elseif ($elapsed -lt 7500 -or $elapsed -gt 10000) {
        throw "Expected the eight-second animation before the watchdog deadline, got $elapsed ms."
    }
    Write-Output "PASS $Name - playback $elapsed ms, opened client once."
}

Test-Launch 'full playback'
Test-Launch 'early close' -CloseEarly
