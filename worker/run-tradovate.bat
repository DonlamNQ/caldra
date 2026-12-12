@echo off
REM Caldra - lanceur anti-crash du worker Tradovate / NinjaTrader (connexion directe MCP).
REM Boucle sur tradovate-mcp-worker.js : s'il plante, il est relance apres 10s.
REM Lance automatiquement par la tache planifiee CaldraTradovateWorker (-AtLogOn).
REM
REM Client reseau pur (OAuth NinjaTrader + serveur MCP + POST /api/ingest) : ni terminal,
REM ni session de bureau particuliere. UN SEUL exemplaire a la fois (rotation des jetons).

cd /d "%~dp0"

REM Node : binaire portable local (node-dist\node.exe) si present, sinon node du PATH.
set "NODE=node"
if exist "%~dp0node-dist\node.exe" set "NODE=%~dp0node-dist\node.exe"

:loop
echo [%date% %time%] demarrage worker tradovate (%NODE%) >> tradovate.run.log
"%NODE%" tradovate-mcp-worker.js >> tradovate.log 2>&1
echo [%date% %time%] worker tradovate arrete (code %errorlevel%), relance dans 10s >> tradovate.run.log
timeout /t 10 /nobreak > nul
goto loop
