#!/bin/bash
cd "$(dirname "$0")"
o=$(bash hold.sh); c=$?
echo "$o"
[ $c = 75 ] || [ $c = 124 ] && exit $c
echo "$o" | grep -q "^triangles:" || { echo "the room check did not finish"; exit 2; }
w=$(echo "$o" | grep "^- " | grep -v "light.npy is missing\|cap-1.npy is missing\|headroom on\|the floor is not at")
[ -z "$w" ] || { echo "not expected:"; echo "$w"; exit 1; }
