#!/bin/bash
cd "$(dirname "$0")"
export PYTHONIOENCODING=utf-8 PYTHONDONTWRITEBYTECODE=1
P=${PYTHON:-python}
$P -X utf8 bidri_wall.py hem
for k in ${@:-0 1 2 3 4 5 6 7}; do nice -n 10 $P -X utf8 bidri_wall.py $k > ../see/wall$k.log 2>&1 & done
wait
for k in ${@:-0 1 2 3 4 5 6 7}; do tail -n 2 ../see/wall$k.log; done
