@echo off
REM Mise a jour du worker MT5 sur le VPS - double-clic, aucune commande a taper.
REM Arrete la tache, telecharge les dernieres versions (mt5-worker.py + run.bat),
REM puis relance la tache planifiee.

cd /d "%~dp0"

echo Arret de la tache CaldraMT5Worker...
schtasks /End /TN "CaldraMT5Worker"
REM schtasks /End ne tue que le cmd parent : le python.exe enfant reste souvent
REM orphelin et continue de poster les trades EN DOUBLE. On tue donc explicitement
REM tout worker python residuel avant de relancer. (Le terminal MT5 est terminal64.exe,
REM il n'est pas touche.)
echo Arret des workers python residuels...
taskkill /F /IM python.exe > nul 2>&1
REM Laisse les process se terminer avant d'ecraser les fichiers.
timeout /t 3 /nobreak > nul

echo Telechargement de mt5-worker.py...
curl -L -o mt5-worker.py "https://raw.githubusercontent.com/DonlamNQ/caldra/main/worker/mt5-worker.py"
if errorlevel 1 (
  echo ECHEC du telechargement de mt5-worker.py. Verifie la connexion internet du VPS.
  pause
  exit /b 1
)

echo Telechargement de run.bat...
curl -L -o run.bat "https://raw.githubusercontent.com/DonlamNQ/caldra/main/worker/run.bat"
if errorlevel 1 (
  echo ECHEC du telechargement de run.bat. Verifie la connexion internet du VPS.
  pause
  exit /b 1
)

echo Redemarrage de la tache CaldraMT5Worker...
schtasks /Run /TN "CaldraMT5Worker"

echo.
echo OK. Worker mis a jour et relance.
echo Verifie mt5.log (les dernieres lignes doivent etre recentes).
echo.
pause
