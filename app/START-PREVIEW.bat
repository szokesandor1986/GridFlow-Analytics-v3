@echo off
cd /d "%~dp0"
where py >nul 2>nul
if errorlevel 1 (
    python preview_start.py
) else (
    py -3 preview_start.py
)
pause
