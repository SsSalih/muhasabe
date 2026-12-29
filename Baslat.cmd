@echo off
chcp 65001 >nul
title Atolye muhasebe
cd /d "%~dp0"
if exist veri\sunucu-adresi.txt (
  for /f "usebackq delims=" %%a in ("veri\sunucu-adresi.txt") do start "" "%%a"
  exit /b
)
start "" http://localhost:4100
node --disable-warning=ExperimentalWarning src/server.js
pause
