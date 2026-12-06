@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
title FiveM Whitelist Bot

echo.
echo  ==========================================
echo   FiveM Whitelist Bot
echo   by AlezzinMontana.DLL
echo  ==========================================
echo.

if not exist ".env" (
  echo  [!] No existe el archivo .env
  echo.
  echo  Copia .env.example a .env y rellena:
  echo    DISCORD_TOKEN=...
  echo    CLIENT_ID=...
  echo.
  pause
  exit /b 1
)

if not exist "config.json" (
  echo  [!] No existe el archivo config.json
  echo.
  echo  Copia config.example.json a config.json y rellena tus datos.
  echo.
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo  [*] Instalando dependencias...
  call npm install
  if errorlevel 1 goto error
  echo.
)

echo  [*] Registrando comandos...
call node src/deploy-commands.js
if errorlevel 1 goto error
echo.

echo  [*] Iniciando bot...
echo  [*] Pulsa Ctrl+C para detenerlo.
echo.
node src/index.js
goto end

:error
echo.
echo  [!] Ha ocurrido un error. Revisa los mensajes de arriba.
echo.
pause
exit /b 1

:end
echo.
echo  [*] El bot se ha detenido.
pause
