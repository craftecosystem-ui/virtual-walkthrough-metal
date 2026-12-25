"""Puts shape, flames, skins and room.json together in trial/rooms/lamp."""
import json
import shutil
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import numpy as np

import web
from form import *

CAPS = [("cap-1.npy", 16.4, 57.0), ("cap-2.npy", 16.4, 236.0), ("cap-3.npy", 16.2, 0.0), ("cap-4.npy", 16.2, 180.0)]
KNOWN = ["the gates to the gong and the doors to the landings are open: shaft, landing and gong belong to other rooms"]


def main():
    here = BELLS / "shapes" / ME
    to = ROOMS / ME
    to.mkdir(parents=True, exist_ok=True)
    info = json.loads((here / "info.json").read_text(encoding="utf-8"))
    f = BELLS / "skins" / ME / "table.json"
    table = json.loads(f.read_text()) if f.exists() else {}
    shutil.copyfile(here / "next/room.glb", to / "room.glb")
    shutil.copyfile(here / "flames.npy", to / "flames.npy")
    for n in ["light.npy"] + [c for c, _, _ in CAPS]:
        new = here / "next" / n
        if new.exists() and new.stat().st_mtime > (here / "next/room.glb").stat().st_mtime:
            shutil.copyfile(new, to / n)
        elif new.exists():
            print(n, "is older than the shape and was left out")
    names = sorted(str(v) for v in np.load(here / "room.web")["names"])
    lost = [n for n in names if n not in table]
    skins = {n: table.get(n, {}) for n in names}
    caps = [{"file": c, "at": [round(float(v), 3) for v in at(r, a, 1.70)]} for c, r, a in CAPS]
    hull = {"axis": [0, 0], "profile": [[21.45, 56.0], [21.45, 58.9], [18.3, 60.8], [14.7, 63.3], [11.5, 63.6]]}
    q = {"id": ME, "covers": COVERS, "skins": skins, "captures": caps, "hull": hull, "flames": "flames.npy", "lamps": [], "beams": [], "stands": info["tops"], "moves": {}, "known": KNOWN}
    (to / "room.json").write_text(json.dumps(q, indent=1), encoding="utf-8")
    print(len(names), "skins", "without pictures:" if lost else "", ", ".join(lost), "|", len(info["tops"]), "stands")


if __name__ == "__main__":
    main()
