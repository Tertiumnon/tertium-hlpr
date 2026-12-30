#!/usr/bin/env node
import { parseFlags } from '../../../core/args.js'
import { appWithManager, installedApps, matchingApps, remoteApps, uniqueApps, type App } from '../../../core/command/apps.js'

// @description Find installed apps or remote packages by part of their name

function matchingAppLabels(apps: App[], name: string): string[] {
  return uniqueApps(matchingApps(apps, name))
    .sort((a, b) => a.name.localeCompare(b.name) || a.manager.localeCompare(b.manager))
    .map(appWithManager)
}

// Both installed and remote listings always carry the repo manager.
export const matchingInstalledApps = matchingAppLabels
export const matchingRemoteApps = matchingAppLabels

function main(): void {
  const args = process.argv.slice(2)
  if (args.length === 1 && (args[0] === '-h' || args[0] === '--help')) {
    console.log('Usage: hlpr app search --name=<name> [-remote]\nAlias: hlpr app find --name=<name> [-remote]')
    console.log('Scoop searches configured buckets only; add extras with: scoop bucket add extras')
    console.log('Remote Homebrew results distinguish formulae and casks; Linux searches formulae only.')
    return
  }
  const values = parseFlags(args, ['-name'], ['-remote'])
  const name = values['-name']
  if (typeof name !== 'string' || !name.trim()) throw new Error('Usage: hlpr app search --name=<name> [-remote]')
  const remote = values['-remote'] === true
  const matches = remote
    ? matchingRemoteApps(remoteApps(process.platform, name), name)
    : matchingInstalledApps(installedApps(process.platform), name)
  if (matches.length) console.log(matches.join('\n'))
  else console.log(remote ? `No remote packages found matching "${name}".` : `No installed apps found matching "${name}".`)
}

if (import.meta.url.endsWith(process.argv[1]?.replace(/\\/g, '/'))) {
  try { main() } catch (error) {
    console.error(`Error: ${error instanceof Error ? error.message : error}`)
    process.exitCode = 1
  }
}
