@echo off
setlocal
cd /d "%~dp0"

echo ========================================================
echo   Balatro PS2 - ISO Builder (Bring Your Own Game)
echo ========================================================
echo.

where python >nul 2>nul
if %errorlevel% neq 0 (
    echo [ERROR] Python 3 not found in PATH.
    pause
    exit /b 1
)

where ffmpeg >nul 2>nul
if %errorlevel% neq 0 (
    echo [ERROR] FFmpeg not found in PATH.
    pause
    exit /b 1
)

python -c "import numpy, PIL, pycdlib, uppercut_iso9660, uppercut_subprocess_runner, uppercut_pixel_art_sheets" >nul 2>nul
if %errorlevel% neq 0 (
    echo Installing Python dependencies...
    python -m pip install -r requirements.txt
)

if "%~1"=="" (
    python tools\build_iso.py
) else (
    python tools\build_iso.py "%~1"
)

echo.
pause
