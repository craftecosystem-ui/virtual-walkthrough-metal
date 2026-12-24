#!/bin/bash
cd /d/agent/work/metal/design/bell/bells/make
bash /d/agent/work/gpu.sh bells ${2:-4} nice -n 10 "/c/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --factory-startup --python scene.py -- $1 2>&1 | grep -vE "Fra:|Saved|Blender quit|DeprecationWarning|use_nodes|^$|Blender 5.2.0"
