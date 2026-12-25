#!/bin/bash
METAL=${METAL:-$(cd "$(dirname "${BASH_SOURCE[0]}")" && while [ ! -e light.sh ] && [ "$PWD" != / ]; do cd ..; done; pwd -W 2>/dev/null || pwd)}
H="$(cd "$(dirname "$0")/.." && pwd -W)"
exec bash $METAL/gpu.sh round "${2:-7.5}" nice -n 10 "${BLENDER:-blender}" --background --factory-startup --python "$H/make/scene.py" -- "$H/jobs/$1.json"
