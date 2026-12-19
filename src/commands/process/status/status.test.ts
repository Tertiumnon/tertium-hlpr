import { expect, test } from 'bun:test'
import { spawnSync } from 'node:child_process'
import path from 'node:path'
import { aggregate, formatTable, parseUnix } from './status.js'

test('merges nested processes into the nearest app ancestor and sorts by memory', () => {
  const rows = parseUnix('1 0 10.5 100 /usr/bin/app\n2 1 2.0 50 msedgewebview2\n3 2 0.5 25 msedgewebview2\n4 0 3.0 200 /usr/bin/firefox\n5 4 0.0 1 firefox')
  expect(aggregate(rows)).toEqual([
    { name: 'firefox', cpu: 3, memory: 201 * 1024, procs: 2 },
    { name: 'app', cpu: 13, memory: 175 * 1024, procs: 3 },
  ])
})

test('does not let system processes absorb their children', () => {
  const rows = [
    { pid: 10, ppid: 1, name: 'services.exe', cpu: 0, memory: 10 * 1024 },
    { pid: 11, ppid: 10, name: 'service.exe', cpu: 1, memory: 20 * 1024 },
    { pid: 12, ppid: 11, name: 'worker.exe', cpu: 1, memory: 30 * 1024 },
    { pid: 13, ppid: 11, name: 'svchost.exe', cpu: 0, memory: 40 * 1024 },
    { pid: 14, ppid: 13, name: 'hosted.exe', cpu: 0, memory: 50 * 1024 },
  ]
  expect(aggregate(rows)).toEqual([
    { name: 'service.exe', cpu: 2, memory: 50 * 1024, procs: 2 },
    { name: 'hosted.exe', cpu: 0, memory: 50 * 1024, procs: 1 },
    { name: 'svchost.exe', cpu: 0, memory: 40 * 1024, procs: 1 },
    { name: 'services.exe', cpu: 0, memory: 10 * 1024, procs: 1 },
  ])
})

test('does not merge a child under a parent that started after it (recycled PIDs)', () => {
  const rows = [
    { pid: 10, ppid: 0, name: 'explorer.exe', cpu: 1, memory: 100 * 1024, startedAt: 2000 },
    { pid: 20, ppid: 10, name: 'app.exe', cpu: 1, memory: 50 * 1024, startedAt: 1000 },
    { pid: 30, ppid: 10, name: 'helper.exe', cpu: 1, memory: 10 * 1024, startedAt: 3000 },
  ]
  expect(aggregate(rows)).toEqual([
    { name: 'explorer.exe', cpu: 2, memory: 110 * 1024, procs: 2 },
    { name: 'app.exe', cpu: 1, memory: 50 * 1024, procs: 1 },
  ])
})

test('formats a top list and skips rows without memory', () => {
  const groups = aggregate([
    { pid: 1, ppid: 0, name: 'chrome.exe', cpu: 4.2, memory: 100 * 1024 * 1024 },
    { pid: 2, ppid: 1, name: 'chrome.exe', cpu: 1.1, memory: 10 * 1024 * 1024 },
    { pid: 3, ppid: 0, name: 'node.exe', cpu: null as unknown as number, memory: 20 * 1024 * 1024 },
    { pid: 4, ppid: 0, name: 'ghost.exe', cpu: 0, memory: null as unknown as number },
  ])
  expect(formatTable(groups)).toBe(' MEM (MiB)   CPU %  PROCS  NAME\n     110.0     5.3      2  chrome.exe\n      20.0     0.0      1  node.exe')
  expect(() => parseUnix('invalid')).toThrow('Cannot parse')
})

test('reports unexpected arguments and invalid CLI arguments', () => {
  const result = spawnSync(process.execPath, [path.join(import.meta.dir, 'status.ts'), '--name=browser'], { encoding: 'utf8' })
  expect(result.status).toBe(1)
  expect(result.stderr).toContain('unexpected argument "--name=browser"')
})