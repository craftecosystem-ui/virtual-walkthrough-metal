#!/bin/bash
cd "$(dirname "$0")"
nice -n 10 "${BLENDER:-blender}" --background --factory-startup --python scene.py -- ../jobs/$1 2>&1 | grep -vE "Fra:|Saved|Blender quit|DeprecationWarning|use_nodes|^$|Blender 5.2.0"
