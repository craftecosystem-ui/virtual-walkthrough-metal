"""The groups of the Voice and the Body for graft.py: their shapes, lamps and places stand in ../../rings-high (groups.py, forms.py); here they get the names, tolerances and light that a finished room needs."""
import contextlib
import importlib
import math
import sys
from pathlib import Path

import numpy as np

from solid import Parts

RINGS = Path(__file__).resolve().parents[2] / "rings-high"
SIZE = 2304                                               # the old pictures of the light (2048) hold no free field: they lie in a corner of a larger one


@contextlib.contextmanager
def source(me):
    """The room's own source. It is named like the file here, so its folder has to come first, and goes again: the tools have a parts.py too."""
    was, kept = list(sys.path), {k: sys.modules.pop(k) for k in ("parts", me) if k in sys.modules}
    sys.path.insert(0, str(RINGS))
    try:
        yield importlib.import_module("groups"), importlib.import_module("ring"), importlib.import_module(me)
    finally:
        sys.path[:] = was
        for k in ("parts", me):
            sys.modules.pop(k, None)
        sys.modules.update(kept)


def disc(what, p, r, floor):
    a = np.linspace(0, 2 * math.pi, 13)[:-1]
    return dict(what=what, floor=floor, high=2.1, poly=[[round(float(p[0] + r * math.cos(v)), 3), round(float(p[2] + r * math.sin(v)), 3)] for v in a])


def grafted(me, sizes, vault, dens, steps, fine, plain=(), far_less=(), far_plain=(), prepare=None):
    """dens: points of the light picture for one metre. steps: part -> (near, middle) in metres. fine: who draws it -> (metres, degrees) near. plain: skins that are never made simpler near. far_less: who has nothing in the far file. far_plain: who may be drawn very simply there."""
    with source(me) as (groups, ring, M):
        R = ring.Room(me)
        R.pre, R.hand = me[0] + "-", 1
        if prepare:
            prepare(R, M)
        groups.TRUE[me] |= {k for k, v in groups.KEPT[me].items() if v}
        getattr(groups, me)(R, M)
    q, where, dense, near, middle, far, less = Parts(), {}, [], [], [], [], []
    for k, (part, skin, P, N, T, L, I, d, who) in enumerate(R.rows):
        name = f"{part}:{who}:{k};"
        q.p[(name, skin)], q.m[(name, skin)] = [(P, N, T, I)], [dict(grid=ring.grid(P, I), L=L, chart=None, only=None)]
        dense.append((name, dens * d))
        near.append((name, (1e-6, 1) if skin in plain else fine.get(who, (.0007, 16))))
        middle.append((name, (.0035, 50)))
        far.append((name, (.045, 180) if who in far_plain else (.036, 180)))
        if who in far_less:
            less.append(name)
        a, r = np.degrees(np.arctan2(P[:, 0], -P[:, 2])) % 360, np.hypot(P[:, 0], P[:, 2])
        b = where.get(part, (360, 0, 99, 0))
        where[part] = (min(b[0], a.min()), max(b[1], a.max()), min(b[2], r.min()), max(b[3], r.max()))
    lamps = [dict(name="group", kind="AREA", at=l["at"], to=l["to"], power=l["power"], colour=l["colour"], size=l["size"], spread=l["spread"]) for l in [*getattr(R, "late", []), *R.lamps]]
    works = [dict(spot=w["stand"].split("-", 1)[1], id=w["id"], x=w["at"][0], y=w["at"][1], z=w["at"][2], turn=w["turn"], size=list(sizes.get(w["id"], ROUGH[w["id"]])), sacred=False, title="", **({"pose": w["pose"]} if "pose" in w else {})) for w in R.real]
    given = dict(parts=q, works=works, lights=lamps, near=near, middle=middle, far=far, dense=dense, skip_far=tuple(less), skip_middle=(), size=SIZE, fields=2,
                 mesh=lambda name, skin: f"{skin}@{name.split(':')[0]}",
                 steps=[dict(part=p, sector=[round(float(v), 2) for v in b], near=steps[p][0], middle=steps[p][1]) for p, b in sorted(where.items())])
    return given, groups, M


# wide, high, deep in metres as the files have them; for the light until the works stand in dims.json
ROUGH = {"0e38f4e9": (.0763, .170, .0763), "ia4060290": (.1606, .1798, .081), "1cbc8f99": (.215, .0234, .2164), "47ce3844": (.173, .2644, .0506), "80f09dd8": (.180, .0925, .1804),
         "c14ac110": (.052, .0036, .0088), "3c3fe3bc": (.057, .0106, .0088), "cba35793": (.190, .0701, .0926)}
