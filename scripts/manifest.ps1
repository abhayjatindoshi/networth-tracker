<#
.SYNOPSIS
    Display the status of all active worktrees.

.DESCRIPTION
    Lists all git worktrees with their branch names, paths, and
    uncommitted change counts. Useful for tracking parallel work.

.EXAMPLE
    .\manifest.ps1
#>

$ErrorActionPreference = "Stop"

$RepoRoot = git rev-parse --show-toplevel 2>$null
if (-not $RepoRoot) {
    Write-Error "Not inside a git repository."
    exit 1
}

Write-Host ""
Write-Host "Active Worktrees" -ForegroundColor Cyan
Write-Host "================" -ForegroundColor Cyan
Write-Host ""

$Worktrees = git worktree list --porcelain | Out-String

# Parse worktree list
$Entries = @()
$Current = @{}

foreach ($Line in ($Worktrees -split "`n")) {
    $Line = $Line.Trim()
    if ($Line -match '^worktree (.+)$') {
        if ($Current.Count -gt 0) {
            $Entries += [PSCustomObject]$Current
        }
        $Current = @{ Path = $Matches[1]; Branch = ""; Commit = ""; Bare = $false }
    }
    elseif ($Line -match '^HEAD (.+)$') {
        $Current.Commit = $Matches[1].Substring(0, 7)
    }
    elseif ($Line -match '^branch (.+)$') {
        $Current.Branch = $Matches[1] -replace '^refs/heads/', ''
    }
    elseif ($Line -eq "bare") {
        $Current.Bare = $true
    }
}
if ($Current.Count -gt 0) {
    $Entries += [PSCustomObject]$Current
}

foreach ($Entry in $Entries) {
    if ($Entry.Bare) { continue }

    # Count uncommitted changes
    Push-Location $Entry.Path
    $Changes = (git status --porcelain 2>$null | Measure-Object).Count
    $AheadBehind = git rev-list --left-right --count "origin/main...$($Entry.Branch)" 2>$null
    Pop-Location

    $StatusIcon = if ($Changes -gt 0) { "~" } else { " " }
    $ChangesText = if ($Changes -gt 0) { " ($Changes uncommitted)" } else { "" }

    $Color = if ($Changes -gt 0) { "Yellow" } else { "Green" }

    Write-Host "  $StatusIcon " -NoNewline -ForegroundColor $Color
    Write-Host "$($Entry.Branch)" -NoNewline -ForegroundColor White
    Write-Host "$ChangesText" -NoNewline -ForegroundColor $Color
    Write-Host ""
    Write-Host "    Path:   $($Entry.Path)" -ForegroundColor DarkGray
    Write-Host "    Commit: $($Entry.Commit)" -ForegroundColor DarkGray
    Write-Host ""
}

$Total = ($Entries | Where-Object { -not $_.Bare }).Count
Write-Host "Total: $Total worktree(s)" -ForegroundColor Cyan
