"""Joins the files of The Crossings and writes room.json and steps.json."""
import importlib.util
import json
import math
import shutil

import numpy as np

import shapes
from shapes import BELLS as BELL, CAUSE, CORE, DOOR, HERE, HALF, IN, ME, R, STEPS, WIDER, Round, reach
from form import BELLS as OUT, PLAN
from count import read
import web

_s = importlib.util.spec_from_file_location("shared_finish", HERE.parent / "tools/finish.py")
_m = importlib.util.module_from_spec(_s)
_s.loader.exec_module(_m)
NOTES = [
    "Open air on all sides: the core, the bells and the clouds belong to other rooms.",
    "Bridges rise in their middle by 3.5 cm for each metre of length, 2 to 12 cm; `rises` gives them to the walker.",
]


def most(folder, steps):
    """What is drawn from the eight rounds, their bridges and the floors of the bells, a mesh counted whole when its box is in a picture 90 degrees wide."""
    files = {k: [(n, len(I), (P.min(0) + P.max(0)) / 2, (P.max(0) - P.min(0)) / 2) for n, P, I in read(folder / f"{k}.glb")] for k in ("room", "middle", "far")}
    eyes = []
    for k in range(8):
        o = Round(k)
        eyes += [(f"cross-{k}", o.c), *((f"bridge {b.id} from cross-{k}", o.c + b.u * (R + b.long / 2)) for b in o.bridges)]
    for b in BELL.values():
        c = np.array(b["centre"], float)
        for a in range(0, 360, 30):
            u = np.array([math.sin(math.radians(a)), -math.cos(math.radians(a))])
            edge = reach(b["floor"], c, u) - .4
            eyes += [(f"{b['id']}, {r:.1f} m from its middle at {a}", c + r * u) for r in (0, edge / 2, edge)]
    worst, whole = {"faces": (0, ""), "meshes": (0, "")}, (0, "")
    for name, e in eyes:
        show = []
        for s in steps:
            d = math.hypot(e[0] - s["at"][0], e[1] - s["at"][2])
            f = "room" if d < s["near"] else "middle" if d < s["middle"] else "far"
            show += [m for m in files[f] if m[0].endswith("@" + s["part"])]
        whole = max(whole, (sum(m[1] for m in show), name))
        p = np.array([e[0], 1.62, e[1]])
        for t in range(0, 360, 15):
            z = np.array([math.sin(math.radians(t)), 0, -math.cos(math.radians(t))])
            x = np.array([-z[2], 0, z[0]])
            planes = np.array([z, z + x, z - x, z * .5625 + [0, 1, 0], z * .5625 - [0, 1, 0]])
            seen = [m for m in show if ((planes @ (m[2] - p)) + np.abs(planes) @ m[3] > 0).all()]
            worst["faces"] = max(worst["faces"], (sum(m[1] for m in seen), f"{name} looking to {t}"))
            worst["meshes"] = max(worst["meshes"], (len(seen), f"{name} looking to {t}"))
    return [f"most {k} drawn: {v[0]:,} at {v[1]}" for k, v in worst.items()] + [f"all in all directions: {whole[0]:,} at {whole[1]}"]


def main():
    ready, to = OUT / "shapes" / ME / "next", web.ROOMS / ME
    to.mkdir(parents=True, exist_ok=True)
    for f in [*ready.glob("*.glb"), *ready.glob("*.npy")]:
        shutil.copyfile(f, to / f.name)
    info = json.loads((OUT / "shapes" / ME / "info.json").read_text(encoding="utf-8"))
    table = json.loads((OUT / "skins" / ME / "table.json").read_text(encoding="utf-8"))
    job = json.loads((HERE / "job.json").read_text(encoding="utf-8"))
    names = {n for f in ("room", "middle", "far") for n, _, _ in read(to / f"{f}.glb")}
    skins = {n: table[n.split("@")[0]] for n in sorted(names)}
    (to / "steps.json").write_text(json.dumps(info["steps"], indent=1), encoding="utf-8")
    lines = most(to, info["steps"])
    print("\n".join(lines))
    r3 = lambda v: [round(float(x), 3) for x in v]
    treads, rises = [], []
    for k in range(8):
        o = Round(k)
        for b in o.bridges:
            a, c = o.c + b.u * .46, o.c + b.u * (R + b.long)
            line = lambda s, w: r3(o.c + b.u * s + b.n * w)
            ends = lambda v: float(np.interp(v, b.vs, b.ends))
            treads.append({"metal": b.id, "at": f"cross-{k}", "poly": [line(.46, -.20), line(R, -HALF), line(ends(-1), -WIDER), line(ends(1), WIDER), line(R, HALF), line(.46, .20)]})
            rises.append({"from": r3(o.c + b.u * R), "to": r3(c), "half": [HALF, WIDER], "high": round(b.high, 3)})
    sounds = {b["id"]: {"file": f"step-{b['id']}", "note": NOTE.get(b["id"])} for b in BELL.values()}
    sounds["plate"] = {"file": "step-plate", "note": None}
    lamps = [{"at": l["at"], "size": .05, "kind": "lantern"} for l in info["lights"]]
    caps = [{"file": c["file"], "at": c["at"]} for c in job.get("captures", [])]
    hull = {"axis": [0, 0], "profile": [[CORE, -9], [60, -9], [60, 16], [CORE, 16]]}
    web.room(ME, skins, caps, hull, lamps, covers=[f"cross-{k}" for k in range(8)], beams=[], open=True, known=NOTES, steps={"files": ["room.glb", "middle.glb", "far.glb"], "parts": info["steps"]}, treads={"else": "plate", "sounds": sounds, "where": treads}, rises=rises)
    mb = lambda g: round(sum(f.stat().st_size for f in to.glob(g)) / 1e6, 1)
    print("MB: near", mb("room.glb"), "middle", mb("middle.glb"), "far", mb("far.glb"), "skins as PNG", mb("*.png"), "light", mb("light.npy"), "captures", mb("cap-*.npy"))


NOTE = dict(copper="Sa", bronze="Re", brass="Ga", thread="Ma", iron="Pa", bidri="Dha", silver="Ni", gold="Sa")  # plan.mjs, BELLS: the note of each bell

if __name__ == "__main__":
    main()
