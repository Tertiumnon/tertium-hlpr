import { describe, expect, test } from 'bun:test'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { dockerInstallCommand, menuFor, moveSelection, parseTool, piInstallCommand, selectsTool, toolArgs, updateProfile, updatePsReadLineProfile, utilityInstallCommand } from './install.js'

describe('install', () => {
  test('recognizes an existing oh-my-zsh installation without running the installer', () => {
    const zshDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hlpr-oh-my-zsh-'))
    try {
      fs.writeFileSync(path.join(zshDir, 'oh-my-zsh.sh'), '')
      const result = spawnSync(process.execPath, [path.join(import.meta.dir, 'install.ts'), '--name=oh-my-zsh'], {
        encoding: 'utf8', env: { ...process.env, ZSH: zshDir },
      })
      expect(result.status).toBe(0)
      expect(result.stdout).toContain('already installed')
    } finally {
      fs.rmSync(zshDir, { recursive: true, force: true })
    }
  })

  test('rejects extra arguments for every tool before installing', () => {
    const result = spawnSync(process.execPath, [path.join(import.meta.dir, 'install.ts'), '--name=tldr', 'extra'], { encoding: 'utf8' })
    expect(result.status).toBe(1)
    expect(result.stderr).toContain('Unknown or misplaced argument: extra')
  })

  test('menu lists only tools that install on the platform', () => {
    const names = (platform: string) => menuFor(platform).map(([tool]) => tool)
    expect(names('win32')).toEqual(['oh-my-posh', 'starship', 'psreadline', 'pstop', 'docker', 'fastfetch', 'tldr', 'claude-cli', 'codex-cli', 'copilot-cli', 'pi'])
    expect(names('darwin')).toEqual(['docker', 'oh-my-zsh', 'htop', 'fastfetch', 'tldr', 'claude-cli', 'codex-cli', 'copilot-cli', 'pi'])
    expect(names('linux')).toEqual(['docker', 'oh-my-zsh', 'htop', 'fastfetch', 'tldr', 'claude-cli', 'codex-cli', 'copilot-cli', 'pi'])
  })

  test('accepts --name and rejects invalid arguments', () => {
    expect(toolArgs(['--name=codex-cli'])).toBe('codex-cli')
    expect(toolArgs([])).toBeUndefined()
    expect(() => toolArgs(['-name', 'codex-cli'])).toThrow()
    expect(() => toolArgs(['--name='])).toThrow()
  })

  test('arrow selection wraps at both ends', () => {
    expect(moveSelection(0, 'up', 9)).toBe(8)
    expect(moveSelection(8, 'down', 9)).toBe(0)
    expect(moveSelection(3, 'down', 9)).toBe(4)
  })

  test('selects with Enter or Space, not horizontal arrows', () => {
    expect(selectsTool('', 'return')).toBe(true)
    expect(selectsTool(' ', 'space')).toBe(true)
    expect(selectsTool('', 'left')).toBe(false)
    expect(selectsTool('', 'right')).toBe(false)
  })

  test('adds PSReadLine completion and history predictions once', () => {
    const configured = updatePsReadLineProfile('$env:EDITOR = "code"\n')
    expect(configured).toBe('$env:EDITOR = "code"\nSet-PSReadLineKeyHandler -Key Tab -Function MenuComplete\nif ($Host.UI.SupportsVirtualTerminal -and -not [Console]::IsOutputRedirected) {\n    Set-PSReadLineOption -PredictionSource History\n    Set-PSReadLineOption -PredictionViewStyle ListView\n}\n')
    expect(updatePsReadLineProfile(configured)).toBe(configured)
    expect(updatePsReadLineProfile('Set-PSReadLineOption -PredictionSource History\n')).toContain('    Set-PSReadLineOption -PredictionViewStyle ListView\n')
  })
  test('switches prompt initialization without changing other profile lines', () => {
    const profile = '$env:EDITOR = "code"\nInvoke-Expression (&starship init powershell)\n'
    expect(updateProfile(profile, 'oh-my-posh')).toBe('$env:EDITOR = "code"\noh-my-posh init pwsh | Invoke-Expression\n')
  })

  test('recognizes additional tool names', () => {
    expect(parseTool('PSReadLine')).toBe('psreadline')
    expect(parseTool('pstop')).toBe('pstop')
    expect(parseTool('Docker')).toBe('docker')
    expect(parseTool('oh-my-zsh')).toBe('oh-my-zsh')
    expect(parseTool('node')).toBeUndefined()
    expect(parseTool('TLDR')).toBe('tldr')
    expect(parseTool('Claude-CLI')).toBe('claude-cli')
    expect(parseTool('constructor')).toBeUndefined()
    expect(parseTool('HTOP')).toBe('htop')
    expect(parseTool('Fastfetch')).toBe('fastfetch')
    expect(parseTool('pi')).toBe('pi')
    expect(parseTool('Pi-Bolt')).toBe('pi')
  })

  test('installs htop and fastfetch with the selected native package manager', () => {
    expect(utilityInstallCommand('fastfetch', 'winget')).toEqual({ command: 'winget', args: ['install', '--id', 'Fastfetch-cli.Fastfetch', '--exact'] })
    expect(utilityInstallCommand('fastfetch', 'scoop')).toEqual({ command: 'cmd.exe', args: ['/d', '/c', 'scoop', 'install', 'fastfetch'] })
    expect(utilityInstallCommand('htop', 'brew')).toEqual({ command: 'brew', args: ['install', 'htop'] })
    expect(utilityInstallCommand('htop', 'apt-get')).toEqual({ command: 'sudo', args: ['apt-get', 'install', 'htop'] })
    expect(utilityInstallCommand('fastfetch', 'dnf')).toEqual({ command: 'sudo', args: ['dnf', 'install', 'fastfetch'] })
    expect(utilityInstallCommand('htop', 'pacman')).toEqual({ command: 'sudo', args: ['pacman', '-S', 'htop'] })
    expect(() => utilityInstallCommand('htop', 'winget')).toThrow('macOS and Linux')
  })

  test('installs Pi-Bolt on Windows and Pi from npm elsewhere', () => {
    expect(piInstallCommand('win32')).toEqual({
      command: 'powershell.exe',
      args: ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', 'irm https://pi-bolt.opensec.in/install.ps1 | iex'],
      env: { PIBOLT_YES: '1', PIBOLT_EXTENSIONS: 'no' },
    })
    expect(piInstallCommand('win32', 'pwsh').command).toBe('pwsh')
    expect(piInstallCommand('darwin')).toEqual({ command: 'npm', args: ['install', '--global', '@earendil-works/pi-coding-agent'] })
    expect(piInstallCommand('linux')).toEqual({ command: 'npm', args: ['install', '--global', '@earendil-works/pi-coding-agent'] })
  })

  test('installs Docker Desktop or the Linux engine package', () => {
    expect(dockerInstallCommand('winget')).toEqual({ command: 'winget', args: ['install', '--id', 'Docker.DockerDesktop', '--exact'] })
    expect(dockerInstallCommand('brew')).toEqual({ command: 'brew', args: ['install', '--cask', 'docker'] })
    expect(dockerInstallCommand('apt-get')).toEqual({ command: 'sudo', args: ['apt-get', 'install', 'docker.io'] })
    expect(dockerInstallCommand('dnf')).toEqual({ command: 'sudo', args: ['dnf', 'install', 'moby-engine', 'docker-cli'] })
    expect(dockerInstallCommand('pacman')).toEqual({ command: 'sudo', args: ['pacman', '-S', 'docker'] })
    expect(() => dockerInstallCommand('scoop')).toThrow('not supported')
  })
})
