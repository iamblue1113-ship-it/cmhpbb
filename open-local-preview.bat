@echo off
title local-preview
cd /d "%~dp0"
echo launched > preview-launch.log
echo Starting local preview...
echo.
echo Open this URL after Ready appears:
echo http://127.0.0.1:3000
echo.
echo Keep this window open.
echo.

set "NODE_EXE=C:\Program Files\nodejs\node.exe"
if not exist "%NODE_EXE%" set "NODE_EXE=node"

if not exist "node_modules\next\dist\bin\next" (
  echo Missing dependencies. Please run npm install first.
  pause
  exit /b 1
)

echo Resetting local preview cache...
if exist ".next" rmdir /s /q ".next"
echo.

"%NODE_EXE%" "node_modules\next\dist\bin\next" dev --webpack --hostname 127.0.0.1 --port 3000
echo.
echo Preview server stopped.
pause
