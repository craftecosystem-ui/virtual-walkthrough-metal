#!/bin/bash
METAL=${METAL:-$(cd "$(dirname "${BASH_SOURCE[0]}")" && while [ ! -e light.sh ] && [ "$PWD" != / ]; do cd ..; done; pwd -W 2>/dev/null || pwd)}
cd "$(dirname "$0")" || exit 1
while IFS= read -r step <&3; do
  [ -z "$step" ] && { sed -i 1d "$1"; continue; }
  case "$step" in
    room-check\ *) set -- "$1" $step; (cd $METAL/virtual-walkthrough-metal && bash $METAL/light.sh stairs node --max-old-space-size=1200 ../design/bell/room-check-next.mjs "../design/bell/stairs/trial/rooms/$3" $4 < /dev/null); c=$? ;;
    node\ *) set -- "$1" $step; (cd $METAL/virtual-walkthrough-metal && PACK_HANDS=1 bash $METAL/light.sh stairs node --max-old-space-size=1200 "../design/bell/stairs/make/$3" $4 $5 < /dev/null); c=$? ;;
    *) bash go.sh $step < /dev/null; c=$? ;;
  esac
  [ $c -eq 75 ] && { echo "== gate closed, stopped before: $step"; exit 75; }
  echo "== $step: exit $c"
  [ "$step" = syntax.py ] && [ $c -ne 0 ] && exit 1
  sed -i 1d "$1"
done 3< <(cat "$1")
