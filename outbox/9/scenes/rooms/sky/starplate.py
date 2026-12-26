"""The star plate: a disc of steel pierced where the bright stars stand, by the rule of the astrolabe's star map (each star thrown from the pole onto the plane of the equator)."""
import json
import math
from pathlib import Path

import numpy as np

from ring import TAU, unit
from slab import loop, power, ring_faces

STARS = json.loads((Path(__file__).resolve().parent / "stars.json").read_text(encoding="utf-8"))["stars"]
RIM, LOW = 2.40, -18.0       # metres; how far south the plate reaches, degrees
K = RIM / math.tan(math.radians(90 - LOW) / 2)


def holes():
    q = [(math.radians(ra), K * math.tan(math.radians(90 - de) / 2), m) for _, ra, de, m, _ in STARS if de > LOW + .8]
    return np.array([(r * math.cos(a), r * math.sin(a)) for a, r, _ in q]), np.array([min(.023, max(.0095, .040 * 10 ** (-.2 * m))) for *_, m in q])


def plate(R, skin, at, e1, e2, thick=.014):
    """e1 points to right ascension 0, e2 to 90 degrees."""
    n = unit(np.cross(e1, e2))
    put = lambda q, z: np.asarray(at, float) + q[..., :1] * e1 + q[..., 1:] * e2 + n * z
    P, S = holes()
    for i in range(len(P)):                          # neighbours never cut into one another
        d = np.hypot(*(P - P[i]).T) + (np.arange(len(P)) == i) * 9
        S[i] = min(S[i], d.min() * .5 - .003)
    rng = np.random.default_rng(4)
    F = np.zeros((0, 2))
    for _ in range(6000):
        q = rng.uniform(-RIM, RIM, 2)
        if np.hypot(*q) < RIM - .1 and np.hypot(*(P - q).T).min() > .22 and (not len(F) or np.hypot(*(F - q).T).min() > .54):
            F = np.vstack([F, q])
    g = np.linspace(0, TAU, 40, endpoint=False)
    far = np.stack([np.cos(g), np.sin(g)], 1) * 2 * RIM
    A = np.concatenate([P, F, far])
    cells = power(A, np.r_[S ** 2, np.zeros(len(F) + len(far))])[:len(P) + len(F)]
    top, edge, N1, base, base2 = [], [], [], 0, 0
    I, J = [], []
    for k, q in enumerate(cells):
        b = loop(q, lambda y: .14)
        r = np.hypot(*b.T)
        b = b * np.minimum(1, RIM / np.maximum(r, 1e-9))[:, None]
        m = len(b)
        if k >= len(P):
            top.append(np.r_[b, [b.mean(0)]])
            I.append(np.stack([np.arange(m), np.roll(np.arange(m), -1), np.full(m, m)], 1) + base)
            base += m + 1
            continue
        c = P[k]
        w = c + (b - c) / np.hypot(*(b - c).T)[:, None] * S[k]
        top.append(np.r_[b, w])
        I.append(ring_faces(2, m) + base)
        base += 2 * m
        edge.append(w); N1.append(c - w)
        j = np.arange(m)
        J.append((m, base2, j)); base2 += m
    T, I = np.concatenate(top), np.concatenate(I)
    for s in (1, -1):
        R.add(skin, put(T, s * thick / 2), np.tile(n * s, (len(T), 1)), T, I, dens=.35)
    for w, d in zip(edge, N1):
        w, d = np.r_[w, w[:1]], np.r_[d, d[:1]]
        s = np.r_[0, np.cumsum(np.hypot(*np.diff(w, axis=0).T))]
        out = unit(d[:, :1] * e1 + d[:, 1:] * e2)
        R.add(skin, np.stack([put(w, thick / 2), put(w, -thick / 2)]), np.stack([out, out]), np.stack(np.broadcast_arrays(s[None], np.array([[0], [thick]])), -1), look=np.stack([out, out]), dens=.3)
    # a rolled rim holds it
    g = np.linspace(0, TAU, 81)
    c = np.stack([np.cos(g), np.sin(g)], 1)
    prof = [(RIM - .035, thick / 2), (RIM - .030, .022), (RIM + .008, .026), (RIM + .020, 0), (RIM + .008, -.026), (RIM - .030, -.022), (RIM - .035, -thick / 2)]
    Q = np.stack([put(c * r, z) for r, z in prof])
    d = np.gradient(np.array(prof), axis=0)
    M = np.stack([-(c[:, :1] * e1 + c[:, 1:] * e2) * -y + n * -x for x, y in d])
    L = np.r_[0, np.cumsum(np.hypot(*np.diff(np.array(prof), axis=0).T))]
    R.add(skin, Q, M, np.stack(np.broadcast_arrays((g * RIM)[None], L[:, None]), -1), look=Q - put(c * (RIM - .02), 0)[None], dens=.35)
    return RIM
