# process status

```sh
hlpr process status [--realtime]
```

Lists the apps using the most resident memory as a simple htop-like table,
sorted by memory from high to low. Each process is counted under its nearest
app ancestor instead of its own name: nested helper processes such as embedded
WebView processes are included in the memory and CPU of the app that started
them. The walk stops at system processes (init, systemd, launchd, wininit,
services, svchost, and similar), so service trees are not merged together, and
at a process whose parent started later, which guards against recycled process
IDs. The `PROCS` column shows how many processes were summed into each row. The
table shows the top 20 apps.

`--realtime` refreshes the list every second until stopped with Ctrl+C.

Windows uses PowerShell and Windows process performance counters. Linux and
macOS use `ps`; its CPU percentage is an operating-system estimate and may
represent a lifetime average rather than current activity. Memory sums resident
working sets and may count shared memory more than once. Processes can start or
exit during collection, and processes without memory counters are skipped.