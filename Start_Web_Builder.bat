@echo off
setlocal
cd /d "%~dp0"

echo ========================================================
echo   Balatro PS2 - Web ISO Builder
echo ========================================================
echo.

where py >nul 2>nul
if %errorlevel% equ 0 (
    py -3 tools\serve_web.py %*
    if %errorlevel% equ 0 goto :eof
)

where python >nul 2>nul
if %errorlevel% equ 0 (
    python tools\serve_web.py %*
    if %errorlevel% equ 0 goto :eof
)

where python3 >nul 2>nul
if %errorlevel% equ 0 (
    python3 tools\serve_web.py %*
    if %errorlevel% equ 0 goto :eof
)

if exist "node_modules" (
    where node >nul 2>nul
    if %errorlevel% equ 0 (
        start "" "http://127.0.0.1:8080/"
        node scripts\serve-web.mjs %*
        goto :eof
    )
)

echo [ERROR] Python 3 was not found.
echo.
echo Install Python 3 from https://www.python.org/downloads/
echo (check "Add python.exe to PATH"), then run Start_Web_Builder.bat again.
echo No extra packages, Node.js, or FFmpeg are needed for the Web ISO Builder.
echo.
pause
exit /b 1
