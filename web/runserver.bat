@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Node.js 22 veya 24 gerekli. & pause & exit /b 1)
node server.js
if errorlevel 1 pause
