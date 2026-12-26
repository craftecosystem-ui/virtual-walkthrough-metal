"""The Bronze Bell: one great cloth cast in dark bronze round the far half of the bell. Places, and the form of the cloth."""
import math

import numpy as np

from hall import Hall

H = Hall("bronze", cap=6.5, cusps=(90, 270), cuts=(90, 270), n=180)
F, O, q, C = H.F, H.O, H.q, H.C
UP = np.array([0, 1.0, 0])
END = math.radians(114)                                   # how far the cloth reaches to either side of the bell's own bearing
BACK, DEEP = .35, 1.12                                    # from the wall to the middle of the folds; from there to a work
BUDDHA, BASE = 2.2, .78                                   # metres outwards from the middle of the bell; height of the foot plate
QUIET = 1.95                                              # the ring at which every line of the floor ends
# works by stand: bearing from the bell's own, height of the seat
BAYS = {7: (-101, 1.24), 9: (-82, 1.28), 3: (-64, 1.12), 6: (-46, 1.14), 12: (-29, 1.20), 5: (-13, 1.18), 11: (13, 1.26), 13: (32.5, 1.22), 8: (48, 1.30), 4: (62.5, .90), 2: (76, 1.16), 10: (97, .98)}
WIDE = {4: .47, 3: .47, 10: .23, 8: .17, 7: .22, 6: .32, 9: .165, 5: .19, 2: .26, 11: .22, 12: .17, 13: .18}  # half the width of the seat, .33 for the others
BIG = {6: 2.2}                                            # an enlargement behind the true piece; none above the sacred ones


def ground(a, y):
    """How far from the middle the cloth hangs, without its folds: with the wall above the lip, upright below it."""
    y = np.asarray(y, float)
    return F.factor(a) * F.r(np.maximum(y, F.lip)) - BACK


def spot(n):
    if n == 1:
        return H.at(0, BUDDHA)
    a = math.radians(BAYS[n][0])
    return H.at(a, float(ground(a, 0)) - DEEP)


SPOTS = {n: spot(n) for n in (1, *BAYS)}
rng = np.random.default_rng(41)
N = 17
w = rng.uniform(.62, 1.45, N)
w[[3, 9, 13, 16]] = 1.75, .55, 1.65, 2.9               # the last is the wide calm field behind the Nataraja
K = np.r_[0, np.cumsum(w)] / w.sum() * 2 - 1              # where the folds meet, -1 to 1 along the cloth
LEAN = rng.uniform(.33, .67, N)                           # where the ridge lies in its fold
TALL = rng.uniform(.72, 1.18, N)
TALL[16] = .16
TURN = rng.uniform(0, 6.28, (N, 3))
RUB = {2, 6, 11, 14}                                      # only on these the ridge is rubbed bright
WET = {1, 4, 8, 13}                                       # the hollows, by the fold on their right, in which green stands on both sides
VERD = WET | {i - 1 for i in WET}


def edge(x):
    """The upper edge: two unlike heights, one long line down to the middle, broken in three places."""
    x = np.asarray(x, float)
    y = 4.25 + np.where(x > 0, 5.0, 3.3) * np.abs(x) ** 1.55 + .10 * np.sin(5.1 * x + .6)
    for at, wide, deep, s in ((-.71, .055, .34, 1), (.215, .04, .20, 2), (.60, .07, .42, 3)):
        r = np.interp(x, np.linspace(at - wide, at + wide, 13), np.r_[0, np.random.default_rng(s).uniform(.25, 1, 11), 0])
        y = y - deep * r
    return y


def bearing(k, t):
    """The way of a fold down the cloth: it leaves the edge outside and comes down nearer to the middle."""
    k = np.asarray(k, float)
    top_ = np.sign(k) * np.abs(k) ** .84
    low = k - .165 * np.sin(np.pi * k)
    return END * (top_ + (low - top_) * (1 - (1 - np.asarray(t, float)) ** 1.9))


def crest(i, t):
    return LEAN[i] + .09 * np.sin(3.1 * t + TURN[i, 0]) * t


def ridge(i, p, t):
    """One fold: a hard ridge that wanders, a flank that is steep and one that is long, a second crease that dies away."""
    m = crest(i, t)
    u = np.where(p < m, p / m, (1 - p) / (1 - m))
    h = 1 - (1 - np.clip(u, 0, 1)) ** 1.32
    c = m + (.22 if LEAN[i] < .5 else -.22)
    die = np.clip(1.25 * np.sin(np.pi * np.clip(t * 1.25 - .15 * i % 3 * .1, 0, 1)), 0, 1)
    h = h - .30 * die * np.exp(-((p - c) / .055) ** 2) * (TALL[i] > .9)
    # where the heavy cloth breaks over itself on the way down
    h = h + .13 * np.sin(np.pi * p) * np.sin(9.5 * t + 3.4 * p + TURN[i, 1]) * np.clip(t * 2 - .5, 0, 1)
    return h


def face(i, p, t):
    """A place on fold i: p across it from 0 to 1, t down it from 0 to 1."""
    p, t = np.broadcast_arrays(np.asarray(p, float), np.asarray(t, float))
    k = K[i] + (K[i + 1] - K[i]) * p
    a = bearing(k, t)
    x = bearing(k, 0 * t) / END
    y = edge(x) * (1 - t) + .012 * t
    big = TALL[i] * np.minimum(.30 * (K[i + 1] - K[i]) * 11.5, .78) * (.42 + .58 * np.clip(t * 1.5, 0, 1) ** .8)
    r = ground(a, y) + .16 - big * ridge(i, p, t)
    r = r - .10 * np.clip((t - .93) / .07, 0, 1) ** 2      # the hem lies out on the floor
    s = a + H.az
    return np.stack([C[0] + r * np.sin(s), y, C[2] - r * np.cos(s)], -1)


F.stands = [{**s, "x": float(SPOTS[n][0]), "z": float(SPOTS[n][2])} for s in F.stands if (n := int(s["id"].split("-")[-1])) in SPOTS]
