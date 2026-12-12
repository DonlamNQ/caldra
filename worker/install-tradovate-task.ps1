# Caldra - installe (ou met a jour) le worker Tradovate / NinjaTrader sur le VPS Windows.
#
# Une seule commande, PowerShell sur le VPS (fenetre normale : le script demande lui-meme
# les droits administrateur, il suffit de cliquer Oui dans la fenetre Windows) :
#   irm https://raw.githubusercontent.com/DonlamNQ/caldra/main/worker/install-tradovate-task.ps1 -OutFile $env:TEMP\tv.ps1; powershell -ExecutionPolicy Bypass -File $env:TEMP\tv.ps1
#
# Ce que fait le script (relancable sans risque, c'est aussi la mise a jour) :
#   0. verifie que les cles sont lisibles (.env du dossier, puis C:\caldra-worker\.env pour
#      MT5_ENC_KEY, meme cle que Vercel) ; aucun .env n'est modifie ; ailleurs que sur le
#      VPS, il s'arrete la sans rien installer ;
#   1. arrete l'ancien worker Tradovate s'il tourne (tache + processus node orphelins) ;
#   2. telecharge tradovate-mcp-worker.js, tradovate-core.js et run-tradovate.bat dans
#      le dossier du worker cTrader (C:\caldra-ctrader, il reutilise son node_modules) ;
#   3. cree la tache planifiee CaldraTradovateWorker (demarrage auto + anti-crash) et la lance.
# Creer une tache planifiee exige les droits administrateur : sans eux, le script se relance
# dans une fenetre administrateur (confirmation Windows) et affiche ensuite son journal ici.
#
# UN SEUL worker Tradovate doit tourner : deux exemplaires renouvelleraient le meme jeton
# et NinjaTrader retirerait l'autorisation (rotation du refresh token).

param(
  [string]$WorkerDir = "C:\caldra-ctrader",
  [string]$Mt5Env    = "C:\caldra-worker\.env",
  [string]$Base      = "https://raw.githubusercontent.com/DonlamNQ/caldra/main",
  [switch]$Elevated
)

$ErrorActionPreference = "Stop"
$TaskName = "CaldraTradovateWorker"
$InstallLog = Join-Path $WorkerDir "install-tradovate.log"

# 0. Verifications d'abord. Les cles sont lues dans C:\caldra-ctrader\.env puis, pour celles
# qui manquent, dans C:\caldra-worker\.env (le worker fait pareil au demarrage).
function Get-EnvValue([string]$text, [string]$name) {
  foreach ($line in ($text -split "`r?`n")) {
    if ($line -match "^\s*$name\s*=\s*(.+?)\s*$") { return $Matches[1] }
  }
  return $null
}
$envFile = Join-Path $WorkerDir ".env"
$envText = ""
if (Test-Path $envFile) { $envText = Get-Content $envFile -Raw -ErrorAction SilentlyContinue; if ($null -eq $envText) { $envText = "" } }
$mt5Text = ""
if (Test-Path $Mt5Env) { $mt5Text = Get-Content $Mt5Env -Raw -ErrorAction SilentlyContinue; if ($null -eq $mt5Text) { $mt5Text = "" } }
foreach ($name in @("SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", "MT5_ENC_KEY")) {
  if (Get-EnvValue $envText $name) { Write-Host "$name : trouve dans $envFile"; continue }
  if (Get-EnvValue $mt5Text $name) { Write-Host "$name : trouve dans $Mt5Env"; continue }
  throw "$name introuvable dans $envFile ni dans $Mt5Env. Ce script s'execute sur le VPS Caldra."
}

# Droits administrateur (necessaires pour la tache planifiee) : sinon, relance elevee.
$me = New-Object Security.Principal.WindowsPrincipal([Security.Principal.WindowsIdentity]::GetCurrent())
if (-not $me.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
  if ($Elevated) { throw "Toujours sans droits administrateur. Ouvre PowerShell en administrateur (clic droit, Executer en tant qu'administrateur) puis relance la commande." }
  Write-Host ""
  Write-Host "Droits administrateur necessaires pour creer la tache planifiee."
  Write-Host "Une fenetre de confirmation Windows va s'ouvrir : clique sur Oui. L'installation se fait dans une seconde fenetre, son journal s'affichera ici."
  $argList = "-NoProfile -ExecutionPolicy Bypass -File `"$PSCommandPath`" -WorkerDir `"$WorkerDir`" -Mt5Env `"$Mt5Env`" -Base `"$Base`" -Elevated"
  $t0 = Get-Date
  try {
    $child = Start-Process -FilePath "powershell.exe" -Verb RunAs -ArgumentList $argList -Wait -PassThru
  } catch {
    throw "Confirmation refusee ou impossible. Clique sur Oui dans la fenetre Windows, ou ouvre PowerShell en administrateur (clic droit, Executer en tant qu'administrateur) et relance la commande."
  }
  Write-Host ""
  Write-Host "Journal de l'installation ($InstallLog) :"
  # Seulement le journal de CETTE installation (pas celui d'un essai precedent).
  if ((Test-Path $InstallLog) -and ((Get-Item $InstallLog).LastWriteTime -ge $t0.AddSeconds(-2))) {
    Get-Content $InstallLog | Where-Object { $_ -notmatch '^\*{5,}|^(Start time|End time|Username|RunAs User|Configuration Name|Machine|Host Application|Process ID|PSVersion|PSEdition|PSCompatibleVersions|BuildVersion|CLRVersion|WSManStackVersion|PSRemotingProtocolVersion|SerializationVersion|Windows PowerShell transcript|Transcript started)' } | Select-Object -Last 25
  } else {
    Write-Host "(journal introuvable)"
  }
  exit $child.ExitCode
}

if ($Elevated) { try { Start-Transcript -Path $InstallLog -Force | Out-Null } catch {} }

$code = 0
try {
  if (-not (Test-Path $WorkerDir)) { New-Item -ItemType Directory -Force $WorkerDir | Out-Null }
  Set-Location $WorkerDir

  # 1. Arret de l'ancien worker (la tache ne tue que le cmd parent : on tue aussi node).
  Stop-ScheduledTask -TaskName $TaskName -ErrorAction SilentlyContinue
  Get-CimInstance Win32_Process -Filter "Name='node.exe'" -ErrorAction SilentlyContinue |
    Where-Object { $_.CommandLine -like "*tradovate-mcp-worker.js*" } |
    ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
  Get-CimInstance Win32_Process -Filter "Name='cmd.exe'" -ErrorAction SilentlyContinue |
    Where-Object { $_.CommandLine -like "*run-tradovate.bat*" } |
    ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
  Start-Sleep -Seconds 2

  # 2. Fichiers du worker.
  Write-Host "Telechargement du worker..."
  Invoke-WebRequest -UseBasicParsing "$Base/worker/tradovate-mcp-worker.js" -OutFile tradovate-mcp-worker.js
  Invoke-WebRequest -UseBasicParsing "$Base/extension/tradovate/core.js"    -OutFile tradovate-core.js
  Invoke-WebRequest -UseBasicParsing "$Base/worker/run-tradovate.bat"       -OutFile run-tradovate.bat

  # Node et la librairie Supabase (deja la si le worker cTrader est installe).
  $node = "node"
  if (Test-Path (Join-Path $WorkerDir "node-dist\node.exe")) { $node = Join-Path $WorkerDir "node-dist\node.exe" }
  try { & $node -v | Out-Null } catch { throw "Node.js introuvable. Installe-le : winget install -e --id OpenJS.NodeJS.LTS, rouvre PowerShell puis relance ce script." }
  if (-not (Test-Path (Join-Path $WorkerDir "node_modules\@supabase\supabase-js"))) {
    Write-Host "Installation de @supabase/supabase-js..."
    if (-not (Test-Path (Join-Path $WorkerDir "package.json"))) {
      Invoke-WebRequest -UseBasicParsing "$Base/worker/package.json" -OutFile package.json
    }
    npm install --omit=dev
  }

  # 3. Tache planifiee (remplacee proprement si elle existe deja). Elle tourne avec des
  # droits normaux (Limited), comme les taches MT5 et cTrader.
  $runBat = Join-Path $WorkerDir "run-tradovate.bat"
  Unregister-ScheduledTask -TaskName $TaskName -Confirm:$false -ErrorAction SilentlyContinue
  $action   = New-ScheduledTaskAction -Execute $runBat -WorkingDirectory $WorkerDir
  $trigger  = New-ScheduledTaskTrigger -AtLogOn
  $settings = New-ScheduledTaskSettingsSet `
    -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries `
    -MultipleInstances IgnoreNew `
    -RestartCount 999 -RestartInterval (New-TimeSpan -Minutes 1) `
    -ExecutionTimeLimit ([TimeSpan]::Zero)
  $principal = New-ScheduledTaskPrincipal -UserId "$env:USERDOMAIN\$env:USERNAME" -LogonType Interactive -RunLevel Limited
  Register-ScheduledTask -TaskName $TaskName -Action $action -Trigger $trigger -Settings $settings -Principal $principal | Out-Null
  Start-ScheduledTask -TaskName $TaskName

  Start-Sleep -Seconds 8
  Write-Host ""
  Write-Host "OK - worker Tradovate installe et lance (tache $TaskName, etat : $((Get-ScheduledTask -TaskName $TaskName).State))."
  Write-Host "Dernieres lignes du journal du worker :"
  if (Test-Path (Join-Path $WorkerDir "tradovate.log")) { Get-Content (Join-Path $WorkerDir "tradovate.log") -Tail 5 -Encoding UTF8 } else { Write-Host "(pas encore de journal)" }
  Write-Host "Suivre en direct :  Get-Content $WorkerDir\tradovate.log -Wait -Tail 20 -Encoding UTF8"
} catch {
  $code = 1
  Write-Host ""
  Write-Host "ECHEC : $($_.Exception.Message)"
} finally {
  if ($Elevated) { try { Stop-Transcript | Out-Null } catch {} }
}
exit $code
