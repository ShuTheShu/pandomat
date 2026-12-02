# Pandomat: a small local web server for the downloaded app (ADR-127).
# Started by "Pandomat starten (Windows).cmd". Needs nothing but Windows PowerShell 5.1 (built into
# Windows 10 and 11). Serves the folder ..\app on http://localhost:8317/ only, never to the network.
#
# The port is fixed on purpose: the browser keeps progress per address (scheme, host and port).
# A different port would look like a different app with empty storage.
param([int]$Port = 8317, [switch]$NoBrowser)

$ErrorActionPreference = 'Stop'
$root = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\app'))
$url = "http://localhost:$Port/"

$types = @{
  '.html'        = 'text/html; charset=utf-8'
  '.js'          = 'text/javascript; charset=utf-8'
  '.mjs'         = 'text/javascript; charset=utf-8'
  '.css'         = 'text/css; charset=utf-8'
  '.json'        = 'application/json; charset=utf-8'
  '.webmanifest' = 'application/manifest+json; charset=utf-8'
  '.svg'         = 'image/svg+xml'
  '.png'         = 'image/png'
  '.jpg'         = 'image/jpeg'
  '.webp'        = 'image/webp'
  '.ico'         = 'image/x-icon'
  '.woff2'       = 'font/woff2'
  '.woff'        = 'font/woff'
  '.txt'         = 'text/plain; charset=utf-8'
}

if (-not (Test-Path -LiteralPath (Join-Path $root 'index.html'))) {
  Write-Host "Der Ordner 'app' mit index.html fehlt neben diesem Skript: $root" -ForegroundColor Red
  Write-Host 'Bitte die ZIP-Datei vollständig entpacken und den Ordner nicht umbauen.'
  exit 1
}

$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add($url)
try {
  $listener.Start()
} catch {
  Write-Host "Port $Port ist schon belegt." -ForegroundColor Red
  Write-Host "Läuft Pandomat schon in einem anderen Fenster? Dann im Browser $url öffnen."
  Write-Host 'Sonst das andere Programm beenden, das diesen Port benutzt, und es noch einmal versuchen.'
  exit 1
}

Write-Host ''
Write-Host "  Pandomat läuft: $url" -ForegroundColor Green
Write-Host '  Zum Beenden dieses Fenster schließen (oder Strg+C drücken).'
Write-Host ''
if (-not $NoBrowser) { Start-Process $url }

function Send-Response($response, [int]$status, [byte[]]$body, [string]$type, [bool]$head = $false) {
  $response.StatusCode = $status
  $response.ContentType = $type
  $response.Headers['Cache-Control'] = 'no-cache'
  $response.Headers['X-Content-Type-Options'] = 'nosniff'
  $response.Headers['Referrer-Policy'] = 'no-referrer'
  $response.ContentLength64 = $body.Length
  if (-not $head) { $response.OutputStream.Write($body, 0, $body.Length) }
}

try {
  while ($listener.IsListening) {
    # Wait in short slices so Ctrl+C can stop the script between them.
    $next = $listener.GetContextAsync()
    while (-not $next.AsyncWaitHandle.WaitOne(500)) { }
    $context = $next.Result
    $response = $context.Response
    try {
      $method = $context.Request.HttpMethod
      $path = [Uri]::UnescapeDataString($context.Request.Url.AbsolutePath)
      if ($path.EndsWith('/')) { $path += 'index.html' }
      $file = [IO.Path]::GetFullPath((Join-Path $root $path.TrimStart('/')))
      $inside = $file.StartsWith($root + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase)
      if ($method -ne 'GET' -and $method -ne 'HEAD') {
        Send-Response $response 405 ([Text.Encoding]::UTF8.GetBytes('Method not allowed')) 'text/plain; charset=utf-8'
      } elseif (-not $inside -or -not (Test-Path -LiteralPath $file -PathType Leaf)) {
        Send-Response $response 404 ([Text.Encoding]::UTF8.GetBytes('Not found')) 'text/plain; charset=utf-8'
      } else {
        $type = $types[[IO.Path]::GetExtension($file).ToLowerInvariant()]
        if ($null -eq $type) { $type = 'application/octet-stream' }
        Send-Response $response 200 ([IO.File]::ReadAllBytes($file)) $type ($method -eq 'HEAD')
      }
    } catch {
      # A browser that closes a connection early is no reason to stop serving.
    } finally {
      $response.Close()
    }
  }
} finally {
  $listener.Stop()
  $listener.Close()
}
