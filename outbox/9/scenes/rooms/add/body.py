"""The Body: the bench of a jeweller bent out of one great wire, with the steps of the work and what comes from them, and places for a collar and two hairpins, for the finished bake 18a7c43. The shapes: ../../rings-high/groups.py."""
import numpy as np

import rings


def group(sizes, vault):
    ball = (.0002, 12)
    g, groups, B = rings.grafted("body", sizes, vault, 70, {"east-30": (2.0, 18), "east-32": (2.6, 18)}, {"ball": ball, "wire": (.0003, 9), "cup": (.0005, 12), "neck_form": (.0004, 10)}, far_less=("ball", "high ball", "drops", "held", "leant", "rear", "inlay", "arm", "second"))
    Y = round(B.Y, 2)
    blocked = [dict(what="the bench of the jeweller, east", floor=Y, high=2.1, poly=[[round(float(p[0]), 3), round(float(p[2]), 3)] for p in groups.body_outline(B)])]
    x, z = np.array(blocked[0]["poly"]).T
    import skins                                          # the room's own, loaded with its source: the wood of the bench is the one skin the bake has not
    return g | dict(blocked=blocked, skins={"b-wood": ("cap-2.npy", lambda t: skins.wood("body", "b-wood", t))}, again=dict(skins=("b-floor", "b-line"), near=[(float(a), float(b), .9) for a, b in zip(x, z)] + [(float(x.mean()), float(z.mean()), 1.4)], low=.08))
