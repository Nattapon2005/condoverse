# Build a source + public-assets archive using an explicit allowlist.
# .env, local login notes, uploads, artifacts and live SQL dumps are not included.
param([string]$OutputName = ('CondoVerse-teacher-' + (Get-Date -Format 'yyyyMMdd-HHmmss') + '.zip'))
$ErrorActionPreference = 'Stop'
$projectRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
if ([IO.Path]::GetFileName($OutputName) -ne $OutputName -or -not $OutputName.EndsWith('.zip')) { throw 'OutputName must be a zip filename without a path.' }
$outputDir = Join-Path $projectRoot 'artifacts'
[IO.Directory]::CreateDirectory($outputDir) | Out-Null
$outputPath = Join-Path $outputDir $OutputName
$allowedFiles = @('package.json','package-lock.json','next.config.ts','next-env.d.ts','tsconfig.json','eslint.config.mjs','postcss.config.mjs','playwright.config.ts','.gitignore','.env.example','README.md','AGENTS.md')
$allowedDirectories = @('src','prisma','public','scripts','tests','docs/handoff')
$fileList = [Collections.Generic.List[IO.FileInfo]]::new()
foreach ($name in $allowedFiles) {
  $path = Join-Path $projectRoot $name
  if (Test-Path -LiteralPath $path -PathType Leaf) { $fileList.Add((Get-Item -LiteralPath $path)) }
}
foreach ($name in $allowedDirectories) {
  $path = Join-Path $projectRoot $name
  if (Test-Path -LiteralPath $path -PathType Container) {
    foreach ($item in Get-ChildItem -LiteralPath $path -File -Recurse) {
      $relative = $item.FullName.Substring($projectRoot.Length + 1).Replace('\','/')
      if ($relative -match '(^|/)(uploads|__pycache__)(/|$)' -or $item.Name -match '(^\.env($|\.)|\.local\.|\.log$|\.pyc$)' ) { continue }
      if (($item.Attributes -band [IO.FileAttributes]::ReparsePoint) -ne 0) { throw "Unexpected link: $relative" }
      $fileList.Add($item)
    }
  }
}
Add-Type -AssemblyName System.IO.Compression
$stream = [IO.File]::Open($outputPath, [IO.FileMode]::CreateNew, [IO.FileAccess]::Write)
$zip = [IO.Compression.ZipArchive]::new($stream, [IO.Compression.ZipArchiveMode]::Create)
try {
  foreach ($item in $fileList) {
    $relative = $item.FullName.Substring($projectRoot.Length + 1).Replace('\','/')
    $entry = $zip.CreateEntry('CondoVerse/' + $relative, [IO.Compression.CompressionLevel]::Fastest)
    $inputStream = $item.OpenRead()
    $entryStream = $entry.Open()
    try { $inputStream.CopyTo($entryStream) } finally { $entryStream.Dispose(); $inputStream.Dispose() }
  }
} finally { $zip.Dispose(); $stream.Dispose() }
Write-Output "Created $outputPath with $($fileList.Count) allowlisted files."
