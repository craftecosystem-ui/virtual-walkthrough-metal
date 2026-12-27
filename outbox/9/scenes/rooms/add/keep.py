"""Makes the archive of a room with its group, for the release metal-baked: python keep.py <room> <bake> <form> <old bake.zip> <old skins.zip> <over> <told.txt> <folder>
`over` and `told.txt` are the artifacts of the run. The result is <room>-<bake>-<form>.zip with its SHA-256 beside it: the files of the run, the group's own skins among them, and what they leave of the old bake.
The archive of the old skins stays the one of the bake. It stops when room.json names a picture or a panorama that lies in neither."""
import hashlib
import json
import re
import sys
import zipfile
from pathlib import Path

me, bake, form, was, skins, over, told, to = sys.argv[1:9]
over, to = Path(over), Path(to)
said = Path(told).read_text(encoding="utf-8")
if "\ncheck: holds" not in f"\n{said}":
    raise SystemExit("the check of the run does not hold")
new = {p.name: p.read_bytes() for p in over.iterdir() if p.is_file()}
with zipfile.ZipFile(was) as k:
    old = {n.split("/")[-1]: k.read(n) for n in k.namelist() if not n.endswith("/")}
for n in ("bake.txt", "check.txt", "count.txt"):            # what was said of the old bake: only the log of its lamps is kept, and what the run said comes after it
    new.pop(n, None)
new["bake.txt"] = old.get("bake.txt", b"").rstrip() + b"\n\nthe group\n" + said.encode()
new["check.txt"] = said[f"\n{said}".index("\ncheck: holds"):].replace("check: holds", f"{me}: holds", 1).encode()
old.pop("count.txt", None)
files = {**old, **new}
with zipfile.ZipFile(skins) as k:
    apart = {n.split("/")[-1] for n in k.namelist()}
named = set(re.findall(r'"([\w@.-]+\.(?:npy|glb|png|jpg|webp|bin))"', files["room.json"].decode()))
lack = sorted(named - set(files) - apart)
if lack:
    raise SystemExit(f"room.json names {', '.join(lack)}, which lie in neither archive")
to.mkdir(parents=True, exist_ok=True)
z = to / f"{me}-{bake}-{form}.zip"
with zipfile.ZipFile(z, "w", zipfile.ZIP_DEFLATED) as k:
    for n in sorted(files):
        k.writestr(zipfile.ZipInfo(f"{me}/{n}", (2026, 1, 1, 0, 0, 0)), files[n], zipfile.ZIP_DEFLATED)
s = hashlib.sha256(z.read_bytes()).hexdigest()
(to / f"{z.name}.sha256").write_text(f"{s}  {z.name}\n", encoding="utf-8", newline="\n")
print(f"{z.name}, {z.stat().st_size / 1e6:.1f} MB, sha256 {s}\n  new or changed: {', '.join(n for n in sorted(files) if files[n] != old.get(n))}\n  as before: {', '.join(n for n in sorted(files) if files[n] == old.get(n))}")
