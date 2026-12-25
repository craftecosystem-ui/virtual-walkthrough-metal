#!/bin/bash
METAL=${METAL:-$(cd "$(dirname "${BASH_SOURCE[0]}")" && while [ ! -e light.sh ] && [ "$PWD" != / ]; do cd ..; done; pwd -W 2>/dev/null || pwd)}
cd "$(dirname "$0")"
${GATE:-bash $METAL/gpu.sh bells} ${2:-4} nice -n 10 "${BLENDER:-blender}" --background --factory-startup --python scene.py -- $1 2>&1 | grep -vE "Fra:|Saved|Blender quit|DeprecationWarning|use_nodes|^$|Blender 5.2.0"
exit ${PIPESTATUS[0]}
