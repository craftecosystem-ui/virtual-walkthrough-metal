#!/bin/bash
# Fetches the archives of one room by their sums, and Blender.
set -euo pipefail
here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd) room=$1
read -r zip sum skins skinsum < <(python3 -c "import json,sys; r=json.load(open(sys.argv[1]))[sys.argv[2]]; print(r['zip'], r['sum'], r['skins'], r['skinsSum'])" "$here/rooms.json" "$room")
mkdir -p work/skins got
gh release download metal-baked --repo "$GITHUB_REPOSITORY" --dir got --pattern "$zip" --pattern "$skins"
printf '%s  %s\n' "$sum" "got/$zip" "$skinsum" "got/$skins" | sha256sum --check --strict
unzip -q -j "got/$zip" '*.glb' '*.npy' '*.json' -d work
unzip -q "got/$skins" '*colour.png' -d work/skins
rm -r got
python3 -m pip install -q numpy pillow
python3 "$here/weigh.py" tones "$room" work
v=${BLENDER_VERSION:-5.2.0} d=$HOME/blender f=blender-$v-linux-x64.tar.xz
[[ -x $d/${f%.tar.xz}/blender ]] || {
  mkdir -p "$d"
  for m in https://ftp.nluug.nl/pub/graphics/blender https://mirrors.ocf.berkeley.edu/blender; do curl -fsSL --retry 2 --connect-timeout 20 --max-time 600 -o "$d/$f" "$m/release/Blender${v%.*}/$f" && break; done
  (cd "$d" && grep " $f\$" "$here/../rooms/tools/blender.sha256" | sha256sum --check --strict && tar -xJf "$f" && rm "$f")
}
sudo apt-get update -qq
sudo apt-get install -y -qq --no-install-recommends libxi6 libxxf86vm1 libxfixes3 libxrender1 libxkbcommon0 libsm6 libgl1 libegl1 > /dev/null
