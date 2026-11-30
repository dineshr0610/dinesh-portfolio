@echo off
setlocal EnableExtensions
title Dinesh Portfolio
cd /d "%~dp0"

REM ============================================================
REM  Dinesh Portfolio launcher
REM  Double-click for a menu, or run directly:
REM    run.bat dev        - dev server (frontend + API) on :3000
REM    run.bat prod       - production build, then serve it on :3000
REM    run.bat portraits  - optimise photos in assets-src\portraits
REM    run.bat reindex    - rebuild the AI (RAG) knowledge index
REM    run.bat install    - install / refresh dependencies
REM ============================================================

REM ---- Node.js check ------------------------------------------
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo  [x] Node.js is not installed or not on PATH.
  echo      Install Node 20+ from https://nodejs.org and try again.
  echo.
  pause
  exit /b 1
)

REM ---- .env check (never printed) -----------------------------
if not exist ".env" (
  echo.
  echo  [!] No .env file found in %CD%
  echo      The site will start, but Supabase, AI and email features will fail.
  echo.
)

REM ---- Dependencies -------------------------------------------
if not exist "node_modules\" (
  echo  [*] First run: installing dependencies...
  call npm install
  if errorlevel 1 goto :fail
)

if /i "%~1"=="dev"       goto :dev
if /i "%~1"=="prod"      goto :prod
if /i "%~1"=="portraits" goto :portraits
if /i "%~1"=="reindex"   goto :reindex
if /i "%~1"=="install"   goto :install

set "empties=0"

:menu
cls
echo.
echo   ============================================
echo      DINESH R  -  Portfolio launcher
echo   ============================================
echo.
echo     1  Start dev server        (http://localhost:3000)
echo     2  Production preview      (build + serve)
echo     3  Optimise portraits      (assets-src\portraits)
echo     4  Reindex AI knowledge    (Chitti / RAG)
echo     5  Install dependencies
echo     Q  Quit
echo.
set "choice="
set /p "choice=  Choose an option: "
if defined choice goto :pick
REM no input (e.g. end of piped input): stop after a few empty reads instead of looping forever
set /a empties+=1
if %empties% GEQ 3 exit /b 0
goto :menu

:pick
set "empties=0"
if /i "%choice%"=="1" goto :dev
if /i "%choice%"=="2" goto :prod
if /i "%choice%"=="3" goto :portraits
if /i "%choice%"=="4" goto :reindex
if /i "%choice%"=="5" goto :install
if /i "%choice%"=="q" exit /b 0
goto :menu

:dev
echo.
echo  [*] Starting dev server (frontend + Nitro API). Press Ctrl+C to stop.
call :openbrowser 10
call npm run dev
goto :end

:prod
echo.
echo  [*] Building for production...
call npm run build
if errorlevel 1 goto :fail
echo.
echo  [*] Serving the production build on http://localhost:3000  (Ctrl+C to stop)
call :openbrowser 4
if exist ".env" (
  node --env-file=.env .output\server\index.mjs
) else (
  node .output\server\index.mjs
)
goto :end

:portraits
echo.
echo  [*] Optimising portraits from assets-src\portraits ...
call npm run portraits
if errorlevel 1 goto :fail
echo  [ok] Portraits updated.
goto :done

:reindex
echo.
echo  [*] Rebuilding the AI knowledge index...
call npm run reindex
if errorlevel 1 goto :fail
echo  [ok] Reindex complete.
goto :done

:install
echo.
echo  [*] Installing dependencies...
call npm install
if errorlevel 1 goto :fail
echo  [ok] Dependencies installed.
goto :done

REM ---- helpers ------------------------------------------------
:openbrowser
REM Opens the site after %1 seconds, without blocking the server.
start "" /min cmd /c "timeout /t %~1 /nobreak >nul & start "" http://localhost:3000"
exit /b 0

:fail
echo.
echo  [x] Something went wrong. Check the messages above.
pause
exit /b 1

:done
echo.
if "%~1"=="" (
  pause
  goto :menu
)
goto :end

:end
endlocal
