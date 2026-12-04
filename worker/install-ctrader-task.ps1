# Caldra - cree la tache planifiee CaldraCtraderWorker sur le VPS Windows.
#
# A lancer UNE FOIS, PowerShell, depuis C:\caldra-ctrader :
#   powershell -ExecutionPolicy Bypass -File .\install-ctrader-task.ps1
#
# La tache lance run-ctrader.bat a l'ouverture de session (-AtLogOn) et le relance
# automatiquement s'il s'arrete (RestartCount). C'est un worker Node independant du
# worker MT5 : il tourne dans son propre dossier, avec sa propre tache, ses propres
# logs. Les deux cohabitent sans conflit sur le meme VPS (le cTrader n'utilise ni le
# terminal MT5 ni le tube IPC).
#
# RunLevel Limited (normal) : pas de contrainte IPC ici, mais on reste coherent avec
# la tache MT5 et on evite une invite UAC. Le worker tourne dans la session de bureau.

param([string]$WorkerDir = "C:\caldra-ctrader")

$ErrorActionPreference = "Stop"

$runBat = Join-Path $WorkerDir "run-ctrader.bat"
if (-not (Test-Path $runBat)) {
  throw "run-ctrader.bat introuvable dans $WorkerDir - telecharge-le d'abord."
}

# Si une tache du meme nom existe deja (re-install), on la remplace proprement.
Unregister-ScheduledTask -TaskName "CaldraCtraderWorker" -Confirm:$false -ErrorAction SilentlyContinue

$action  = New-ScheduledTaskAction -Execute $runBat -WorkingDirectory $WorkerDir
$trigger = New-ScheduledTaskTrigger -AtLogOn
$settings = New-ScheduledTaskSettingsSet `
  -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries `
  -RestartCount 999 -RestartInterval (New-TimeSpan -Minutes 1) `
  -ExecutionTimeLimit ([TimeSpan]::Zero)        # 0 = pas de limite de duree
$principal = New-ScheduledTaskPrincipal -UserId "$env:USERDOMAIN\$env:USERNAME" `
  -LogonType Interactive -RunLevel Limited

Register-ScheduledTask -TaskName "CaldraCtraderWorker" `
  -Action $action -Trigger $trigger -Settings $settings -Principal $principal | Out-Null

Write-Host "OK - tache CaldraCtraderWorker creee (lance $runBat a l'ouverture de session)."
Write-Host "Demarrer maintenant :  Start-ScheduledTask -TaskName CaldraCtraderWorker"
Write-Host "Suivre les logs     :  Get-Content C:\caldra-ctrader\ctrader.log -Wait -Tail 20"
