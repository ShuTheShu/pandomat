@echo off
rem Pandomat: starts the local web server and opens the app in the browser (ADR-127).
title Pandomat
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0server\serve.ps1"
if errorlevel 1 pause
