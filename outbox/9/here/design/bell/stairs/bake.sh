#!/bin/bash
METAL=${METAL:-$(cd "$(dirname "${BASH_SOURCE[0]}")" && while [ ! -e light.sh ] && [ "$PWD" != / ]; do cd ..; done; pwd -W 2>/dev/null || pwd)}
cd "$(dirname "$0")" || exit 1
[ -f "jobs/bake-$1.json" ] || { echo "no jobs/bake-$1.json: run jobs.py first"; exit 1; }
mkdir -p renders
bash $METAL/gpu.sh metal-stairs 8 "${BLENDER:-blender}" --background --factory-startup --python-exit-code 1 --python scene.py -- "jobs/bake-$1.json" > "renders/bake-$1.log" 2>&1; c=$?
grep -E "^(BAKE|CAP|PEAK|Error|Traceback)" "renders/bake-$1.log"; echo "== bake $1: exit $c"; exit $c
