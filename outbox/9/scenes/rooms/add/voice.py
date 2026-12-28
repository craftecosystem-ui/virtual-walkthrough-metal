"""The Voice: two horns wound along the wall by the door with bells, gongs and horns, one large bell on the open floor, and five places for real works, for the finished bake 8fb80bb. The shapes: ../../rings-high/groups.py."""
import math

import numpy as np

import rings


def ready(R, V):
    R.back, R.sides = V.back("voice"), 28


def group(sizes, vault):
    ball = (.0002, 12)
    g, groups, V = rings.grafted("voice", sizes, vault, 50, {"east-30": (4.5, 18), "east-31": (4, 18)}, {"ball": ball, "pellet": ball, "gong": (.0004, 12)}, plain=("v-felt",), prepare=ready,
                                 far_less=("stay", "lamp", "ferrule", "set_in", "put", "lobes", "bands", "walled", "nailed", "based", "placed", "rope", "mallet", "<lambda>", "cymbals", "ring_", "ball", "pellet", "hand_bell", "bands"), far_plain=("drum", "gong", "reed"))
    Y = V.Y
    along = lambda P: V.s_of(np.degrees(np.arctan2(np.abs(P[:, 0]), -P[:, 2]))) / 128

    def ways(name, P):
        """Rims and garlands of the horns light up as the wave of the room passes: only their way along the wall."""
        if name.split("@")[0] not in ("v-horn", "v-garland"):
            return None
        a = along(P)
        return np.stack([a, 0 * a, 0 * a, 0 * a + .5], 1)
    # what stands by the wall, from the foot of the horns to the last small horn
    s = float(V.s_of(groups.BY_DOOR)) + np.linspace(-2.75, 3.35, 13)
    a = V.a_of(s)
    r = np.array([float(V.outer(v)) for v in a])
    rim = lambda back: [[round(float((q - back) * math.sin(math.radians(v))), 3), round(float(-(q - back) * math.cos(math.radians(v))), 3)] for q, v in zip(r, a)]
    blocked = [dict(what="horns by the door, east", floor=round(Y, 2), high=2.1, poly=[*rim(.02), *rim(1.04)[::-1]])]
    for what, (b, back, _, wide) in (("the belt's drum, east", groups.BELT), ("the bowl's drum, east", groups.BOWL)):
        q = float(V.outer(b)) - back
        blocked.append(rings.disc(what, (q * math.sin(math.radians(b)), 0, -q * math.cos(math.radians(b))), wide + .07, round(Y, 2)))
    blocked.append(dict(what="the large bell on the open floor, east", floor=round(Y, 2), high=2.1, poly=[[round(float(p[0]), 3), round(float(p[2]), 3)] for p in groups.voice_outline(V)]))
    mid = lambda q: tuple(np.mean(q["poly"], 0))
    near = [(*rim(.5)[k], 1.6) for k in (0, 4, 8, 12)] + [(*mid(q), 1.3) for q in blocked[1:]]
    return g | dict(ways=ways, blocked=blocked, again=dict(skins=("v-floor", "v-line"), upright=("v-wall", "v-petals", "v-lit", "v-trough", "v-brass", "v-bronze"), near=near, low=.08))
