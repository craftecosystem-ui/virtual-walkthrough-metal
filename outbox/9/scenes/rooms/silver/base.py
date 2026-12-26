"""The plan of the room. x is to the right and z ahead for a visitor who stands in the door at 249 and looks to the middle."""
import math

import numpy as np

import form
from hall import Hall

ME = "silver"
H = Hall(ME, cap=6.5, cusps=(0, 90, 180, 270), cuts=(0, 90, 180, 270), n=168)
F, O, q, C = H.F, H.O, H.q, H.C
UP = np.array([0, 1.0, 0])
DOOR = 249.1
ray = lambda a: np.array([math.sin(math.radians(a)), 0, -math.cos(math.radians(a))])
AHEAD, RIGHT = ray(DOOR + 180), ray(DOOR + 270)


def pos(x, z, y=0.0):
    return np.array([C[0], y, C[2]]) + x * RIGHT + z * AHEAD


# four discs of raised silver: place, radius, depth of the hollow, height of the middle, how far the face looks up, bearing of the back.
# a disc that nobody has polished stands behind the fountain for each door (BLIND): the new moon, dark behind the bright thing.
# NEW hangs near the door at the side, HALF stands behind it, OLD deep in the room, FULL over the fountain
NEW, HALF, OLD, FULL = "new", "half", "old", "full"
MOON = {
    NEW: dict(at=(4.35, -3.7), R=1.75, D=.30, y=2.06, up=5, back=122),
    HALF: dict(at=(4.6, 3.9), R=1.62, D=.27, y=1.95, up=5, back=121),
    OLD: dict(at=(-4.4, 5.3), R=1.55, D=.25, y=1.88, up=5, back=87),
    FULL: dict(at=(.0, .55), R=1.60, D=.24, y=4.15, up=-10, back=99),
}
# works by stand: how far to the right of the disc's middle, how far behind its rim (below nought: before it), height of the foot
BLIND = [((0, 6.3), 69.1), ((6.3, .35), 155.9)]
BLIND_R, BLIND_Y = 1.34, 1.50
# the fountain three and a half times as large on the column in the middle, as the goal of both doors; the true piece before it on a slender stand, seen from each door beside it
TOP, GREAT = 1.04, 3.5
TRUE = dict(back=292.5, r=.84, y=1.12)
GROUPS = {
    NEW: {4: (-1.14, -.06, 1.62), 3: (.47, -.05, 1.60)},
    HALF: {7: (-.78, -.40, 1.02), 8: (-.12, -.20, 1.42)},
    OLD: {2: (.38, -.04, 1.64), 6: (.86, -.06, 1.56), 5: (.62, -.12, 1.08)},
}
# enlargements: how many times, and where
BIG = {4: (3.0, (-.70, -.16, .98)), 3: (2.2, (.24, -.24, 1.04)), 8: (3.2, (.36, -.24, 1.06)), 5: (2.5, (.06, -.24, .86))}


def frame(m):
    """at(u, w, y): u to the right of the disc's middle, w behind it, y over the floor"""
    k = MOON[m]
    out, side = ray(k["back"]), ray(k["back"] + 90)
    c = pos(*k["at"])
    return (lambda u, w, y: c + w * out + u * side + y * UP), out, side


# before the two dark discs: which disc of BLIND, how far to the right of its middle, and the height of the foot. The place, its holder and its lamp come by themselves with the work:
# its row in works.json and its file in the releases. Where no works are unpacked at all, as on a desk, the row is enough
GUESTS = {9: ("390cf67a", 1, .40, 1.34), 10: ("ae959a02", 0, 0, 1.20), 11: ("8181fe0d", 1, -.40, 1.46)}      # the mug from Gdansk, the welcome goblet of the tailors' guild, an engraved bottle
# the bottle is still to be fetched: its place is built already. Only its height of 7.4 cm is stated, width and depth here are guesses for the saucer and the lamp
SOON = {11: dict(id="8181fe0d", width=.05, height=.074, depth=.05)}
BEFORE = .30                                              # from the disc to the middle of the work


def here(n):
    box, w = form.BELLS / "works", form.WORKS.get(ME, {}).get(n, {})
    return w.get("id") == GUESTS[n][0] and not w.get("held") and (not box.exists() or (box / w["id"] / "info.json").exists())


COME = [n for n in GUESTS if n in SOON or here(n)]
READY = (1, 2, 3, 4, 5, 6, 7, 8, *COME)
LOOK = {}                                                 # every work is drawn as its file states it
# what cannot stand by itself is lifted over its saucer, so that one sees what holds it
LIFT = {3: .022, 5: .012}
SPOTS = {n: frame(m)[0](*p) for m, g in GROUPS.items() for n, p in g.items()}
SPOTS |= {n: pos(*BLIND[i][0]) - BEFORE * ray(BLIND[i][1]) + u * ray(BLIND[i][1] + 90) + y * UP for n, (_, i, u, y) in GUESTS.items()}


OUTWARD = [(pos(*MOON[m]["at"]), ray(MOON[m]["back"])) for m in (NEW, HALF, OLD)] + [(pos(*at), ray(b)) for at, b in BLIND]


def hidden(p):
    """The way from the visitor to the side that nobody sees: behind each disc, for the true fountain towards the column, for the column away from both doors, elsewhere to the wall."""
    p = np.asarray(p, float) * [1, 0, 1]
    c = np.array([C[0], 0, C[2]])
    if np.linalg.norm(p - c) < 1.5:
        return -ray(TRUE["back"])
    at, out = min(OUTWARD, key=lambda k: np.linalg.norm(k[0] * [1, 0, 1] - p))
    return out if np.linalg.norm(at * [1, 0, 1] - p) < 2.2 else p - c
