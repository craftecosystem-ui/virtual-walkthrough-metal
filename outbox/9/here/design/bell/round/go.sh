#!/bin/bash
f=$(awk '/MemFree/{print int($2/1024)}' /proc/meminfo)
[ "$f" -lt 3072 ] && { echo "only $f MB free, not started"; exit 76; }
exec bash "$(dirname "$0")/run.sh" "$@"
