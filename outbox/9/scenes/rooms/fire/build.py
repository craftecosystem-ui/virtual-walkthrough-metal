"""Shapes and skins of the level The Fire: four rooms of the plan in one piece."""
import json
import sys
import time

import numpy as np

import layout
from layout import *
from form import BELLS
from shape import Parts, ease, true, place, polar
import level
import machines
import movers
import places
import steps
import web

ME = "fire"
STILL = ("floor", "pit", "kerb", "wall", "dado", "string", "column", "doorway", "girder", "vault", "ringgirder", "furnace", "runner", "melt", "bed", "heat", "sky", "slit")
SMALL = ("mould", "mouldiron", "seam", "tree", "twig", "treelamp", "greatbell", "bellmould", "ladle", "machine", "machinefit", "machinefire", "lodraw", "walllamp", "litter", "helve", "hurst", "drum", "lathe", "lid", "pulley", "belt", "tools", "punch", "wire", "wax", "thread", "coin", "chain", "ware", "bidri", "balance", "worn", "rack", "drawbench", "raising", "work", "coals", "forgefire", "basket", "ingot", "grating", "benchlamp", "crucible", "tools", "furnacetools")


def cool(lights):
    from shape import polar
    s = SLIT
    lights.append(dict(name="sky", kind="AREA", at=polar(s["az"], 23.2, 6.15).tolist(), to=polar(204, 17.9, 0).tolist(), power=3600, colour=(.62, .80, 1.0), size=(1.05, 1.9), spread=34))


def windows(lights):
    """Weak cool light from three small high openings, so that girders, shafts and belts can be read."""
    for g in SKYLIGHTS:
        for power, more in ((700, dict(dark=True)), (290, {})):  # one light in two parts: bare metal mirrors only the second, else the post has white stripes
            lights.append(dict(name="window", kind="AREA", at=polar(g, OUTER - .06, 6.0).tolist(), to=polar(g, 9, 2.6).tolist(), power=power, colour=(.62, .80, 1.0), size=(1.0, .95), spread=140, **more))


def channel(lights):
    """The light of the pour: the metal in the channel round the pit lights wall and vault from below, up to the crown. The strips lean outwards, so that little of it goes up through the mouth. What one sees glow, and what metal mirrors, is the channel itself."""
    for i in range(12):
        at = polar(i * 30 + 15, 11.55 if i != 4 else 13.6, .05)  # the fifth lies in the arm that runs to the second tree, behind its moulds
        out = np.array([math.sin(math.radians(i * 30 + 15)), 1.3, -math.cos(math.radians(i * 30 + 15))])
        low = {} if i not in (1, 3) else dict(to=(at + out * [.25, 1, .25]).tolist(), spread=100, power=288)  # before the trees it shines over the moulds, not into them: there each work has its own lamp; narrow light is denser, so less of it, and the ring of the mouth gets as much as from the other strips
        lights.append(dict(name="channel", kind="AREA", at=at.tolist(), power=640, colour=(1.0, .62, .33), size=(5.6, .45), dark=True) | dict(to=(at + out).tolist(), spread=165) | low)


def pit_lamp(lights):
    from reckon import lamp_for
    from skins import HEAT, MELT, RED
    # What glows at the edges of the pit lights its wall, the ring of the post and the undersides of the beams from below, red-orange. All together send as much through the mouth as agreed with the rooms above.
    strips = []
    for count, r, long, power, way in ((10, 10.0, 6.0, 44, 1), (5, 3.2, 3.4, 34, -1)):
        for i in range(count):
            at = polar(360 / count * (i + .5), r, -1.42)
            out = at * [1, 0, 1] / r
            strips.append(dict(name="rim", kind="AREA", at=at.tolist(), to=(at + .6 * way * out + [0, .8, 0]).tolist(), power=power, colour=(1.0, .20, .02), size=(long, .3 if way > 0 else 1.0), spread=180, **({"dark": True} if way > 0 else {})))
    lights += strips
    watts = lamp_for(MELT[0] * np.array(RED) + MELT[1] * np.array(HEAT), strips)
    lights.append(dict(name="embers", kind="AREA", at=[0, F - 1.30, 0], to=[0, 0, 0], power=float(watts.max()), colour=(watts / watts.max()).tolist(), size=(15, 15), spread=180, dark=True))  # nobody sees it, so no metal may mirror it; the bed itself is mirrored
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
    machines.build(q, lights)
    moves = movers.build(q)
    for part, work, at in places.MOVES:
        w = next(v for v in PLAY if v["name"] == work)
        to = place(Parts(), Parts(), w["az"], w["r"])
        moves.append(dict(part=part, kind="stretch", at=to(at).round(4).tolist(), axis=[0, 1, 0], period=4.2, low=.36, ease="lift and fall", coals=dict(part="blow", low=.40, high=2.4)))
    cool(lights)
    windows(lights)
    for g in (0, 180):  # the lantern that the maker of the stairs hangs over each landing; it belongs to that room, its light falls through our door
        for side in (-1, 1):  # on the two side walls of the landing, so that the vault of the passage is lit from below and nothing hangs in the way
            r = RAMP + 1.1
            lights.append(dict(name="landing", kind="POINT", at=polar(g + side * math.degrees(math.asin(1.85 / r)), r, 1.50).tolist(), power=85, colour=(1, .74, .45), size=.08))
        lights.append(dict(name="landing", kind="POINT", at=polar(g, RAMP + .26, 2.56).tolist(), power=20, colour=(1, .74, .45), size=.05))  # under the hood over the opening
    from tree import TIPS
    moves += TIPS
    channel(lights)
    pit_lamp(lights)
    if PROBE:
        probe(q, lights)
    # every lamp as plain numbers
    for l in lights:
        if l["name"] != "probe":
            l["power"] *= LIGHT
    clean = [{k: (np.asarray(v, float).round(4).tolist() if k in ("at", "to", "colour") else v) for k, v in l.items()} for l in lights]
    out = BELLS / "shapes" / ME
    groups = steps.part(q, STILL)
    true(q)
    ease(q)
    q.save(out)
    print("shapes", round(time.time() - t, 1), "s")
    keep = [("coals", .008), ("wall-ring", .014), ("girder", .003), ("ringgirder", .003), ("pit", .003), ("kerb", .0025), ("grating", .004), ("litter", .006), ("basket", .006), ("heap", .010), ("slag", .008), ("root", .004), ("twig", .0060), ("wax", .0032), ("thread", .0026), ("wire", .0024), ("tree", .0024), ("mouldiron", .0025), ("mould", .0020), ("crucible", .0025)] + [(n, .0004) for n in STILL] + [(n, .0015) for n in SMALL]
    done = web.export(ME, q, keep, [("bed", .2), ("heat", .2)] + [(n, .06) for n in STILL] + [("rail", .04), ("tree", .05), ("twig", .045), ("pier", .12), ("root", .12), ("mould", .05), ("greatbell", .04), ("bellmould", .05), ("ladle", .05), ("stream", .025), ("bench", .03), ("stand", .03), ("lodraw", .08)], [("floor", 26), ("sky", 2), ("heat", 2), ("vault", 14), ("girder", 14), ("brace", 14), ("ringgirder", 14), ("bed", 10), ("coals", 6), ("tools", 12), ("chain", 4), ("grating", 8), ("rail", 14), ("wire", 6), ("wax", 14), ("twig", 8), ("tree", 14)], size=2048, skip_middle=("machine", "grating", "slag", "streamdrop"), middle=[("lodraw", .02), ("tree", .016), ("twig", .014), ("mouldiron", .012), ("mould", .010), ("seam", .01), ("greatbell", .012), ("bellmould", .012), ("ladle", .012), ("wall-ring", .03), ("furnace-ring", .03), ("doorway-ring", .03), ("pier", .02), ("worn", .015), ("pulley", .012), ("raising", .010), ("threadmould", .015), ("threadcore", .010), ("seat", .012), ("balance", .008), ("punch", 1), ("litter", 1)] + [(n, .012) for n in STILL if n not in ("girder", "bed")] + [("girder", .03), ("bed", .05), ("brace", .045), ("chain", 1), ("punch", 1), ("coin", .004), ("wax", .009), ("thread", .009), ("wire", .010), ("bidri", .005), ("ware", .011), ("rack", .006), ("tools", .010), ("grating", .01), ("rail", .015), ("lantern", .014), ("walllamp", .010), ("flask", .012), ("stand", .015), ("bench", .015), ("crucible", .010), ("basket", .03)], turn_middle=180, skip_far=tuple(n for n in SMALL if n not in ("lodraw", "mould", "tree", "twig", "greatbell", "bellmould", "ladle")) + ("grating", "streamdrop", "ashes", "lantern", "holes", "coins", "strickle", "stake", "pitch", "plate", "soil", "seat", "slag", "shafthang", "shaft", "fly", "hammeranvil", "brace", "flask", "heap", "bank", "basket", "hood-", "benchlamp", "trough", "wind", "threadcore", "threadmould", "shelf", "bed-of", "balance", "chest", "string", "furnaceiron", "bellows", "cope", "mould", "muffle", "oven", "wall-ring", "doorway-ring", "furnace-ring", "anvil", "stump"), turn=30, turn_far=180)
    steps.fuse(out / "room.web")
    from tree import WORKS as works
    info = dict(centre=[0, 0], lights=clean, lamps=[], works=works, tops=tops, motion=moves, steps=groups, skins=sorted({k for _, k in q.p}), ghosts=["lampglass", "skylight"])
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
