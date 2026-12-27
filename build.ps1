$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $root

function Find-ToolDirectory {
    param([string] $Base, [string] $Pattern)
    if (-not (Test-Path $Base)) { return $null }
    return (Get-ChildItem -LiteralPath $Base -Directory |
        Where-Object { $_.Name -like $Pattern } |
        Sort-Object LastWriteTime -Descending |
        Select-Object -First 1).FullName
}

$nodeBase = Join-Path $root '..\.tools\node'
$jdkBase = Join-Path $root '..\.tools\jdk21'
$nodeDir = Find-ToolDirectory $nodeBase 'node-*'
$jdkDir = Find-ToolDirectory $jdkBase 'jdk-21*'
if (-not $nodeDir) { throw "Node.js was not found in $nodeBase" }
if (-not $jdkDir) { throw "JDK 21 was not found in $jdkBase" }

$env:PATH = "$nodeDir;$env:PATH"
$env:JAVA_HOME = $jdkDir
if (-not $env:ANDROID_HOME) { $env:ANDROID_HOME = Join-Path $env:LOCALAPPDATA 'Android\Sdk' }
$env:ANDROID_SDK_ROOT = $env:ANDROID_HOME
if (-not (Test-Path $env:ANDROID_HOME)) { throw "Android SDK was not found at $env:ANDROID_HOME" }

Write-Host "Node.js : $nodeDir"
Write-Host "JDK     : $env:JAVA_HOME"
Write-Host "SDK     : $env:ANDROID_HOME"

Write-Host "`n==> Install Capacitor dependencies" -ForegroundColor Cyan
cmd /c "npm install --no-audit --no-fund"
if ($LASTEXITCODE -ne 0) { throw "npm install failed ($LASTEXITCODE)" }

Write-Host "`n==> Generate app icons" -ForegroundColor Cyan
& (Join-Path $root 'make_icon.ps1')

Write-Host "`n==> Sync Capacitor Android project" -ForegroundColor Cyan
cmd /c "npx cap sync android"
if ($LASTEXITCODE -ne 0) { throw "cap sync failed ($LASTEXITCODE)" }

Write-Host "`n==> Build debug APK" -ForegroundColor Cyan
Push-Location (Join-Path $root 'android')
cmd /c "gradlew.bat :app:assembleDebug --no-daemon"
$gradleCode = $LASTEXITCODE
Pop-Location
if ($gradleCode -ne 0) { throw "Gradle build failed ($gradleCode)" }

$apkSource = Join-Path $root 'android\app\build\outputs\apk\debug\app-debug.apk'
$apkTarget = Join-Path $root 'FPVLab.apk'
if (-not (Test-Path $apkSource)) { throw "APK was not produced at $apkSource" }
Copy-Item -Force -LiteralPath $apkSource -Destination $apkTarget
$sizeMb = [math]::Round((Get-Item -LiteralPath $apkTarget).Length / 1MB, 2)
$sha256 = (Get-FileHash -LiteralPath $apkTarget -Algorithm SHA256).Hash
Write-Host "`nAPK ready: $apkTarget ($sizeMb MB)" -ForegroundColor Green
Write-Host "SHA-256 : $sha256"
