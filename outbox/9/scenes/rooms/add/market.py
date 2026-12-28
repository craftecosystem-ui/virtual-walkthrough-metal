"""What lies on nine free counters of the Market, for its finished bake 3661932: eight rows of coins, ten of them with a copy ten times larger, and heaps of plain vessels.

The shapes and lamps are those of rings/counters.py, which the next whole bake of the Market draws as well. Here they are only handed to graft.py.
Every coin is a stand of its own (counter-<row>-<number>), its copy is the `large` of that stand.
"""
import importlib.util
import math

from coat import Coat, HERE
import counters
from lib import A0

at = importlib.util.spec_from_file_location("ring_market", HERE.parents[1] / "rings/market.py")  # this file has the same name
ring = importlib.util.module_from_spec(at)
at.loader.exec_module(ring)


class Booths(Coat):
    """Also the two things of the ring itself that the counters use."""
    weight, stick, gate_lamp = ring.Market.weight, ring.Market.stick, ring.Market.gate_lamp
    flames = ()

    def light(self, name, kind, at, power, colour, size, to=None, **more):
        super().light(name, kind, at, power, colour, size, at if to is None else to, **more)
        if to is None:  # a flame shines all round and looks nowhere
            del self.lights[-1]["to"]

    def flame(self, p, k=1.0):
        self.flames = (*self.flames, [float(p[0]), float(p[1]) + self.Y, float(p[2]), k])

    def add(self, skin, M, name, dens=1.0):
        for v in M if isinstance(M, list) else [M]:
            if skin in ("brass", "tin", "steel") and len(v[1]) and abs(v[1][:, 1]).mean() > .72:  # as Market.add: what lies nearly flat wears its picture from above
                v = (v[0], v[1], ring.np.stack([v[0][:, 0], -v[0][:, 2]], -1), v[3])
            super().add(skin, v, name, dens)


def group(sizes, vault):
    q, works, near_ = Booths("market", ring.Market.stop), [], []
    arc = ring.Market.arc
    for (side, k) in counters.THINGS:
        s = 1 if side == "e" else -1
        line = arc(q, s, ring.BACK, A0 + k * ring.STEP - .2, A0 + (k + 1) * ring.STEP + .2, 9)
        counters.dress(q, line, s, k)
        p, _ = counters.on(line, s, line.L / 2, .35)
        near_.append((float(p[0]), float(p[2]), 2.2))
    for name, row in q.more["counters"].items():
        x, y, z = row["at"]
        for i, one in enumerate(row["works"], 1):
            size = one.get("size") or [c["size"] for v in counters.COINS.values() for c in v["coins"] if c["id"] == one["file"]][0]
            base = dict(spot=name[7:] if len(row["works"]) == 1 else f"{name[7:]}-{i}", id=one["file"], x=x, y=y, z=z, turn=row["turn"], size=list(sizes.get(one["file"], size)), title="")
            along, up, out = one["shift"] or (0, 0, 0)  # every coin's stand is where the coin lies, not in the middle of the desk
            m = -math.radians(row["turn"])
            base.update(x=x + along * math.cos(m) - out * math.sin(m), z=z + along * math.sin(m) + out * math.cos(m))
            works.append({**base, **({"pose": one["pose"], "shift": [0, up, 0]} if one["pose"] else {})})  # what simply stands has no pose
            for c in row["copies"]:
                if c["file"] == one["file"]:
                    works.append({**base, "pose": c["pose"], "shift": [c["shift"][0] - along, c["shift"][1], c["shift"][2] - out], "scale": c["scale"]})
    for south in (0, 1):
        q.gate_lamp(south)
    halls = [dict(skins=("market-cream", "market-blue", "market-steel", "market-floor"), x=(-2.6, 2.6), y=(q.Y - .1, q.Y + 5), z=z) for z in ((-14.6, -11.2), (11.2, 14.6))]  # the rooms before the two gates
    names = ("dress, desk", "dress, rings", "dress, vessels", "dress, small", "dress, boxes", "dress, books", "weights", "gate lamp")
    near, middle, far = ([(n, k) for n in names] for k in (.0002, .004, .03))
    return dict(parts=q.parts, works=works, lights=q.lights, only=q.more["only"], blocked=[], near=near, middle=middle, far=far,
                dense=[(n, d) for n, d in zip(names, (150, 150, 80, 60, 60, 60, 60, 60))], skip_far=("dress, small", "dress, books", "dress, rings"), skip_middle=(), fields=6, again=dict(skins=("market-steel",), near=near_, low=q.Y + .96, boxes=halls), flames=[list(f) for f in q.flames])
