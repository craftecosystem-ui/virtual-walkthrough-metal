"""Shapes and skins of The Crossings."""
import json
import sys
import time

import numpy as np

import shapes
from shapes import BELLS as BELL, HERE, ME, STEPS, Round, bells, build
from form import BELLS as OUT
import web

NEAR, MIDDLE = 6.4, 17.0
WATTS = 4.4

def light(L, chart, box, size, pad=2):
    """The shared rule draws every chart in by half a point at each edge, and a chart of one or two points then has no point's middle within it and is baked black.
    Here a chart fills its box up to the margin. To be taken out as soon as the shared tool does the same."""
    lo, hi, _ = chart
    x, y, w, h, turn = box
    t = (L - lo) / np.maximum(hi - lo, 1e-9)
    if turn:
        t = t[:, ::-1]
    return ((np.array([x, y]) + pad + t * (np.array([w, h]) - 2 * pad)) / size).astype(np.float32)


web.light = light


def fuse(f):
    """For the bake and the pictures one mesh for each skin (as in the room `fire`): the parts matter only to the engine."""
    z = np.load(f)
    groups = {}
    for n in (str(v) for v in z["names"]):
        groups.setdefault(n.split("@")[0], []).append(n)
    new = {}
    for k, ns in groups.items():
        at = np.cumsum([0] + [len(z[f"{n}/P"]) for n in ns])
        for a in "PNTL":
            new[f"{k}/{a}"] = np.concatenate([z[f"{n}/{a}"] for n in ns])
        new[f"{k}/I"] = np.concatenate([z[f"{n}/I"] + i for n, i in zip(ns, at)])
    z.close()
    with open(f, "wb") as h:
        np.savez(h, names=list(groups), **new)
    print("for the bake:", len(groups), "meshes")


def main(skins=True):
    t = time.time()
    q, lights = build()
    for l in lights:
        l["power"] = WATTS
    bells(q)
    out = OUT / "shapes" / ME
    q.save(out)
    dense = [("bars", 9), ("bells", 9), ("post", 16), ("lamp", 14), ("rail", 12), ("under", 14), ("console", 14), ("floor", 34), ("deck", 34), ("kerb", 16), ("sill", 34)]
    dense += [("near-" + n, d) for n, d in dense]
    done = web.export(ME, q, [("", 1e-5)], [("", 1e-5)], dense, middle=[("", 1e-5)], turn=180, turn_far=180, turn_middle=180, skip_middle=("near-",))
    fuse(out / "room.web")
    parts = [dict(part=f"c{k}", at=[round(float(Round(k).c[0]), 3), 0, round(float(Round(k).c[1]), 3)], near=NEAR, middle=MIDDLE) for k in range(8)]
    info = dict(centre=[0, 28.75], lights=lights, lamps=[], works=[], steps=parts, skins=sorted({k for _, k in q.p}), ghosts=["lampglass"])
    (out / "info.json").write_text(json.dumps(info, indent=1), encoding="utf-8")
    print(len(lights), "lamps;", {k: len(v[5]) for k, v in done["room"].items()} if "-v" in sys.argv else sum(len(v[5]) for v in done["room"].values()))
    if skins:
        import outside
        import skins as s
        s.draw()
        import core
        from solid import Parts
        core.skin()
        if not any(outside.OUT.glob("*.npz")):
            from tiles import common
            common()
            p = Parts()
            for me in outside.CUTS:
                outside.neighbour(p, me)
            outside.round_(p)
            outside.clouds(p)
            p.save(outside.OUT)
    print("all in", round(time.time() - t, 1), "s")


if __name__ == "__main__":
    main("shapes" not in sys.argv)
