import math

import numpy as np

from hall import Hall

H = Hall("copper", cap=6.5, cuts=(0, 90, 180, 270), n=192)
F, O, q, C = H.F, H.O, H.q, H.C
UP = np.array([0, 1.0, 0])
# three vessels in the making, by their bearing from the middle; the doors lie at 66 and 339
DISH, BOWL, POT = 8.0, 134.0, 275.0
FAR = {DISH: 5.3, BOWL: 5.3, POT: 5.4}
# the way each one's back looks: dish and bowl are turned from the middle to the door at 66, which so sees into both
BACK = {DISH: 318.0, BOWL: 174.0, POT: 275.0}
# copper-12 waits for its work and is not drawn before it comes
# works by stand: how far to the right of the vessel's middle, how far behind its mouth (the pot: behind its axis), height of the foot
GROUPS = {
    DISH: {2: (.10, .02, 1.60), 3: (.50, -.04, 1.50), 12: (-.96, -.06, 1.56)},
    BOWL: {8: (-.93, .20, 1.02), 10: (-.50, .42, 1.30), 9: (0, .34, .84), 7: (.52, .00, 1.12), 4: (1.10, .16, 1.50)},
    POT: {5: (-.42, -.74, 1.28), 6: (-.03, -.78, 1.10), 11: (.27, -.82, 1.36)},
}
# enlargements: how many times, and where
BIG = {2: (2, (-.40, .00, 1.36)), 3: (4.5, (.82, .06, 1.36)), 7: (2.4, (.70, .40, 1.27)), 11: (3, (.47, -.62, 1.44))}


def frame(b):
    ray = lambda a: np.array([math.sin(math.radians(a)), 0, -math.cos(math.radians(a))])
    out, side = ray(BACK[b]), ray(BACK[b] + 90)
    c = np.array([C[0], 0, C[2]]) + FAR[b] * ray(b)
    at = lambda u, w, y: c + w * out + u * side + y * UP
    return at, out, side


SPOTS = {n: frame(b)[0](*p) for b, g in GROUPS.items() for n, p in g.items()}
F.stands = [{**s, "x": float(SPOTS[n][0]), "z": float(SPOTS[n][2])} for s in F.stands if (n := int(s["id"].split("-")[-1])) in SPOTS]
