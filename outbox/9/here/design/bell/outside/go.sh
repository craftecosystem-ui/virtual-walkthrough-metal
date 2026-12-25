#!/bin/bash
cd "$(dirname "$0")"
j=$1; shift
up() { local d=$PWD; while [ ! -e "$d/$1" ] && [ "$d" != / ]; do d=$(dirname "$d"); done; echo "$d/$1"; }
B=${BLENDER:-blender}
mkdir -p renders
l=$(tr -d ' \n\r' < jobs/$j.json | sed -n 's/.*"limit":\([0-9]*\).*/\1/p')
l=${LIMIT:-${l:-3600}}
bash "$(up gpu.sh)" outside ${GB:-6} timeout -k 20 $l "$B" -b --factory-startup --python-exit-code 3 -P scene.py -- jobs/$j.json > renders/$j.log 2>&1
c=$?
grep "SHOT\|BAKE\|CAP\|ROOM\|STEP\|Error\|line \|no graphics card" renders/$j.log | cut -c1-260
if [ $c = 124 ] || [ $c = 137 ]; then
  echo "ENDED: $j was longer than its limit of $l s. It stood at: $(grep "^STEP\|^BEGIN" renders/$j.log | tail -1)" | tee -a renders/$j.log
  exit 124
fi
[ $c = 75 ] && { echo "PAUSED: $j is not finished, nothing is lost; run the same command again" | tee -a renders/$j.log; exit 75; }
[ $c = 0 ] || { echo "ENDED: $j broke off with exit $c" | tee -a renders/$j.log; exit $c; }
if grep -q '"shots"' jobs/$j.json; then PYTHONIOENCODING=utf-8 "${PY:-python}" -X utf8 finish.py jobs/$j.json "$@"; fi
