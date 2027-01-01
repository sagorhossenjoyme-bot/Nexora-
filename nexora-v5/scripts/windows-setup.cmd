@echo off
title NEXORA Platform V5 - Windows 10 Setup
echo ========================================================
echo   NEXORA Platform V5 (Public / + Private CEO /ceo)
echo ========================================================
if not exist .env (
  copy .env.example .env
  echo Created .env from .env.example. Configure CEO_EMAIL, CEO_PASSCODE, CEO_TOTP_SECRET before production.
)
call npm install
call npm run build
echo Setup complete. Start with: npm start
echo Public site: http://localhost:3000/
echo CEO portal : http://localhost:3000/ceo
pause
