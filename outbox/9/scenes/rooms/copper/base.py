import math

import numpy as np

from hall import Hall

H = Hall("copper", cap=6.5, cuts=(0, 90, 180, 270), n=192)
F, O, q, C = H.F, H.O, H.q, H.C
UP = np.array([0, 1.0, 0])
# three vessels in the making, by their bearing from the middle; the doors lie at 66 and 202
DISH, BOWL, POT = 358.0, 134.0, 270.0
FAR = {DISH: 4.95, BOWL: 4.95, POT: 5.15}
# works by stand: how far to the right of the vessel's middle, how far behind its mouth (the pot: behind its axis), height of the foot
GROUPS = {
    DISH: {2: (0, .06, 1.615), 3: (.80, -.02, 1.40)},
    BOWL: {8: (-.80, .28, 1.08), 9: (0, .34, .84), 7: (.60, .10, 1.16), 4: (1.04, .16, 1.47)},
    POT: {5: (-.36, -.50, 1.20), 6: (.36, -.50, 1.32)},
}


def frame(b):
    a = math.radians(b)
    out, side = np.array([math.sin(a), 0, -math.cos(a)]), np.array([math.cos(a), 0, math.sin(a)])
    at = lambda u, w, y: np.array([C[0], 0, C[2]]) + (FAR[b] + w) * out + u * side + y * UP
    return at, out, side


SPOTS = {n: frame(b)[0](*p) for b, g in GROUPS.items() for n, p in g.items()}
F.stands = [{**s, "x": float(SPOTS[n][0]), "z": float(SPOTS[n][2])} for s in F.stands if (n := int(s["id"].split("-")[-1])) in SPOTS]
