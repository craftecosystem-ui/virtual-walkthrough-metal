"""New shape files for a finished bake, so that a room changes with the distance: python steps.py <voice|body> <bake.zip> <new.zip>

The room is built again without the group that came after the bake, and with the light laid out as it was then. The corners of the new files must lie where the bake has
them, with the same place in the light picture; then room.glb, middle.glb, far.glb and steps.json take the place of the old ones. Light, panoramas, skins, lamps
and places stay byte for byte. For the Voice, round.py goes over the result afterwards."""
import importlib
import json
import struct
import sys
import tempfile
import zipfile
from pathlib import Path

import numpy as np
from scipy.spatial import cKDTree

import groups
import ring


def corners(b):
    """Skin -> place and light of each corner."""
    n = struct.unpack("<I", b[12:16])[0]
    g, blob, out = json.loads(b[20:20 + n]), b[28 + n:], {}

    def read(i, k):
        a = g["accessors"][i]
        v = g["bufferViews"][a["bufferView"]]
        return np.frombuffer(blob, "<f4", a["count"] * k, v.get("byteOffset", 0) + a.get("byteOffset", 0)).reshape(-1, k).astype(float)
    for m in g["meshes"]:
        p = m["primitives"][0]
        out.setdefault(g["materials"][p["material"]]["name"], []).append(np.c_[read(p["attributes"]["POSITION"], 3), read(p["attributes"]["TEXCOORD_1"], 2)])
    return {k: np.concatenate(v) for k, v in out.items()}


def built(me, to):
    setattr(groups, me, lambda R, *a: setattr(R, "late", getattr(R, "late", [])))
    ring.WORK, ring.OUT, ring.PICS = None, to, lambda m: to / m
    ring.Room.rims = False
    M = importlib.import_module(me)
    if me == "voice":  # its lamps and feet were plainer then
        M.back, ring.Room.sides = lambda *a: None, property(lambda s: 12, lambda s, v: None)
    M.export()
    return to / me


if __name__ == "__main__":
    me, bake, new = sys.argv[1:4]
    old = zipfile.ZipFile(bake)
    was = corners(old.read(f"{me}/room.glb"))
    with tempfile.TemporaryDirectory() as t:
        at = built(me, Path(t))
        files = {f"{me}/{n}": (at / n).read_bytes() for n in ("room.glb", "middle.glb", "far.glb", "steps.json")}
        told = json.loads((at / "room.json").read_text(encoding="utf-8"))
    now = corners(files[f"{me}/room.glb"])
    if set(now) != set(was):
        raise SystemExit(f"not the same skins: {set(now) ^ set(was)}")
    k = [1, 1, 1, 20, 20]  # a point of the light picture counts as a centimetre
    for s, q in now.items():
        share = (cKDTree(was[s] * k).query(q * k)[0] > 2e-4).mean()  # a round thing that is thinned otherwise keeps other corners of the same net
        if share:
            print(f"{s}: {share:.1%} of {len(q)} corners are others than in the bake")
        if share > .06:
            raise SystemExit("the light lies otherwise than in the bake; nothing written")
    room = json.loads(old.read(f"{me}/room.json"))
    room = {k: v for k, v in room.items() if k != "parts"} | {k: told[k] for k in ("middle", "steps")}  # by distance now, no longer by thirds
    files[f"{me}/room.json"] = json.dumps(room, indent=1).encode()
    with zipfile.ZipFile(new, "w", zipfile.ZIP_DEFLATED) as z:
        for i in old.infolist():
            z.writestr(i, files.pop(i.filename, None) or old.read(i), zipfile.ZIP_DEFLATED)
        for name, b in files.items():
            z.writestr(name, b)
    print(new, "written")
