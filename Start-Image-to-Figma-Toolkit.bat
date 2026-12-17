@echo off
setlocal
cd /d "%~dp0"

echo Starting Image to Figma Toolkit...

start "Image to Figma Bridge" cmd /k "node bridge.js"
start "Image to Figma Web App" cmd /k "npx --yes --package=http-server@14.1.1 http-server . -p 4174 -a 127.0.0.1"

timeout /t 3 /nobreak >nul
start "" "http://localhost:4174/"

echo Toolkit started. You can close this launcher window.
exit /b 0

