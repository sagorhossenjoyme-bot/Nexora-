@echo off
REM NEXORA.TUBE & NEXORA DOMAIN SERVICES — Windows 10 Setup Script
echo === NEXORA Platform V3 Setup (Windows 10) ===
where node >nul 2>nul
if %ERRORLEVEL% NEQ 0 (
  echo Node.js 20+ is required. Install from https://nodejs.org/
  exit /b 1
)
if not exist ".env" (
  copy .env.example .env
  echo Created .env from .env.example. Update secrets before running in production.
)
call npm.cmd install
if %ERRORLEVEL% NEQ 0 exit /b %ERRORLEVEL%
call npm.cmd run lint
if %ERRORLEVEL% NEQ 0 exit /b %ERRORLEVEL%
call npm.cmd test
if %ERRORLEVEL% NEQ 0 exit /b %ERRORLEVEL%
call npm.cmd run build
if %ERRORLEVEL% NEQ 0 exit /b %ERRORLEVEL%
echo Setup and tests completed. Run "npm.cmd start" to launch on http://localhost:3000
