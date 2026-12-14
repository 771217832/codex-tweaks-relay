$ErrorActionPreference = 'Stop'
$src = Split-Path -Parent $PSScriptRoot
$manifest = Get-Content -LiteralPath (Join-Path $src 'package.json') -Raw -Encoding utf8 | ConvertFrom-Json
$dist = Join-Path $src 'dist'
New-Item -ItemType Directory -Force -Path $dist | Out-Null
$dest = Join-Path $dist ('ct-relay-' + $manifest.version + '.zip')
$parts = @('package.json','README.md','DESIGN.md','TECHNICAL.md','src/adapter.js','src/index.js','src/theme.css','docs/relay.png','docs/relay-editable.svg')
$zip = [System.IO.Compression.ZipArchive]::new([System.IO.File]::Create($dest),[System.IO.Compression.ZipArchiveMode]::Create)
try {
  foreach ($name in $parts) {
    $item = Get-Item -LiteralPath (Join-Path $src $name)
    if ($item.LinkType -or !$item.Length) { throw "Invalid input file $name" }
    [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $item.FullName, $name) | Out-Null
  }
} finally { $zip.Dispose() }
$zip = [System.IO.Compression.ZipFile]::OpenRead($dest)
try {
  $stream = [System.IO.StreamReader]::new($zip.GetEntry('package.json').Open())
  try { $info = $stream.ReadToEnd() | ConvertFrom-Json } finally { $stream.Dispose() }
  if ($info.codexTweaks.apiVersion -ne 3 -or !$zip.GetEntry($info.codexTweaks.entrypoints.renderer) -or $zip.Entries.Count -ne $parts.Count) { throw 'Package verification failed' }
  Write-Output ("Verified " + $dest + " (" + $zip.Entries.Count + " files)")
} finally { $zip.Dispose() }
