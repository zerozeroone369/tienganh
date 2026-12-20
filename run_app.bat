@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo Dang don dep tien trinh cu tren cong 8000 (neu co)...
powershell -NoProfile -Command "Get-NetTCPConnection -LocalPort 8000 -State Listen -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue }" >nul 2>&1
echo Dang khoi dong LLC.app.vn (Hoài My Neural + Xiaoxiao + Jenny) tai http://localhost:8000 ...
echo (Giu cua so server mo khi dang hoc. Dong cua so de tat server.)
start "LLC.app.vn Server" /D "%~dp0" python -u server.py

echo Dang cho server san sang...
powershell -NoProfile -Command "$deadline = (Get-Date).AddSeconds(60); while ((Get-Date) -lt $deadline) { if (Get-NetTCPConnection -LocalPort 8000 -State Listen -ErrorAction SilentlyContinue) { exit 0 }; Start-Sleep -Milliseconds 300 }; exit 1"
if errorlevel 1 (
    echo [LOI] Server khong khoi dong trong 60 giay. Hay kiem tra cua so LLC.app.vn Server.
    pause
    exit /b 1
)

start "" "http://localhost:8000/index.html"
