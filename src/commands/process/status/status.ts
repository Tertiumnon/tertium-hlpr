#!/usr/bin/env node
import { execFileSync } from 'node:child_process'
import { basename } from 'node:path'

// @description List apps using the most memory, with nested processes included

const TOP_LIMIT = 20

interface ProcessUsage {
  pid: number
  ppid: number
  name: string
  cpu: number
  memory: number
  startedAt?: number
}

export interface MemoryGroup {
  name: string
  cpu: number
  memory: number
  procs: number
}

const SYSTEM_PROCESS_NAMES = new Set(['system', 'system idle process', 'smss.exe', 'csrss.exe', 'wininit.exe', 'services.exe', 'lsass.exe', 'lsaiso.exe', 'svchost.exe', 'winlogon.exe', 'init', 'systemd', 'launchd', 'kernel_task'])

const isSystemProcess = (name: string): boolean => SYSTEM_PROCESS_NAMES.has(basename(name).toLowerCase())

export const appRootOf = (row: ProcessUsage, byPid: Map<number, ProcessUsage>): ProcessUsage => {
  const seen = new Set<number>([row.pid])
  let current = row
  if (isSystemProcess(current.name)) return current
  for (;;) {
    const parent = byPid.get(current.ppid)
    if (!parent || seen.has(parent.pid) || isSystemProcess(parent.name)) return current
    if (current.startedAt !== undefined && parent.startedAt !== undefined && parent.startedAt > current.startedAt) return current
    seen.add(parent.pid)
    current = parent
  }
}

export const aggregate = (rows: ProcessUsage[]): MemoryGroup[] => {
  const byPid = new Map(rows.filter(row => typeof row.memory === 'number' && Number.isFinite(row.memory)).map(row => [row.pid, row]))
  const groups = new Map<string, MemoryGroup>()
  for (const row of byPid.values()) {
    const name = basename(appRootOf(row, byPid).name)
    const group = groups.get(name) ?? { name, cpu: 0, memory: 0, procs: 0 }
    group.memory += row.memory
    group.cpu += typeof row.cpu === 'number' && Number.isFinite(row.cpu) ? row.cpu : 0
    group.procs += 1
    groups.set(name, group)
  }
  return [...groups.values()].sort((a, b) => b.memory - a.memory)
}

export const formatTable = (groups: MemoryGroup[], limit = TOP_LIMIT): string => {
  const top = groups.slice(0, limit)
  const lines = [`${'MEM (MiB)'.padStart(10)}  ${'CPU %'.padStart(6)}  ${'PROCS'.padStart(5)}  NAME`]
  for (const { name, cpu, memory, procs } of top) {
    lines.push(`${(memory / 1024 / 1024).toFixed(1).padStart(10)}  ${cpu.toFixed(1).padStart(6)}  ${String(procs).padStart(5)}  ${name}`)
  }
  if (groups.length > top.length) lines.push(`Top ${limit} of ${groups.length} apps by memory`)
  return lines.join('\n')
}

export const parseUnix = (output: string): ProcessUsage[] => output.trim().split(/\r?\n/).map(line => {
  const match = line.match(/^\s*(\d+)\s+(\d+)\s+([\d.]+)\s+(\d+)\s+(.+)$/)
  if (!match) throw new Error('Cannot parse process information from ps')
  return { pid: Number(match[1]), ppid: Number(match[2]), cpu: Number(match[3]), memory: Number(match[4]) * 1024, name: match[5] }
})

const list = (): ProcessUsage[] => {
  if (process.platform !== 'win32') return parseUnix(execFileSync('ps', ['-eo', 'pid=,ppid=,pcpu=,rss=,comm='], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }))
  const script = `$ErrorActionPreference = 'Stop'; $processes = @(Get-CimInstance Win32_Process); $perf = @{}; Get-CimInstance Win32_PerfFormattedData_PerfProc_Process | ForEach-Object { $perf[[int]$_.IDProcess] = $_.PercentProcessorTime }; $rows = @($processes | ForEach-Object { @{ pid = $_.ProcessId; ppid = $_.ParentProcessId; name = $_.Name; cpu = $perf[[int]$_.ProcessId]; memory = $_.WorkingSetSize; started = [int64]([DateTimeOffset]$_.CreationDate).ToUnixTimeMilliseconds() } }); ConvertTo-Json -InputObject $rows -Compress`
  return JSON.parse(execFileSync('powershell', ['-NoProfile', '-Command', script], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })) as ProcessUsage[]
}

const render = (realtime: boolean): void => {
  const table = formatTable(aggregate(list()))
  process.stdout.write(realtime ? '\u001b[2J\u001b[H' : '')
  console.log(table)
  if (realtime) console.log(`Updated ${new Date().toLocaleTimeString()} · refreshes every second, Ctrl+C to exit`)
}

const usage = () => {
  console.log('Usage: hlpr process status [--realtime]')
  console.log('Alias: hlpr process info [--realtime]')
  console.log('List the apps using the most memory, including nested processes, as a simple htop-like table.')
  console.log('--realtime  Refresh the list every second until stopped with Ctrl+C')
}

if (import.meta.url.endsWith(process.argv[1]?.replace(/\\/g, '/'))) {
  const args = process.argv.slice(2)
  if (args.includes('--help') || args.includes('-h')) {
    usage()
  } else if (args.length === 0 || args.every(arg => arg === '--realtime')) {
    const realtime = args.includes('--realtime')
    const refresh = (): void => {
      try {
        render(realtime)
        if (realtime) setTimeout(refresh, 1000)
      } catch (error) {
        console.error(`Error: ${error instanceof Error ? error.message : error}`)
        process.exitCode = 1
      }
    }
    refresh()
  } else {
    console.error(`Error: unexpected argument "${args[0]}"`)
    usage()
    process.exitCode = 1
  }
}