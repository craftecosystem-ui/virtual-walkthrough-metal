"""Shapes and skins of the level The Fire: four rooms of the plan in one piece."""
import json
import sys
import time

import numpy as np

import layout
from layout import *
from form import BELLS
from shape import Parts
import level
import machines
import places
import web

ME = "fire"
STILL = ("floor", "pit", "kerb", "wall", "dado", "string", "partition", "doorway", "girder", "vault", "ringgirder", "furnace", "runner", "melt", "bed", "sky", "slit")
SMALL = ("tools", "punch", "wire", "wax", "thread", "coin", "chain", "ware", "bidri", "balance", "worn", "rack", "drawbench", "raising", "work", "coals", "forgefire", "basket", "ingot", "grating", "benchlamp", "crucible", "tools", "furnacetools")


def cool(lights):
    from shape import polar
    s = SLIT
    lights.append(dict(name="sky", kind="AREA", at=polar(s["az"], 23.2, 6.15).tolist(), to=polar(204, 16.8, 0).tolist(), power=2600, colour=(.62, .80, 1.0), size=(1.05, 1.9), spread=46))


def main(skins=True):
    t = time.time()
    q, lights = Parts(), []
    level.build(q, lights)
    tops = places.build(q, lights)
    machines.build(q)
    cool(lights)
    # every lamp as plain numbers
    clean = [{k: (np.asarray(v, float).round(4).tolist() if k in ("at", "to", "colour") else v) for k, v in l.items()} for l in lights]
    out = BELLS / "shapes" / ME
    q.save(out)
    print("shapes", round(time.time() - t, 1), "s")
    keep = [(n, .0004) for n in STILL] + [(n, .0015) for n in SMALL]
    done = web.export(ME, q, keep, [(n, .02) for n in STILL], [("floor", 26), ("sky", 2), ("vault", 14), ("girder", 14), ("brace", 14), ("ringgirder", 14), ("bed", 10), ("coals", 6), ("tools", 12), ("chain", 4), ("grating", 8), ("rail", 14), ("wire", 6), ("wax", 14)], size=4096, skip_far=SMALL + ("lantern", "rail", "holes", "coins", "strickle", "stake", "pitch", "plate", "soil", "seat", "slag"), turn=30)
    works = [dict(id=m["id"], x=m["x"], y=F + tops[m["id"]], z=m["z"], size=[.42, .5, .42], turn=0) for m in MAKING]
    info = dict(centre=[0, 0], lights=clean, lamps=[], works=works, tops=tops, ghosts=["lampglass", "skylight"])
    (out / "info.json").write_text(json.dumps(info, indent=1), encoding="utf-8")
    print(len(clean), "lamps", sum(l["power"] for l in clean), "W;", {k: len(v[5]) for k, v in done["room"].items()})
    if skins:
        import skins as s
        s.all_skins()
    print("all in", round(time.time() - t, 1), "s")


if __name__ == "__main__":
    main("shapes" not in sys.argv)
