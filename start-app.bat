@echo off
setlocal
cd /d "%~dp0"

echo Starting AutoCare AI Backend (http://localhost:5000)...
start "AutoCare AI - Backend" cmd /k "cd /d ""%~dp0"" && npm.cmd --prefix server run dev"

echo Starting AutoCare AI Frontend (http://localhost:5173)...
start "AutoCare AI - Frontend" cmd /k "cd /d ""%~dp0"" && npm.cmd --prefix client run dev"

echo Waiting for servers to initialize...
timeout /t 3 /nobreak >nul

echo Opening AutoCare AI in your default browser...
start "" "http://localhost:5173/"
