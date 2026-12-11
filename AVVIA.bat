@echo off
setlocal
cd /d "%~dp0backend"
echo Controllo di Node.js...
node -e "const v=process.versions.node.split('.')[0]; if(Number(v)<22) process.exit(1)" >nul 2>&1
if errorlevel 1 (
  echo Serve Node.js 22 o superiore. Installa la versione LTS dal sito ufficiale Node.js e riapri questo file.
  pause
  exit /b 1
)
echo Controllo dei componenti di Marketly...
node -e "require('express');require('better-sqlite3');require('bcrypt');require('cors');require('nodemailer')" >nul 2>&1
if errorlevel 1 (
  echo Installazione o riparazione automatica dei componenti. Attendi...
  if exist node_modules rmdir /s /q node_modules
  call npm install --no-audit --no-fund
  if errorlevel 1 (
    echo.
    echo Installazione non riuscita. Non cancellare i tuoi dati: contatta l'assistenza con questa schermata.
    pause
    exit /b 1
  )
)
echo Avvio di Marketly...
start "Marketly server" cmd /k npm start
timeout /t 3 >nul
start http://localhost:3000
echo.
echo Marketly e' avviato. Non chiudere la finestra del server mentre lo usi.
echo Per recuperare le password devi configurare l'email una sola volta con CONFIGURA_EMAIL.bat.
endlocal
