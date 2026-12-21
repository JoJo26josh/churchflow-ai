@echo off
setlocal
title Build ChurchFlow AI Desktop (Windows)

echo ========================================================
echo   ChurchFlow AI v2.0 - Windows Desktop App Builder
echo ========================================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js 20+ is required. Download it from https://nodejs.org/
  pause
  exit /b 1
)

echo [1/3] Installing packages (first run takes 1-2 minutes)...
call npm install
if errorlevel 1 goto fail

echo [2/3] Compiling React UI + building Windows .exe installer & portable app...
call npm run desktop:win
if errorlevel 1 goto fail

echo.
echo [3/3] SUCCESS! Your Windows installers are ready in:
echo       %~dp0release-installers\
echo.
if exist "release-installers" explorer "release-installers"
pause
exit /b 0

:fail
echo.
echo [ERROR] Build failed. Check the messages above.
pause
exit /b 1
