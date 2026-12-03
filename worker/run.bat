@echo off
REM Caldra - lanceur anti-crash du worker MT5.
REM Boucle sur mt5-worker.py : s'il plante (terminal instable), il est relance apres 10s.
REM
REM mt5.log est la propriete EXCLUSIVE du worker python (voir _Tee dans le .py).
REM run.bat ne doit JAMAIS ecrire dans mt5.log : la redirection cmd >> ouvre le fichier
REM en "deny write" et verrouille python (Errno 13 Permission denied) si un ancien
REM run.bat tourne encore. Les marqueurs demarrage/arret de run.bat vont donc dans
REM run.log (fichier distinct), utiles si python ne se lance meme pas.
REM Lance automatiquement par la tache planifiee CaldraMT5Worker (-AtLogOn).

cd /d "%~dp0"

REM Python : embeddable local (python\python.exe) si present, sinon python du PATH.
REM Evite le faux stub "python.exe" du Windows Store quand un embeddable est a cote.
set "PY=python"
if exist "%~dp0python\python.exe" set "PY=%~dp0python\python.exe"

:loop
echo [%date% %time%] demarrage worker (%PY%) >> run.log
REM -u = sortie non bufferisee cote console ; mt5.log est ecrit par python (_Tee).
"%PY%" -u mt5-worker.py
echo [%date% %time%] worker arrete (code %errorlevel%), relance dans 10s >> run.log
timeout /t 10 /nobreak > nul
goto loop
