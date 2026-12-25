#!/bin/bash
METAL=${METAL:-$(cd "$(dirname "${BASH_SOURCE[0]}")" && while [ ! -e light.sh ] && [ "$PWD" != / ]; do cd ..; done; pwd -W 2>/dev/null || pwd)}
cd "$(dirname "$0")/../.." || exit 1
H=design/hall P="${PYTHON:-python} -X utf8" L="bash $METAL/light.sh crown"
fresh() { [ "$1" -nt "$2" ] || { echo "$1 is not newer than $2: run the card job first"; exit 1; }; }
check() { (cd virtual-walkthrough-metal && $L node ../design/bell/room-check.mjs ../web/rooms/$1); }
steps() { cp $H/room-steps/light-new.npy $H/room-steps/light.npy; $L $P $H/make/steps.py export && cp $H/room-steps/light.npy $H/room-steps/cap-1.npy web/rooms/last-steps/ && check last-steps; }
case $1 in
last) fresh $H/room-steps-next/light-new.npy $H/shapes/steps-next/lamps.npy; fresh $H/room-steps-next/cap-1.npy $H/room-steps-next/light-raw.npy
  mkdir -p temp/steps-approved && mv $H/shapes/steps temp/steps-approved/shapes && mv $H/room-steps temp/steps-approved/room-steps && mv $H/shapes/steps-next $H/shapes/steps && mv $H/room-steps-next $H/room-steps && steps ;;
lift) fresh $H/room-steps/light-new.npy $H/shapes/steps/lamps.npy; fresh $H/room-steps/cap-1.npy $H/room-steps/light-raw.npy; steps ;;
crown) fresh $H/room/light-new.npy $H/room/light.npy; cp $H/room/light-new.npy $H/room/light.npy; cp $H/room/light.npy $H/room/cap-1.npy web/rooms/crown/; $L $P $H/make/room.py; check crown ;;
lip) fresh $H/room-lip/light-new.npy $H/shapes/web/lip.npz; $L $P $H/make/lip.py && cp $H/room/light.npy web/rooms/crown/ && check crown ;;
*) echo "last | lift | crown | lip"; exit 1 ;;
esac
