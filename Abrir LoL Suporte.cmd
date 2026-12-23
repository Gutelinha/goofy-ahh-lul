@echo off
title LoL Suporte (feche esta janela para encerrar)
cd /d "%~dp0"
set "NODE_EXE=node"
if exist "node\node.exe" set "NODE_EXE=node\node.exe"
"%NODE_EXE%" server.mjs --abrir
if errorlevel 1 pause
