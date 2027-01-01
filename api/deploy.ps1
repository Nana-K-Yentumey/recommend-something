# Reads secrets from .env.local by name and deploys. Never prints them.
# Run with: powershell -ExecutionPolicy Bypass -File .\deploy.ps1
$vals = @{}
Get-Content "$PSScriptRoot\.env.local" | Where-Object { $_.Trim() -and -not $_.TrimStart().StartsWith("#") } | ForEach-Object {
  $p = $_ -split '=', 2
  $vals[$p[0].Trim()] = $p[1].Trim()
}
foreach ($k in "TMDB_TOKEN", "BOOKS_API_KEY", "OPEN_LIBRARY_CONTACT") {
  if (-not $vals[$k]) { Write-Host "$k is missing in .env.local - not deploying"; exit 1 }
}
$overrides = "TmdbToken=$($vals['TMDB_TOKEN'])", "BooksApiKey=$($vals['BOOKS_API_KEY'])", "OpenLibraryContact=$($vals['OPEN_LIBRARY_CONTACT'])"
if ($vals["ALERT_EMAIL"]) { $overrides += "AlertEmail=$($vals['ALERT_EMAIL'])" }
Push-Location $PSScriptRoot
sam build
if ($LASTEXITCODE -ne 0) { Pop-Location; Write-Host "sam build failed - not deploying"; exit 1 }
# Uploads every file again: SAM would skip one that is there, even if someone replaced it.
sam deploy --force-upload --no-fail-on-empty-changeset --parameter-overrides $overrides
$code = $LASTEXITCODE
Pop-Location
exit $code
