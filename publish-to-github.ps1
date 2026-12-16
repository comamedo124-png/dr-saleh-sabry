$ErrorActionPreference = 'Stop'
$repo = 'https://github.com/comamedo124-png/dr-saleh-sabry.git'
if (-not (Test-Path '.git')) { git init }
git add .
try { git rev-parse --verify HEAD *> $null; $hasCommit = $true } catch { $hasCommit = $false }
if (-not $hasCommit) { git commit -m 'Initial pharmacy system project' }
 git branch -M main
$existing = git remote 2>$null
if ($existing -contains 'origin') { git remote set-url origin $repo } else { git remote add origin $repo }
git push -u origin main
