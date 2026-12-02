@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
if not exist "dist\鲸歌梦海-自由探索.html" (
  call npm run build:whale
  if errorlevel 1 exit /b 1
)
start "" "%~dp0dist\鲸歌梦海-自由探索.html"
