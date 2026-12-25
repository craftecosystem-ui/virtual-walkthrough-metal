"""The plan of the room. x is to the right and z ahead for a visitor who stands in the door at 249 and looks to the middle."""
import math

import numpy as np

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
# NEW hangs near the door at the side, HALF stands behind it, OLD deep in the room, FULL over the fountain
NEW, HALF, OLD, FULL = "new", "half", "old", "full"
MOON = {
    NEW: dict(at=(4.5, -4.0), R=1.75, D=.30, y=2.06, up=5, back=122),
    HALF: dict(at=(5.7, 3.4), R=1.62, D=.27, y=1.95, up=5, back=121),
    OLD: dict(at=(-4.4, 5.3), R=1.55, D=.25, y=1.88, up=5, back=87),
    FULL: dict(at=(1.05, 2.9), R=1.60, D=.24, y=4.70, up=-20, back=99),
}
# works by stand: how far to the right of the disc's middle, how far behind its rim (below nought: before it), height of the foot
GROUPS = {
    NEW: {4: (-1.02, -.06, 1.52), 3: (-.02, -.05, 1.74), 9: (.46, -.08, 1.38), 10: (-.52, -.05, 2.10)},
    HALF: {7: (-1.06, -.30, 1.52), 8: (-.42, -.30, 1.52), 11: (-.72, -.05, 1.86)},
    OLD: {2: (.02, -.04, 1.62), 6: (.86, -.06, 1.56), 5: (.62, -.12, 1.08)},
}
# enlargements: how many times, and where
BIG = {4: (2.2, (-.56, -.10, 1.16)), 9: (2.2, (.02, -.16, 1.00)), 7: (20, (-1.04, -.10, 1.06)), 8: (15, (-.40, -.12, 1.06)), 5: (2.0, (.08, -.18, 1.00))}
FOUNTAIN = 3.2, pos(1.15, 1.40), .62


def frame(m):
    """at(u, w, y): u to the right of the disc's middle, w behind it, y over the floor"""
    k = MOON[m]
    out, side = ray(k["back"]), ray(k["back"] + 90)
    c = pos(*k["at"])
    return (lambda u, w, y: c + w * out + u * side + y * UP), out, side


SPOTS = {n: frame(m)[0](*p) for m, g in GROUPS.items() for n, p in g.items()}
