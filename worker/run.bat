@echo off
REM Caldra - lanceur anti-crash du worker MT5.
REM Boucle sur mt5-worker.py : s'il plante (terminal instable), il est relance apres 10s.
REM Le worker python ecrit lui-meme sa sortie dans mt5.log (voir _Tee dans le .py) :
REM la redirection shell >> mt5.log ne capturait PAS le process enfant sous le
REM Planificateur de taches. run.bat n'y ajoute que les marqueurs demarrage/arret
REM (utiles si python ne se lance meme pas). NE PAS rediriger la ligne python ci-dessous,
REM sinon deux writers en parallele sur le meme fichier.
REM Lance automatiquement par la tache planifiee CaldraMT5Worker (-AtLogOn).

cd /d "%~dp0"

REM Python : embeddable local (python\python.exe) si present, sinon python du PATH.
REM Evite le faux stub "python.exe" du Windows Store quand un embeddable est a cote.
set "PY=python"
if exist "%~dp0python\python.exe" set "PY=%~dp0python\python.exe"

:loop
echo [%date% %time%] demarrage worker (%PY%) >> mt5.log
REM -u = sortie non bufferisee cote console ; le fichier mt5.log est ecrit par python (_Tee).
"%PY%" -u mt5-worker.py
echo [%date% %time%] worker arrete (code %errorlevel%), relance dans 10s >> mt5.log
timeout /t 10 /nobreak > nul
goto loop
