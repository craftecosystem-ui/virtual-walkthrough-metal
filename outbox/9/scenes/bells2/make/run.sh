#!/bin/bash
cd /d/agent/work/metal/design/bell/bells2/make
bash /d/agent/work/gpu.sh bells2 ${2:-7.5} nice -n 10 "/c/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --factory-startup --python scene.py -- ../jobs/$1 2>&1 | grep -vE "Fra:|Saved|Blender quit|DeprecationWarning|use_nodes|^$|Blender 5.2.0"
