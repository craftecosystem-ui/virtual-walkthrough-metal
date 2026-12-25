#!/bin/bash
METAL=${METAL:-$(cd "$(dirname "${BASH_SOURCE[0]}")" && while [ ! -e light.sh ] && [ "$PWD" != / ]; do cd ..; done; pwd -W 2>/dev/null || pwd)}
cd "$(dirname "$0")"
M=$(cd ../../../.. && pwd)
SMALL=${SMALL-bash $METAL/light.sh bells}
N=../shapes/bidri/next
stop() { [ "$1" = 75 ] && { echo "later: no free place"; exit 75; }; echo "stopped: $2"; exit 1; }
fresh() { for f in light.npy cap-1.npy beams.json; do [ $N/$f -nt $N/room.glb ] || return 1; done; }
if [ "$1" != final ]; then
  $SMALL node unpack.mjs "$M/tools/sketch" "$M/web/pieces" ../works 81a15818 4d4dfba6 6469bce9 a61a3ecc d31e7161 4ec3a01b de059263 0fd4f91f 88430fc4 717a24b2 || stop $? "works not unpacked"
  fresh || bash run.sh bake-bidri.json 10 || stop $? "bake"
  fresh || stop 1 "light, panorama or lamps are not newer than the shapes"
  $SMALL bash one.sh finish.py bidri || stop $? "finish.py"
  (cd "$M/virtual-walkthrough-metal" && $SMALL node ../design/bell/room-check.mjs ../web/rooms/bidri)
fi
touch "$N/start"
bash run.sh bidri-final.json 14 || stop $? "final picture"
[ ../renders/bidri-final.png -nt "$N/start" ] && echo "picture: renders/bidri-final.png" || { echo "stopped: no final picture"; exit 1; }
