"""A slice of pallasite as a wall: a net of iron, crystals of olivine set back in it. Flat measures: s along the wall, y up, d out of it."""
import math

import numpy as np
from scipy.spatial import Voronoi

from ring import TAU, smooth
from skins import ACROSS, CELL, REACH


def cells(wide, high, size, seed, hold=()):
    """Cells that fill the field, as rows of corners; `hold` are points to be kept (s, y)."""
    rng = np.random.default_rng(seed)
    p, tries = [np.array(q, float) for q in hold], 0
    while tries < 9000:
        q = rng.uniform((0, 0), (wide, high))
        r = size * (.62 + .75 * (.5 + .5 * math.sin(q[0] * 1.7 + seed) * math.cos(q[1] * 2.3 - seed)))
        if not p or np.hypot(*(np.array(p) - q).T).min() > r:
            p.append(q)
        tries += 1
    p = np.array(p)
    more = [p, p * [-1, 1], p * [1, -1], [2 * wide, 0] + p * [-1, 1], [0, 2 * high] + p * [1, -1]]
    v = Voronoi(np.concatenate(more))
    out = []
    for i in range(len(p)):
        r = v.regions[v.point_region[i]]
        q = v.vertices[r]
        c = q.mean(0)
        out.append(q[np.argsort(np.arctan2(*(q - c).T[::-1]))])
    return out


def loop(q, step):
    """The border with points between the corners, the same from both sides of an edge."""
    out = []
    for a, b in zip(q, np.roll(q, -1, 0)):
        n = max(1, round(float(np.hypot(*(b - a))) / step))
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


def slab(wide, high, size=.52, seed=5, step=.13, back=.055, pools=.10, least=.09):
    """iron: corners (s, y, d), normals, faces; crystals: a list of dicts with corners, normals, pictures' places, faces, skin."""
    rng = np.random.default_rng(seed + 100)
    P, N, I, at, stones = [], [], [], 0, []

    def put(p, n, i):
        nonlocal at
        P.append(p); N.append(n); I.append(i + at)
        at += len(p)

    for q in cells(wide, high, size, seed):
        b = loop(q, step)
        n = len(b)
        x, y = q[:, 0], q[:, 1]
        cr = x * np.roll(y, -1) - np.roll(x, -1) * y
        c = np.array([((x + np.roll(x, -1)) * cr).sum(), ((y + np.roll(y, -1)) * cr).sum()]) / (3 * cr.sum())
        far = np.hypot(*(b - c).T)
        web = rng.uniform(.016, .050) * (1 + .35 * np.sin(np.arange(n) / n * TAU * 2 + rng.uniform(0, 6)))
        r = far - web
        for _ in range(1):
            r = .5 * r + .25 * (np.roll(r, 1) + np.roll(r, -1))
        r = np.minimum(r, far - .014)
        flat = np.tile([0., 0, 1], (n, 1))
        if r.min() < least or rng.random() < pools:                                   # a pool of iron, whole
            put(np.r_[np.c_[b, np.zeros(n)], [[*c, 0]]], np.tile([0., 0, 1], (n + 1, 1)), np.stack([np.arange(n), np.roll(np.arange(n), -1), np.full(n, n)], 1))
            continue
        e = (b - c) / far[:, None]
        rows, norm = [np.c_[b, np.zeros(n)]], [flat]
        for off, d, tip in ((.0, 0, .12), (.007, -.005, .72), (.020, -back - .012, .93)):  # a rounded lip, then down to the stone
            rows.append(np.c_[c + e * (r - off)[:, None], np.full(n, d)])
            norm.append(np.c_[-e * tip, np.full(n, math.sqrt(1 - tip * tip))])
        put(np.concatenate(rows), np.concatenate(norm), ring_faces(4, n))
        # the stone: a polished face that leans a little, as every crystal broke its own way
        lean = rng.normal(0, .034, 2)
        g = rng.uniform(.45, .68)
        hub = c + rng.uniform(-.12, .12, 2) * r.min()
        o = c + e * (r - .012)[:, None]
        m = hub + (o - hub) * g
        z = lambda w, up: -back + (w - c) @ lean + up
        S = np.concatenate([np.c_[o, np.maximum(z(o, -.006), -back - .010)], np.c_[m, z(m, .010)], [[*hub, z(hub[None], .012)[0]]]])
        nn = np.r_[np.c_[-lean + e * .16, np.ones(n)], np.c_[-lean + e * .05, np.ones(n)], [[*-lean, 1]]]
        F = np.concatenate([ring_faces(2, n), np.stack([n + np.arange(n), n + np.roll(np.arange(n), -1), np.full(n, 2 * n)], 1)])
        a = np.arctan2(e[:, 1], e[:, 0]) + rng.uniform(0, TAU)
        disc = np.stack([np.cos(a), np.sin(a)], 1) * (1 if rng.random() < .5 else np.array([-1, 1]))
        cell = (rng.integers(0, ACROSS, 2) + .5) * CELL
        T = cell + np.concatenate([disc, disc * g, [[0, 0]]]) * REACH * CELL
        stones.append(dict(P=S, N=nn / np.linalg.norm(nn, axis=1, keepdims=True), T=T, I=F, at=c, r=float(r.mean()), dice=rng.random(3)))
    return (np.concatenate(P), np.concatenate(N), np.concatenate(I)), stones
