# app list

List installed apps, each shown with its repo manager, for example `curl [apt]` or `rustdesk-bin [paru]`. The same name or ID from different managers is listed once per manager.

## Usage

```bash
hlpr app list
```

Checks available tools: winget, Chocolatey, and Scoop on Windows; Homebrew formulas and casks on macOS; dpkg, RPM/DNF, pacman, paru, zypper, snap, flatpak, and Homebrew on Linux. The list includes packages these tools report, including system packages. On Arch, paru reports foreign (AUR) packages only, so AUR packages do not duplicate the pacman listing.

On Debian/Ubuntu, only dpkg entries with `installed` status are included; removed packages with leftover configuration files are omitted. RPM packages are assigned to DNF only when its frontend is usable. Zypper lists packages rather than patches or patterns.

Shows ten names per page. In a terminal, use Right arrow or `n` for the next page, Left arrow or `p` for the previous page, and `q` or Esc to quit. When piped, only the first ten names are printed.
