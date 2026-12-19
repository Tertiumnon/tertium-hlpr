# process status

```sh
hlpr process status [--realtime]
```

Lists the apps using the most resident memory as a simple htop-like table,
sorted by memory from high to low. Processes are grouped by executable name, so
nested helper processes that share the app's executable are included in its
memory and CPU totals; the `PROCS` column shows how many processes were summed
into each row. Helpers built as separate executables are listed separately. The
table shows the top 20 apps.

`--realtime` refreshes the list every second until stopped with Ctrl+C.

Windows uses PowerShell and Windows process performance counters. Linux and
macOS use `ps`; its CPU percentage is an operating-system estimate and may
represent a lifetime average rather than current activity. Memory sums resident
working sets and may count shared memory more than once. Processes can start or
exit during collection, and processes without memory counters are skipped.