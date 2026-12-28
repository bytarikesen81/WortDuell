@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Node.js 22 or 24 is required. & pause & exit /b 1)
node server.js "%~1" "%~2"
if not errorlevel 1 exit /b 0
if "%~1"=="" pause
exit /b 1
