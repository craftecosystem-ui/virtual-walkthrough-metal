#!/bin/bash
METAL=${METAL:-$(cd "$(dirname "${BASH_SOURCE[0]}")" && while [ ! -e light.sh ] && [ "$PWD" != / ]; do cd ..; done; pwd -W 2>/dev/null || pwd)}
cd $METAL/design/bell/lampring/make
L="bash $METAL/design/bell/lampring/make/wait.sh"; P="${PY:-python} -X utf8 -I"; M=$METAL/virtual-walkthrough-metal/node_modules
rm -f ../reckon/{direct,bounce}*.f32
$L $P prepare.py || exit
for k in 0 1 2 3; do $L node light.mjs $M ../reckon direct $k 4 | tail -1 || exit; done
for k in 0 1; do $L node light.mjs $M ../reckon bounce $k 2 | tail -1 || exit; done
$L $P read.py dark
