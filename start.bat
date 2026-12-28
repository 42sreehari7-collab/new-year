@echo off
setlocal EnableExtensions
title New Year Secret Friend 2027 - Local Server

cd /d "%~dp0"

echo.
echo ===============================================================
echo   NEW YEAR SECRET FRIEND 2027
echo ===============================================================
echo.

REM Locate Node.js (PATH, fnm, or local portable install)
where node >nul 2>&1
if errorlevel 1 (
  if exist "%LOCALAPPDATA%\Programs\node-v20.18.0-win-x64\node.exe" (
    set "PATH=%LOCALAPPDATA%\Programs\node-v20.18.0-win-x64;%PATH%"
  )
)

where node >nul 2>&1
if errorlevel 1 (
  where fnm >nul 2>&1
  if not errorlevel 1 (
    for /f "delims=" %%i in ('fnm env --use-on-cd --shell cmd 2^>nul') do %%i
  )
)

where node >nul 2>&1
if errorlevel 1 (
  echo [ERROR] Node.js was not found on your PATH.
  echo Please install Node.js 20 LTS from https://nodejs.org/ and re-run start.bat.
  pause
  exit /b 1
)

for /f "delims=" %%v in ('node -v') do echo Found Node.js %%v

if not exist "node_modules" (
  echo.
  echo Installing dependencies - first run only...
  call npm install
  if errorlevel 1 (
    echo [ERROR] npm install failed. Check your internet connection and try again.
    pause
    exit /b 1
  )
)

if not exist ".env.local" (
  echo.
  echo Generating private .env.local secrets and ADMIN_PASSWORD...
  call node scripts\setup.mjs
)

echo.
echo Starting Next.js server at http://localhost:3000 ...
echo Opening your browser in 5 seconds...
start "" cmd /c "timeout /t 5 /nobreak >nul && start http://localhost:3000"

call npm run dev
pause
