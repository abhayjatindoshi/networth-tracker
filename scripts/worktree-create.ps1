<#
.SYNOPSIS
    Create a git worktree for parallel development.

.DESCRIPTION
    Creates a new git worktree branched from the specified base branch,
    installs dependencies, and opens it in a new VS Code window.

.PARAMETER Name
    Name for the worktree (used as branch and folder name).

.PARAMETER BaseBranch
    Branch to create the worktree from. Defaults to 'main'.

.PARAMETER NoOpen
    Skip opening the worktree in VS Code.

.EXAMPLE
    .\worktree-create.ps1 -Name "feat/auth-setup"
    .\worktree-create.ps1 -Name "feat/dashboard-page" -BaseBranch "develop"
#>

param(
    [Parameter(Mandatory = $true)]
    [ValidatePattern('^[a-zA-Z0-9/_-]+$')]
    [string]$Name,

    [string]$BaseBranch = "main",

    [switch]$NoOpen
)

$ErrorActionPreference = "Stop"

$RepoRoot = git rev-parse --show-toplevel 2>$null
if (-not $RepoRoot) {
    Write-Error "Not inside a git repository."
    exit 1
}

$WorktreeDir = Join-Path (Split-Path $RepoRoot -Parent) "worktrees" ($Name -replace '/', '-')
$BranchName = $Name

if (Test-Path $WorktreeDir) {
    Write-Error "Worktree directory already exists: $WorktreeDir"
    exit 1
}

Write-Host "Creating worktree '$BranchName' at $WorktreeDir from $BaseBranch..." -ForegroundColor Cyan

# Create the worktree with a new branch
git worktree add -b $BranchName $WorktreeDir $BaseBranch
if ($LASTEXITCODE -ne 0) {
    Write-Error "Failed to create worktree."
    exit 1
}

Write-Host "Worktree created successfully." -ForegroundColor Green

# Install dependencies if package manager lock file exists
Push-Location $WorktreeDir
try {
    if (Test-Path "pnpm-lock.yaml") {
        Write-Host "Installing dependencies with pnpm..." -ForegroundColor Cyan
        pnpm install --frozen-lockfile
    }
    elseif (Test-Path "yarn.lock") {
        Write-Host "Installing dependencies with yarn..." -ForegroundColor Cyan
        yarn install --frozen-lockfile
    }
    elseif (Test-Path "package-lock.json") {
        Write-Host "Installing dependencies with npm..." -ForegroundColor Cyan
        npm ci
    }
    elseif (Test-Path "requirements.txt") {
        Write-Host "Installing Python dependencies..." -ForegroundColor Cyan
        pip install -r requirements.txt
    }
}
finally {
    Pop-Location
}

# Open in VS Code
if (-not $NoOpen) {
    Write-Host "Opening in VS Code..." -ForegroundColor Cyan
    code $WorktreeDir
}

Write-Host ""
Write-Host "Worktree ready:" -ForegroundColor Green
Write-Host "  Path:   $WorktreeDir"
Write-Host "  Branch: $BranchName"
Write-Host "  Base:   $BaseBranch"
