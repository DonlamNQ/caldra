# Caldra - installe (ou met a jour) le worker Tradovate / NinjaTrader sur le VPS Windows.
#
# Une seule commande, PowerShell sur le VPS :
#   irm https://raw.githubusercontent.com/DonlamNQ/caldra/main/worker/install-tradovate-task.ps1 -OutFile $env:TEMP\tv.ps1; powershell -ExecutionPolicy Bypass -File $env:TEMP\tv.ps1
#
# Ce que fait le script (relancable sans risque, c'est aussi la mise a jour) :
#   1. arrete l'ancien worker Tradovate s'il tourne (tache + processus node orphelins) ;
#   2. telecharge tradovate-mcp-worker.js, tradovate-core.js et run-tradovate.bat dans
#      le dossier du worker cTrader (C:\caldra-ctrader, il reutilise son node_modules) ;
#   3. complete le .env : MT5_ENC_KEY copie depuis C:\caldra-worker\.env s'il manque
#      (meme cle que Vercel, sert a dechiffrer les jetons NinjaTrader) ;
#   4. cree la tache planifiee CaldraTradovateWorker (demarrage auto + anti-crash) et la lance.
#
# UN SEUL worker Tradovate doit tourner : deux exemplaires renouvelleraient le meme jeton
# et NinjaTrader retirerait l'autorisation (rotation du refresh token).

param(
  [string]$WorkerDir = "C:\caldra-ctrader",
  [string]$Mt5Env    = "C:\caldra-worker\.env",
  [string]$Base      = "https://raw.githubusercontent.com/DonlamNQ/caldra/main"
)

$ErrorActionPreference = "Stop"
$TaskName = "CaldraTradovateWorker"

# 0. Verifications d'abord : ce script s'execute sur le VPS Caldra (dossier C:\caldra-ctrader
# avec son .env, ou C:\caldra-worker\.env pour y prendre les cles). Ailleurs, il s'arrete
# ici sans rien telecharger ni installer.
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
$toAdd = @()
foreach ($name in @("SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", "MT5_ENC_KEY")) {
  if (Get-EnvValue $envText $name) { continue }
  $val = Get-EnvValue $mt5Text $name
  if (-not $val) { throw "$name introuvable dans $envFile ni dans $Mt5Env. Ce script s'execute sur le VPS Caldra ; sinon ajoute $name=... (meme valeur que Vercel) dans $envFile puis relance." }
  $toAdd += "$name=$val"
}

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

# 3. .env complete (les valeurs ne sont jamais affichees).
if (-not (Test-Path $envFile)) { New-Item -ItemType File $envFile | Out-Null }
foreach ($line in $toAdd) {
  Add-Content -Path $envFile -Value "`r`n$line" -Encoding ASCII
  Write-Host ("{0} copie depuis {1}." -f ($line.Split("=")[0]), $Mt5Env)
}
if (-not (Get-EnvValue (Get-Content $envFile -Raw) "CALDRA_INGEST_URL")) {
  Add-Content -Path $envFile -Value "`r`nCALDRA_INGEST_URL=https://caldra-sable.vercel.app/api/ingest" -Encoding ASCII
}

# 4. Tache planifiee (remplacee proprement si elle existe deja).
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

Start-Sleep -Seconds 6
Write-Host ""
Write-Host "OK - worker Tradovate installe et lance (tache $TaskName)."
Write-Host "Dernieres lignes du journal :"
if (Test-Path (Join-Path $WorkerDir "tradovate.log")) { Get-Content (Join-Path $WorkerDir "tradovate.log") -Tail 5 }
Write-Host "Suivre en direct :  Get-Content $WorkerDir\tradovate.log -Wait -Tail 20"
