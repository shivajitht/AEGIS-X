# AEGIS-X — Start Backend & Frontend (Windows 11)
$Root = Split-Path -Parent $PSScriptRoot
$BackendDir = Join-Path $Root "backend"
$FrontendDir = Join-Path $Root "frontend"
$VenvPy = Join-Path $BackendDir ".venv\Scripts\python.exe"

Write-Host "Starting AEGIS-X Backend API on http://127.0.0.1:8000 ..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$BackendDir'; & '$VenvPy' -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload"

Start-Sleep -Seconds 2

Write-Host "Starting AEGIS-X Frontend on http://localhost:5173 ..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$FrontendDir'; & 'C:\Program Files\nodejs\npm.cmd' run dev"

Write-Host "`nAEGIS-X is starting!" -ForegroundColor Green
Write-Host "Frontend UI:   http://localhost:5173" -ForegroundColor White
Write-Host "Backend Docs:  http://127.0.0.1:8000/docs" -ForegroundColor White
Write-Host "Demo Login:    admin@aegis-x.local / AegisDemo!2027" -ForegroundColor Yellow
