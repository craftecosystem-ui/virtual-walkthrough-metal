#!/bin/bash
METAL=${METAL:-$(cd "$(dirname "${BASH_SOURCE[0]}")" && while [ ! -e light.sh ] && [ "$PWD" != / ]; do cd ..; done; pwd -W 2>/dev/null || pwd)}
cd $METAL/design/bell/lampring/make
L="bash $METAL/design/bell/lampring/make/wait.sh"; P="${PY:-python} -X utf8 -I"
$L $P lean.py ring.py web | tail -4 && $P finish.py && $L $P joints.py lamp 2>&1 | sed -n '/room.glb/,/longest/p'
cd $METAL/virtual-walkthrough-metal && $L node ../design/bell/room-check.mjs ../design/bell/lampring/trial/rooms/lamp
