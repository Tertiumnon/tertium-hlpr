#!/usr/bin/env bash
# Install the system tools hlpr's tests and build need, for one platform.
# Usage: install-deps.sh <linux|macos>
#   linux: detects the distro's package manager (pacman, apt-get, dnf, zypper, apk)
#   macos: Homebrew
# Only missing tools are installed; afterwards `bun install` runs in the repo root.
set -euo pipefail

platform="${1:-}"
case "$platform" in
  linux) [ "$(uname -s)" = "Linux" ] || { echo "install:deps:linux only runs on Linux" >&2; exit 1; } ;;
  macos) [ "$(uname -s)" = "Darwin" ] || { echo "install:deps:macos only runs on macOS" >&2; exit 1; } ;;
  *) echo "Usage: install-deps.sh <linux|macos>" >&2; exit 1 ;;
esac

repo_root="$(cd "$(dirname "$0")/../.." && pwd)"

if [ "$platform" = "macos" ]; then
  command -v brew >/dev/null 2>&1 || { echo "Homebrew is required: https://brew.sh" >&2; exit 1; }
  # zsh is built into macOS; image commands use built-in sips, so no ImageMagick needed.
  brew install git node bun
  PATH="$(brew --prefix)/bin:$PATH"
  cd "$repo_root" && bun install
  exit 0
fi

# --- Linux: pick the package manager, then install only what is missing ---
manager=""
for candidate in pacman apt-get dnf zypper apk; do
  if command -v "$candidate" >/dev/null 2>&1; then manager="$candidate"; break; fi
done
[ -n "$manager" ] || { echo "No supported package manager found (pacman, apt-get, dnf, zypper, apk)" >&2; exit 1; }

# Check the actual binaries (imagemagick -> convert/identify, iproute2 -> ss).
binaries=(git node npm convert ss zsh lsof bun)
missing=()
for binary in "${binaries[@]}"; do
  command -v "$binary" >/dev/null 2>&1 || missing+=("$binary")
done

if [ "${#missing[@]}" -gt 0 ]; then
  case "$manager" in
    pacman) pkgs=(git nodejs npm bun imagemagick iproute2 zsh lsof) ;;
    apt-get) pkgs=(git nodejs npm imagemagick iproute2 zsh lsof) ;;
    dnf) pkgs=(git nodejs npm ImageMagick iproute zsh lsof) ;;
    zypper) pkgs=(git nodejs npm ImageMagick iproute2 zsh lsof) ;;
    apk) pkgs=(git nodejs npm imagemagick iproute2 zsh lsof) ;;
  esac
  if [ "$(id -u)" -ne 0 ]; then
    command -v sudo >/dev/null 2>&1 || { echo "sudo is required to install: ${missing[*]}" >&2; exit 1; }
    SUDO=sudo
  else
    SUDO=""
  fi
  case "$manager" in
    pacman) $SUDO pacman -S --noconfirm --needed "${pkgs[@]}" ;;
    apt-get) $SUDO apt-get update && $SUDO apt-get install -y "${pkgs[@]}" ;;
    dnf) $SUDO dnf install -y "${pkgs[@]}" ;;
    zypper) $SUDO zypper install -y "${pkgs[@]}" ;;
    apk) $SUDO apk add "${pkgs[@]}" ;;
  esac
  # Distros without a bun package: install Bun from its official script.
  if ! command -v bun >/dev/null 2>&1; then
    curl -fsSL https://bun.sh/install | bash
    export PATH="$HOME/.bun/bin:$PATH"
  fi
else
  echo "All system tools already present: ${binaries[*]}"
fi

cd "$repo_root" && bun install