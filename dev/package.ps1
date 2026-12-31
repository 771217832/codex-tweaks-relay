param([switch]$Development)
$ErrorActionPreference = 'Stop'
$src = Split-Path -Parent $PSScriptRoot
$manifest = Get-Content -LiteralPath (Join-Path $src 'package.json') -Raw -Encoding utf8 | ConvertFrom-Json
$dist = Join-Path $src 'dist'
New-Item -ItemType Directory -Force -Path $dist | Out-Null
$suffix = if ($Development) { '-dev' } else { '' }
$dest = Join-Path $dist ('ct-relay-' + $manifest.version + $suffix + '.zip')
if (!$Development -and (Test-Path -LiteralPath $dest)) { throw 'Release ZIP already exists. Use -Development or bump the release version.' }
$parts = @('package.json','README.md','DESIGN.md','TECHNICAL.md','src/adapter.js','src/index.js','src/theme.css','docs/relay-05.png','docs/relay.png','docs/relay-editable.svg')
$parts += @('docs/FONT-LICENSES.txt','docs/relay-06-inputs.png')
$parts += @('docs/USAGE.md','docs/relay-workspace.png','docs/relay-progress.png')
$parts += @('LICENSE','THIRD_PARTY_NOTICES.md','README.en.md','CHANGELOG.md','SECURITY.md','CONTRIBUTING.md')
$zip = [System.IO.Compression.ZipArchive]::new([System.IO.File]::Create($dest),[System.IO.Compression.ZipArchiveMode]::Create)
try {
  foreach ($name in $parts) {
    $item = Get-Item -LiteralPath (Join-Path $src $name)
    if ($item.LinkType -or !$item.Length) { throw "Invalid input file $name" }
    if ($name -eq 'DESIGN.md') {
      # Keep the installation archive independent of source-only demo pages.
      $text = Get-Content -LiteralPath $item.FullName -Raw -Encoding utf8
      foreach ($file in @('RELAY.html','docs/RELAY-Universal.html','docs/RELAY-Overview.png')) {
        $text = $text.Replace("]($file)", "]($($manifest.homepage)/blob/main/$file)")
      }
      $writer = [System.IO.StreamWriter]::new($zip.CreateEntry($name).Open())
      try { $writer.Write($text) } finally { $writer.Dispose() }
      continue
    }
    [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $item.FullName, $name) | Out-Null
  }
} finally { $zip.Dispose() }
$zip = [System.IO.Compression.ZipFile]::OpenRead($dest)
try {
  $stream = [System.IO.StreamReader]::new($zip.GetEntry('package.json').Open())
  try { $info = $stream.ReadToEnd() | ConvertFrom-Json } finally { $stream.Dispose() }
  if ($info.codexTweaks.apiVersion -ne 3 -or !$zip.GetEntry($info.codexTweaks.entrypoints.renderer) -or $zip.Entries.Count -ne $parts.Count) { throw 'Package verification failed' }
  if ($info.license -ne 'MIT' -or !$zip.GetEntry('LICENSE') -or !$zip.GetEntry('THIRD_PARTY_NOTICES.md') -or !$zip.GetEntry('docs/FONT-LICENSES.txt')) { throw 'Missing license notices' }
  foreach ($entry in $zip.Entries | Where-Object { $_.FullName.EndsWith('.md') }) {
    $reader = [System.IO.StreamReader]::new($entry.Open())
    try { $body = $reader.ReadToEnd() } finally { $reader.Dispose() }
    $base = [uri]("https://archive.invalid/" + $entry.FullName)
    foreach ($link in [regex]::Matches($body, '\]\(([^)]+)\)')) {
      $url = [uri]::new($base, $link.Groups[1].Value)
      if ($url.Host -eq $base.Host -and !$zip.GetEntry($url.AbsolutePath.TrimStart('/'))) {
        throw "Broken package link in $($entry.FullName) $url"
      }
    }
  }
  Write-Output ("Verified " + $dest + " (" + $zip.Entries.Count + " files)")
} finally { $zip.Dispose() }
