@echo off
setlocal
cd /d "%~dp0"
set "URL=http://127.0.0.1:8138/website/xmas-video.html"
netstat -ano | findstr ":8138" | findstr "LISTENING" >nul 2>&1
if errorlevel 1 (
  where python >nul 2>nul
  if not errorlevel 1 (
    start "fishcat-preview" /min python -m http.server 8138
  ) else (
    start "fishcat-preview" /min py -m http.server 8138
  )
  timeout /t 2 /nobreak >nul
)
start "" "%URL%"
