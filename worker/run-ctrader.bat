@echo off
REM Caldra - lanceur anti-crash du worker cTrader (Node pur, PAS de MT5/GUI).
REM Boucle sur ctrader-worker.js : s'il plante, il est relance apres 10s.
REM Lance automatiquement par la tache planifiee CaldraCtraderWorker (-AtLogOn).
REM
REM Contrairement au worker MT5, celui-ci n'a besoin ni du terminal MetaTrader,
REM ni d'une session de bureau active, ni d'un niveau de privilege particulier :
REM c'est un simple client reseau (OAuth cTrader + POST /api/ingest).

cd /d "%~dp0"

REM Node : binaire portable local (node-dist\node.exe) si present, sinon node du PATH.
set "NODE=node"
if exist "%~dp0node-dist\node.exe" set "NODE=%~dp0node-dist\node.exe"

:loop
echo [%date% %time%] demarrage worker ctrader (%NODE%) >> ctrader.run.log
"%NODE%" ctrader-worker.js >> ctrader.log 2>&1
echo [%date% %time%] worker ctrader arrete (code %errorlevel%), relance dans 10s >> ctrader.run.log
timeout /t 10 /nobreak > nul
goto loop
