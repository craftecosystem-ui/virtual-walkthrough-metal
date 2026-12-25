import json
import struct
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np

from form import BELLS, PLAN
from joints import KIND

BELL = BELLS.parent
SITE = BELL.parents[1] / "virtual-walkthrough-metal"


def plant(b, me, openings):
    c = next(q for q in PLAN["bells"] if q["id"] == me)["centre"]
    cells = [np.array(o) for o in openings["outlines"]]
    middle = np.array([o.mean(0) for o in cells])
    spots = [e + e - o.mean(0) for o in cells if len(o) == 4 for e in (o + np.roll(o, -1, 0)) / 2]
    at_ = next(p for p in spots if np.linalg.norm(middle - p, axis=1).min() > .3) + [c[0], 0, c[1]]
    b = bytearray(b)
    n = struct.unpack_from("<I", b, 12)[0]
    g = json.loads(b[20:20 + n])
    lost = 0
    for m in g["meshes"]:
        p = m["primitives"][0]
        a, i = (g["accessors"][k] for k in (p["attributes"]["POSITION"], p["indices"]))
        view = lambda q, w: np.frombuffer(b, KIND[q["componentType"]], q["count"] * w, 28 + n + g["bufferViews"][q["bufferView"]]["byteOffset"]).reshape(-1, w)
        P, I = view(a, 3), view(i, 1).reshape(-1, 3)
        out = np.linalg.norm(P[I].mean(1) - at_, axis=1) < .4
        I[out] = 0
        lost += int(out.sum())
    print("planted a hole beside an open cell at", at_.round(2).tolist(), "-", lost, "triangles taken out")
    if not lost:
        sys.exit("nothing was taken out: this proves nothing")
    return bytes(b)


def main(me, want="shut", glb=None):
    here = BELLS / "shapes" / me
    info = json.loads((here / "info.json").read_text(encoding="utf-8"))
    names = sorted(set(str(v) for v in np.load(here / "room.web")["names"]))
    room = {"id": me, "covers": [me], "skins": {k: {} for k in names}, "open": True}
    if "openings" in info:
        room["openings"] = info["openings"]
    with tempfile.TemporaryDirectory() as t:
        d = Path(t) / "rooms" / me
        d.mkdir(parents=True)
        b = Path(here / "next/room.glb" if glb in (None, "hole") else glb).read_bytes()
        (d / "room.glb").write_bytes(plant(b, me, info["openings"]) if glb == "hole" else b)
        (d / "room.json").write_text(json.dumps(room), encoding="utf-8")
        p = subprocess.run(["node", "--max-old-space-size=1200", str(BELL / "room-check.mjs"), str(d)], cwd=SITE, capture_output=True, text=True, encoding="utf-8")
        if not (d / "check.txt").exists():
            sys.exit("the check broke off: " + (p.stderr.strip().splitlines() or ["no word"])[-1])
        said = [q for q in (d / "check.txt").read_text(encoding="utf-8").splitlines() if "shell of" in q or "openings of" in q or q.startswith("triangles")]
    print("\n".join(said))
    red = any(q.startswith(f"- the sky is seen from inside through the shell of {me} in ") for q in said)
    green = any(q.startswith(f"shell of {me}: shut in ") for q in said)
    found = {(True, False): "open", (False, True): "shut"}.get((red, green), "unknown")
    print(f"{me}: {found}, wanted {want}")
    sys.exit(0 if found == want else 1)


if __name__ == "__main__":
    main(*sys.argv[1:])
