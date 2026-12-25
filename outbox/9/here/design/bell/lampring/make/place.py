"""Where every lamp of the walls lies. Shape, soot in the pictures and flames all read it here."""
import math

import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates

from form import EAST, LEDGE, PITCH, R_UPPER, SEG, SEG_LONG as L, SIDE, WALL_HIGH, WEST, rad

STEP = .025
NAMES = ("new", "hundred", "old", "quiet")
SHELVES = {
    0: ([(1.3, 4.3, .92, .02), (2.1, 6.9, 1.56, .03), (8.6, 11.6, 1.22, .015), (9.4, 13.1, 1.90, .03)], [(5.6, .62), (7.9, 2.02), (12.6, .74)]),
    1: ([(.7, 5.2, .56, .03), (.9, 8.1, 1.02, .05), (6.6, 13.6, .64, .04), (1.6, 6.4, 1.47, .03), (7.2, 13.8, 1.30, .05), (.8, 4.9, 1.93, .02), (5.9, 11.2, 1.80, .04), (8.8, 13.2, 2.24, .03)], [(12.4, 1.86), (5.4, 2.28)]),
    2: ([(.9, 6.2, .74, .06), (2.6, 9.3, 1.24, .08), (7.4, 13.4, .84, .05), (1.2, 5.4, 1.78, .04), (8.2, 13.0, 1.66, .07)], [(6.6, 2.16), (10.9, 2.28), (13.5, 1.3)]),
    3: ([(9.9, 12.3, 1.36, .02)], [(1.9, 1.62), (2.5, 1.08), (4.7, 1.94), (6.4, 1.30), (7.8, .70), (13.3, 2.02)]),
}
GAP = {0: (.24, .44), 1: (.155, .27), 2: (.17, .33), 3: (.26, .42)}
AGE = {0: (.03, .22), 1: (.35, .85), 2: (.72, 1.0), 3: (.40, .95)}
BURN = {("east", 3): .85, ("east", 0): .72, ("east", 1): .86, ("east", 2): .62, ("west", 0): .82, ("west", 3): .94, ("west", 2): .62, ("west", 1): .86}


def spots(k):
    rng = np.random.default_rng(100 + k)
    out = []
    lo, hi = GAP[k]
    a0, a1 = AGE[k]
    for n, (u0, u1, y, sag) in enumerate(SHELVES[k][0]):
        u = u0 + rng.uniform(.08, .16)
        while u < u1 - .08:
            if rng.random() > .10:
                out.append(dict(u=u, v=y - sag * math.sin(math.pi * (u - u0) / (u1 - u0)) + .008, size=float(rng.choice([.82, 1.0, 1.0, 1.22])) * rng.uniform(.94, 1.06), age=rng.uniform(a0, a1), shelf=n))
            u += rng.uniform(lo, hi) * (1.8 if rng.random() < .10 else 1)
    for u, y in SHELVES[k][1]:
        out.append(dict(u=u, v=y + .008, size=1.5, age=min(1, a1 * rng.uniform(.8, 1.1)), shelf=-1))
    return out


def disp(k):
    """How far the wall stands in front of r 21.60, in metres, on a net of 2.5 cm."""
    rng = np.random.default_rng(40 + k)
    w, h = int(round(L / STEP)) + 1, int(round((WALL_HIGH + .2) / STEP)) + 1
    f = lambda s, a: (lambda g: a * g / g.std())(gaussian_filter(rng.standard_normal((h * 2, w * 2)), (s * .8 / STEP, s / STEP))[h // 2:h // 2 + h, w // 2:w // 2 + w])
    u, v = np.meshgrid(np.arange(w) * STEP, np.arange(h) * STEP - .2)
    ends = np.clip(np.minimum(u, L - u) / 1.1, 0, 1)
    ends = ends * ends * (3 - 2 * ends)
    d = .11 + ends * (f(1.5, .042) + f(.55, .016 if k != 0 else .007))
    d = d + .055 * np.exp(-(np.maximum(v, 0) / .34) ** 2)
    return np.clip(d, .015, .30).astype(np.float32)


DISP = {k: disp(k) for k in range(4)}
SPOTS = {k: spots(k) for k in range(4)}


def off(k, u, v):
    u, v = np.broadcast_arrays(np.asarray(u, float), np.asarray(v, float))
    return map_coordinates(DISP[k], [np.atleast_1d((v + .2) / STEP), np.atleast_1d(u / STEP)], order=1, mode="nearest").reshape(u.shape)


def order():
    """side, picture, bearing at which the segment begins"""
    return [("east", k, SIDE + i * SEG) for i, k in enumerate(EAST)] + [("west", k, 180 + SIDE + i * SEG) for i, k in enumerate(WEST)]


def states(side, k):
    """burn, low, out, new, gone: runs of neighbours share their fate"""
    rng = np.random.default_rng(1000 * (side == "west") + 7 * k + 5)
    p = BURN[(side, k)]
    out, luck = [], rng.random()
    for s in SPOTS[k]:
        luck = luck if rng.random() < .52 else rng.random()
        x = luck * .75 + rng.random() * .25
        x = np.clip((x - .125) / .75, 0, 1)
        if s["shelf"] < 0:
            out.append("burn" if side == "east" or rng.random() < .7 else "out")
        elif x < p:
            out.append("low" if rng.random() < .13 else "burn")
        else:
            y = rng.random()
            out.append("gone" if y < .20 else "new" if y < .20 + (.45 if k == 0 else .08) else "out")
    return out


UPPER = (3 * rad(PITCH) * R_UPPER, 4.15)
_r = np.random.default_rng(77)
LEDGE_SPOTS = []
_u = .25
while _u < UPPER[0] - .2:
    LEDGE_SPOTS.append(dict(u=_u, v=0.0, size=float(_r.uniform(.95, 1.35)), age=float(_r.uniform(.35, 1))))
    _u += float(_r.uniform(.42, 1.05))

if __name__ == "__main__":
    for k in range(4):
        print(k, NAMES[k], len(SPOTS[k]), "lamps; wall", DISP[k].min(), DISP[k].max(), {s: {q: states(s, k).count(q) for q in ("burn", "low", "out", "new", "gone")} for s in ("east", "west")})
    print("ledge", len(LEDGE_SPOTS), UPPER)
