@echo off
setlocal EnableExtensions
title Dinesh Portfolio
cd /d "%~dp0"

REM ============================================================
REM  Dinesh Portfolio launcher
REM  Double-click for a menu, or run directly:
REM    run.bat dev        - dev server (frontend + API), opens the browser
REM    run.bat prod       - production build, serve it, open the browser
REM    run.bat open       - just open the site in the browser
REM    run.bat portraits  - optimise photos in assets-src\portraits
REM    run.bat reindex    - rebuild the AI (RAG) knowledge index
REM    run.bat install    - install / refresh dependencies
REM  Port: 3000 by default. Use another with:  set PORT=3005 ^& run.bat dev
REM ============================================================

if not defined PORT set "PORT=3000"
set "URL=http://localhost:%PORT%"

REM ---- Node.js check ------------------------------------------
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo  [x] Node.js is not installed or not on PATH.
  echo      Install Node 20 or newer from https://nodejs.org and try again.
  echo.
  pause
  exit /b 1
)
for /f "tokens=1 delims=v." %%v in ('node -v') do set "NODE_MAJOR=%%v"
if %NODE_MAJOR% LSS 20 (
  echo.
  echo  [x] Node.js 20 or newer is required. You have:
  node -v
  echo.
  pause
  exit /b 1
)

REM ---- .env check (contents are never printed) ----------------
if not exist ".env" (
  echo.
  echo  [!] No .env file found in %CD%
  echo      The site will start, but Supabase, admin, AI and email features will fail.
  echo.
)

REM ---- Dependencies -------------------------------------------
if not exist "node_modules\.bin\nuxt.cmd" (
  echo  [*] Installing dependencies ^(first run^)...
  call npm install
  if errorlevel 1 goto :fail
)

if /i "%~1"=="dev"       goto :dev
if /i "%~1"=="prod"      goto :prod
if /i "%~1"=="open"      goto :open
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
echo     1  Start dev server        (%URL%, opens browser)
echo     2  Production preview      (build + serve + open browser)
echo     3  Optimise portraits      (assets-src\portraits)
echo     4  Reindex AI knowledge    (Chitti / RAG)
echo     5  Install dependencies
echo     6  Open site in browser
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
if /i "%choice%"=="6" goto :open
if /i "%choice%"=="q" exit /b 0
goto :menu

:dev
call :portcheck
if errorlevel 2 goto :end
if errorlevel 1 goto :open
echo.
echo  [*] Starting dev server (frontend + Nitro API) on %URL%
echo      The browser opens automatically once the server is ready.
echo      Admin: %URL%/admin    Press Ctrl+C to stop.
echo.
call :openbrowser
call npx nuxt dev --port %PORT%
goto :end

:prod
call :portcheck
if errorlevel 2 goto :end
if errorlevel 1 goto :open
echo.
echo  [*] Building for production...
call npm run build
if errorlevel 1 goto :fail
echo.
echo  [*] Serving the production build on %URL%   (Ctrl+C to stop)
echo      Admin: %URL%/admin
echo.
set "NITRO_PORT=%PORT%"
call :openbrowser
if exist ".env" (
  node --env-file=.env .output\server\index.mjs
) else (
  node .output\server\index.mjs
)
goto :end

:open
start "" "%URL%"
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
REM Waits (in a separate minimised window) until the server answers, then opens the browser.
start "Waiting for %URL%" /min powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\open-when-ready.ps1" -Url "%URL%" -TimeoutSec 300
exit /b 0

:portcheck
REM errorlevel 0 = port free, 1 = something already serves it (open it), 2 = cancel
set "PORTPID="
for /f "tokens=5" %%p in ('netstat -ano ^| findstr /c:":%PORT% " ^| findstr LISTENING') do if not defined PORTPID set "PORTPID=%%p"
if not defined PORTPID exit /b 0
echo.
echo  [!] Port %PORT% is already in use by process %PORTPID%:
tasklist /fi "PID eq %PORTPID%" /fo table /nh
echo.
echo      O = open the site that is already running
echo      K = stop that process and start fresh
echo      C = cancel
choice /c OKC /n /m "  Your choice [O/K/C]: "
if errorlevel 3 exit /b 2
if errorlevel 2 (
  taskkill /pid %PORTPID% /t /f >nul 2>nul
  timeout /t 2 /nobreak >nul
  exit /b 0
)
exit /b 1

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
