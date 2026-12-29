@echo off
chcp 65001 >nul
title Atolye muhasebe
cd /d "%~dp0"
start "" http://localhost:4100
node --disable-warning=ExperimentalWarning src/server.js
pause
