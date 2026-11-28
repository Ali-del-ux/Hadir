@echo off
setlocal enabledelayedexpansion

:: ==============================================================================
:: Hadir (حاضر) - Cross-Device Clone & Setup Script (Windows)
:: ==============================================================================

set "REPO_URL=https://github.com/Ali-del-ux/Hadir.git"
set "REPO_DIR=Hadir"

echo ==========================================
echo   Hadir LMS - Auto Setup (Windows)
echo ==========================================

:: 1. Check prerequisites
where git >nul 2>nul
if errorlevel 1 (
    echo [ERROR] Git is not installed. Please install Git and Node.js ^(v18+^) first.
    exit /b 1
)
where node >nul 2>nul
if errorlevel 1 (
    echo [ERROR] Node.js is not installed. Please install Node.js ^(v18+^) first.
    exit /b 1
)
where npm >nul 2>nul
if errorlevel 1 (
    echo [ERROR] npm is not installed. Please install Node.js ^(v18+^) first.
    exit /b 1
)

for /f "delims=" %%v in ('node -v') do set NODE_VER=%%v
echo [OK] Node.js: %NODE_VER%

:: 2. Clone repository if not already inside it
if not exist "Backend\package.json" (
    if not exist "%REPO_DIR%" (
        echo [INFO] Cloning repository from %REPO_URL% ...
        git clone "%REPO_URL%" "%REPO_DIR%"
        if errorlevel 1 exit /b 1
    ) else (
        echo [INFO] Directory '%REPO_DIR%' already exists.
    )
    cd "%REPO_DIR%"
) else (
    echo [OK] Running inside existing Hadir repository.
)

:: 3. Install Frontend dependencies
echo.
echo [1/3] Installing Frontend dependencies ^(eduflow-portal-main^)...
pushd eduflow-portal-main
call npm install
if errorlevel 1 (
    popd
    exit /b 1
)
popd

:: 4. Install Backend dependencies
echo.
echo [2/3] Installing Backend dependencies ^(Backend^)...
pushd Backend
call npm install
if errorlevel 1 (
    popd
    exit /b 1
)
popd

:: 5. Install ReportsService dependencies (if present)
if exist "ReportsService\package.json" (
    echo.
    echo [3/3] Installing ReportsService dependencies...
    pushd ReportsService
    call npm install
    if errorlevel 1 (
        popd
        exit /b 1
    )
    popd
)

:: 6. Setup Backend\.env if missing
if not exist "Backend\.env" (
    if exist "Backend\.env.example" (
        echo.
        echo [INFO] Creating Backend\.env from Backend\.env.example...
        copy "Backend\.env.example" "Backend\.env" >nul
        node -e "const fs=require('fs'),c=require('crypto');let e=fs.readFileSync('Backend/.env','utf8');e=e.replace('http://localhost:5173','http://localhost:8091').replace('your_secure_random_string_of_at_least_32_characters_here',c.randomBytes(32).toString('hex')).replace('your_secure_random_refresh_secret_at_least_32_chars_here',c.randomBytes(32).toString('hex'));fs.writeFileSync('Backend/.env',e);"
        echo [OK] Backend\.env created with generated JWT secrets.
    )
)

echo.
echo ==========================================
echo   Setup Complete!
echo ==========================================
echo To start the Frontend ^(Demo ^& Mock Server^):
echo   cd eduflow-portal-main ^&^& npm run dev
echo   -^> Open http://localhost:8091
echo.
echo To start the Backend API ^(requires MySQL in Backend\.env^):
echo   cd Backend ^&^& npm run dev
echo   -^> Running on http://localhost:3000
echo ==========================================
pause
