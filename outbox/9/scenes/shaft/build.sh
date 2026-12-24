#!/bin/bash
cd "$(dirname "$0")" || exit 1
export PYTHONDONTWRITEBYTECODE=1 OMP_NUM_THREADS=2 OPENBLAS_NUM_THREADS=2
PY="${PYTHON:-../../../venv/Scripts/python.exe} -X utf8"
B="${BLENDER:-blender}"
command -v "$B" > /dev/null || B="/c/Program Files/Blender Foundation/Blender 5.2/blender.exe"
STOREYS="house market field voice body sky lamp"
mkdir -p renders jobs
OUT=renders/build-$1${2:+-$2}.txt
say() { echo "$(date +%T) $*" | tee -a "$OUT"; }
part() {
  local name=$1 most=$2 log t c; shift 2
  log=renders/log-${name// /-}.txt; t=$(date +%s)
  timeout "$most" "$@" > "$log" 2>&1; c=$?
  grep "^skin\|SHOT\|BAKE\|BEAMS\|CAP\|PEAK\|Error\|Traceback\|right\|^-" "$log" >> "$OUT"
  say "$name: $(( $(date +%s) - t )) s, exit $c"
  return $c
}
what=$1; shift
: > "$OUT"; T=$(date +%s); say "start $what $*"
case "$what" in
  skins)
    for k in deck sand side under rest; do part "gong $k" 300 $PY gong_web.py pics $k || exit 1; done
    for k in bays quiet "post pierced" plain leaf lattices bowl band trough rib trims jamb reveal shutter boss lid walls; do part "skin $k" 600 $PY shaft_skins.py $k || exit 1; done ;;
  shapes)
    part "gong" 300 $PY gong_web.py || exit 1
    for k in mouth $STOREYS; do part "shape $k" 300 $PY shaft_web.py $k || exit 1; done
    part "jobs" 60 $PY light.py ;;
  bake|capture|look)
    for k in ${*:-$STOREYS}; do
      part "split $k" 60 $PY light.py "$k" || exit 1
      $PY light.py cut "$k" "$what" || exit 1
      part "$what $k" 900 "$B" --background --factory-startup --python scene.py -- "jobs/$what-$k.json" || exit 1
      [ "$what$k" = capturelamp ] && cp ../../../web/rooms/shaft-lamp/cap-1.npy ../../../web/rooms/gong/cap-1.npy
    done ;;
  check)
    for k in ${*:-gong mouth $STOREYS}; do [ "$k" = gong ] && r=gong || r=shaft-$k; part "check $r" 120 $PY -c "import rooms; rooms.check('$r')"; done ;;
  all) for k in skins shapes bake capture check; do bash "./build.sh" $k || exit 1; done ;;
  *) echo "all, or one of skins, shapes, bake, capture, look, check; the last four take names of storeys"; exit 1 ;;
esac
say "$what: $(( $(date +%s) - T )) s in all"
