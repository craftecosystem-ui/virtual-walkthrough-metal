#!/bin/bash
METAL=${METAL:-$(cd "$(dirname "${BASH_SOURCE[0]}")" && while [ ! -e light.sh ] && [ "$PWD" != / ]; do cd ..; done; pwd -W 2>/dev/null || pwd)}
H="$(cd "$(dirname "$0")" && pwd -W)"
L="bash $METAL/light.sh round"
bash "$H/run.sh" joints.py round; [ $? = 75 ] && exit 75
cd $METAL/virtual-walkthrough-metal || exit 1
$L node "$H/../room-check.mjs" "$H/out/rooms/round"
$L node "$H/make/gaps.mjs"
$L node "$H/make/gaps.mjs" broken | head -2
