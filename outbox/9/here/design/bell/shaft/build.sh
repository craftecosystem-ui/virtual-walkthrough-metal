#!/bin/bash
cd "$(dirname "$0")" || exit 1
export PYTHONDONTWRITEBYTECODE=1 OMP_NUM_THREADS="${OMP_NUM_THREADS:-1}" OPENBLAS_NUM_THREADS="${OPENBLAS_NUM_THREADS:-1}"
PY="${PYTHON:-python} -X utf8"
B="${BLENDER:-blender}"
command -v "$B" > /dev/null || B="${BLENDER:-blender}"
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
    for k in bays quiet "post pierced" plain leaf lattices bowl band trough rib trims jamb reveal shutter boss lid walls; do part "skin $k" 600 $PY shaft_skins.py $k || exit 1; done
    for k in screens trims band boss; do part "voices $k" 600 $PY voices.py $k || exit 1; done ;;
  shapes)
    part "gong" 300 $PY gong_web.py || exit 1
    for k in mouth $STOREYS; do part "shape $k" 300 $PY shaft_web.py $k || exit 1; done
    part "jobs" 60 $PY light.py ;;
  bake|capture|light|look)
    for k in ${*:-$STOREYS}; do
      part "split $k" 60 $PY light.py "$k" || exit 1
      $PY light.py cut "$k" "$what" || exit 1
      part "$what $k" 900 "$B" --background --factory-startup --python scene.py -- "jobs/$what-$k.json" || exit 1
      [ "$k" = lamp ] && [ "$what" != look ] && [ "$what" != bake ] && cp ../../../web/rooms/shaft-lamp/cap-1.npy ../../../web/rooms/gong/cap-1.npy
      if [ "$what" = bake ] || [ "$what" = light ]; then for r in shaft-$k $([ "$k" = lamp ] && echo gong); do sha256sum < ../../../web/rooms/$r/room.glb > renders/lit-$r.sha; done; fi
    done ;;
  check)
    for k in ${*:-gong mouth $STOREYS}; do [ "$k" = gong ] && r=gong || r=shaft-$k; part "check $r" 120 $PY -c "import rooms; rooms.check('$r')"
      if [ ! -f renders/lit-$r.sha ]; then say "$r: no light yet for this shape"
      elif [ "$(sha256sum < ../../../web/rooms/$r/room.glb)" = "$(cat renders/lit-$r.sha)" ]; then say "$r: light belongs to this shape"
      else say "$r: LIGHT IS OLDER THAN THE SHAPE, bake again"; fi
    done ;;
  count)
    part "proof" 120 node count.mjs test || exit 1
    for k in shape behind overlap view gaps lists; do nice -n 19 node --max-old-space-size=1200 count.mjs $k > renders/count-$k.txt; done ;;
  all) for k in skins shapes count light check; do bash "./build.sh" $k || exit 1; done ;;
  *) echo "all, or one of skins, shapes, count, bake, capture, light (both), look, check; the last five take names of storeys"; exit 1 ;;
esac
say "$what: $(( $(date +%s) - T )) s in all"
