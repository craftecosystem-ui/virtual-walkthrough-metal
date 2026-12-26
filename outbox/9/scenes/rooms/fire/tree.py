"""The casting tree: what comes out of the ground when a founder breaks the mould. A cup, a stem and straight runners of even bore, joined sharply; vents as thin rods; bright faces where pieces were cut off. The works lie in the opened halves of clay moulds that still hang on it."""
import math

import numpy as np

import layout
from layout import *
from shape import *
from field import lumps

# the outline of a mould: half width and height, mouth down, like a bell
BELL = np.array([(.485, 0), (.525, .010), (.547, .036), (.545, .070), (.520, .120), (.470, .27), (.425, .55), (.395, .90), (.365, 1.17), (.315, 1.33), (.220, 1.44), (.100, 1.485), (0, 1.495)])
SKIN, FIRED, COAT = .040, .034, .022  # the clay from outside to inside: coarse and pale, burnt red, black where the metal lay
WIDE = SKIN + FIRED + COAT


def inside(k):
    """The outline of the hollow: drawn in by k, with a round corner of its own at the foot."""
    P = BELL[5:]
    t = np.gradient(BELL, axis=0)
    n = unit(np.stack([-t[:, 1], t[:, 0]], -1))[5:]
    Q = P + n * k
    Q[:, 0] = np.maximum(Q[:, 0], .012)
    Q[-1, 0] = 0
    return np.concatenate([[(.375, k), (.408, k + .010), (.418, k + .036), (.410, k + .085)], Q])


def half(s, skin, L, k, out, name="mould", n=25, y0=0.0, only=None, lip=0.0):
    """Half a turned body behind the plane z = 0; with `lip` it ends that far behind it, where the broken edge begins."""
    g = np.linspace(-1, 1, n) * np.arccos(np.clip(lip / np.maximum(L[:, :1], 1e-6), 0, 1))
    t = np.gradient(L, axis=0)
    m = unit(np.stack([t[:, 1], -t[:, 0]], -1)) * out
    P = np.stack([L[:, :1] * np.sin(g) * k, np.repeat(L[:, 1:] * k + y0, n, 1), -L[:, :1] * np.cos(g) * k], -1)
    N = np.stack([m[:, :1] * np.sin(g), np.repeat(m[:, 1:], n, 1), -m[:, :1] * np.cos(g)], -1)
    l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(L * k, axis=0), axis=1))]
    grid(s, name, skin, P, N, np.stack([g * .42 * k, np.repeat(l[:, None], n, 1)], -1), only=only)


LIP = .024
RIM = .1440  # width of the picture of the broken clay: over the outer edge, across the face (WIDE), over the inner edge


def broken(s, name, a, b, n, seed=0, step=.045, across=6):
    """The face where clay was parted, between its outer line a and its inner line b (same number of places): a shallow, uneven swelling, so that no edge is sharp and nothing is flat."""
    n = np.asarray(n, float)
    l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(a, axis=0), axis=1))]
    t = np.unique(np.r_[l, np.linspace(0, l[-1], max(2, int(l[-1] / step) + 1))])
    t = t[np.r_[True, np.diff(t) > .008]]
    t[-1] = l[-1]
    line = lambda q: np.stack([np.interp(t, l, q[:, i]) for i in range(3)], -1)
    w = np.linspace(0, 1, across + 1)[:, None, None]
    P = line(a) * (1 - w) + line(b) * w
    rise = np.minimum(1, 5 * w[..., 0]) * np.minimum(1, 5 * (1 - w[..., 0]))
    h = rise * (.0045 + .0045 * lumps(P, 900 + seed, ((.13, .7), (.055, 1.0), (.030, .8))))
    Q = P + h[..., None] * n
    N = unit(np.cross(np.gradient(Q, axis=0), np.gradient(Q, axis=1)))
    N = N * np.sign((N @ n))[..., None]
    own = lambda q: (lambda c: c - c[-1] / 2 + l[-1] / 2)(np.r_[0, np.cumsum(np.linalg.norm(np.diff(line(q), axis=0), axis=1))])  # each line in its own true length
    grid(s, name, "clayrim", Q, N, np.stack([np.repeat(LIP + w[..., 0] * WIDE, len(t), 1), own(a)[None] * (1 - w[..., 0]) + own(b)[None] * w[..., 0] + .13 * seed], -1))


def rim(s, a, b, k, seed=0):
    """The face where the two halves of a mould parted, all round in one piece: worn edges, chips, and one mortice into which a key of the other half went."""
    whole = lambda q: np.concatenate([[(0, q[0, 1])], q, (q * [-1, 1])[-2::-1], [(0, q[0, 1])]])
    a, b = whole(a) * k, whole(b) * k
    la, lb = (np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))] for q in (a, b))
    key = .30 if seed % 2 else .70  # where the mortice sits, of the way round
    d = np.array([-.045, -.036, -.029, 0, .029, .036, .045]) / la[-1]
    t = np.unique(np.r_[la / la[-1], np.linspace(0, 1, int(la[-1] / .076)), key + d])
    t = t[np.r_[True, np.diff(t) > .0016]]
    t[-1] = 1
    line = lambda q, l: np.stack([np.interp(t, l / l[-1], q[:, i]) for i in (0, 1)] + [0 * t], -1)
    pa = line(a, la)
    ca, cb, t0 = la[3] / la[-1], lb[3] / lb[-1], t  # corner lies against corner
    t = np.interp(t0, [0, ca, .5, 1 - ca, 1], [0, cb, .5, 1 - cb, 1])
    pb, t = line(b, lb), t0
    w = np.array([0, 0, .05, .16, .27, .33, .50, .67, .73, .86, .95, 1, 1])
    back = np.array([LIP, .40 * LIP, .10 * LIP, 0, 0, 0, 0, 0, 0, 0, .10 * LIP, .40 * LIP, LIP])
    n = len(w)
    P = pa[None] * (1 - w[:, None, None]) + pb[None] * w[:, None, None]
    P[..., 2] = -back[:, None]
    out = unit(pa - pb)
    ends = np.array([0, .8, 1, .5, 0, 0, 0, 0, 0, .3, .6, .5, 0])[:, None]
    f = lumps(P, 800 + seed, ((.21, .9), (.085, 1.0), (.040, .6)))
    chip = np.clip(lumps(pa, 820 + seed, ((.17, 1.0), (.060, .8))) * 2.6 - .75, 0, 1)  # here and there a piece is broken off the outer edge
    flat_ = np.array([0, .2, .6, 1, 1, 1, 1, 1, 1, 1, .6, .2, 0])[:, None]
    P[..., 2] += flat_ * .0048 * f - np.array([0, .5, 1, .55, .1, 0, 0, 0, 0, 0, 0, 0, 0])[:, None] * .013 * chip
    P -= (ends * (.0035 + .0035 * f) * np.where(np.arange(n) < 6, 1, -1)[:, None] + np.array([0, .7, 1, .4, 0, 0, 0, 0, 0, 0, 0, 0, 0])[:, None] * .010 * chip)[..., None] * out
    hole = np.interp(np.abs(t - key) * la[-1], [.0285, .0365], [1, 0])[None] * np.interp(w, [.265, .33, .67, .735], [0, 1, 1, 0])[:, None]
    P[..., 2] -= .029 * hole
    N = unit(np.cross(np.gradient(P, axis=1), np.gradient(P, axis=0)))
    N = N * (1 if N[n // 2, :, 2].mean() > 0 else -1)
    N[:, 0] = N[:, -1] = unit(N[:, 0] + N[:, -1])
    u = np.concatenate([np.zeros((1, len(t))), np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=2), axis=0)])
    u = u / u[-1] * RIM
    way = np.concatenate([np.zeros((n, 1)), np.cumsum(np.linalg.norm(np.diff(P, axis=1), axis=2), axis=1)], 1)
    cut = np.unique(np.searchsorted(t, np.linspace(0, 1, 25)))
    for i, j in zip(cut[:-1], cut[1:]):  # the outer edge is longer than the inner: in short pieces the picture stays true on both, and the clay hides the joints
        m, on = (i + j) // 2, unit(P[n // 2, j] - P[n // 2, i])  # a line across that runs askew keeps its askew place in the picture
        v = ((P[:, m] - P[n // 2, m]) @ on)[:, None] + way[:, i:j + 1] - (way[:, i:i + 1] + way[:, j:j + 1]) / 2 + (t[i] + t[j]) / 2 * la[-1] + .13 * seed
        grid(s, "mould", "clayrim", P[:, i:j + 1], N[:, i:j + 1], np.stack([u[:, i:j + 1], v], -1))


def mould(k=1.0, seed=0, far=False):
    """An opened half of a clay mould, cut face to the front, foot at y 0. Behind: iron hoops, wire and seams through which light comes."""
    s = Parts()
    A, D = BELL, inside(WIDE)
    half(s, "claycoat", A, k, 1, lip=LIP)
    rim(s, A, D, k, seed)
    g = np.linspace(-np.pi / 2, np.pi / 2, 25)
    for sk, r, y, up in (("claydark", D[0, 0], D[0, 1], 1), ("claycoat", A[0, 0], 0, -1)):
        P = np.stack([np.stack([r * f * np.sin(g), np.full(25, y), -r * f * np.cos(g)], -1) for f in (0, 1)]) * k
        grid(s, "mould", sk, P, np.broadcast_to([0., up, 0], P.shape), P[..., [0, 2]])
    # behind the work the lining is still warm: a faint light, against which dark things show their outline
    t = Parts()
    low = D[:9]
    half(t, "claywarm", low, 1, -1, lip=LIP)
    half(s, "claydark", D[8:], k, -1, lip=LIP)
    P, N, T, I = t.p[("mould", "claywarm")][0]
    T = np.stack([(T[:, 0] / (.42 * np.pi) + .5) * WARMTH["tile"][0], T[:, 1] / T[:, 1].max() * WARMTH["tile"][1]], -1)
    grid(s, "mould", "claywarm", *(v.reshape(len(low), -1, v.shape[-1]) for v in (P * k, N, T.astype(np.float32))))
    r_at = lambda y: float(np.interp(y, A[:, 1], A[:, 0]))
    for y, w in ((.16, .045), (.62, .035), (1.10, .035)):
        r0, r1 = r_at(y - w / 2) + .002, r_at(y + w / 2) + .002
        a = np.linspace(-np.pi / 2, np.pi / 2, 25)
        e = np.stack([np.sin(a), 0 * a, -np.cos(a)], -1)
        up = np.array([0, 1., 0])
        for (ra, ya), (rb, yb), nn in (((r0 + .010, y - w / 2), (r1 + .010, y + w / 2), e), ((r1, y + w / 2), (r1 + .010, y + w / 2), 0 * e + up), ((r0, y - w / 2), (r0 + .010, y - w / 2), 0 * e - up)):
            P = np.stack([e * ra + up * ya, e * rb + up * yb]) * k
            grid(s, "mouldiron", "blackiron", P, np.stack([nn, nn]), np.stack([np.repeat((a * .45 * k)[None], 2, 0), np.repeat(np.array([[0.], [w * k]]), 25, 1)], -1))
        for sg in (-1, 1):  # ears with a wedge, where the other half was drawn tight
            c = np.array([sg * (r_at(y) + .030), y, -.018]) * k
            block(s, "mouldiron", "blackiron", (c[0] - .030 * k, c[0] + .030 * k), (c[1] - w * k * .6, c[1] + w * k * .6), (c[2] - .010, c[2] + .010), .003, under=True)
    rng = np.random.default_rng(seed)
    for i, a in enumerate(np.radians((-62, -24, 20, 58))):  # wire from foot to crown
        y = A[1:-1, 1]
        c = np.stack([(A[1:-1, 0] + .004) * np.sin(a), y, -(A[1:-1, 0] + .004) * np.cos(a)], -1) * k
        tube(s, "mouldiron", "handiron", c, .0045, 4, up=(math.sin(a), 0, -math.cos(a)))
    for a0 in (-43, 3, 41):  # seams in the clay
        y = np.linspace(.17, .17 + rng.uniform(.55, .95), 9)
        a = np.radians(a0 + np.r_[0, np.cumsum(rng.uniform(-5, 5, 8))])
        r = np.interp(y, A[:, 1], A[:, 0]) + .0008
        w = .0065 * np.sin(np.linspace(.15, np.pi - .1, 9)) + .001
        e = np.stack([np.sin(a), 0 * a, -np.cos(a)], -1)
        t = np.stack([np.cos(a), 0 * a, np.sin(a)], -1)
        P = np.stack([e * r[:, None] + [0, 1, 0] * y[:, None] - t * w[:, None], e * r[:, None] + [0, 1, 0] * y[:, None] + t * w[:, None]]) * k
        P += .0015 * np.stack([e, e])
        grid(s, "seam", "seam", P, np.stack([e, e]), np.stack([np.repeat(y[None], 2, 0), np.stack([0 * y, 2 * w])], -1))
    return s


GOLD_ = "castgold"
WARMTH = dict(tile=(1.30, 1.17))


def skinned(s, name, C, r, seed=0, n=26, step=.030, seam=.55, laps=1.0, runs=0):
    """The same metal for the eye close by: what a mould of clay leaves on bronze is here in its true shape. Soft unevenness, laps where the metal slowed down and froze over itself, and the ridge that ran into the joint of the mould, partly chiselled off."""
    rng = np.random.default_rng(seed + 700)
    l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]
    t = np.linspace(0, l[-1], max(3, int(round(l[-1] / step)) + 1))
    c = np.stack([np.interp(t, l, C[:, i]) for i in range(3)], -1)
    R = np.interp(t, l, r)
    T = unit(np.gradient(c, axis=0))
    side = unit(np.cross(T, np.where(np.abs(T[:, 1:2]) > .9, [[0, 0, 1.]], [[0, 1., 0]])))
    up = np.cross(side, T)
    e = .0065 / max(float(R.mean()), .02)
    ridge = [0, np.pi]
    g = [np.linspace(a + 2.6 * e, a + np.pi - 2.6 * e, n // 2 - 2) for a in ridge]
    g = np.concatenate([[-e, 0, e], g[0], [np.pi - e, np.pi, np.pi + e], g[1], [2 * np.pi - e]])
    dirs = side[:, None] * np.cos(g)[None, :, None] + up[:, None] * np.sin(g)[None, :, None]
    P = c[:, None] + dirs * R[:, None, None]
    h = np.minimum(.0060, .055 * R[:, None]) * lumps(P, seed)
    # laps: a slow rise and a quick fall along the way the metal ran, bent like tongues, only here and there
    ph = t[:, None] / .15 + .55 * np.sin(g[None] + seed) + .30 * np.sin(2 * g[None] + 2.1 * seed) + .22 * lumps(P, seed + 1, ((.11, 1.0),))
    saw = ph % 1
    here = np.clip(1.6 * lumps(P, seed + 2, ((.34, 1.0),)) + .55, 0, 1)
    h = h + laps * .0052 * here * (saw ** 1.6 * np.clip((1 - saw) / .16, 0, 1))
    for i in range(runs):  # metal that ran down the outside and stopped
        a, top, long = rng.uniform(0, 2 * np.pi), rng.uniform(.35, 1.0) * l[-1], rng.uniform(.25, .75)
        w = (t[:, None] - top + long) / long  # 0 at the drop, 1 where it began
        a = a + .10 * np.sin(5 * t + i)[:, None]
        wide = (.020 + .012 * np.exp(-(w / .10) ** 2)) / R[:, None]
        far_ = np.angle(np.exp(1j * (g[None] - a)))
        h = np.maximum(h, h + .0085 * (.55 + .45 * np.exp(-(w / .12) ** 2)) * np.exp(-(far_ / wide) ** 2) * np.clip((w + .06) / .06, 0, 1) * np.clip((1 - w) / .4, 0, 1))
    for i, a in enumerate(ridge):
        off = np.clip(1.4 * np.sin(t * (7.1 + i) + seed) + .9 * np.sin(t * 19 + 2 * seed + i) + .75, 0, 1)  # where it is 0, somebody cut it away
        near = np.exp(-((np.angle(np.exp(1j * (g - a)))) / (.75 * e)) ** 2)
        h = h + seam * .019 * (off * (.75 + .25 * np.sin(t * 61 + seed)))[:, None] * near[None]
    fade = np.minimum(1, np.minimum(t, l[-1] - t) / .03)[:, None]
    P = P + dirs * (h * fade)[..., None]
    turn = np.concatenate([P[:, -2:], P, P[:, 1:3]], 1)
    N = unit(np.cross(np.gradient(turn, axis=1), np.gradient(turn, axis=0))[:, 2:-2])
    N = N * np.sign((N * dirs).sum(-1))[..., None]
    N[:, -1] = N[:, 0] = unit(N[:, -1] + N[:, 0])
    around = np.broadcast_to((g * float(R.mean()))[None], P.shape[:2])
    grid(s, name, GOLD_, P, N, np.stack([around, np.broadcast_to(t[:, None], P.shape[:2])], -1))


def stub(s, C, r, y, way, seed=0, R=.036, long=.075):
    """What is left of a side runner on the stem: not quite round, knocked off a little askew, its burrs taken down with a file, so that it has flats, and worn by hands."""
    rng = np.random.default_rng(seed + 900)
    i = int(np.argmin(np.abs(C[:, 1] - y)))
    d = unit(np.array([math.sin(way), .10 + rng.uniform(-.12, .10), math.cos(way)]))
    a, b = C[i] + d * r[i] * .80, C[i] + d * (r[i] + long * rng.uniform(.75, 1.15))
    u = unit(np.cross([0, 1, 0], d))
    v = np.cross(d, u)
    n, whole = 32, float(np.linalg.norm(b - a))
    g = np.linspace(0, 2 * np.pi, n + 1)
    t = np.r_[np.linspace(0, .93, 7), 1.0]
    oval = 1 + rng.uniform(.10, .17) * np.cos(2 * (g - rng.uniform(0, np.pi)))
    q = R * oval * (1 + .85 * np.exp(-(t * whole - .15 * r[i]).clip(0) / .022))[:, None]
    e = np.cos(g)[:, None] * u + np.sin(g)[:, None] * v
    q = q * (1 + .07 * lumps(a + (b - a) * t[:, None, None] + e * q[..., None], seed, ((.060, 1.0), (.026, .6))))
    for _ in range(4):  # flats of the file, each from some way in to the end
        to, deep, start = rng.uniform(0, 2 * np.pi), rng.uniform(.80, .92), rng.uniform(.35, .75)
        cut = R * (deep + 1.6 * np.clip(start - t, 0, 1))[:, None] / np.maximum(np.cos(g - to), .2)
        q = np.minimum(q, cut)
    q[-1] *= .90  # the edge is worn round
    lean_ = .22 * (np.cos(g - rng.uniform(0, 2 * np.pi)) * q[-2])  # the end is not square to it
    P = a + d * (whole * t)[:, None, None] + e * q[..., None] + d * (lean_[None] * np.clip((t - .5) / .5, 0, 1)[:, None])[..., None]
    P[:, -1] = P[:, 0]
    N = unit(np.cross(np.gradient(P, axis=1), np.gradient(P, axis=0)))
    N = N * np.sign((N[2] * e).sum(-1).mean())
    N[:, 0] = N[:, -1] = unit(N[:, 0] + N[:, -1])
    way_ = np.concatenate([np.zeros((1, n + 1)), np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=2), axis=0)])
    grid(s, "tree", "filed", P, N, np.stack([np.repeat((g * R * 1.35)[None], len(t), 0), way_], -1))
    mid = P[-1, :-1].mean(0)
    end = np.stack([mid + (P[-1] - mid) * k for k in (1, .5, 0)])
    end[1] += d * .0012 * lumps(end[1], seed + 3, ((.03, 1.0),))[:, None]
    face = unit(np.cross(P[-1, n // 4] - mid, P[-1, 0] - mid))
    face = face * np.sign(face @ d)
    flat_ = np.stack([(end - mid) @ u, (end - mid) @ v], -1)
    grid(s, "tree", "filed", end, np.broadcast_to(face, end.shape), flat_)


def flow(s, pts, r0, r1, n=10, step=.16, root=0.0, tip=0.0, swell=(), seed=0, seam=True, drips=0, name="tree", cap=False, close=None):
    """Metal that ran through a curved channel: round, tapering, thick where it joins (root, tip) and at the swellings (place 0 to 1, how much), with the seam of the mould, a few drips and bubbles. Returns the line and the radii."""
    from scipy.interpolate import CubicSpline
    rng = np.random.default_rng(seed)
    whole = None
    Q = np.asarray(pts, float)
    l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1))]
    c = CubicSpline(l, Q) if len(Q) > 2 else (lambda t: Q[0] + (Q[1] - Q[0]) * (np.asarray(t)[:, None] / l[-1]))
    t = np.linspace(0, l[-1], max(4, int(round(l[-1] / step)) + 1))
    t = np.unique(np.r_[t, [min(.05, l[-1] * .1), l[-1] - min(.05, l[-1] * .1)] if root or tip else []])
    C = c(t)
    r = r0 + (r1 - r0) * t / l[-1]
    r = r * (1 + .09 * np.sin(t * 7.3 + seed) * np.sin(t * 3.1 + 2 * seed) + .035 * np.sin(t * 17 + 3 * seed))
    r = r + root * np.exp(-t / max(.10, 1.1 * r0)) + tip * np.exp(-(l[-1] - t) / max(.08, 1.1 * r1))
    for p, k in swell:
        r = r + k * np.exp(-((t - p * l[-1]) / (.07 + .6 * k)) ** 2)
    # `close`: up to which height it is seen from an arm's length; there it is built in its true shape
    if close is None:
        tube(s, name, GOLD_, C, r, n)
    else:
        k = np.flatnonzero(C[:, 1] < close)
        i, j = k[0], min(k[-1] + 1, len(C) - 1)
        skinned(s, name, C[i:j + 1], r[i:j + 1], seed, n=48 if r0 < .15 else 50, step=.055, runs=0 if r0 < .15 else 7)
        if j < len(C) - 1:
            tube(s, name, GOLD_, C[j:], r[j:], n)
        if i > 0:
            tube(s, name, GOLD_, C[:i + 1], r[:i + 1], n)
    if cap:
        d = unit(C[-1] - C[-2])
        spun(s, name, GOLD_, [(r[-1], 0), (r[-1] * .8, r[-1] * .45), (0, r[-1] * .7)], C[-1], d, n)
    T = unit(np.gradient(C, axis=0))
    whole = C, r
    if seam:  # the two halves of the mould met here; a thin fin of metal ran between them
        side = unit(np.cross(T, np.where(np.abs(T[:, 1:2]) > .9, [[0, 0, 1.]], [[0, 1., 0]])))
        up = np.cross(side, T)
        for sg in (-1, 1):
            if close is not None:
                if j >= len(C) - 1:
                    break
                C, r, t, T, side, up = (v[j:] for v in (C, r, t, T, side, up)) if len(t) == len(C) and t[0] == 0 else (C, r, t, T, side, up)
            f = (.007 + .08 * r) * (1 + .6 * np.sin(t * 11 + sg))
            a, b, e = (C + (sg * side * math.cos(g) + up * math.sin(g)) * (r * .985 + h)[:, None] for g, h in ((-.10, 0 * f), (0, f), (.10, 0 * f)))
            u = np.stack([t, 0 * t], -1)
            grid(s, name, GOLD_, np.stack([a, b]), np.stack([unit(sg * side - up)] * 2), np.stack([u, u + [0, .02]]))
            grid(s, name, GOLD_, np.stack([b, e]), np.stack([unit(sg * side + up)] * 2), np.stack([u + [0, .02], u + [0, .04]]))
    for i in range(drips):
        k = int(rng.integers(1, len(t) - 1))
        if abs(T[k, 1]) > .8:
            continue
        h = rng.uniform(.05, .12)
        w = rng.uniform(.010, .017)
        turned(s, "twig", GOLD_, [(0, -h), (w, -h + w), (w * .8, -h + 2.2 * w), (w * .45, -h * .4), (w * 1.5, r[k] * .3)], tuple(C[k] - [0, r[k], 0]), 6)
    return whole


def piece(s, kind, p, d, k=1.0, seed=0):
    """A small casting still on its gate: p where it hangs, d the way it points."""
    p, d = np.asarray(p, float), unit(np.asarray(d, float) * [1, 0, 1] + [1e-6, 0, 0])
    e = np.array([-d[2], 0, d[0]])
    down = np.array([0, -1., 0])
    if kind == 0:  # bell
        turned(s, "twig", GOLD_, np.array([(.050, -.120), (.046, -.105), (.034, -.060), (.029, -.026), (.016, -.008), (0, -.002)]) * k, tuple(p), 10)
        disc(s, "twig", GOLD_, p + down * .112 * k, (0, -1, 0), .047 * k, 10)
    elif kind == 1:  # coin
        c = p + down * .050 * k
        spun(s, "twig", GOLD_, np.array([(0, -.007), (.040, -.007), (.043, -.010), (.050, -.008), (.050, .008), (.043, .010), (.040, .007), (0, .007)]) * k, c, unit(d + .35 * e), 10)
    elif kind == 2:  # leaf
        v, u = np.linspace(0, 1, 7), np.linspace(-1, 1, 5)
        w = .042 * k * np.array([.12, .62, .95, 1, .78, .42, .02])
        way = unit(down * .8 + d * .6)
        nn = unit(np.cross(e, way))
        P = p + (v * .15 * k)[:, None, None] * way + (w[:, None] * u)[..., None] * e + (.012 * k * (np.abs(u)[None] - .3) + .02 * k * (v[:, None] ** 2))[..., None] * nn
        for sg in (-1, 1):
            grid(s, "twig", GOLD_, P + nn * sg * .003, np.broadcast_to(nn * sg, P.shape), np.stack([np.repeat((u * .04)[None], 7, 0), np.repeat((v * .15)[:, None], 5, 1)], -1))
    elif kind == 3:  # buckle
        c = p + down * .050 * k
        a = np.radians(np.arange(0, 361, 30))
        q = np.stack([np.sign(np.cos(a)) * np.abs(np.cos(a)) ** .6 * .046, np.sign(np.sin(a)) * np.abs(np.sin(a)) ** .6 * .050], 1) * k
        tube(s, "twig", GOLD_, c + q[:, :1] * e + q[:, 1:] * [0, 1, 0], .0085 * k, 5, closed=True, up=d)
        rod(s, "twig", GOLD_, c - e * .046 * k, c + e * .050 * k + d * .008, .005 * k, 5)
    else:  # hook
        a = np.linspace(0, 1.35 * np.pi, 9)
        q = np.concatenate([[(0, 0), (0, -.045)], np.stack([.026 - .026 * np.cos(a), -.075 - .030 * np.sin(a)], 1)]) * k
        tube(s, "twig", GOLD_, p + q[:, :1] * e + q[:, 1:] * [0, 1, 0], np.linspace(.0085, .004, 11) * k, 5, up=d)


def twig(s, a, d, L, r, kind, seed=0, lift=.30, k=2.9):
    """A small runner with a cast piece at its end."""
    d = unit(np.asarray(d, float) * [1, 0, 1])
    y = np.array([0, 1., 0])
    a = np.asarray(a, float)
    p = [a, a + d * L * .42 + y * L * lift, a + d * L * .82 + y * L * lift * .85, a + d * L - y * L * .05]
    if kind is None:  # sawn off
        C, q = flow(s, p[:2], r, r * .85, 6, .16, root=r * .9, seed=seed, seam=False, name="twig")
        disc(s, "twig", "cutbronze", C[-1] + unit(C[-1] - C[-2]) * .0005, C[-1] - C[-2], q[-1], 6)
        return
    C, q = flow(s, p, r, r * .62, 6, .19, root=r * .9, tip=r * .5, seed=seed, seam=False, name="twig")
    piece(s, kind, C[-1] - [0, q[-1] * .3, 0], d, k, seed)


def crown(s, rows, seed=0, turn=0.0, R=lambda y: .13):
    """Rings of small runners round the upper stem: height, how many, how long."""
    rng = np.random.default_rng(seed)
    n = seed
    for j, (y, many, long) in enumerate(rows):
        for i in range(many):
            a = 2 * math.pi * (i + .5 * (j % 2)) / many + turn + rng.uniform(-.07, .07)
            d = np.array([math.sin(a), 0, math.cos(a)])
            twig(s, d * R(y) * .7 + [0, y + rng.uniform(-.05, .05), 0], d, long * rng.uniform(.88, 1.1), .026, None if n % 11 == 4 else n % 5, seed=n)
            n += 1


def along(s, C, r, places, long, seed=0):
    """Small runners on a branch, to both sides in turn."""
    T = unit(np.gradient(C, axis=0))
    for i, f in enumerate(places):
        k = int(round(f * (len(C) - 1)))
        d = np.cross(T[k], [0, 1, 0]) * (1 if i % 2 else -1) + .35 * T[k]
        if np.linalg.norm(d * [1, 0, 1]) < .2:
            d = np.array([1., 0, 0]) * (1 if i % 2 else -1)
        twig(s, C[k] + unit(d) * r[k] * .5, d, long * (.85 + .3 * ((i * 7 + seed) % 5) / 4), .022, None if (i + seed) % 9 == 5 else (i * 3 + seed) % 5, seed=seed + i, lift=.38)


def stem(s, high, foot, top, joints, channel, seed):
    """The sprue: thick at the foot, thinner to the cup; two gates bring the metal in from the channel."""
    sway = lambda y: .035 * math.sin(1.1 * y + seed)
    ys = np.array([-.06, .5, 1.6, 2.8, 4.0, 5.2, high - .62])
    C, r = flow(s, [(sway(y) - sway(0), y, .5 * sway(y + 2) - .5 * sway(2)) for y in ys], foot, top, 20, .15, root=.10, swell=[(y / (high - .62), k) for y, k in joints], seed=seed, close=2.2)
    for y, way, R_ in ((.98, .25, .040), (1.42, -.75, .034), (1.74, .55, .030), (1.20, 2.6, .036), (1.62, -2.2, .032)):
        if way < 2 or high < 7.24:
            stub(s, C, r, y, way + .2 * math.sin(seed), seed + int(100 * y), R_)
    e = np.array([C[-1, 0], 0, C[-1, 2]])
    R = .62
    y = high
    turned(s, "tree", GOLD_, [(top, y - .66), (top * 1.35, y - .56), (.26, y - .46), (R * .80, y - .24), (R * .95, y - .13), (R, y - .10), (R * 1.03, y - .04), (R, y), (R * .88, y), (R * .84, y - .05), (R * .78, y - .13), (R * .45, y - .19), (.10, y - .27), (0, y - .28)], tuple(e), 26)
    rng = np.random.default_rng(seed)
    for i in range(6):  # metal that ran over
        a = i * 1.05 + rng.uniform(-.2, .2)
        d = np.array([math.sin(a), 0, math.cos(a)])
        h = rng.uniform(.10, .34)
        p = e + d * R * 1.02 + [0, y - .05, 0]
        flow(s, [p + [0, .04, 0], p - [0, h * .5, 0] - d * .05 * h, p - [0, h, 0] - d * .35 * h], .016, .024, 6, .10, seam=False, name="twig", cap=True)
    ch = unit(np.asarray(channel, float))
    for sg in (-1, 1):
        flow(s, [ch * sg * .92 + [0, -.07, 0], ch * sg * .66 + [0, .10, 0], ch * sg * .34 + [0, .42, 0], ch * sg * .05 + [0, .95, 0]], .085, .075, 10, .14, root=.05, tip=.05, seed=seed + 60 + sg, close=1.2)
    return C, r


# How each work rests in its mould. foot: height of its gate over the foot of the mould; head: radius of the gate's cut end;
# tilt: degrees by which it leans towards the visitor; x, z: beside and before the middle; large: enlargement (times, x, y, z, tilt)
REST = {
    1: dict(id="72aede6b", size=(.260, .2185, .2052), foot=.29, head=.082),
    2: dict(id="744eb609", size=(.0838, .0880, .0753), foot=.17, head=.030, tilt=26, x=-.20, z=.10, ring=.0205, large=(3.4, .085, .03, -.07, 26)),
    3: dict(id="360532e6", size=(.0610, .0154, .0597), foot=.24, head=.034, tilt=56, x=-.12, z=.08, large=(4.0, 0, .22, -.13, 62)),
    4: dict(id="8fe05f97", size=(.267, .1407, .0868), foot=.27, head=.108),
    5: dict(id="c051970c", size=(.327, .3056, .329), foot=.20, head=.118),
    6: dict(id="aaacea98", size=(.1794, .2397, .1242), foot=.28, head=.080),
    7: dict(id="f5870ecc", size=(.0840, .0225, .0445), foot=.24, head=.034, tilt=56, x=.13, z=.08),
}
WITH = {3: (3, 7)}  # two works in one mould
WORKS, TIPS = [], []  # for the pictures and for room.json, filled by build


def lean(deg):
    """Turned about x: the top comes towards the visitor."""
    a = math.radians(deg)
    return np.array([[1, 0, 0], [0, math.cos(a), -math.sin(a)], [0, math.sin(a), math.cos(a)]])


def plug(s, a, b, n, r, seed=0):
    """A rough stub of cast bronze from the foot of the mould up to a work, in one piece: it ends flat under the work, with a worn round edge."""
    a, b, n = (np.asarray(v, float) for v in (a, b, n))
    k, high = 48, float(np.linalg.norm(b - a))
    g = np.linspace(0, 2 * np.pi, k + 1)
    bow = min(.007, .2 * high)
    t = np.r_[np.linspace(0, 1, max(4, int(round(high / .040)) + 1))]
    ring, H, U = [], [], [0.0]
    for q in t:
        d = unit(np.array([0, 1.0, 0]) * (1 - q) + n * q)
        ring.append((a + (b - n * bow - a) * q, d, r * (1 + .10 * (1 - q) ** 3)))
    for q in (35, 65, 90):  # the edge
        ring.append((b - n * bow * (1 - math.sin(math.radians(q))), n, r - bow * (1 - math.cos(math.radians(q)))))
    ring += [(b, n, (r - bow) * q) for q in (.66, .33, 0)]
    side = lambda d: unit(np.cross(d, [0, 0, 1.0]))
    P = np.stack([c + R * (np.cos(g)[:, None] * side(d) + np.sin(g)[:, None] * np.cross(side(d), d)) for c, d, R in ring])
    m, f = len(t), lumps(P, seed + 60, ((.13, 1.0), (.055, .7), (.024, .35)))
    f[:, -1] = f[:, 0]
    e = np.stack([unit(P[i] - ring[i][0]) if i < len(ring) - 1 else 0 * P[i] for i in range(len(ring))])
    P = P + e * (min(.0055, .07 * r) * f * np.r_[np.ones(m + 1), .8, .5, 0, 0, 0][:, None])[..., None]
    P[m + 2:] -= n * .0009 * np.clip(f[m + 2:], 0, 1)[..., None]  # never above the plane on which the work stands
    N = unit(np.cross(np.gradient(P, axis=1), np.gradient(P, axis=0)))
    N = N * (1 if (N[1] * e[1]).sum(-1).mean() > 0 else -1)
    N[:, 0] = N[:, -1] = unit(N[:, 0] + N[:, -1])
    N[-1] = n
    up = np.concatenate([np.zeros((1, k + 1)), np.cumsum(np.linalg.norm(np.diff(P[:m + 2], axis=0), axis=2), axis=0)])
    grid(s, "tree", "seatcut", P[:m + 2], N[:m + 2], np.stack([np.repeat((g * r)[None], m + 2, 0), up], -1))
    flat_ = np.stack([np.stack([np.cos(g), np.sin(g)], -1) * ring[i][2] for i in range(m + 1, len(ring))])
    grid(s, "tree", "seatcut", P[m + 1:], N[m + 1:], flat_)


def gate(s, a, b, tilt, head, r=.050, size=None, claws=False, ring=None, seed=0):
    """The gate a work stands on: a plain stub of metal from the foot of the mould; for a leaning work its end leans too, and claws or a ring hold it."""
    M = lean(tilt)
    n = M @ [0, 1, 0]
    plug(s, a, b - n * .0004, n, head, seed)
    if ring:
        hoop(s, "tree", GOLD_, b + n * .004, ring, .0035, 48, 6, axis=n)
    if claws:
        d, h = size[2] / 2, size[1]
        for k in (-1, 1):
            p = b + M @ [k * size[0] * .27, 0, d + .003]
            flow(s, [b + M @ [k * head * .5, -.012, head * .6], p + M @ [0, -.010, .001], p + M @ [0, h * .55, .001]], .0050, .0036, 6, .02, seam=False, name="twig", cap=True)


def east(seed=0, high=7.25, channel=(0, 0, 1)):
    """A tree with three moulds. Returns the shapes and, for each work, where it stands and how it is turned."""
    s, seats = Parts(), []
    C, r = stem(s, high, .215, .125, ((4.15, .05), (4.75, .06), (5.30, .035), (5.80, .03), (6.25, .03)), channel, seed)
    spots = ((0.0, .98, .94, 0, .94), (-1.62, 1.00, .56, 20, .86), (1.62, 1.00, .56, -20, .86))  # a third to a half wider than the works, not more: they are what one looks at
    for i, (x, y, z, turn, k) in enumerate(spots):
        m = mould(k, seed + i)
        t = math.radians(turn)
        R = np.array([[math.cos(t), 0, math.sin(t)], [0, 1, 0], [-math.sin(t), 0, math.cos(t)]])
        for key, ps in m.p.items():
            s.p.setdefault(key, []).extend(((P @ R.T + [x, y, z]).astype(np.float32), (N @ R.T).astype(np.float32), T, I) for P, N, T, I in ps)
            s.m.setdefault(key, []).extend(m.m[key])
        at = lambda u, v, w: R @ (np.array([u, v, w]) * k) + [x, y, z]
        top = at(0, 1.455, -.17)
        if x:  # up, out and down into the crown of the mould, as a thick runner bends
            g = math.copysign(1, x)
            p = [(0, 4.55, 0), (g * .48, 5.05, .06), (g * 1.05, 5.20, .20), (top[0] * .93, 4.55, top[2] * .85), (top[0], 3.55, top[2]), top]
            B, b = flow(s, p, .098, .080, 11, .19, root=.075, tip=.085, swell=((.32, .022), (.66, .026)), seed=seed + 7 + i, drips=9)
            along(s, B, b, (.16, .27, .38, .50, .62), .50, seed + 3 * i)
        else:
            p = [(0, 3.95, 0), (0, 4.42, .34), (0, 4.28, top[2] * .88), (0, 3.55, top[2] * 1.04), top]
            B, b = flow(s, p, .105, .090, 11, .18, root=.075, tip=.095, swell=((.45, .025),), seed=seed + 5, drips=5)
            along(s, B, b, (.40, .60), .42, seed + 1)
        for a, h in ((-.7, .11), (.5, .16), (1.9, .08)):  # it ran over the crown and froze there
            q = top + np.array([math.sin(a) * .16, .02, -abs(math.cos(a)) * .16]) * k
            flow(s, [q, q + [math.sin(a) * .09, -h * .35, -.04], q + [math.sin(a) * .13, -h, -.06]], .022, .017, 6, .07, seam=False, name="twig", cap=True)
        tip = at(0, 1.22, -.02)
        b = at(0, 0, -.05) + [0, .34, 0]
        spun(s, "mouldiron", "blackiron", [(.040, 0), (.034, .040), (.014, .06), (0, .062)], tip, unit(tip - b - [0, .1, -.1]), 10)
        seats.append(dict(at=at(0, 0, -.13), low=at(0, WIDE * .5, -.13), R=R, lamp=tip - .012 * unit(tip - b), k=k))
    crown(s, ((4.95, 5, .95), (5.45, 7, .86), (5.95, 7, .70), (6.38, 6, .52)), seed, .3)
    return s, seats


def west(arches, reach, high=7.25, channel=(0, 0, 1), seed=0):
    """A great tree by the machines. `arches`: two ends, each (place, whether it meets the next tree); `reach`: the place over the machines."""
    s, lamps = Parts(), []
    stem(s, high, .225, .135, ((4.1, .05), (4.65, .07), (5.4, .03), (6.0, .03)), channel, seed)

    def hang(p, k=.36):
        L = BELL * k
        turned(s, "tree", GOLD_, L, tuple(p), 18)
        turned(s, "tree", GOLD_, [(max(r - .012, 0), y + .008) for r, y in L], tuple(p), 14, outward=False)
        turned(s, "tree", GOLD_, [(L[0, 0] - .012, .008), (L[0, 0], 0)], tuple(p), 18, outward=False)
        turned(s, "treelamp", "lampglass", [(0, -.050), (.034, -.034), (.046, 0), (.032, .036), (.014, .056)], tuple(np.asarray(p) + [0, .15, 0]), 10)
        lamps.append(np.asarray(p) + [0, .12, 0])
    for i, (p, meets, bell_) in enumerate(arches):
        p = np.asarray(p, float)
        d = p * [1, 0, 1]
        if meets:  # an arch whose crown it shares with the next tree
            q = [(0, 4.30, 0), d * .12 + [0, 5.15, 0], d * .38 + [0, 6.05, 0], d * .70 + [0, 6.44, 0], d + [0, 6.52, 0]]
            B, b = flow(s, q, .125, .088, 13, .22, root=.09, tip=.040, swell=((.45, .03),), seed=seed + i, drips=10)
        else:
            q = [(0, 4.30, 0), d * .20 + [0, 5.20, 0], d * .55 + [0, 5.72, 0], d * .90 + [0, 5.25, 0], p + [0, .50, 0]]
            B, b = flow(s, q, .120, .070, 13, .20, root=.09, tip=.05, swell=((.5, .03),), seed=seed + i, drips=8)
        along(s, B, b, (.18, .30, .42, .54, .66, .80), .52, seed + 2 * i)
        if bell_:
            if meets:
                flow(s, [d + [0, 6.50, 0], d + [.03, 6.0, .02], d + [0, p[1] + .50, 0]], .070, .050, 9, .16, root=.05, tip=.04, seed=seed + 30 + i, drips=0)
            hang([d[0], p[1], d[2]])
    p = np.asarray(reach, float)
    d = p * [1, 0, 1]
    B, b = flow(s, [(0, 3.75, 0), d * .30 + [0, 4.55, 0], d * .75 + [0, 4.75, 0], p + [0, .50, 0]], .100, .066, 12, .18, root=.08, tip=.05, seed=seed + 9, drips=6)
    along(s, B, b, (.35, .6), .42, seed + 5)
    hang(p, .42)
    crown(s, ((5.05, 6, .85), (5.65, 6, .74), (6.25, 6, .56)), seed + 2)
    return s, lamps


# ------------------------------------------------------------------ the bell

def outline(R, k=1.0):
    """The line of the building itself (plan: profile), from the lip to the crown, made so small that its lip has the radius R."""
    p = np.array(PLAN["profile"], float)[::-1]
    f = R / p[0, 0]
    q = (p - [0, p[0, 1]]) * f
    keep = [0]
    for i in range(1, len(q)):
        if np.linalg.norm(q[i] - q[keep[-1]]) > .075 or i == len(q) - 1:
            keep.append(i)
    return q[keep]


def hot_bands(M, most=1.8):
    """The bell's line from the lip to the crown in parts of like width: from, to, radius its picture is made for, way along the line."""
    c = bands(np.maximum(M[:, 0], .06), most)
    l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(M, axis=0), axis=1))]
    return [(u, v, float(math.sqrt(max(M[u, 0], .06) * max(M[v, 0], .06))), float(l[v] - l[u])) for u, v in zip(c[:-1], c[1:])]


def bell_line(R=1.40):
    L = outline(R)
    top = L[-1, 1]
    return np.concatenate([L, [(L[-1, 0] * .72, top + .025), (.10, top + .045)]]), top


def bell(s, lights, R=1.40, base=1.05):
    """The Great Bell in small, in its mould: the cope is taken away on one side, so that one sees the bell between cope and core."""
    L, top = bell_line(R)
    n = 64
    # what it stands on: a ring of brick with the foot plate of iron
    turned(s, "bellmould", "brickb", [(R + .13, 0), (R + .13, .16), (R + .06, .17), (R + .06, base - .17), (R + .12, base - .16), (R + .12, base - .09)], n=n)
    turned(s, "bellmould", "blackiron", [(R + .10, base - .09), (R + .15, base - .085), (R + .15, base - .015), (R + .13, base), (0, base)], n=n)
    a0, share = math.radians(293), .70  # the open side: towards the north door
    M = L + [0, base + .02]
    t = np.gradient(M, axis=0)
    m = unit(np.stack([t[:, 1], -t[:, 0]], -1))
    m *= np.sign(m[len(m) // 2, 0])
    O = M + m * .085
    O[0] = (R + .085, base)
    # the bell, still glowing: hottest where it is thick, nearly black at the crown, with plates of scale (skins.hotbell)
    a = np.linspace(0, 2 * np.pi, n + 1)
    for i, (u, v, mid, high) in enumerate(hot_bands(M)):
        P = np.stack([M[u:v + 1, :1] * np.sin(a), np.repeat(M[u:v + 1, 1:], n + 1, 1), -M[u:v + 1, :1] * np.cos(a)], -1)
        N = np.stack([m[u:v + 1, :1] * np.sin(a), np.repeat(m[u:v + 1, 1:], n + 1, 1), -m[u:v + 1, :1] * np.cos(a)], -1)
        l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(M[u:v + 1], axis=0), axis=1))]
        grid(s, "greatbell", f"hotbell{i}", P, N, np.stack([np.repeat((a * mid)[None], v - u + 1, 0), np.repeat(l[:, None], n + 1, 1)], -1))
        if u:  # a hoop over every border of its skin
            hoop(s, "greatbell", "bellring", (0, M[u, 1], 0), M[u, 0] + .001, .012, n, 4)
            for up_ in (-.030, .030):
                y = M[u, 1] + up_
                hoop(s, "greatbell", "bellring", (0, y, 0), float(np.interp(y, M[:, 1], M[:, 0])) + .001, .0055, 48, 3)
    # the cope round two thirds of it
    turned(s, "bellmould", "claycoat", O, n=n, share=share, a0=a0)
    turned(s, "bellmould", "claydark", M + m * .012, n=n, share=share, a0=a0, outward=False)
    for g, sg in ((a0, -1), (a0 + 2 * math.pi * share, 1)):
        d, e = np.array([math.sin(g), 0, -math.cos(g)]), np.array([math.cos(g), 0, math.sin(g)]) * sg
        lines = [(M + m * w)[:, :1] * d + (M + m * w)[:, 1:] * [0, 1, 0] for w in (.085, .012)]
        broken(s, "bellmould", *lines, e, 40 + sg)
    for v in (.10, .36, .66):
        r, y = float(np.interp(base + v * top, O[:, 1], O[:, 0])), base + v * top
        k = 32
        g = np.linspace(a0, a0 + 2 * math.pi * share, k)
        d = np.stack([np.sin(g), 0 * g, -np.cos(g)], -1)
        tube(s, "bellmould", "blackiron", d * (r + .006) + [0, y, 0], .017, 6, up=d)
    # crown, cup and vents
    y = base + top + .06
    turned(s, "bellmould", "claycoat", [(.30, y - .03), (.27, y + .10), (.16, y + .20), (.15, y + .30), (.24, y + .44), (.25, y + .48), (.20, y + .48), (.16, y + .42)], n=20)
    disc(s, "poured", "molten", (0, y + .425, 0), (0, 1, 0), .165, 24)
    for g in np.radians((20, 95, 165, 250, 320)):
        d = np.array([math.sin(g), 0, -math.cos(g)])
        rod(s, "bellmould", "castgold", d * .40 + [0, y - .10, 0], d * .40 + [0, y + .42 + .06 * math.sin(3 * g), 0], .013, 6)
    g = math.radians(262)  # its light falls out of the open side on the brick, the cope and the ladle above
    lights.append(dict(name="bellglow", kind="AREA", at=(1.75 * math.sin(g), base + .60, -1.75 * math.cos(g)), to=(3.2 * math.sin(g), base + .45, -3.2 * math.cos(g)), power=110, colour=(1, .12, .012), size=(1.3, .5), spread=175))
    # and back on the lip of the pit, the broken faces of the cope and its foot
    lights.append(dict(name="bellrim", kind="AREA", at=(1.95 * math.sin(g), base + .30, -1.95 * math.cos(g)), to=(.6 * math.sin(g), base + .55, -.6 * math.cos(g)), power=42, colour=(1, .12, .012), size=(1.9, .4), spread=165))
    a = math.radians(298)  # and on the arches beside it, as far as the cope lets it out
    lights.append(dict(name="bellbrick", kind="AREA", at=(1.8 * math.sin(g), base + .9, -1.8 * math.cos(g)), to=(1.8 * math.sin(g) + 10 * math.sin(a), base + 2.3, -1.8 * math.cos(g) - 10 * math.cos(a)), power=400, colour=(1, .12, .012), size=(1.1, .5), spread=80))
    return y + .48


POUR = 5  # so many degrees more the ladle tips when it pours


def stream(s, lip, c, tilt=24, R=.36, h=.74):
    """The metal on its way from the spout into the cup: wide and flat where it leaves the lip, drawn together by its fall. Returns its upper end, where it comes from and breaks off."""
    t = math.radians(tilt + POUR)
    lipat = c + np.array([-math.sin(t), math.cos(t), 0]) * (h * .5 + .02) - np.array([math.cos(t), math.sin(t), 0]) * (R + .02)
    low = lip - .058
    n, m = 49, 14
    v = np.linspace(0, 1, n)
    top = lipat[1] + .012
    y = top - (top - low) * v ** 1.15
    speed = np.sqrt(1.2 + 2 * 9.81 * (top - y))  # the same metal every second: the faster it falls, the thinner it runs
    bead = 1 + .07 * v * np.sin(31 * v + 1) + .06 * v ** 2 * np.sin(67 * v)  # and the more it wants to break into drops
    r = .050 * (speed[0] / speed) ** .5 * bead * (1 + .50 * np.exp(-(1 - v) / .05))  # 10 cm at the lip, 5 above the cup; it swells where it meets the metal there
    flat = .20 + .22 * np.exp(-v / .15)  # a flat tongue at the lip, never quite round below, and it turns on its way
    turn = 3.4 * np.clip((v - .06) / .94, 0, 1) ** .85
    x = lipat[0] - .045 - .075 * v ** .5 + .010 * v * np.sin(7 * v + .5)
    z = .012 * v * np.sin(9 * v)
    g = np.linspace(0, 2 * np.pi, m + 1)
    thick, wide = (r * (1 - flat))[:, None], (r * (1 + flat))[:, None]
    C, S = np.cos(turn)[:, None], np.sin(turn)[:, None]
    spin = lambda a, b: (a * C - b * S, a * S + b * C)
    (px, pz), (nx, nz) = spin(thick * np.cos(g), wide * np.sin(g)), spin(np.cos(g) / thick, np.sin(g) / wide)
    P = np.stack([x[:, None] + px, np.repeat(y[:, None], m + 1, 1), z[:, None] + pz], -1)
    grid(s, "stream", "pour", P, unit(np.stack([nx, 0 * nx, nz], -1)), np.stack([np.repeat((g / 2 / np.pi * .23)[None], n, 0), np.repeat((low + 2 - y)[:, None], m + 1, 1)], -1))
    rng = np.random.default_rng(12)  # a few drops that fly beside it
    a, h = np.linspace(0, 2 * np.pi, 7), np.linspace(0, np.pi, 5)
    D = np.stack([np.sin(h)[:, None] * np.cos(a), np.repeat(np.cos(h)[:, None], 7, 1), np.sin(h)[:, None] * np.sin(a)], -1)
    for i in range(8):
        w = .38 + .56 * (i + rng.uniform(0, .8)) / 8
        at = np.array([np.interp(w, v, x), np.interp(w, v, y), np.interp(w, v, z)])
        d, size = rng.uniform(0, 2 * np.pi), rng.uniform(.0045, .0085)
        at = at + (np.interp(w, v, r) + rng.uniform(.018, .070) * w) * np.array([math.cos(d), 0, math.sin(d)])
        grid(s, "streamdrop", "pour", at + D * size * [1, 2.4, 1], unit(D * [1, .42, 1]), np.stack(np.broadcast_arrays(a * .004, (h * .02)[:, None]), -1))
    return np.array([x[0], y[0], 0])


ASH = dict(back=2.9, front=1.05, side=1.35, more=.55)


def ashplace():
    """Where the ash round the field smithy lies: middle, the way it reaches furthest (away from the door, for there one sees it behind the work) and the way across."""
    w = next(v for v in PLAY if v["name"] == "strike")
    p = place(Parts(), Parts(), w["az"], w["r"])((-1.6, 0, -.10))
    d = unit(np.array([p[0] - .4, 0, p[2] + 20.7]))
    return np.array([p[0], F, p[2]]), d, np.array([d[2], 0, -d[0]])


def ashfield(a, b):
    """For places a along and b across: the place in the room, how far from the middle of the ash (1 is its edge) and how far from the iron plates."""
    p, d, e = ashplace()
    P = p + a[..., None] * d + b[..., None] * e
    mid = (ASH["back"] - ASH["front"]) / 2
    off = np.sqrt(((a - mid) / ((ASH["back"] + ASH["front"]) / 2)) ** 2 + (b / ASH["side"]) ** 2) + .16 * lumps(P * [1, 0, 1], 91, ((1.1, 1.0), (.45, .7), (.2, .35)))
    r, g = np.hypot(P[..., 0], P[..., 2]), math.radians(12.2)
    return P, off, np.minimum(r - 17.0, P[..., 0] * math.cos(g) + P[..., 2] * math.sin(g))


def ashes(q):
    """Pale ash raked out over the sand round the field smithy: black iron stands out before a pale ground. Its picture is painted for this one place and runs out into the picture of the sand below it, see skins.ash."""
    m = ASH["more"]
    a, b = np.meshgrid(np.linspace(-ASH["front"] - m, ASH["back"] + m, 25), np.linspace(-ASH["side"] - m, ASH["side"] + m, 18), indexing="ij")
    P, off, plates = ashfield(a, b)
    fall = lambda x, u, v: np.clip((v - x) / (v - u), 0, 1) ** 2 * (3 - 2 * np.clip((v - x) / (v - u), 0, 1))
    h = .010 * fall(off, 1.15, 1.32) - .004 + .012 * fall(off, .35, 1.05) + .003 * lumps(P * [1, 0, 1], 92, ((.30, 1.0), (.13, .6))) * fall(off, .7, 1.1)
    P[..., 1] = F + np.minimum(h, .10 * (plates - .03))  # not on the iron plates
    N = unit(np.cross(np.gradient(P, axis=1), np.gradient(P, axis=0)))
    N = N * np.sign(N[..., 1:2])
    I = faces(*a.shape)
    v = P.reshape(-1, 3)[I[:1]]
    I = I if np.cross(v[:, 1] - v[:, 0], v[:, 2] - v[:, 0])[0, 1] > 0 else I[:, ::-1]
    I = I[P[..., 1].ravel()[I].max(1) > F - .001]  # what lies wholly under the sand is left out
    use, new = np.unique(I, return_inverse=True)
    T = np.stack([a + ASH["front"] + m, b + ASH["side"] + m], -1).reshape(-1, 2)
    q.add("ashes", "ash", P.reshape(-1, 3)[use], N.reshape(-1, 3)[use], T[use], new.reshape(-1, 3))


def ladle(s, lights, lip, top=7.0, tilt=24):
    """The ladle over the bell's cup, hung from the girders; it leans towards the cup, about to pour. What tips is a part of its own, `@ladle`, and turns about its trunnions; hook, chain and wheel at the girder stay."""
    t = math.radians(tilt)
    c = np.array([.52, lip + 1.02, 0])
    ax = np.array([-math.sin(t), math.cos(t), 0])
    R, h = .36, .74
    spun(s, "ladletip", "blackiron", [(0, -h * .5), (R * .80, -h * .5), (R * .86, -h * .46), (R, h * .5), (R + .02, h * .5), (R + .02, h * .5 + .02), (R - .037, h * .5 + .021)], c, ax, 26)
    for v in (-.18, .20):
        r = R * (.93 + v * .20)
        spun(s, "ladletip", "blackiron", [(r - .02, v - .035), (r + .014, v - .035), (r + .014, v + .035), (r - .02, v + .035)], c, ax, 26)
    spun(s, "ladletip", "clayfired", [(R - .037, h * .5 + .021), (R - .075, h * .5 + .010), (R - .085, 0)], c, ax, 22, outward=False)
    side = np.cross(ax, [0, 0, 1.])
    # the metal stands level in it
    g = np.linspace(0, 2 * np.pi, 25)
    lv = np.array([0, c[1] + .16, 0])
    P = np.stack([np.stack([c[0] - math.tan(t) * .16 + f * (R - .08) / math.cos(t) * np.cos(g), np.full(25, lv[1]), f * (R - .08) * np.sin(g)], -1) for f in (0, 1)])
    grid(s, "melt", "molten", P, np.broadcast_to([0., 1, 0], P.shape), P[..., [0, 2]])
    e = c + ax * h * .5 + side * -1 * 0
    lipat = c + ax * (h * .5 + .02) - np.array([math.cos(t), math.sin(t), 0]) * (R + .02)
    # a spout
    for k in (-1, 1):
        rod(s, "ladletip", "blackiron", lipat + [.10, .0, k * .17], lipat + [-.09, -.02, k * .078], .014, 6)
    # trunnions, bail, chain, beam
    for k in (-1, 1):
        rod(s, "ladletip", "handiron", c + [0, 0, k * (R - .02)], c + [0, 0, k * (R + .13)], .035, 10, ends=True)
        rod(s, "ladle", "blackiron", c + [0, 0, k * (R + .085)], c + [0, 1.02, k * (R + .06)], (.030, .026), 8)
    rod(s, "ladle", "blackiron", c + [0, 1.02, -(R + .10)], c + [0, 1.02, R + .10], .040, 10, ends=True)
    hoop(s, "ladle", "handiron", c + [0, 1.12, 0], .085, .020, 14, 6, axis=(1, 0, 0))
    y, i = c[1] + 1.20, 0
    while y < top - .30:
        hoop(s, "ladle", "handiron", (c[0], y + .055, 0), .046, .013, 9, 4, axis=(1, 0, 0) if i % 2 else (0, 0, 1))
        y, i = y + .078, i + 1
    spun(s, "ladle", "blackiron", [(0, -.05), (.15, -.05), (.17, 0), (.15, .05), (0, .05)], (c[0], top - .20, 0), (0, 0, 1), 18)
    # the wheel that tips it
    w = c + [0, 0, R + .20]
    hoop(s, "ladletip", "handiron", w, .24, .014, 24, 6, axis=(0, 0, 1))
    for k in range(5):
        a = k * 2 * math.pi / 5
        rod(s, "ladletip", "handiron", w, w + .24 * np.array([math.cos(a), math.sin(a), 0]), .010, 5)
    # the light of the metal itself on the spout and on the funnel below
    lights.append(dict(name="pourlip", kind="POINT", at=tuple(lipat + [-.16, .02, .10]), power=75, colour=(1, .46, .12), size=.05, dark=True))
    lights.append(dict(name="pourcup", kind="POINT", at=(-.02, lip + .16, .05), power=100, colour=(1, .44, .11), size=.07, dark=True))
    for k in range(4):  # what falls into the funnel makes its mouth glow outside too
        g = math.radians(45 + 90 * k)
        lights.append(dict(name="pourmouth", kind="POINT", at=(.42 * math.cos(g), lip - .04, .42 * math.sin(g)), power=3, colour=(1, .34, .06), size=.06, dark=True))
    lights.append(dict(name="ladle", kind="POINT", at=tuple(c + [-.05, .62, 0]), power=150, colour=(1, .56, .20), size=.14))
    return c


# ------------------------------------------------------------------ into the room

def into(q, s, tag, *a, **k):
    """Puts a tree into the room as a part of its own, so that it can change with distance."""
    o = Parts()
    for (name, skin), ps in s.p.items():
        key = (name, skin if name.startswith("only") else f"{skin}@{dict(ladletip='ladle', stream='stream', streamdrop='stream', poured='cup').get(name, tag)}")
        o.p[key], o.m[key] = ps, s.m[(name, skin)]
    return place(q, o, *a, **k)


def frame(t):
    """The two directions of a tree's own frame: right, and towards the one who looks."""
    a, b = math.radians(t["az"]), math.radians(t.get("turn", 0))
    right, out = np.array([math.cos(a), 0, math.sin(a)]), np.array([math.sin(a), 0, -math.cos(a)])
    return right * math.cos(b) + out * math.sin(b), right * math.sin(b) - out * math.cos(b), out


def build(q, lights):
    """All five trees and the bell. Returns how high each work stands."""
    tops = {}
    for j, t in enumerate(TREES):
        ex, ez, out = frame(t)
        s, seats = east(10 * j, channel=(out @ ex, 0, out @ ez))
        held = []
        for i, seat in enumerate(seats):
            R = seat["R"]
            for n in WITH.get(t["works"][i], (t["works"][i],)):
                w = REST[n]
                x, z, tilt = w.get("x", 0), w.get("z", 0), w.get("tilt", 0)
                b = seat["at"] + R @ [x, w["foot"], z]
                turned_ = Parts()
                a = R.T @ (seat["low"] - seat["at"]) + [x * .8, 0, min(z * .5, .03)]
                gate(turned_, a, np.array([x, w["foot"], z]), tilt, w["head"], size=w["size"], claws=tilt > 40, ring=w.get("ring"), seed=n)
                held.append((n, seat, b, tilt, 1.0))
                if "large" in w:
                    k, lx, ly, lz, lt = w["large"]
                    c = np.array([lx, w["foot"] + ly, lz])
                    gate(turned_, R.T @ (seat["low"] - seat["at"]) + [lx, 0, lz * .6], c, lt, w["head"] * min(k * .8, 2.9), size=[v * k for v in w["size"]], claws=lt > 40, ring=w["ring"] * k if "ring" in w else None, seed=n + 20)
                    held.append((n, seat, seat["at"] + R @ c, lt, k))
                for key, ps in turned_.p.items():
                    s.p.setdefault(key, []).extend((P @ R.T.astype(np.float32) + seat["at"].astype(np.float32), N @ R.T, T, I) for P, N, T, I in ps)
                    s.m.setdefault(key, []).extend(turned_.m[key])
        to = into(q, s, f"t{j + 1}", t["az"], t["r"], turn=t["turn"])
        for n, seat, b, tilt, k in held:
            p, d = to(b), to(b + seat["R"] @ [0, 0, 1.0]) - to(b)
            w = REST[n]
            at = dict(id=w["id"], spot=f"making-{n}", x=float(p[0]), y=float(p[1]), z=float(p[2]), turn=math.degrees(math.atan2(d[0], d[2])), size=[v * k for v in w["size"]], sacred=False)
            if tilt:
                at["pose"] = lean(tilt).round(6).tolist()
            if k > 1:
                at.update(scale=k, large=True)
            else:
                m = next(v for v in MAKING if v["id"] == f"making-{n}") if any(v["id"] == f"making-{n}" for v in MAKING) else {}
                m["x"], m["z"] = float(p[0]), float(p[2])
                tops[f"making-{n}"] = float(p[1] - F)
            WORKS.append(at)
        for i, seat in enumerate(seats):
            n = t["works"][i]
            lights.append(dict(name="work", kind="SPOT", at=to(seat["lamp"]), to=to(seat["at"] + seat["R"] @ [0, REST[n]["foot"] + .12, 0]), power=LIT.get(n, 40), colour=(1, .92, .80), size=.02, wide=62, blend=.8))
        lights.append(dict(name="treelight", kind="AREA", at=to((-1.4, 5.6, 4.2)), to=to((0, 4.3, 0)), power=75, colour=(1, .86, .66), size=(2.2, 1.0), spread=120))
        lights.append(dict(name="treefoot", kind="AREA", at=to((.6, .10, 1.9)), to=to((0, 4.2, .2)), power=(32, 58)[j], colour=((1, .50, .18), (1, .62, .34))[j], size=(2.6, .5), spread=140))
    for j, t in enumerate(GREAT):
        ex, ez, out = frame(t)
        here = out * t["r"]
        loc = lambda az, r, y: (lambda d: (d @ ex, y, d @ ez))(polar(az, r, 0) - [0, Y0, 0] - here)
        ends = [(loc(az, r, y), meets, b) for az, r, y, meets, b in t["ends"]]
        s, lamps = west(ends, loc(*t["over"]), channel=(out @ ex, 0, out @ ez), seed=40 + 10 * j)
        to = into(q, s, f"t{j + 3}", t["az"], t["r"])
        for p in lamps:
            lights.append(dict(name="tree", kind="SPOT", at=to(p), to=to(np.array(p) - [0, 1, 0]), power=200, colour=(1, .82, .56), size=.06, wide=140, blend=.6))
        lights.append(dict(name="treelight", kind="AREA", at=to((.8, 4.4, 4.0)), to=to((0, 4.9, 0)), power=75, colour=(1, .86, .66), size=(2.2, 1.0), spread=120))
    w = next(v for v in PLAY if v["name"] == "strike")
    p, d = place(Parts(), Parts(), w["az"], w["r"])((-1.6, 0, -.10)), None
    WORKS.append(dict(id="f3d8ee85", spot="field-smithy", x=float(p[0]), y=float(p[1]), z=float(p[2]), turn=-w["az"], size=[.600, 1.000, .560], sacred=False))
    tops["field-smithy"] = 0.0
    ashes(q)
    from level import under
    c, up = polar(5.0, 19.0, 0), float(under(OUTER - 19.0))  # its lamp hangs from the first girder over the way in, on the side of the door, and lights what one sees from there
    aim = unit(np.array([p[0], F + .40, p[2]]) - c - [0, 3.45, 0])
    rod(q, "walllamp", "blackiron", c + [0, 3.52, 0], c + [0, up + .02, 0], .012, 8)
    spun(q, "walllamp", "blackiron", [(.095, 0), (.088, -.06), (.045, -.13), (.016, -.16), (0, -.16)], c + [0, 3.45, 0] + aim * .10, aim, 24)
    lights.append(dict(name="work", kind="SPOT", at=c + [0, 3.45, 0] + aim * .05, to=c + [0, 3.45, 0] + aim * 3, power=1900, colour=(1, .92, .80), size=.04, wide=12, blend=.8))
    if ENGINE["ready"]:  # its lamp hangs from the first girder on the other side of the way in and lights the side one passes
        e = ENGINE
        WORKS.append(dict(id=e["id"], spot=e["spot"], x=e["x"], y=float(F), z=e["z"], turn=e["turn"], size=list(e["size"]), sacred=False))
        tops[e["spot"]] = 0.0
        c, up = polar(5.0, 16.8, 0), float(under(OUTER - 16.8))
        aim = unit(np.array([e["x"], F + .80, e["z"]]) - c - [0, 3.45, 0])
        rod(q, "walllamp", "blackiron", c + [0, 3.52, 0], c + [0, up + .02, 0], .012, 8)
        spun(q, "walllamp", "blackiron", [(.095, 0), (.088, -.06), (.045, -.13), (.016, -.16), (0, -.16)], c + [0, 3.45, 0] + aim * .10, aim, 24)
        lights.append(dict(name="work", kind="SPOT", at=c + [0, 3.45, 0] + aim * .05, to=c + [0, 3.45, 0] + aim * 3, power=1350, colour=(1, .92, .80), size=.04, wide=46, blend=.8))
    s, L = Parts(), []
    lip = bell(s, L)
    c = ladle(s, L, lip)
    start = stream(s, lip, c)
    to = into(q, s, "bell", BELLAT["az"], BELLAT["r"])
    mid = to((start[0], (start[1] + lip) / 2, 0))  # the falling metal lights the wall behind it
    far = polar(BELLAT["az"], OUTER, 1.8)
    away = unit((far - mid) * [1, .3, 1])
    lights.append(dict(name="pourwall", kind="AREA", at=(mid + .12 * away).tolist(), to=(mid + 2 * away).tolist(), power=700, colour=(1, .46, .13), size=(.10, .8), spread=150, dark=True))
    TIPS.append(dict(part="ladle", kind="swing", at=to(c).round(4).tolist(), axis=(to((0, 0, 1)) - to((0, 0, 0))).round(5).tolist(), period=48, angle=POUR, ease="pour"))
    TIPS.append(dict(part="stream", kind="stretch", at=to(start).round(4).tolist(), axis=[0, 1, 0], period=48, low=.001, ease="stream", cup=to((0, lip - .05, 0)).round(4).tolist(), coals=dict(part="cup", low=.35, high=1.6)))
    for l in L:
        l["at"] = to(l["at"]).tolist()
        if "to" in l:
            l["to"] = to(l["to"]).tolist()
    lights += L
    return tops
