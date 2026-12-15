@echo off
cd /d "%~dp0"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\local.ps1" backup
if errorlevel 1 (
 pause
 exit /b 1
)
pause
