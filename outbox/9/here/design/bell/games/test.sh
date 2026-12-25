#!/bin/bash
METAL=${METAL:-$(cd "$(dirname "${BASH_SOURCE[0]}")" && while [ ! -e light.sh ] && [ "$PWD" != / ]; do cd ..; done; pwd -W 2>/dev/null || pwd)}
cd $METAL/virtual-walkthrough-metal || exit 1
G=$METAL/design/bell/games
TSX_TSCONFIG_PATH=$(cygpath -m $G/tsconfig.json) bash $METAL/light.sh games node_modules/.bin/tsx --test $G/tests/*.test.ts || exit $?
out=$(bash $METAL/light.sh games node node_modules/@typescript/native/lib/tsc.js --noEmit -p $G/tsconfig.json 2>&1); s=$?; echo "$out"
[ $s -eq 75 ] && { echo "types not checked"; exit 75; }
if echo "$out" | grep -q 'bell/games'; then echo "types broken in the games"; exit 1; fi
[ $s -eq 0 ] && { echo "types hold"; exit 0; }
if echo "$out" | grep -q '^src/.*error TS'; then echo "types hold in the games, faults elsewhere in the museum"; exit 0; fi
echo "the type check did not run"; exit $s
