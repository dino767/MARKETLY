@echo off
cd /d "%~dp0backend"
if not exist node_modules (
  call npm install
  if errorlevel 1 (pause & exit /b 1)
)
node configura-email.js
pause
