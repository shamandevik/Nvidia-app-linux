#!/bin/sh
# Installer for an unpacked copy of NVIDIA App Linux.
set -eu
cd "$(dirname "$(readlink -f "$0")")"
if ! command -v python3 >/dev/null 2>&1; then
    echo 'Нужен Python 3.10 или новее.' >&2
    exit 1
fi
exec python3 -I -B ./setup_linux.py "$@"
