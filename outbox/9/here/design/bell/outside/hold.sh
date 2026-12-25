#!/bin/bash
cd "$(dirname "$0")"
up() { local d=$PWD; while [ ! -e "$d/$1" ] && [ "$d" != / ]; do d=$(dirname "$d"); done; echo "$d/$1"; }
L=$(up light.sh); M=$(dirname "$(up virtual-walkthrough-metal/package.json)")
cd "$M" && UV_THREADPOOL_SIZE=1 bash "$L" outside timeout 110 node --max-old-space-size=1200 ../design/bell/room-check.mjs "../web/rooms/${1:-outside}" < /dev/null
