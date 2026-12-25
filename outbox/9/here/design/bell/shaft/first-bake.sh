#!/bin/bash
cd "$(dirname "$0")" || exit 1
export PYTHONDONTWRITEBYTECODE=1 OMP_NUM_THREADS=2 OPENBLAS_NUM_THREADS=2
PY="${PY:-python} -X utf8"
B="${BLENDER:-blender}"
OUT=renders/first-bake.txt
say() { echo "$(date +%T) $*" | tee -a "$OUT"; }
part() {
  local name=$1 log=$2 most=$3 t=$(date +%s) c; shift 3
  timeout "$most" "$@" > "$log" 2>&1; c=$?
  grep "^skin\|SHOT\|BAKE\|BEAMS\|PEAK\|Error\|Traceback" "$log" >> "$OUT"
  say "$name: $(( $(date +%s) - t )) s, exit $c"
  return $c
}
OUT=renders/$1.txt
: > "$OUT"; T=$(date +%s); say "start $1"
case "$1" in
  skins)
    for k in deck sand side under rest; do part "gong $k" renders/skin-$k.log 120 $PY gong_web.py pics $k || exit 1; done
    part "post" renders/skin-post.log 120 $PY shaft_skins.py post pierced || exit 1
    part "gong room" renders/gong.log 120 $PY gong_web.py ;;
  look)
    rm -f renders/n-?.png
    part "sand" renders/skin-sand.log 120 $PY gong_web.py pics sand || exit 1
    part "gong room" renders/gong.log 120 $PY gong_web.py || exit 1
    part "picture" renders/n.log 240 "$B" --background --factory-startup --python scene.py -- jobs/n.json ;;
  bake)
    part "lamp storey and gong" renders/b1.log 900 "$B" --background --factory-startup --python scene.py -- jobs/b1.json
    part "room-check" renders/check.log 60 $PY -c "import rooms; rooms.check('shaft-lamp'); rooms.check('gong')"
    grep "right\|^-" renders/check.log >> "$OUT" ;;
  capture)
    part "captures" renders/c1.log 900 "$B" --background --factory-startup --python scene.py -- jobs/c1.json
    grep "^CAP" renders/c1.log >> "$OUT"
    part "room-check" renders/check.log 60 $PY -c "import rooms; rooms.check('shaft-lamp'); rooms.check('gong')"
    grep "right\|^-" renders/check.log >> "$OUT" ;;
  *) echo "skins, look, bake or capture"; exit 1 ;;
esac
say "$1: $(( $(date +%s) - T )) s in all"
