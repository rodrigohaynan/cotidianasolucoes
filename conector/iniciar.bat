@echo off
REM Conector de WhatsApp da Cotidiana - deixe esta janela aberta.
cd /d "%~dp0"
if not exist node_modules call npm install --omit=dev
:volta
node index.mjs
echo O conector parou. Reiniciando em 5 segundos...
timeout /t 5 >nul
goto volta
