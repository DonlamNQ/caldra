@echo off
REM Caldra - lanceur anti-crash du worker MT5.
REM Boucle sur mt5-worker.py : s'il plante (terminal instable), il est relance apres 10s.
REM Toute la sortie est journalisee dans mt5.log (a cote de ce fichier).
REM Lance automatiquement par la tache planifiee CaldraMT5Worker (-AtLogOn).

cd /d "%~dp0"

:loop
echo [%date% %time%] demarrage worker >> mt5.log
python mt5-worker.py >> mt5.log 2>&1
echo [%date% %time%] worker arrete (code %errorlevel%), relance dans 10s >> mt5.log
timeout /t 10 /nobreak > nul
goto loop
