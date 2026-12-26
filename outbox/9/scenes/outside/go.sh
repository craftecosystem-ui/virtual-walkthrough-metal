#!/bin/bash
j=$1; shift
cd "$(dirname "$0")"
"${BLENDER:-blender}" -b --factory-startup -P scene.py -- "$PWD/jobs/$j.json" > renders/$j.log 2>&1
grep -v "^Fra\|^$\|Deprec\|use_nodes\|Saved" renders/$j.log | tail -14 | cut -c1-260
PYTHONIOENCODING=utf-8 ../../../venv/Scripts/python.exe -X utf8 finish.py jobs/$j.json "$@"
if [ -n "$SHEET" ]; then PYTHONIOENCODING=utf-8 ../../../venv/Scripts/python.exe -X utf8 -I -c "
import sys, math
from PIL import Image
n = sys.argv[2].split(',')
f = [Image.open(f'renders/{sys.argv[1]}-{q}.png') for q in n]
w, h = f[0].size
s = Image.new('RGB', (w * 2, h * math.ceil(len(n) / 2)))
for i, a in enumerate(f): s.paste(a, (w * (i % 2), h * (i // 2)))
s.save(f'renders/{sys.argv[1]}.jpg', quality=92)" $j $SHEET; fi
