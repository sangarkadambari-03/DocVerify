@echo off
title DocRescue Backend Database Server
cd /d "%~dp0"
echo Starting DocRescue Backend Server on http://localhost:8000 ...
if exist "backend\runtime\python.exe" (
    "backend\runtime\python.exe" run_backend.py 8000
) else (
    python run_backend.py 8000
)
pause
