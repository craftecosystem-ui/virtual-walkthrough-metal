import math

import numpy as np

from hall import Hall

H = Hall("thread", cap=6.5, cuts=(0, 90, 180, 270), n=192)
F, O, q, C = H.F, H.O, H.q, H.C
UP = np.array([0, 1.0, 0])
# the three great things by their bearing from the middle; the doors lie at 114 and 201
CORE, MOULD, NET = "core", "mould", "net"
PLACE = {MOULD: (337.5, .55, 143.0), CORE: (46.0, 6.2, 160.0), NET: (268.0, 6.2, 132.0)}   # bearing, metres from the middle, the way its window looks


def ray(a):
    return np.array([math.sin(math.radians(a)), 0, -math.cos(math.radians(a))])


def frame(b):
    world, far, face = PLACE[b]
    c = np.array([C[0], 0, C[2]]) + far * ray(world)
    front, side = ray(face), ray(face - 90)               # side: to the right of somebody who looks into the window
    return c, front, side


def at(b, u, w, y):
    """u to the right, w towards the visitor, y up, from the foot of a great thing."""
    c, front, side = frame(b)
    return c + side * u + front * w + UP * y


# works by stand: great thing, right, forward, height of the foot
SPOTS = {1: (MOULD, 0, .30, 1.30), 2: (MOULD, -.62, .10, 1.52), 6: (MOULD, .62, .10, 1.42),
         3: (CORE, -.36, .34, 1.30), 4: (CORE, .02, .30, 1.18), 5: (CORE, .40, .34, 1.32),
         7: (NET, -.36, .22, 1.40), 8: (NET, .02, .20, 1.24), 9: (NET, .40, .22, 1.40)}
XYZ = {n: at(*p) for n, p in SPOTS.items()}
F.stands = [{**s, "x": float(XYZ[n][0]), "z": float(XYZ[n][2])} for s in F.stands if (n := int(s["id"].split("-")[-1])) in XYZ]
