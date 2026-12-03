@echo off
REM Starts the dev server (frontend + Nitro API) and opens the browser when ready.
REM All checks (Node, .env, dependencies, port) live in run.bat.
cd /d "%~dp0"
call run.bat dev
