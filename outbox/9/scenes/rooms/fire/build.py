"""Shapes and skins of the level The Fire: four rooms of the plan in one piece."""
import json
import sys
import time

import numpy as np

import layout
from layout import *
from form import BELLS
from shape import Parts, place, polar
import level
import machines
import movers
import places
import web

ME = "fire"
STILL = ("floor", "pit", "kerb", "wall", "dado", "string", "partition", "doorway", "girder", "vault", "ringgirder", "furnace", "runner", "melt", "bed", "sky", "slit")
SMALL = ("litter", "helve", "hurst", "drum", "lathe", "lid", "pulley", "belt", "tools", "punch", "wire", "wax", "thread", "coin", "chain", "ware", "bidri", "balance", "worn", "rack", "drawbench", "raising", "work", "coals", "forgefire", "basket", "ingot", "grating", "benchlamp", "crucible", "tools", "furnacetools")


def cool(lights):
    from shape import polar
    s = SLIT
    lights.append(dict(name="sky", kind="AREA", at=polar(s["az"], 23.2, 6.15).tolist(), to=polar(204, 17.9, 0).tolist(), power=8000, colour=(.62, .80, 1.0), size=(1.05, 1.9), spread=34))


def windows(lights):
    """Weak cool light from three small high openings, so that girders, shafts and belts can be read."""
    for g in SKYLIGHTS:
        lights.append(dict(name="window", kind="AREA", at=polar(g, OUTER - .06, 6.0).tolist(), to=polar(g, 6, 5.2).tolist(), power=900, colour=(.62, .80, 1.0), size=(1.0, .95), spread=165))


def pit_lamp(lights):
    from reckon import lamp_for
    from skins import BED, BED_RED
    watts = lamp_for(np.array(BED) * BED_RED)
    lights.append(dict(name="embers", kind="AREA", at=[0, F - 1.30, 0], to=[0, 0, 0], power=float(watts.max()), colour=(watts / watts.max()).tolist(), size=(15, 15), spread=180))
    print("the lamp over the embers", watts.round(0), "W")


PROBE = "probe" in (HERE / "job.json").read_text(encoding="utf-8")


def probe(q, lights):
    """Far away from everything: a lamp of 1000 W, 1 x 1 m, 1 m under a white plate, once wide open and once with a spread of 140. A capture beside it reads the plate."""
    from shape import plane
    for i, s in enumerate((180, 140)):
        x = 60.0 * i
        plane(q, "onlyprobe", "probe", (x - 3, 201, -3), (6, 0, 0), (0, 0, 6), only="fine")
        lights.append(dict(name="probe", kind="AREA", at=[x, 200, 0], to=[x, 300, 0], power=1000, colour=(1, 1, 1), size=(1, 1), spread=s))


def main(skins=True):
    t = time.time()
    q, lights = Parts(), []
    level.build(q, lights)
    tops = places.build(q, lights)
    machines.build(q)
    moves = movers.build(q)
    for part, work, at in places.MOVES:
        w = next(v for v in PLAY if v["name"] == work)
        to = place(Parts(), Parts(), w["az"], w["r"])
        moves.append(dict(part=part, kind="stretch", at=to(at).round(4).tolist(), axis=[0, 1, 0], period=3.2, low=.35, ease="sway"))
    cool(lights)
    windows(lights)
    pit_lamp(lights)
    if PROBE:
        probe(q, lights)
    # every lamp as plain numbers
    clean = [{k: (np.asarray(v, float).round(4).tolist() if k in ("at", "to", "colour") else v) for k, v in l.items()} for l in lights]
    out = BELLS / "shapes" / ME
    q.save(out)
    print("shapes", round(time.time() - t, 1), "s")
    keep = [(n, .0004) for n in STILL] + [(n, .0015) for n in SMALL]
    done = web.export(ME, q, keep, [(n, .06) for n in STILL] + [("bench", .03), ("stand", .03)], [("floor", 26), ("sky", 2), ("vault", 14), ("girder", 14), ("brace", 14), ("ringgirder", 14), ("bed", 10), ("coals", 6), ("tools", 12), ("chain", 4), ("grating", 8), ("rail", 14), ("wire", 6), ("wax", 14)], size=4096, skip_far=SMALL + ("lantern", "rail", "holes", "coins", "strickle", "stake", "pitch", "plate", "soil", "seat", "slag", "shafthang", "shaft", "fly", "hammeranvil", "brace", "flask", "heap", "bank", "basket", "hood-", "benchlamp", "rail", "trough", "wind", "threadcore", "threadmould", "shelf", "bed-of", "balance", "chest", "string", "furnaceiron", "bellows", "cope", "mould", "muffle", "oven", "wall-ring", "doorway-ring", "furnace-ring", "anvil", "stump"), turn=30, turn_far=180)
    works = [dict(id=m["id"], x=m["x"], y=F + tops[m["id"]], z=m["z"], size=[.42, .5, .42], turn=0) for m in MAKING]
    info = dict(centre=[0, 0], lights=clean, lamps=[], works=works, tops=tops, motion=moves, skins=sorted({k for _, k in q.p}), ghosts=["lampglass", "skylight"])
    (out / "info.json").write_text(json.dumps(info, indent=1), encoding="utf-8")
    print(len(clean), "lamps", sum(l["power"] for l in clean), "W;", {k: len(v[5]) for k, v in done["room"].items()})
    if skins:
        import skins as s
        t2 = s.all_skins()
        if PROBE:
            s.flat(ME, "probe", (.8, .8, .8), t2, rough=1.0)
    print("all in", round(time.time() - t, 1), "s")


if __name__ == "__main__":
    main("shapes" not in sys.argv)
