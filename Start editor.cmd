@echo off
rem Double-click this file to start the Rogue Artisan editor.
cd /d "%~dp0"
title Rogue Artisan editor
echo Starting the Rogue Artisan editor...
echo Your browser will open at http://localhost:4000
echo Keep this window open while you edit. Close it (or press Ctrl+C) to stop.
echo.
start "" cmd /c "timeout /t 3 /nobreak >nul & start http://localhost:4000"
npm.cmd run dev
echo.
echo The editor has stopped.
pause
