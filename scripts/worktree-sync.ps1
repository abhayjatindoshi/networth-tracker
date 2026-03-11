<#
.SYNOPSIS
    Sync a worktree with the latest changes from the base branch.

.DESCRIPTION
    Pulls latest changes from the base branch and rebases the worktree branch on top.
    Useful before starting new work or before merging.

.PARAMETER WorktreePath
    Path to the worktree directory. Defaults to current directory.

.PARAMETER BaseBranch
    Branch to sync from. Defaults to 'main'.

.EXAMPLE
    .\worktree-sync.ps1
    .\worktree-sync.ps1 -WorktreePath "C:\worktrees\feat-auth" -BaseBranch "develop"
#>

param(
    [string]$WorktreePath = ".",
    [string]$BaseBranch = "main"
)

$ErrorActionPreference = "Stop"

Push-Location $WorktreePath
try {
    $CurrentBranch = git branch --show-current
    if (-not $CurrentBranch) {
        Write-Error "Not on a branch in $WorktreePath"
        exit 1
    }

    Write-Host "Syncing '$CurrentBranch' with '$BaseBranch'..." -ForegroundColor Cyan

    # Fetch latest
    git fetch origin $BaseBranch
    if ($LASTEXITCODE -ne 0) {
        Write-Error "Failed to fetch from origin."
        exit 1
    }

    # Check for uncommitted changes
    $Status = git status --porcelain
    if ($Status) {
        Write-Host "Stashing uncommitted changes..." -ForegroundColor Yellow
        git stash push -m "worktree-sync auto-stash"
        $Stashed = $true
    }

    # Rebase on base branch
    git rebase "origin/$BaseBranch"
    if ($LASTEXITCODE -ne 0) {
        Write-Host "Rebase conflict detected. Aborting rebase." -ForegroundColor Red
        git rebase --abort
        if ($Stashed) {
            git stash pop
        }
        Write-Error "Rebase failed due to conflicts. Resolve manually or merge instead."
        exit 1
    }

    # Restore stashed changes
    if ($Stashed) {
        Write-Host "Restoring stashed changes..." -ForegroundColor Cyan
        git stash pop
    }

    Write-Host "Sync complete. '$CurrentBranch' is up to date with '$BaseBranch'." -ForegroundColor Green
}
finally {
    Pop-Location
}
