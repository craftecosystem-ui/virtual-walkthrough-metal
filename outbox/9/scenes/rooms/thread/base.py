import math

import numpy as np

from hall import Hall

H = Hall("thread", cap=6.5, cuts=(0, 90, 180, 270), n=192)
F, O, q, C = H.F, H.O, H.q, H.C
UP = np.array([0, 1.0, 0])
# the three great things by their bearing from the middle; the doors lie at 114 and 201
CORE, MOULD, NET, SMALL, VOTIVE = "core", "mould", "net", "small", "votive"
PLACE = {MOULD: (337.5, .55, 143.0), CORE: (44.0, 6.3, 166.0), NET: (243.0, 6.7, 128.0),
         SMALL: (144.46, 3.183, 157.0), VOTIVE: (97.43, 4.952, 105.0)}   # the small horse with its flank to both doors; the two votive figures   # bearing, metres from the middle, the way its front looks


def ray(a):
    return np.array([math.sin(math.radians(a)), 0, -math.cos(math.radians(a))])


def frame(b):
    world, far, face = PLACE[b]
    c = np.array([C[0], 0, C[2]]) + far * ray(world)
    return c, ray(face), ray(face - 90)                   # foot, to the front, to the right of somebody who looks at it


def at(b, u, w, y):
    """u to the right, w towards the visitor, y up, from the foot of a great thing."""
    c, front, side = frame(b)
    u, w, y = (np.asarray(v, float)[..., None] for v in (u, w, y))
    return c + side * u + front * w + UP * y


# works by stand: great thing, right, forward, height of the foot; and how many times enlarged, right, forward, height of the enlargement
SPOTS = {1: (MOULD, .06, .98, 1.20), 2: (MOULD, -.52, .88, 1.30), 6: (MOULD, .60, .88, 1.30),
         3: (CORE, -.34, 1.12, 1.40), 4: (CORE, .06, 1.12, 1.36), 5: (CORE, -.74, 1.02, 1.42),
         10: (CORE, -.34, -1.12, 1.40), 11: (CORE, .10, -1.14, 1.36), 12: (CORE, -.76, -1.04, 1.42),   # on its other flank
         7: (NET, -.30, -.52, 1.22), 8: (NET, .30, -.52, 1.20), 9: (NET, 0, -.62, 1.40),
         13: (SMALL, 0, 0, 1.06), 14: (VOTIVE, -.11, 0, 1.33), 15: (VOTIVE, .11, 0, 1.33)}
BIG = {1: (4.2, .10, .42, 1.53), 3: (6.5, -.40, .84, 1.54), 4: (6.5, .03, .84, 1.50),
       10: (5, -.40, -.84, 1.54), 11: (3.2, .06, -.84, 1.50), 12: (4.5, -.82, -.76, 1.54),
       7: (9, -.34, -.88, 1.34), 8: (3.6, .34, -.88, 1.32), 14: (7, 0, -.36, 1.45)}
XYZ = {n: at(*p) for n, p in SPOTS.items()}
HANGS = (9,)                                              # on threads, nothing carries it from below
SINK = {2: .0187}                                         # what lies below the feet of a work goes into its dish
back = lambda n: SPOTS[n][0] == CORE and SPOTS[n][2] < 0    # looks to the other side
F.stands += [{**F.stands[-1], "id": f"thread-{n}"} for n in SPOTS if not any(s["id"] == f"thread-{n}" for s in F.stands)]
F.stands = [{**s, "x": float(XYZ[n][0]), "z": float(XYZ[n][2])} for s in F.stands if (n := int(s["id"].split("-")[-1])) in XYZ]


def coil(h, a):
    """How far from the middle the thread hangs on the wall: it rests on the eight ribs and swings free between them; near the crown the folds reach further in."""
    k = min(max(((h - F.lip) / F.high - .67) / .17, 0), 1)
    return float(F.r(h)) * (.868 + .045 * math.sin(4 * a) ** 2) * (1 - .05 * k)


COIL = (math.radians(330) - H.az, F.lip + .10)            # where it leaves the wall for the floor


def inlay(n=260):
    """The way of the thread in the floor: from the wall round past both doors to the mould."""
    a, y = COIL
    w, r = np.linspace(0, 1, n), coil(y, a)
    return np.stack([H.at(x, k)[[0, 2]] for x, k in zip(a - .75 - math.tau * 1.25 * w, r - (r - 2.2) * w ** 1.6)])
