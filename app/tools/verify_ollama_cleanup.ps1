#Requires -Version 7.0
# Three smoke checks, or one paired pilot when PairedHome is supplied.
param([Parameter(Mandatory)][ValidatePattern('^[a-f0-9]{64}$')][string]$Digest,
      [string]$PairedHome,
      [ValidateSet('a','b')][string]$Batch)
if ($Batch -and !$PairedHome) { throw 'Batch requires PairedHome' }
$ErrorActionPreference = 'Stop'
if (!$IsWindows) { throw 'Windows only' }
$port = 11435
function Test-LocalListener {
  [Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties().GetActiveTcpListeners().Port -contains $port
}
function Read-LocalApi($endpoint) {
  Invoke-RestMethod "http://127.0.0.1:11435/api/$endpoint" -NoProxy -MaximumRedirection 0 -TimeoutSec 3
}
function New-LocalProcess($exe, $arguments) {
  $info = [Diagnostics.ProcessStartInfo]::new()
  $info.FileName = (Get-Command $exe -CommandType Application | Select-Object -First 1).Source
  $info.WorkingDirectory = Split-Path $PSScriptRoot
  $info.Arguments = $arguments
  $info.UseShellExecute = $false
  $info.CreateNoWindow = $true
  $info.RedirectStandardError = $true
  $info.RedirectStandardOutput = $true
  $info.Environment.Clear()
  foreach ($key in 'SystemRoot','USERPROFILE','TEMP','TMP','LOCALAPPDATA','PATH','APPDATA','OLLAMA_MODELS') {
    $value = [Environment]::GetEnvironmentVariable($key)
    if ($value) { $info.Environment[$key] = $value }
  }
  return $info
}
function Get-ChildrenOf($parent) {
  Get-CimInstance Win32_Process -Filter "ParentProcessId = $parent" -Property ProcessId,Name,ParentProcessId
}
$cases = 'complete','cancel','timeout'
if ($PairedHome) {
  if (![IO.Path]::IsPathFullyQualified($PairedHome)) { throw 'Use an absolute path for pilot evidence' }
  New-Item -ItemType Directory -Path $PairedHome -ErrorAction Stop | Out-Null
  $cases = @('paired')
}
foreach ($case in $cases) {
  if (Test-LocalListener) { throw 'Port 11435 busy' }
  $server = New-LocalProcess ollama.exe 'serve'
  $server.Environment['OLLAMA_HOST'] = '127.0.0.1:11435'
  $server.Environment['OLLAMA_NO_CLOUD'] = '1'
  $client = $null
  $seen = @{}
  $proc = [Diagnostics.Process]::Start($server)
  try {
    $stderrTask = $proc.StandardError.ReadToEndAsync()
    $stdoutTask = $proc.StandardOutput.ReadToEndAsync()
    for ($i=0; $i -lt 100 -and !(Test-LocalListener) -and !$proc.HasExited; $i++) { Start-Sleep -Milliseconds 100 }
    $listener = @(Get-NetTCPConnection -LocalPort $port -State Listen)
    if ($listener.Count -ne 1 -or $listener[0].OwningProcess -ne $proc.Id -or $listener[0].LocalAddress -ne '127.0.0.1') { throw 'Unexpected listener' }
    if ((Read-LocalApi status).cloud.disabled -ne $true) { throw 'Cloud not disabled' }
    $pin = @((Read-LocalApi tags).models | Where-Object name -eq 'llama3.2:latest')
    if ($pin.Count -ne 1 -or $pin[0].digest -ne $Digest -or @((Read-LocalApi ps).models).Count) { throw 'Preflight failed' }
    $baseline = @(Get-ChildrenOf $proc.Id)
    if (@($baseline | Where-Object Name -ne 'conhost.exe').Count) { throw 'Unexpected child before request' }
    Write-Output "$case server=$($proc.Id) version=$((Read-LocalApi version).version) cloudDisabled=true loaded=0 console=$($baseline.ProcessId)"
    $tool = if ($PairedHome) { 'run_local_pilot' } else { 'verify_ollama_cleanup' }
    $run = New-LocalProcess node.exe "node_modules/vite-node/vite-node.mjs --config vitest.config.ts tools/$tool.ts"
    if ($PairedHome) {
      $run.Environment['TEACH_PAIRED_HOME'] = $PairedHome
      if ($Batch) { $run.Environment['TEACH_PILOT_BATCH'] = $Batch.ToLowerInvariant() }
      $next = 1
    }
    $run.Environment['TEACH_CLEANUP_CASE'] = $case
    $run.Environment['TEACH_CLEANUP_DIGEST'] = $Digest
    $client = [Diagnostics.Process]::Start($run)
    $result = $client.StandardOutput.ReadToEndAsync()
    $errors = $client.StandardError.ReadToEndAsync()
    $watch = [Diagnostics.Stopwatch]::StartNew()
    do {
      $children = @(Get-ChildrenOf $proc.Id)
      foreach ($child in $children) { $seen[[string]$child.ProcessId] = $child.Name }
      if ($PairedHome -and (Test-Path -LiteralPath (Join-Path $PairedHome "check-$next"))) {
        $listener = @(Get-NetTCPConnection -LocalPort $port -State Listen)
        if ($proc.HasExited -or $listener.Count -ne 1 -or $listener[0].OwningProcess -ne $proc.Id -or
            $listener[0].LocalAddress -ne '127.0.0.1') { throw 'Lost isolated listener' }
        $workers = @(Get-ChildrenOf $proc.Id | Where-Object { $_.Name -ne 'conhost.exe' -or $_.ProcessId -notin $baseline.ProcessId })
        $answer = if ($workers.Count) { 'busy' } else { 'idle' }
        Write-Output "Owner check $next $answer $($workers.Name -join ',')"
        New-Item -ItemType File -Path (Join-Path $PairedHome "$answer-$next") | Out-Null
        $next++
      }
      if ($watch.ElapsedMilliseconds -gt $(if ($PairedHome) { 200000 } else { 60000 })) { throw 'Client watchdog' }
    } until ($client.WaitForExit(25))
    $result.Result
    if ($client.ExitCode -or $result.Result -notmatch 'END_MS=(\d+)') { throw "Client failed $($errors.Result)" }
    $ended = [long]$Matches[1]
    $clean = 0
    do {
      $loaded = (Read-LocalApi ps).models
      if ($null -eq $loaded) { throw 'Missing inventory' }
      $children = @(Get-ChildrenOf $proc.Id)
      foreach ($child in $children) { $seen[[string]$child.ProcessId] = $child.Name }
      $workers = @($children | Where-Object { $_.Name -ne 'conhost.exe' -or $_.ProcessId -notin $baseline.ProcessId })
      $elapsed = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds() - $ended
      if ($elapsed -gt 5000) { throw "Cleanup over five seconds: loaded=$($loaded.Count) worker=$($workers.ProcessId)" }
      if ($loaded.Count -or $workers.Count) { $clean = 0 } else { $clean++ }
      if ($clean -lt 3) { Start-Sleep -Milliseconds 150 }
    } until ($clean -eq 3)
    Write-Output "Three clean samples by ${elapsed}ms, observed children=$($seen | ConvertTo-Json -Compress)"
  } finally {
    if ($client -and !$client.HasExited) { $client.Kill($true) }
    if (!$proc.HasExited) { $proc.Kill($true) }
    if (!$proc.WaitForExit(5000) -or (Test-LocalListener)) { throw 'Listener cleanup failed' }
    $requests = @($stdoutTask.Result -split "`n" | Where-Object { $_ -match 'POST.*api/generate' })
    $requests
    foreach ($id in $seen.Keys) { if (Get-Process -Id $id -ErrorAction SilentlyContinue) { throw "Child $id still present" } }
    Write-Output "$case temporary tree gone, port closed"
  }
  $status = if ($case -in 'complete','paired') { 200 } else { 499 }
  $expected = if ($Batch) { 10 } elseif ($PairedHome) { 4 } else { 1 }
  if ($requests.Count -ne $expected -or @($requests | Where-Object { $_ -notmatch "\|\s*$status\s*\|" }).Count) {
    throw 'Unexpected generation count or HTTP status'
  }
}
