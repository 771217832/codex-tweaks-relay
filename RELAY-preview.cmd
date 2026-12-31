@echo off
setlocal
cd /d "%~dp0"
node dev\capture.cjs --preview
if errorlevel 1 pause
