# Opens the site in the default browser once the local server answers.
# Used by run.bat; runs in its own minimised window so it never blocks the server.
#   powershell -File scripts\open-when-ready.ps1 -Url http://localhost:3000 -TimeoutSec 240
param(
  [string]$Url = 'http://localhost:3000',
  [int]$TimeoutSec = 240
)

$deadline = (Get-Date).AddSeconds($TimeoutSec)
while ((Get-Date) -lt $deadline) {
  try {
    Invoke-WebRequest -Uri $Url -UseBasicParsing -TimeoutSec 5 -Method Head | Out-Null
    break
  } catch [System.Net.WebException] {
    # Any HTTP response (even 404/500) means the server is listening.
    if ($_.Exception.Response) { break }
  } catch { }
  Start-Sleep -Milliseconds 1000
}
Start-Process $Url
