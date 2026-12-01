# Caldra - cree la tache planifiee CaldraMT5Worker sur un VPS NEUF.
#
# A lancer UNE FOIS, PowerShell ADMIN, depuis C:\caldra-worker :
#   powershell -ExecutionPolicy Bypass -File .\install-mt5-task.ps1
#
# La tache lance run.bat a l'ouverture de session (-AtLogOn) et le relance
# automatiquement s'il s'arrete (RestartCount). Elle tourne au niveau NORMAL
# (pas admin) : le tube IPC MetaTrader5 exige que le worker et le terminal MT5
# soient au MEME niveau de privilege, et MT5 lance depuis le dossier Demarrage
# tourne en normal. Un worker admin + MT5 normal => -10005 IPC timeout.

param([string]$WorkerDir = "C:\caldra-worker")

$ErrorActionPreference = "Stop"

$runBat = Join-Path $WorkerDir "run.bat"
if (-not (Test-Path $runBat)) {
  throw "run.bat introuvable dans $WorkerDir - telecharge-le d'abord."
}

# Si une tache du meme nom existe deja (re-install), on la remplace proprement.
Unregister-ScheduledTask -TaskName "CaldraMT5Worker" -Confirm:$false -ErrorAction SilentlyContinue

$action  = New-ScheduledTaskAction -Execute $runBat -WorkingDirectory $WorkerDir
$trigger = New-ScheduledTaskTrigger -AtLogOn
$settings = New-ScheduledTaskSettingsSet `
  -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries `
  -RestartCount 999 -RestartInterval (New-TimeSpan -Minutes 1) `
  -ExecutionTimeLimit ([TimeSpan]::Zero)        # 0 = pas de limite de duree
# Niveau NORMAL (RunLevel Limited) pour matcher le terminal MT5 (voir en-tete).
$principal = New-ScheduledTaskPrincipal -UserId "$env:USERDOMAIN\$env:USERNAME" `
  -LogonType Interactive -RunLevel Limited

Register-ScheduledTask -TaskName "CaldraMT5Worker" `
  -Action $action -Trigger $trigger -Settings $settings -Principal $principal | Out-Null

Write-Host "OK - tache CaldraMT5Worker creee (lance $runBat a l'ouverture de session)."
Write-Host "Demarrer maintenant :  Start-ScheduledTask -TaskName CaldraMT5Worker"
Write-Host "Suivre les logs     :  Get-Content C:\caldra-worker\mt5.log -Wait -Tail 20"
