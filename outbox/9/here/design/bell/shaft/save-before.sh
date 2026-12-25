#!/bin/bash
cd "$(dirname "$0")" || exit 1
R=../../../web/rooms; T=$R/before-gates; K=keep/before-gates
mkdir -p $T || exit 1
for k in mouth house market field voice body sky lamp; do
  [ -d $T/shaft-$k ] && continue
  grep -q '"shut:' $R/shaft-$k/room.json && { echo "shaft-$k is exported with the new gates already, nothing saved"; exit 1; }
  rm -rf $T/part && cp -rp $R/shaft-$k $T/part && cp -p web-shaft-$k.npz web-shaft-$k-power.npy $K/ && mv $T/part $T/shaft-$k || exit 1
done
echo "saved: $(ls -d $T/shaft-* | wc -l) of 8 rooms"
