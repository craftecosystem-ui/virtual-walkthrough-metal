import math

import numpy as np

from hall import Hall

H = Hall("thread", cap=6.5, cuts=(0, 90, 180, 270), n=192)
F, O, q, C = H.F, H.O, H.q, H.C
UP = np.array([0, 1.0, 0])
# the three great things by their bearing from the middle; the doors lie at 114 and 201
CORE, MOULD, NET = "core", "mould", "net"
PLACE = {MOULD: (337.5, .55, 143.0), CORE: (44.0, 6.3, 166.0), NET: (243.0, 6.7, 128.0)}   # bearing, metres from the middle, the way its front looks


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
SPOTS = {1: (MOULD, 0, .42, 1.26), 2: (MOULD, -.60, .10, 1.50), 6: (MOULD, .60, .20, 1.42),
         3: (CORE, -.34, 1.12, 1.40), 4: (CORE, .06, 1.12, 1.36), 5: (CORE, -.74, 1.02, 1.42),
         7: (NET, -.56, -.40, 1.22), 8: (NET, 0, -.56, 1.20), 9: (NET, .56, -.40, 1.22)}
BIG = {3: (6.5, -.40, .84, 1.54), 4: (6.5, .03, .84, 1.50),
       7: (9, -.62, -.74, 1.34), 8: (3.6, .02, -.92, 1.32), 9: (5.6, .66, -.74, 1.34)}
XYZ = {n: at(*p) for n, p in SPOTS.items()}
F.stands = [{**s, "x": float(XYZ[n][0]), "z": float(XYZ[n][2])} for s in F.stands if (n := int(s["id"].split("-")[-1])) in XYZ]
