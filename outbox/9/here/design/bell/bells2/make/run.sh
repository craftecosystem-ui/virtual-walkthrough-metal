#!/bin/bash
METAL=${METAL:-$(cd "$(dirname "${BASH_SOURCE[0]}")" && while [ ! -e light.sh ] && [ "$PWD" != / ]; do cd ..; done; pwd -W 2>/dev/null || pwd)}
cd $METAL/design/bell/bells2/make
bash $METAL/gpu.sh bells2 ${2:-7.5} nice -n 10 "${BLENDER:-blender}" --background --factory-startup --python scene.py -- ../jobs/$1 2>&1 | grep -vE "Fra:|Saved|Blender quit|DeprecationWarning|use_nodes|^$|Blender 5.2.0"
r=${PIPESTATUS[0]}
b=$(sed -n 's/.*"bell": *"\([a-z-]*\)".*/\1/p' ../jobs/$1 | head -1)
for c in ../trial/rooms/$b/check.txt ../../../../web/rooms/$b/check.txt; do
  [ -f "$c" ] || continue
  if [ "../shapes/$b/next/room.glb" -nt "$c" ]; then echo "$c is older than the shapes: run room-check.mjs again"; continue; fi
  if grep "the sky is seen" "$c"; then echo "the pictures are kept, but the shell is open: red"; [ "$r" = 0 ] && r=1; fi
done
exit $r
