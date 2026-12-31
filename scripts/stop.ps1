# AEGIS-X — Stop Running Local Servers
Get-Process -Name "uvicorn", "node" -ErrorAction SilentlyContinue | Where-Object {
    $_.CommandLine -match "AEGIS-X" -or $_.ProcessName -eq "uvicorn"
} | Stop-Process -Force -ErrorAction SilentlyContinue
Write-Host "Requested stop for AEGIS-X background processes (close any open PowerShell dev windows if still visible)." -ForegroundColor Cyan
