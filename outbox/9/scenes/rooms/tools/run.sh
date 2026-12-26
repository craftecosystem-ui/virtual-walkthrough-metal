#!/bin/bash
set -euo pipefail
TOOLS=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
ROOMS_AT=$(dirname "$TOOLS")
NINE=$(cd "$TOOLS/../../.." && pwd)
export METAL_OUT=${METAL_OUT:-$ROOMS_AT/_work} PYTHONPATH=$TOOLS PYTHONDONTWRITEBYTECODE=1
VERSION=${BLENDER_VERSION:-5.2.0}
B=${BLENDER:-$HOME/blender/blender-$VERSION-linux-x64/blender}
OUT=$METAL_OUT/out
mkdir -p "$OUT"

which_rooms() {
  local before=${BEFORE:-} after=${AFTER:-HEAD} base f r names=() parts=() bakes=()
  cd "$(git -C "$TOOLS" rev-parse --show-toplevel)"
  if [[ $before =~ ^0*$ ]] || ! git cat-file -e "$before^{commit}" 2>/dev/null; then
    base=$(git merge-base "$after" origin/rooms/9 2>/dev/null || true)
    [[ -n $base && $base != $(git rev-parse "$after") ]] || base=$after~1
  else
    base=$before
  fi
  while IFS= read -r f; do
    [[ -f $f && $f =~ ^outbox/9/scenes/rooms/([a-z0-9-]+)/job\.json$ ]] || continue
    r=${BASH_REMATCH[1]}
    if [[ $(git rev-parse "$after:$f") == $(git rev-parse -q --verify "origin/rooms/9:$f" || true) ]]; then
      echo "$r: the same job.json as on rooms/9, left alone"
      continue
    fi
    python3 "$TOOLS/stages.py" "$r" "$f" > /dev/null
    names+=("$r")
    parts+=("{\"room\":\"$r\",\"part\":\"0/2\",\"name\":\"1\"}")
    python3 -c "import json,sys; sys.exit(len(json.load(open(sys.argv[1]))['shots']) < 2)" "$f" && parts+=("{\"room\":\"$r\",\"part\":\"1/2\",\"name\":\"2\"}")
    while IFS= read -r b; do bakes+=("$b"); done < <(python3 "$TOOLS/stages.py" "$r" "$f")
  done < <(git diff --name-only "$base" "$after" -- 'outbox/9/scenes/rooms/*/job.json')
  echo "rooms: ${names[*]:-none}"
  if [[ -n ${GITHUB_OUTPUT:-} ]]; then
    echo "rooms=${names[*]:-}" >> "$GITHUB_OUTPUT"
    (IFS=,; echo "parts=[${parts[*]:-}]" >> "$GITHUB_OUTPUT"; echo "bakes=[${bakes[*]:-}]" >> "$GITHUB_OUTPUT")
  fi
}

fetch() {
  [[ -x $B ]] || {
    local d=$HOME/blender f=blender-$VERSION-linux-x64.tar.xz m got=
    mkdir -p "$d"
    for m in https://ftp.nluug.nl/pub/graphics/blender https://mirrors.ocf.berkeley.edu/blender; do
      curl -fsSL --retry 2 --connect-timeout 20 --max-time 600 -o "$d/$f" "$m/release/Blender${VERSION%.*}/$f" && { got=$m; break; }
    done
    [[ -n $got ]] || { echo "no mirror gave $f"; exit 1; }
    (cd "$d" && grep " $f\$" "$TOOLS/blender.sha256" | sha256sum --check --strict)
    echo "Blender from $got"
    tar -xJf "$d/$f" -C "$d"
    rm "$d/$f"
  }
  if [[ -n ${GITHUB_ACTIONS:-} ]]; then
    sudo apt-get update -qq
    sudo apt-get install -y -qq --no-install-recommends libxi6 libxxf86vm1 libxfixes3 libxrender1 libxkbcommon0 libsm6 libgl1 libegl1 > /dev/null
  fi
  "$B" --version | head -1
}

blend() {
  "$B" --background --factory-startup --python-exit-code 1 --python "$TOOLS/scene.py" -- "$ROOMS_AT/$1/job.json"
}

ready() {
  python3 -m pip install -q -r "$TOOLS/requirements.txt"
  (cd "$TOOLS" && npm ci --ignore-scripts --no-audit --no-fund)
}

works() {
  if [[ -n ${WORKS_TOKEN:-} ]]; then
    local box r want=(); box=$(mktemp -d)
    for r in $ROOMS; do want+=(--pattern "$r.zip" --pattern "$r-[0-9]*.zip"); done
    local rel
    for rel in $WORKS_RELEASE; do
      GH_TOKEN=$WORKS_TOKEN gh release download "$rel" --repo "$GITHUB_REPOSITORY" --dir "$box" "${want[@]}" 2> "$box.err" || echo "works: nothing for $ROOMS in $rel ($(head -c 160 "$box.err" | tr '\n' ' '))"
    done
    if [[ -n $(ls "$box") ]]; then
      echo "works: from $(ls "$box" | tr '\n' ' ')"
      python3 "$TOOLS/works.py" "$box" $ROOMS || echo "works: the archives could not be used, stand-ins"
    fi
    rm -rf "$box" "$box.err"
    unset WORKS_TOKEN
  fi
}

sky() {
  [[ $1 =~ ^clouds-[a-z0-9-]+\.(exr|hdr|npy)$ ]] || { echo "a sky file is named clouds-<name>.exr, .hdr or .npy, not $1"; exit 1; }
  mkdir -p "$METAL_OUT/sky"
  gh release download metal-baked --repo "${GH_REPO:-$GITHUB_REPOSITORY}" --dir "$METAL_OUT/sky" --clobber --pattern "$1" --pattern "$1.sha256"
  (cd "$METAL_OUT/sky" && sha256sum --check --strict "$1.sha256")
}

# the room of an older commit: its own shapes, lamps and sky.json, drawn by the scene of today
lay() {
  local at=$1/outbox/9/scenes/rooms
  cp "$TOOLS"/{run.sh,scene.py,stages.py,works.py,unpack.mjs,blender.sha256} "$at/tools/"
  python3 "$TOOLS/panoramas.py" job "$at/$2/job.json" "${SKY:-}"
}

again() {
  local at=$1/outbox/9/scenes/rooms token=${GH_TOKEN:-}
  lay "$1" "$2"
  [[ -z ${SKY:-} ]] || sky "$SKY"
  unset GH_TOKEN
  (cd "$at/tools" && npm ci --ignore-scripts --no-audit --no-fund)
  (export PYTHONPATH=$at/tools ROOMS=$2 WORKS_TOKEN=$token GITHUB_REPOSITORY=$GH_REPO; TOOLS=$at/tools; works)
  (export PYTHONPATH=$at/tools; cd "$at/$2" && time python3 build.py) 2>&1 | tail -40
  if PYTHONPATH=$at/tools python3 -c "import sys; from form import PLAN; sys.exit(sys.argv[1] not in [b['id'] for b in PLAN['bells']])" "$2"; then
    PYTHONPATH=$at/tools python3 "$at/tools/outside.py" | tail -1
  fi
}

shapes() {
  ready
  python3 "$TOOLS/count.py"
  (cd "$TOOLS" && python3 shell_test.py copper | tail -2)
  (cd "$TOOLS" && python3 lists_test.py | tail -1)
  python3 "$TOOLS/works.py"
  python3 "$TOOLS/baked.py" | tail -1
  python3 "$TOOLS/stages.py" test
  python3 "$TOOLS/beams.py" test
  python3 "$TOOLS/shadows.py" test
  python3 "$TOOLS/panoramas.py" test
  python3 "$TOOLS/paint.py"
  python3 "$TOOLS/look.py" test
  python3 "$ROOMS_AT/joins/unlit.py" test
  (cd "$TOOLS" && node --test --test-reporter=dot keys/tests/*.test.ts)
  local s
  for s in $(cd "$ROOMS_AT" && for r in $ROOMS; do python3 -c "import json,sys; print(json.load(open(sys.argv[1])).get('skyFile',''))" "$r/job.json"; done | sort -u); do GH_TOKEN=${WORKS_TOKEN:-} sky "$s"; done
  works
  local r d
  for r in $ROOMS; do
    d=$OUT/$r
    mkdir -p "$d"
    (cd "$ROOMS_AT/$r" && time python3 build.py) 2>&1 | tee "$d/build.txt"
    [[ ! -f $METAL_OUT/shapes/$r/next/room.glb ]] || python3 "$ROOMS_AT/joins/unlit.py" "$METAL_OUT/shapes/$r/next" "$r, reckoned before the bake" | tee -a "$d/build.txt"
    if python3 -c "import sys; from form import PLAN; sys.exit(sys.argv[1] not in [b['id'] for b in PLAN['bells']])" "$r"; then
      python3 "$TOOLS/outside.py" | tail -1
    fi
  done
}

bake() {
  fetch
  local d=$OUT/$ROOM p=$METAL_OUT/piece f
  mkdir -p "$d" "$p/shapes/$ROOM/next" "$p/out/$ROOM"
  touch "$METAL_OUT/.before"
  METAL_DO=bake blend "$ROOM" 2>&1 | tee "$p/out/$ROOM/bake-$NAME.txt"
  find "$METAL_OUT/shapes/$ROOM/next" -name '*.npy' -newer "$METAL_OUT/.before" -exec cp {} "$p/shapes/$ROOM/next/" \;
  for f in ${METAL_BAKE//,/ }; do
    [[ $f == light ]] && f=light.npy
    [[ -s $p/shapes/$ROOM/next/$f ]] || { echo "$f was not made"; exit 1; }
  done
  ls -l "$p/shapes/$ROOM/next"
}

# a bake of which a piece is missing counts as none; the other rooms of the run are kept all the same
whole() {
  local at=$METAL_OUT/shapes/$1/next f lack=()
  for f in $(python3 "$TOOLS/stages.py" "$1" "$ROOMS_AT/$1/job.json" | python3 -c "import json,sys; print(*(('light.npy' if q == 'light' else q) for s in sys.stdin for q in json.loads(s)['do'].split(',')))"); do
    [[ -s $at/$f ]] || lack+=("$f")
  done
  [[ ${#lack[@]} == 0 ]] && return
  echo "::error::$1: THE BAKE IS NOT WHOLE, ${lack[*]} missing; its other pieces lie in the artifacts of this run"
  rm -f "$at"/light.npy "$at"/cap-*.npy
}

join() {
  ready
  local r d
  for r in $ROOMS; do
    d=$OUT/$r
    mkdir -p "$d"
    whole "$r"
    cat "$d"/bake-*.txt > "$d/bake.txt" 2> /dev/null || rm -f "$d/bake.txt"
    (cd "$ROOMS_AT/$r" && if [[ -f finish.py ]]; then python3 finish.py; else python3 "$TOOLS/finish.py" "$r"; fi) 2>&1 | tee "$d/finish.txt"
    { python3 "$TOOLS/beams.py" "$r"; python3 "$TOOLS/shadows.py" "$r"; } 2>&1 | tee "$d/lamps.txt"
    python3 "$TOOLS/count.py" "$METAL_OUT/rooms/$r" "$ROOMS_AT/$r/job.json" 2>&1 | tee "$d/count.txt"
    (cd "$TOOLS" && node "$NINE/design/room-check.mjs" "$METAL_OUT/rooms/$r") > "$d/check.txt" 2>&1 || echo "$r: the check does not hold yet"
    grep -E "^(::error|lamps:)" "$d/lamps.txt" | sed 's/^::error[^:]*:://' >> "$d/check.txt" || true
    cat "$d/check.txt"
    python3 "$TOOLS/baked.py" "$r" "${COMMIT:0:7}" "$METAL_OUT/baked"
    if python3 -c "import json,sys; sys.exit(not json.load(open(sys.argv[1])).get('trial'))" "$ROOMS_AT/$r/job.json"; then
      (cd "$TOOLS" && node trial/run.mjs "$METAL_OUT" "$r" "$ROOMS_AT/$r" "$d/trial") > "$d/trial.txt" 2>&1 || echo "$r: THE TRIAL IS NOT GOOD YET" | tee -a "$d/trial.txt"
      cat "$d/trial.txt"
      python3 "$TOOLS/trial/sheet.py" "$d/trial" 2>&1 | tee -a "$d/trial.txt" || true
    fi
    cp "$METAL_OUT/rooms/$r/room.json" "$d/"
    [[ -z ${GITHUB_STEP_SUMMARY:-} ]] || { echo "### $r"; echo '```'; cat "$d/check.txt" "$d/lamps.txt" "$d/count.txt"; echo '```'; } >> "$GITHUB_STEP_SUMMARY"
  done
}

draw() {
  fetch
  local d=$OUT/$ROOM p=${METAL_PART:-0/1}
  mkdir -p "$d"
  rm -f "$METAL_OUT"/renders/*.png "$METAL_OUT"/renders/*.works.json
  METAL_DO=shots blend "$ROOM" 2>&1 | tee "$d/draw-${p%/*}.txt"
  rm -f "$d"/*.works.*
  if ! compgen -G "$METAL_OUT/renders/*.png" > /dev/null; then echo "no picture in this part"; return; fi
  cp "$METAL_OUT"/renders/*.png "$d/"
  if compgen -G "$METAL_OUT/renders/*.works.json" > /dev/null; then
    cp "$METAL_OUT"/renders/*.works.json "$d/"
    local py=python3
    python3 -c "import numpy, PIL" 2> /dev/null || { python3 -m venv "$METAL_OUT/.look" && py=$METAL_OUT/.look/bin/python && "$py" -m pip install -q numpy pillow; }
    "$py" "$TOOLS/look.py" "$d" || echo "look.py could not judge the pictures"
    [[ -z ${GITHUB_STEP_SUMMARY:-} || ! -f $d/look.txt ]] || { echo "### $ROOM, light and dark"; echo '```'; cat "$d/look.txt"; echo '```'; } >> "$GITHUB_STEP_SUMMARY"
  fi
  if grep "the sky is seen" "$METAL_OUT/rooms/$ROOM/check.txt"; then
    echo "the pictures are kept, but the shell is open: red"
    exit 1
  fi
}

case "${1:-}" in
  which) which_rooms ;;
  shapes) shapes ;;
  bake) bake ;;
  join) join ;;
  build) shapes; for ROOM in $ROOMS; do NAME=1 METAL_BAKE= bake; cp -r "$METAL_OUT/piece/." "$METAL_OUT/"; rm -rf "$METAL_OUT/piece"; done; COMMIT=${COMMIT:-here} join ;;
  draw) draw ;;
  lay) lay "$2" "$3" ;;
  again) again "$2" "$3" ;;
  *) echo "which, shapes, bake, join, build (all three; ROOMS=\"copper\"), or draw (ROOM=copper METAL_PART=0/1)"; exit 1 ;;
esac
