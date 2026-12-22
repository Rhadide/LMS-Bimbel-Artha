@echo off
title LMS Bimbel Artha Balikpapan (Iterasi 2)
echo ====================================================================
echo        LMS BIMBEL ARTHA BALIKPAPAN - PEMULAI APLIKASI
echo ====================================================================
echo.

:: Tambahkan path Node.js jika belum ada di sesi PATH saat ini
set "PATH=%ProgramFiles%\nodejs;%LOCALAPPDATA%\Programs\node;%PATH%"

where node >nul 2>nul
if %errorlevel% equ 0 (
    echo [OK] Menjalankan Backend Node.js Express REST API...
    echo Membuka http://localhost:5000 pada peramban web...
    start http://localhost:5000
    cd /d "%~dp0backend"
    node server.js
) else (
    echo [INFO] Node.js tidak ditemukan, menjalankan Server PowerShell...
    powershell -ExecutionPolicy Bypass -File "%~dp0server.ps1"
)

pause
