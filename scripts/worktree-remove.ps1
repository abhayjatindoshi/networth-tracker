<#
.SYNOPSIS
    Remove a git worktree and clean up its branch.

.DESCRIPTION
    Removes the worktree directory, prunes the worktree reference,
    and optionally deletes the associated branch.

.PARAMETER Name
    Name of the worktree (matches the folder name pattern used during creation).

.PARAMETER KeepBranch
    Don't delete the branch after removing the worktree.

.EXAMPLE
    .\worktree-remove.ps1 -Name "feat/auth-setup"
    .\worktree-remove.ps1 -Name "feat/dashboard-page" -KeepBranch
#>

param(
    [Parameter(Mandatory = $true)]
    [string]$Name,

    [switch]$KeepBranch
)

$ErrorActionPreference = "Stop"

$RepoRoot = git rev-parse --show-toplevel 2>$null
if (-not $RepoRoot) {
    Write-Error "Not inside a git repository."
    exit 1
}

$FolderName = $Name -replace '/', '-'
$WorktreeDir = Join-Path (Split-Path $RepoRoot -Parent) "worktrees" $FolderName

if (-not (Test-Path $WorktreeDir)) {
    Write-Error "Worktree directory not found: $WorktreeDir"
    exit 1
}

Write-Host "Removing worktree at $WorktreeDir..." -ForegroundColor Cyan

# Remove the worktree
git worktree remove $WorktreeDir --force
if ($LASTEXITCODE -ne 0) {
    Write-Error "Failed to remove worktree."
    exit 1
}

# Prune stale worktree references
git worktree prune

# Delete the branch
if (-not $KeepBranch) {
    $BranchName = $Name
    Write-Host "Deleting branch '$BranchName'..." -ForegroundColor Cyan
    git branch -D $BranchName 2>$null
    if ($LASTEXITCODE -eq 0) {
        Write-Host "Branch '$BranchName' deleted." -ForegroundColor Green
    }
    else {
        Write-Host "Branch '$BranchName' not found or already deleted." -ForegroundColor Yellow
    }
}

Write-Host "Worktree '$Name' removed successfully." -ForegroundColor Green
