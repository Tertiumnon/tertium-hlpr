# Install the system tools hlpr's tests and build need on Windows, via winget.
# Only missing tools are installed; afterwards `bun install` runs in the repo root.
$ErrorActionPreference = 'Stop'

if (-not (Get-Command winget -ErrorAction SilentlyContinue)) {
    throw "winget is required: https://learn.microsoft.com/en-us/windows/package-manager/winget/"
}

$packages = @(
    @{ Id = 'Git.Git';        Command = 'git' }
    @{ Id = 'OpenJS.NodeJS.LTS'; Command = 'node' }
    @{ Id = 'Oven-sh.Bun';    Command = 'bun' }
)
foreach ($package in $packages) {
    if (-not (Get-Command $package.Command -ErrorAction SilentlyContinue)) {
        winget install --id $package.Id --accept-package-agreements --accept-source-agreements
    }
}

# Make freshly installed tools visible to this session (new terminals see them too).
$env:PATH = "$env:ProgramFiles\Git\bin;$env:ProgramFiles\nodejs;$env:USERPROFILE\.bun\bin;$env:PATH"

Set-Location (Resolve-Path (Join-Path $PSScriptRoot '..\..'))
bun install