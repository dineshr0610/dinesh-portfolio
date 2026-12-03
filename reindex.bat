@echo off
REM Rebuilds the AI (RAG) knowledge index. Checks live in run.bat.
cd /d "%~dp0"
call run.bat reindex
pause
