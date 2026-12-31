# AEGIS-X — Windows 11 One-Command Setup Script
$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot
$PyCore = Join-Path $env:LOCALAPPDATA "Python\pythoncore-3.14-64\python.exe"
if (-not (Test-Path $PyCore)) {
    $PyCore = "python"
}

Write-Host "=== Setting up AEGIS-X Backend ===" -ForegroundColor Cyan
if (-not (Test-Path "$Root\backend\.venv")) {
    & $PyCore -m venv "$Root\backend\.venv"
}
& "$Root\backend\.venv\Scripts\python.exe" -m pip install -r "$Root\backend\requirements.txt"

Write-Host "=== Setting up AEGIS-X Frontend ===" -ForegroundColor Cyan
Set-Location "$Root\frontend"
$NpmCmd = (Get-Command npm.cmd -ErrorAction SilentlyContinue).Source
if (-not $NpmCmd) {
    $NpmCmd = "C:\Program Files\nodejs\npm.cmd"
}
& $NpmCmd install

Write-Host "`nAEGIS-X setup complete! Run .\scripts\start.ps1 to launch." -ForegroundColor Green
