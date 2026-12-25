#!/bin/bash
METAL=${METAL:-$(cd "$(dirname "${BASH_SOURCE[0]}")" && while [ ! -e light.sh ] && [ "$PWD" != / ]; do cd ..; done; pwd -W 2>/dev/null || pwd)}
cd $METAL/design/bell/lampring/make
bash $METAL/gpu.sh metal-lampring ${2:-13} nice -n 10 "${BLENDER:-blender}" --background --factory-startup --python scene.py -- ../jobs/$1.json 2>&1 | grep -vE "Fra:|Saved|Blender quit|DeprecationWarning|use_nodes|^$|Blender 5.2.0"
