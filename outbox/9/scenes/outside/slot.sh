#!/bin/bash
cd "$(dirname "$0")"
B="/c/Program Files/Blender Foundation/Blender 5.2/blender.exe"
while f=$(ls -tr pending/*.job 2>/dev/null | head -1); [ -n "$f" ]; do
  n=$(basename "$f" .job); s=$(cat "$f"); mv "$f" "pending/$n.running"
  "$B" -b --factory-startup -P "$s" -- "$(cygpath -m "$PWD")/jobs/$n.json" > "renders/$n.log" 2>&1
  echo "$n $(date -u +%T) $(grep -c "SHOT\|TILE\|BAKE" "renders/$n.log")" >> pending/done.txt
  rm -f "pending/$n.running"
done
