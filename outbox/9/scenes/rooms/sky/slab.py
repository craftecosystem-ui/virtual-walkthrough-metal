"""A slice of pallasite as a wall: iron with wide calm fields, crystals of olivine that lie in it in drifts, set back. Flat measures: s along the wall, y up, d out of it."""
import math

import numpy as np
from scipy.spatial import ConvexHull

from ring import TAU
from skins import ACROSS, CELL, LIT, REACH


def power(p, w):
    """Cells of points with weights (a stone claims room by its size): rows of corners, going round."""
    q = p - p.mean(0)
    h = ConvexHull(np.c_[q, (q ** 2).sum(1) - w])
    low = h.equations[:, 2] < -1e-9
    T, E = h.simplices[low], h.equations[low]
    C = -E[:, :2] / (2 * E[:, 2:3]) * 1.0
    out = [[] for _ in p]
    for t, c in zip(T, C):
        for i in t:
            out[i].append(c)
    rows = []
    for v in out:
        if len(v) < 3:
            rows.append(None)
            continue
        v = np.array(v)
        m = v.mean(0)
        v = v[np.argsort(np.arctan2(*(v - m).T[::-1]))]
        v = v[np.hypot(*(v - np.roll(v, 1, 0)).T) > 1e-4]
        rows.append(v + p.mean(0) if len(v) > 2 else None)
    return rows


def pack(wide, high, dense, big, seed, tries=26000, least=.075, most=.60, rare=None):
    """Stones as discs: the great ones first, small ones in what is left. dense(s, y): how likely a stone lies there. big(s, y): the largest radius there. rare(r, s, y): the share of that size that is taken."""
    rng = np.random.default_rng(seed)
    P, R = np.zeros((0, 2)), np.zeros(0)
    for i in range(tries):
        f = i / tries
        r = most * (least / most) ** min(1, f * 1.12 + rng.uniform(-.10, .10))
        r = min(max(r, least), most)
        q = rng.uniform((0, 0), (wide, high))
        if r > big(*q) or rng.random() > dense(*q) or q[1] < r * .3:
            continue
        if rare and rng.random() > rare(r, *q):
            continue
        lone = -.03 + .30 * rng.random() * max(0, 1 - dense(*q))
        gap = np.hypot(*(P - q).T) - R - r * .97 if len(P) else np.ones(1)
        if (gap < lone).any() or r > .16 and len(P) and ((gap < .30) & (R > r * .72) & (R < r * 1.4)).any():      # no two great neighbours alike
            continue
        P, R = np.vstack([P, q]), np.append(R, r)
    return P, R


def fill(P, R, wide, high, seed, room=.62):
    """Points for the bare iron between the stones."""
    rng = np.random.default_rng(seed + 1)
    F = np.zeros((0, 2))
    for i in range(16000):
        k = room * (1 if i < 9000 else .72)
        q = rng.uniform((0, 0), (wide, high))
        if (np.hypot(*(P - q).T) - R < k * .52).any() or len(F) and (np.hypot(*(F - q).T) < k * 1.5).any():
            continue
        F = np.vstack([F, q])
    return F


def loop(q, step):
    """The border with points between the corners, the same from both sides of an edge."""
    out = []
    for a, b in zip(q, np.roll(q, -1, 0)):
        n = max(1, round(float(np.hypot(*(b - a))) / step((a[1] + b[1]) / 2)))
        if (a[0], a[1]) > (b[0], b[1]):
            w = b + (a - b) * (np.arange(n, 0, -1) / n)[:, None]
        else:
            w = a + (b - a) * (np.arange(n) / n)[:, None]
        out.append(w)
    return np.concatenate(out)


def ring_faces(rows, n):
    k = np.arange(n)
    j = (k + 1) % n
    return np.concatenate([np.concatenate([np.stack([r * n + k, r * n + j, r * n + n + j], 1), np.stack([r * n + k, r * n + n + j, r * n + n + k], 1)]) for r in range(rows - 1)])


def slab(wide, high, dense, big, light, seed=5, step=lambda y: .125 if y < 2.8 else .22, tries=26000, most=.60, rare=None, swell=None, least=.075):
    """light(s, y) gives how much light stands behind a place and which way it is brightest; more than 1: a window, where nearly every stone is lit. swell(s, y, r): how far a stone fills its room.
    iron: the polished face; reveal: the iron that goes down to the stones, with its own places in the picture; stones: a list."""
    rng = np.random.default_rng(seed + 100)
    face, rim, stones = [[], [], [], 0], [[], [], [], [], 0], []

    def put(p, n, i):
        face[0].append(p); face[1].append(n); face[2].append(i + face[3])
        face[3] += len(p)

    P, R = pack(wide, high, dense, big, seed, tries, least=least, most=most, rare=rare)
    F = fill(P, R, wide, high, seed)
    p, w = np.concatenate([P, F]), np.r_[R ** 2, np.full(len(F), .16 ** 2)]
    size = np.r_[R, np.zeros(len(F))]
    n = len(p)
    more = np.concatenate([p, p * [-1, 1], p * [1, -1], [2 * wide, 0] + p * [-1, 1], [0, 2 * high] + p * [1, -1]])
    rows = power(more, np.tile(w, 5))[:n]
    for q, c, r0 in zip(rows, p, size):
        if q is None:
            continue
        q = np.clip(q, 0, [wide, high])
        q = q[np.hypot(*(q - np.roll(q, 1, 0)).T) > 1e-6]
        b = loop(q, step)
        n = len(b)
        far = np.hypot(*(b - c).T)
        flat = np.tile([0., 0, 1], (n, 1))
        a = np.arctan2(*(b - c).T[::-1])
        r = np.zeros(n)
        inside = r0 > 0 and far.min() > .035 and (np.diff(np.unwrap(a)) > 0).all()
        if inside:                                     # broken faces of its own, and never over the edge of its cell
            m = rng.integers(5, 8)
            g = (np.arange(m) + rng.uniform(-.36, .36, m)) * TAU / m + rng.uniform(0, TAU)
            long_, thin = rng.uniform(0, math.pi), rng.uniform(.58, .95) if r0 < .4 else rng.uniform(.74, .92)
            own = np.min([rng.uniform(.90, 1.08) * math.hypot(math.cos(k - long_), thin * math.sin(k - long_)) / np.maximum(np.cos(a - k), .12) for k in g], 0)
            r = np.minimum(r0 * np.minimum(own * (1.02 + .08 * min(1, dense(*c))), 1.45) * (swell(*c, r0) if swell else 1), far - rng.uniform(.011, .026))
            for _ in range(3 if r0 < .4 else 1):       # a great one keeps its broken faces
                r = .5 * r + .25 * (np.roll(r, 1) + np.roll(r, -1))
            r = np.minimum(r, far - .011)
        if not inside or r.min() < .024 or r.mean() < .05:                              # bare iron
            m = q.mean(0) if r0 == 0 or not inside else c
            put(np.r_[np.c_[b, np.zeros(n)], [[*m, 0]]], np.tile([0., 0, 1], (n + 1, 1)), np.stack([np.arange(n), np.roll(np.arange(n), -1), np.full(n, n)], 1))
            continue
        back = min(.075, .030 + .10 * float(r.mean()))
        e = (b - c) / far[:, None]
        put(np.concatenate([np.c_[b, np.zeros(n)], np.c_[c + e * r[:, None], np.full(n, -.0005)]]), np.concatenate([flat, np.c_[-e * .07, np.full(n, .9975)]]), ring_faces(2, n))
        # the iron going down: its picture runs along the edge and into the wall
        u = np.r_[0, np.cumsum(np.hypot(*np.diff(np.concatenate([c + e * r[:, None], (c + e * r[:, None])[:1]]), axis=0).T))]
        k = np.r_[np.arange(n), 0]
        out, nor, tex = [], [], []
        for off, d, tip, v in ((0, -.0005, .45, 0), (.006, -.007, .80, .010), (.014, -back - .012, .95, .010 + back)):
            out.append(np.c_[c + e[k] * (r[k] - off)[:, None], np.full(n + 1, d)])
            nor.append(np.c_[-e[k] * tip, np.full(n + 1, math.sqrt(1 - tip * tip))])
            tex.append(np.c_[u + c[0] * 3.1, np.full(n + 1, v + c[1] * 2.3)])
        j = np.arange(n)
        f = np.concatenate([np.concatenate([np.stack([z * (n + 1) + j, z * (n + 1) + j + 1, z * (n + 1) + n + 2 + j], 1), np.stack([z * (n + 1) + j, z * (n + 1) + n + 2 + j, z * (n + 1) + n + 1 + j], 1)]) for z in range(2)])
        for z, v in zip(rim, (np.concatenate(out), np.concatenate(nor), np.concatenate(tex), f + rim[4])):
            z.append(v)
        rim[4] += 3 * (n + 1)
        # the stone: a polished face that leans a little, as every crystal broke its own way
        lean = rng.normal(0, .035, 2)
        g = rng.uniform(.45, .66)
        hub = c + rng.uniform(-.10, .10, 2) * r.min()
        o = c + e * (r - .010)[:, None]
        m = hub + (o - hub) * g
        z = lambda w, up: -back + (w - c) @ lean + up
        S = np.concatenate([np.c_[o, np.maximum(z(o, -.006), -back - .010)], np.c_[m, z(m, .008)], [[*hub, z(hub[None], .010)[0]]]])
        nn = np.r_[np.c_[-lean + e * .14, np.ones(n)], np.c_[-lean + e * .05, np.ones(n)], [[*-lean, 1]]]
        F_ = np.concatenate([ring_faces(2, n), np.stack([n + np.arange(n), n + np.roll(np.arange(n), -1), np.full(n, 2 * n)], 1)])
        much, way = light(*c)
        lit = much > .5 and rng.random() < (.72 if much <= 1 else .93 if r0 < .4 else 1)
        a = a - way - rng.normal(0, .35)               # the bright side of its picture looks to where the light stands
        disc = np.stack([np.cos(a), np.sin(a) * rng.choice([-1, 1])], 1)
        i = rng.integers(0, LIT) if lit else rng.integers(LIT, ACROSS ** 2)
        T = (np.array([i % ACROSS, i // ACROSS]) + .5 + np.concatenate([disc, disc * g, [[0, 0]]]) * REACH) * CELL
        stones.append(dict(P=S, N=nn / np.linalg.norm(nn, axis=1, keepdims=True), T=T, I=F_, at=c, r=float(r.mean()), much=much, lit=lit, dice=rng.random(3)))
    return tuple(np.concatenate(v) for v in face[:3]), tuple(np.concatenate(v) for v in rim[:4]), stones
