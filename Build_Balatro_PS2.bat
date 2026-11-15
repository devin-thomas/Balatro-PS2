@echo off
setlocal
cd /d "%~dp0"

echo ========================================================
echo   Balatro PS2 - ISO Builder (Bring Your Own Game)
echo ========================================================
echo.

where python >nul 2>nul
if %errorlevel% neq 0 (
    echo [ERRO / ERROR] Python 3 nao encontrado no PATH.
    pause
    exit /b 1
)

where ffmpeg >nul 2>nul
if %errorlevel% neq 0 (
    echo [ERRO / ERROR] FFmpeg nao encontrado no PATH.
    pause
    exit /b 1
)

python -c "import numpy, PIL, pycdlib" >nul 2>nul
if %errorlevel% neq 0 (
    echo Instalando dependencias Python / Installing Python packages...
    python -m pip install -r requirements.txt
)

if "%~1"=="" (
    python tools\build_iso.py
) else (
    python tools\build_iso.py "%~1"
)

echo.
pause
