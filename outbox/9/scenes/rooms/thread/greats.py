"""Three great things, one after the other as they are made: a horse of clay with the wax threads half laid, the mould broken open, the finished net of threads."""
import math

import numpy as np

from base import BIG, C, CORE, H, HANGS, MOULD, NET, SMALL, SPOTS, VOTIVE, UP, at, frame, q
from form import WORKS
from laid import Band, lay, pearl
from parts import TAU, ball, curve, faces, soft, spun, top, torus, tube, turned, unit, way
from solid import normals

BODY = np.array([(.50, .42), (.80, .55), (1.14, .95), (1.30, 1.45), (1.33, 1.95), (1.20, 2.50), (.92, 2.98), (.60, 3.30), (.44, 3.48)])
WINDOW = (.80, .96, 2.50)                                 # half its width as an angle, lowest and highest point
CLAY, COAT = (1.36, .47, 3.08), (1.24, .60, 2.94)         # the openings broken into the two coats of clay
ROUND = 1.15                                              # radius at which one turn of the mould's picture has true length


def arc(p):
    return np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]


def hole(y, w, rough=0.0, seed=1):
    """Half the angle of an opening at each height; with `rough` its edge is broken in flakes."""
    a, lo, hi = w
    t = np.clip((np.asarray(y) - (lo + hi) / 2) / ((hi - lo) / 2), -1, 1)
    k = a * np.sqrt(1 - np.abs(t) ** 2.3)
    if rough:
        r = np.random.default_rng(seed)
        j = [sum(v * np.interp(t, np.r_[-1.05, np.sort(r.uniform(-1, 1, m)), 1.05], r.uniform(-1, 1, m + 2)) for m, v in ((5, .8), (13, .9), (31, .30))) for _ in range(2)]
        return k * (1 + rough * j[0]), k * (1 + rough * j[1])
    return k, k


P_ = curve([tuple(v) for v in BODY], 8)
E_ = unit(np.gradient(P_, axis=0))
Rad = lambda y: np.interp(y, P_[:, 1], P_[:, 0])


def body(f, y, out=0.0):
    """Place and direction on the mould's body: f the angle from the middle of its window."""
    c, front, _ = frame(MOULD)
    n = unit(np.stack([np.interp(y, P_[:, 1], E_[:, 1]), -np.interp(y, P_[:, 1], E_[:, 0])], -1))
    a = np.asarray(f) + math.atan2(front[0], -front[2])
    N = np.stack([n[..., 0] * np.sin(a), n[..., 1], -n[..., 0] * np.cos(a)], -1)
    R = Rad(y)
    return np.stack([c[0] + R * np.sin(a), np.asarray(y, float) + 0 * R, c[2] - R * np.cos(a)], -1) + N * np.asarray(out)[..., None], N


def wall(name, look, out, w=None, n=40, m=64, rough=0.0, seed=1, inside=False, span=None, scale=1.0):
    y = np.linspace(BODY[0, 1], BODY[-1, 1], n)
    if w:
        mid, h = (w[1] + w[2]) / 2, (w[2] - w[1]) / 2
        y = np.sort(np.r_[y, mid + h * np.array([-1, -.997, -.985, -.95, .95, .985, .997, 1])])
    lo, hi = hole(y, w, rough, seed) if w else (0 * y, 0 * y)
    s = np.interp(y, P_[:, 1], arc(P_))
    t = np.linspace(0, 1, m + 1)[None]
    ways = [lo[:, None] + (span - lo)[:, None] * t, TAU - span + (span - hi)[:, None] * t] if span else [lo[:, None] + (TAU - lo - hi)[:, None] * t]
    ends = []
    for a in ways:
        P, N = body(a, np.repeat(y[:, None], m + 1, 1), out)
        q.add(name, look, P, N * (-1 if inside else 1), np.stack([a * scale, np.repeat(s[:, None], m + 1, 1)], -1), faces(*P.shape[:2]))
        ends.append(P)
    return np.concatenate([ends[0][:, :1], ends[-1][:, -1:]], 1)


def facets(name, look, G, out, soft_=0.0):
    """A grid of places as separate flat faces, as clay breaks. `out` is a direction, or a function of the place, that the faces look to."""
    along = np.r_[0, np.cumsum(np.linalg.norm(np.diff(G.mean(0), axis=0), axis=1))]
    down = np.r_[0, np.cumsum(np.linalg.norm(np.diff(G, axis=0), axis=2).mean(1))]
    L = np.stack(np.broadcast_arrays(along[None], down[:, None]), -1)          # for the light one sheet, unrolled
    four = lambda V: (V[:-1, :-1], V[:-1, 1:], V[1:, 1:], V[1:, :-1])
    pick = lambda V: np.concatenate([np.stack([t.reshape(-1, V.shape[-1]) for t in s], 1) for a, b, c, d in [four(V)] for s in ((a, b, c), (a, c, d))])
    P, L = pick(G), pick(L)
    n = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0])
    ok = np.linalg.norm(n, axis=1) > 1e-9
    P, L, n = P[ok], L[ok], unit(n[ok])
    o = out(P.mean(1)) if callable(out) else np.broadcast_to(out, n.shape)
    n = n * np.where((n * o).sum(1) < 0, -1.0, 1.0)[:, None]
    u = unit(np.cross(n, [.31, .9, .3]))
    v = np.cross(n, u)
    q.add(name, look, P.reshape(-1, 3), np.repeat(unit(n * (1 - soft_) + o * soft_), 3, 0), np.stack([(P * u[:, None]).sum(-1), (P * v[:, None]).sum(-1)], -1).reshape(-1, 2), np.arange(len(P) * 3).reshape(-1, 3), L=L.reshape(-1, 2))


def edge(P, Q, name, look, seed, rows=5, much=.035):
    """The broken face between an outer and an inner wall: flakes, no smooth cut."""
    A, B = (np.concatenate([X[:, 0], X[::-1, -1]]) for X in (P, Q))
    rng = np.random.default_rng(seed)
    m = unit(A.mean(0) - A)                               # towards the middle of the opening
    x = np.arange(len(A))
    knots = np.r_[np.sort(rng.choice(len(A), len(A) // 6, replace=False)), len(A)]    # broad flakes of uneven length
    knots[0] = 0
    G = []
    for k in np.linspace(0, 1, rows):
        inside = k not in (0, 1)
        off = 0 if k in (0, 1) else much * np.interp(x, knots, rng.uniform(-.7, 1, len(knots)))
        G.append(A + (B - A) * (k + inside * rng.uniform(-.10, .10, len(A)))[:, None] + m * (np.asarray(off) * np.ones(len(A)))[:, None])
    G = np.array(G)
    mid = A.mean(0)
    facets(name, look, G, lambda p: unit(mid - p), .5)   # dry clay crumbles, its flakes are not sharp as stone


def round_window(d):
    """Dense way round the window, d metres outside its edge: angle, height and length along it."""
    a, lo, hi = WINDOW
    t = np.linspace(0, TAU, 1501)
    y = (lo + hi) / 2 + ((hi - lo) / 2 + d) * np.sign(np.cos(t)) * np.abs(np.cos(t)) ** (2 / 2.3)
    f = (a + d / 1.25) * np.sin(t)
    return f, y, arc(body(f, y)[0])


def ornament(d0, out=.004):
    f0, y0, s0 = round_window(d0)
    grid = [(d, *round_window(d)) for d in np.linspace(d0 - .12, d0 + .12, 13)]

    def on(x, d):
        x, d = np.broadcast_arrays(np.asarray(x, float), np.asarray(d, float))
        u = np.mod(x / s0[-1], 1.0)
        u = np.where((u < 1e-9) & (x > .5 * s0[-1]), 1.0, u)
        k = np.interp(u * s0[-1], s0, np.linspace(0, 1, 1501))
        i = np.clip((d - grid[0][0]) / .02, 0, 11.999)
        j = i.astype(int)
        w = i - j
        F_ = np.array([g[1] for g in grid])
        Y_ = np.array([g[2] for g in grid])
        z = k * 1500
        l = np.clip(z.astype(int), 0, 1499)
        v = z - l
        at_ = lambda M: ((M[j, l] * (1 - v) + M[j, l + 1] * v) * (1 - w) + (M[j + 1, l] * (1 - v) + M[j + 1, l + 1] * v) * w)
        return body(at_(F_), at_(Y_), out)

    return Band(on, float(s0[-1]))


def sherd(u, w, size, bend, turn_, lean, up, rng, n=10):
    """One piece of the broken mould: thin, curved as the body it came from, its layers seen at the edge. `up`: the inner side with the greenish coat lies upwards."""
    g = (np.arange(n) + rng.uniform(-.32, .32, n)) / n * TAU
    k = size * rng.uniform(.62, 1.12, n) * (1 + .28 * np.cos(2 * (g - turn_)))
    g, k = np.r_[g, g[0] + TAU], np.r_[k, k[0]]
    e = 1 if up else -1
    ca, sa, cl, sl = math.cos(turn_), math.sin(turn_), math.cos(lean), math.sin(lean)
    def face(K, deep, crumble=0.0):
        r = np.asarray(K)[:, None] * k * (1 - crumble * rng.uniform(0, 1, len(k)) * (np.arange(len(k)) < len(k) - 1))
        r[:, -1] = r[:, 0]
        x, z = r * np.cos(g), r * np.sin(g)
        y = e * (x * x + z * z) / (2 * bend)
        N = unit(np.stack([-e * x / bend, 0 * x + 1, -e * z / bend], -1))
        return np.stack([x, y, z], -1) - N * deep, N, np.stack([x, z], -1)
    skins = ("coat", "clayin", "clayin") if up else ("mould", "clayin", "coat")
    A, NA, LA = face([0, .55, 1], 0)
    B, _, _ = face([0, .55, 1], .016 if up else .030, .05)
    D, ND, LD = face([0, 1], .046, .09)
    rows = [("shards", skins[0], A, NA, LA), ("shards", skins[2], D, -ND, LD)]
    along = np.r_[0, np.cumsum(np.linalg.norm(np.diff(A[-1], axis=0), axis=1))]
    for skin, p, q_ in ((skins[0], A[-1], B[-1]), (skins[1], B[-1], D[-1])):
        G = np.stack([p, q_])
        out = np.stack([np.cos(g), 0 * g, np.sin(g)], -1)
        rows.append(("shards", skin, G, np.repeat(unit(out + [0, .15, 0])[None], 2, 0), np.stack([np.stack([along] * 2), np.repeat([[0.0], [.03]], len(g), 1)], -1)))
    M = np.array([[ca, 0, sa], [0, 1, 0], [-sa, 0, ca]]) @ np.array([[1, 0, 0], [0, cl, -sl], [0, sl, cl]])
    low = min((r[2] @ M.T)[..., 1].min() for r in rows)
    c, front, side = frame(MOULD)
    W = np.stack([side, UP, front], 1)
    for name, skin, P, N, T in rows:
        q.add(name, skin, at(MOULD, u, w, .003 - low) + P @ M.T @ W.T, N @ M.T @ W.T, T, faces(*P.shape[:2]))


def shards():
    """Pieces of the mould, in one heap at its foot where they fell: some on their back, some with the sooty side up."""
    rng = np.random.default_rng(12)
    for u, w, size, bend, lean, up in ((-1.30, .58, .31, .46, .16, 1), (-.98, 1.06, .25, .40, -.22, 0), (-1.60, .98, .21, .36, .30, 1), (-1.33, 1.34, .16, .30, -.12, 1), (-1.80, .60, .18, .34, .20, 0), (-.72, 1.34, .14, .28, .10, 1), (-1.18, .92, .15, .26, .62, 0), (-1.06, 1.46, .10, .20, 0, 0), (-1.52, .34, .12, .22, -.2, 1)):
        sherd(u, w, size, bend, rng.uniform(0, TAU), lean, up, rng)


def mould():
    c, front, _ = frame(MOULD)
    turned(q, "seat", "clayin", soft([(.98, 0), (.96, .10), (.84, .29), (.74, .50)], .03), c, 40)
    P = wall("clay", "mould", .30, CLAY, 76, 72, .10, 3, scale=ROUND)
    Q = wall("under", "clayin", .165, CLAY, 76, 6, .10, 3, inside=True, span=1.85)
    edge(P, Q, "clayedge", "clayin", 4)
    P = wall("coat", "coat", .160, COAT, 76, 10, .085, 7, span=1.75)
    Q = wall("under", "coat", .055, COAT, 76, 6, .085, 7, inside=True, span=1.75)
    edge(P, Q, "clayedge", "coat", 5, 4, .02)
    wall("ground", "deep", 0, WINDOW, 40, 16, span=1.45)
    r = "cast"
    rim = ornament(0, .012)
    rim.run(.0, .042, r, .055, name="rims", m=7)
    b = ornament(.085)
    b.plait(.088, .052, .150, .0125, r)
    b.run(.046, .009, r, .07)
    b.run(.130, .009, r, .07)
    b = ornament(.200)
    b.spirals(.197, .118, .0100, r, 2.1, seg=12)
    b.run(.263, .009, r, .07)
    b = ornament(.300)
    n = b.zigzag(.306, .056, .085, .0085, r)
    b.pearls(.292, n, .0105, r, .0)
    b.pearls(.320, n, .0105, r, .5)
    for d in (.349, .372, .395, .418):
        b.run(d, .0105, r, .08)
    wall("hollow", "warm", -.03, WINDOW, 30, 48, inside=True)
    neck = [(.62, 3.36), (.50, 3.62), (.46, 3.74), (.62, 3.98), (.80, 4.18), (.84, 4.30), (.76, 4.31), (.55, 4.10), (0, 3.98)]
    turned(q, "neck", "clayin", curve(neck, 4), c, 48)
    top(q, "pool", "melt", .66, 4.20, c, n=40)
    shards()


# --- the horse -----------------------------------------------------------------------------------------------------------
class Limb:
    """A body along a way in the horse's own measures: x forward, y up, z to the visitor. Its head looks to the visitor's left."""

    def __init__(self, way_, r, flat=1.0, n=60):
        self.L = way(way_, 24)
        s = arc(self.L)
        self.long = float(s[-1])
        k = np.linspace(0, 1, len(r)) if np.ndim(r[0]) == 0 else np.array([v[0] for v in r])
        v = r if np.ndim(r[0]) == 0 else [v[1] for v in r]
        self.r = lambda x: np.interp(x / self.long, k, v)
        self.s, self.flat = s, flat
        T = unit(np.gradient(self.L, axis=0))
        self.Z = np.array([0, 0, 1.0])
        self.T, self.B = T, unit(np.cross(self.Z, T))     # B: upwards on a lying limb

    def on(self, x, d, out=0.0, r=None):
        """x along the limb, d the angle round it: 0 towards the visitor, a quarter up."""
        x, d = np.broadcast_arrays(np.asarray(x, float), np.asarray(d, float))
        p, b = (np.stack([np.interp(x, self.s, M[:, i]) for i in range(3)], -1) for M in (self.L, self.B))
        b = unit(b)
        R = (self.r(x) if r is None else r)[..., None]
        z = self.Z * self.flat
        X = p + R * (np.cos(d)[..., None] * z + np.sin(d)[..., None] * b)
        n = unit(np.cos(d)[..., None] * self.Z / self.flat + np.sin(d)[..., None] * b)
        e = .01
        slope = (self.r(x + e) - self.r(x - e)) / (2 * e)
        t = np.stack([np.interp(x, self.s, self.T[:, i]) for i in range(3)], -1)
        n = unit(n - np.clip(slope, -4, 4)[..., None] * t)
        X = X + n * np.asarray(out)[..., None]
        turn = lambda V: np.stack([-V[..., 0], V[..., 2], V[..., 1]], -1)
        X, n = turn(X), turn(n)
        c, front, side = frame(CORE)
        return at(CORE, X[..., 0], X[..., 1], X[..., 2]), side * n[..., :1] + front * n[..., 1:2] + UP * n[..., 2:]

    def skin(self, name, look, x0, x1, m=28, n=24, pitch=0.0, out=0.0, part=(-math.pi / 2, TAU - math.pi / 2)):
        if pitch:
            k = np.arange(round((x1 - x0) / pitch))
            p = (x1 - x0) / len(k)
            x = np.concatenate([[(j + v) * p + x0 for v in (0, .13, .5, .87)] for j in k] + [[x1]])
            u_ = (x - x0) / p
            u = np.where(np.abs(u_ - np.round(u_)) < 1e-6, 0, u_ - np.floor(u_))
            u_ = np.floor(u_ + 1e-6)
            out = p * .5 * np.sqrt(np.maximum(1 - (2 * u - 1) ** 2, 0))
        else:
            x = np.linspace(x0, x1, n)
            out = np.full(len(x), out)
        d = np.linspace(*part, m + 1)
        X, D, U = np.repeat(x[:, None], m + 1, 1), np.repeat(d[None], len(x), 0), np.repeat(out[:, None], m + 1, 1)
        if pitch:                                         # rolled by hand: no strand as thick as the next, none quite straight
            g = np.random.default_rng(len(x) + m)
            j = np.minimum((x - x0) / p + 1e-6, len(k) - 1e-3).astype(int)
            thick, f = g.uniform(.80, 1.10, len(k))[j][:, None], g.uniform(0, TAU, (len(k), 2))[j]
            U = U * thick * (1 + .09 * np.sin(2 * D + f[:, :1]) + .07 * np.sin(5 * D + f[:, 1:])) + .004
            X = X + .007 * np.sin(2 * D + 5 * X) * np.sin(math.pi * (X - x0) / (x1 - x0))
        P, N0 = self.on(X, D, U)
        if pitch:
            N = normals(P)
            N = N * np.where(np.einsum("ijk,ijk->ij", N, N0) < 0, -1.0, 1.0)[..., None]
            N[:, 0] = N[:, -1] = unit(N[:, 0] + N[:, -1])
        else:
            N = N0
        R = max(.05, float(self.r(np.array([(x0 + x1) / 2]))[0]))
        q.add(name, look, P, N, np.stack([np.repeat(((np.round(u_) + np.arccos(np.clip(1 - 2 * u, -1, 1)) / math.pi) * .09 if pitch else x)[:, None], m + 1, 1), np.repeat(d[None] * R, len(x), 0)], -1), faces(*P.shape[:2]))

    def band(self, x, long=None):
        """A strip round the limb at x."""
        R = float(self.r(np.array([x]))[0])
        n = TAU * R
        return Band(lambda s, d: self.on(x + np.asarray(d), np.asarray(s) / R, .003), n)

    def side(self, x0, x1, a):
        """A strip along the limb at the angle a."""
        R = float(self.r(np.array([(x0 + x1) / 2]))[0])
        return Band(lambda s, d: self.on(x0 + np.asarray(s), a + np.asarray(d) / R, .003), x1 - x0, closed=False)


DRUM = []


def horse():
    """A horse of the kind the casters make: a drum of a body on four posts, a long neck, a small head. Not after any one piece."""
    k = np.linspace(0, 1, 25)
    full = lambda v: float((1 - abs(2 * v - 1) ** 3.0) ** .5)
    drum = Limb([(-1.20, 1.66, 0), (-.45, 1.74, 0), (.35, 1.84, 0), (1.12, 2.02, 0)], [(v, .61 * full(v) * (1 - .10 * math.exp(-((v - .5) / .2) ** 2)) + .002) for v in k])
    DRUM.append(drum)
    neck = Limb([(.74, 2.02, 0), (.98, 2.52, 0), (1.14, 3.00, 0), (1.34, 3.42, 0)], [.42, .35, .28, .235, .205])
    head = Limb([(1.16, 3.52, 0), (1.40, 3.50, 0), (1.70, 3.26, 0), (1.93, 3.00, 0)], [(0, .02), (.05, .13), (.16, .20), (.35, .215), (.62, .145), (.80, .130), (.93, .140), (.985, .10), (1, .01)], .86)
    L, W = drum.long, "wax"
    x1 = .41 * L                                          # so far the thread is wound
    half = math.pi / 2                                    # one flank is still bare clay, the other is laid full of threads
    drum.skin("horse", "earth", x1 - .06, L, 20, 22, part=(-half, half))
    drum.skin("horse", "wound", x1 - .06, L, 20, 22, part=(half, 3 * half))
    for a, x in ((half, .74), (-half, 1.15)):             # where the two meet, a plait along the back and under the belly
        b = drum.side(x1 + .03, x1 + x, a)
        b.plait(0, .045, .15, .0125, W)
    for i in range(9):                                    # the next threads, begun from the back and not yet laid down to the belly
        d = np.linspace(half - .06, half - (1.95 - .19 * i + .13 * math.sin(2.7 * i)), 14 - i // 2)
        lay("laid", W, *drum.on(x1 + .062 + .034 * i + .006 * np.sin(3 * d + i), d, .003), .0155, 5)
    drum.skin("wound", "strand", .10, x1 - .20, 28, pitch=.062)
    drum.skin("horse", "wound", .0, .12, 20, 6)
    drum.skin("horse", "earth", x1 - .22, x1 - .04, 32, 4)
    b = drum.band(x1 - .115)                              # the last band laid is a band of spirals between two plain threads
    b.spirals(0, .120, .0115, W, 2.0, seg=17)
    for d in (-.078, .078):
        b.run(d, .013, W, .10)
    drum.band(x1 - .01).plait(0, .045, .15, .0125, W)
    neck.skin("horse", "wound", 0, .37, 24, 7)
    neck.skin("horse", "earth", .72, neck.long, 24, 6)
    neck.skin("wound", "strand", .34, .74, 20, pitch=.058)
    b = neck.band(.82)
    n = b.zigzag(0, .075, .11, .010, W)
    b.pearls(-.018, n, .013, W, 0)
    b.pearls(.018, n, .013, W, .5)
    for x in (.765, .875, .905):
        neck.band(x).run(0, .012, W, .10)
    head.skin("horse", "wound", 0, .67 * head.long, 20, 16)
    head.skin("horse", "earth", .67 * head.long, head.long, 20, 8)
    for x, r in ((.32, .012), (.35, .012), (.66, .011), (.69, .011)):
        head.band(x).run(0, r, W, .07)
    for e in (0, math.pi):                                # eyes: a rolled thread with a ball in it
        p = Band(lambda s, d, e=e: head.on(.235 + np.asarray(s), e + .35 * (1 if e == 0 else -1) + np.asarray(d) / .2, .004), .12, False)
        p.spirals(0, .135, .012, W, 1.6, step=.12)
        pearl("pearls", W, *[v[0] for v in head.on(np.array([.295]), np.array([e + (.35 if e == 0 else -.35)]), .010)], .024, 8)
    up = lambda x, y, z: at(CORE, -np.asarray(x, float), z, y)
    for e in (-1, 1):                                     # ears
        E = np.array([(1.30, 3.64, .09), (1.27, 3.78, .12), (1.27, 3.91, .13), (1.30, 4.00, .12)])
        tube(q, "horse", "earth", up(E[:, 0], E[:, 1], E[:, 2] * e), [.050, .062, .040, .006], 8)
    # the mane: a comb of threads rolled up to discs, upright on the crest
    n = 13
    for i in range(n):
        x = .13 + (neck.long - .17) * i / (n - 1)
        size = .080 * (.72 + .28 * math.sin(math.pi * (i + 1.5) / (n + 2)))
        (p, p1), (u, _) = neck.on(np.array([x, x + .02]), np.array([half, half]), .0)
        t_ = unit(p1 - p)
        k = np.linspace(0, 1, 23)
        a = -half + TAU * 1.9 * (k - 1) * (1 if i % 2 else -1)      # its end lies at the foot of the disc
        r = .016 + (size - .016) * k
        tube(q, "mane", W, p + u * (size * .93) + r[:, None] * (np.cos(a)[:, None] * t_ + np.sin(a)[:, None] * u), .0150, 5)
    for x, z in ((-.80, -.33), (-.80, .33), (.66, -.33), (.66, .33)):
        y = 1.62 if x < 0 else 1.76                       # full at the shoulder, a knee, a thin shank, a hoof
        bend = -.045 if x < 0 else .030
        leg = Limb([(x, y, z), (x + bend * .5, 1.05, z * 1.03), (x + bend, .78, z * 1.05), (x + bend * .3, .42, z * 1.06), (x, .125, z * 1.06)], [(0, .05), (.06, .130), (.14, .165), (.22, .165), (.42, .112), (.53, .106), (.60, .112), (.68, .092), (.88, .078), (.96, .088), (1, .100)], n=80)
        bare = x > 0 and z > 0
        leg.skin("horse", "earth" if bare else "wound", 0, leg.long, 18, 20)
        for v in (.040, .068) if not bare else (.040,):
            leg.band(leg.long - v).run(0, .012, W, .07)
        leg.band(leg.long * .575).run(0, .012, W, .08)
        p = up(x, 0, z * 1.06)
        turned(q, "horse", "earth", curve([(.158, 0), (.156, .022), (.130, .085), (.108, .135), (.090, .150)], 2), p, 20)
    # the tail, a plait of three threads
    T = way([(-1.17, 1.80, 0), (-1.42, 1.78, 0), (-1.58, 1.45, 0), (-1.60, 1.00, 0), (-1.52, .62, 0)], 12)
    B = unit(np.cross(np.gradient(T, axis=0), [0, 0, 1.0]))
    f = np.linspace(0, TAU * 5, len(T))
    for j in range(3):
        g = f + TAU * j / 3
        X = T + B * (.040 * np.sin(g))[:, None] + np.array([0, 0, 1.0]) * (.026 * np.sin(2 * g))[:, None]
        tube(q, "mane", W, up(X[:, 0], X[:, 1], X[:, 2]), .030, 6)
    # the spiral on the haunch, and the loose end of the thread that comes from the ball on the floor
    c, front, side = frame(CORE)
    e, n0 = drum.on(np.array([x1 - .215]), np.array([-.9]), .03)
    B0 = up(-1.05, .30, 1.62)
    L_ = way([e[0], e[0] + front * .16 - UP * .10, up(-.62, .62, 1.34), B0 + UP * .30], 9)
    tube(q, "loose", W, L_, .026, 7)
    rng = np.random.default_rng(3)
    for i in range(7):
        v = unit(rng.normal(size=3))
        u = unit(np.cross(v, [.3, 1, .2]))
        for j in (-1.5, -.5, .5, 1.5):
            g = np.linspace(0, TAU, 19)
            r = math.sqrt(.29 ** 2 - (j * .052) ** 2)
            q_ = r * (np.cos(g)[:, None] * u + np.sin(g)[:, None] * np.cross(v, u))
            lay("ball", W, B0 + v * j * .052 + q_, unit(v * j * .052 + q_), .026, 4, True)
    ball(q, "ball", W, B0, .285, 16, 9)


# --- the net -------------------------------------------------------------------------------------------------------------
NET_ = curve([(1.52, .0), (1.60, .60), (1.58, 1.40), (1.36, 2.40), (1.02, 3.30), (.80, 4.00), (.80, 4.55), (.98, 5.05)], 8)
DOOR, HIGH = .46, 2.32


def shape(f, y, out=0.0):
    c, front, _ = frame(NET)
    e = unit(np.gradient(NET_, axis=0))
    n = np.stack([np.interp(y, NET_[:, 1], e[:, 1]), -np.interp(y, NET_[:, 1], e[:, 0])], -1)
    a = np.asarray(f) + math.atan2(front[0], -front[2])
    N = np.stack([n[..., 0] * np.sin(a), n[..., 1], -n[..., 0] * np.cos(a)], -1)
    R = np.interp(y, NET_[:, 1], NET_[:, 0])
    return np.stack([c[0] + R * np.sin(a), np.asarray(y, float) + 0 * R, c[2] - R * np.cos(a)], -1) + N * np.asarray(out)[..., None], N


def net():
    c, front, _ = frame(NET)
    s, B = arc(NET_), "ring"
    door = lambda y: np.where(y < HIGH, DOOR * np.sqrt(np.maximum(1 - (np.maximum(y, 0) / HIGH) ** 3.4, 0)), -1)
    n = 16
    for d in (-1, 1):
        for i in range(n):
            t = np.linspace(0, 1, 61)
            y = np.interp(t * s[-1], s, NET_[:, 1])
            a = TAU * (i + .5) / n + d * t * 1.95
            f = (a + math.pi) % TAU - math.pi
            keep = np.abs(f) > door(y)
            L, _ = shape(a, y, .016 * d)
            i0 = 0
            for j in range(1, 62):
                if j == 61 or keep[j] != keep[i0]:
                    if keep[i0] and j - i0 > 1:
                        tube(q, "net", B, L[i0:j], .023, 6)
                    i0 = j
    t = np.linspace(-1, 1, 49)                            # the door's edge: two threads and small balls
    f = np.sign(t) * np.minimum(1, np.abs(t) * 1.6) ** .8
    y = np.linspace(0, 1, 60)
    way_ = np.concatenate([np.stack([-door(y * HIGH), y * HIGH], 1), np.stack([door(y * HIGH), y * HIGH], 1)[::-1][1:]])
    keep = np.r_[True, arc(way_)[1:] - arc(way_)[:-1] > 1e-4]
    way_ = way_[keep]
    tube(q, "rims", B, shape(way_[:, 0], way_[:, 1])[0], .044, 8)
    g = way_ * [1 + .075 / DOOR, 1 + .085 / HIGH]
    tube(q, "rims", B, shape(g[:, 0], g[:, 1], .012)[0], .022, 6)
    l = arc(shape(g[:, 0], g[:, 1])[0])
    for v in np.arange(.06, l[-1] - .05, .105):
        P, N = shape(*[np.interp([v], l, (way_ * [1 + .040 / DOOR, 1 + .045 / HIGH])[:, k]) for k in (0, 1)], .034)
        pearl("pearls", B, P[0], N[0], .021, 7)
    for y, half in ((2.62, .060), (4.28, .050)):           # two closed belts with ornament
        R = float(np.interp(y, NET_[:, 1], NET_[:, 0]))
        b = Band(lambda s_, d, y=y, R=R: shape(np.asarray(s_) / R, y + np.asarray(d), .030), TAU * R)
        a = np.linspace(0, TAU, 65)
        P, N = shape(np.stack([a, a]), np.stack([0 * a + y - half - .03, 0 * a + y + half + .03]), .026)
        q.add("ground", "deep", P, N, np.stack([np.stack([a, a]) * R, np.stack([0 * a, 0 * a + 2 * half])], -1), faces(2, 65))
        P, N = shape(np.stack([a, a]), np.stack([0 * a + y - half - .03, 0 * a + y + half + .03]), -.026)
        q.add("ground", "deep", P, -N, np.stack([np.stack([a, a]) * R, np.stack([0 * a, 0 * a + 2 * half])], -1), faces(2, 65))
        if y < 3:
            b.spirals(0, half * 2, .0125, B, 1.6, seg=9)
        else:
            m_ = b.zigzag(0, half * 1.5, .16, .012, B)
            b.pearls(-half * .35, m_, .016, B, 0)
            b.pearls(half * .35, m_, .016, B, .5)
        for d in (-half - .022, half + .022):
            b.run(d, .018, B, .12, name="rims", m=6)
    a = np.linspace(DOOR + .02, TAU - DOOR - .02, 60)
    tube(q, "rims", B, shape(a, 0 * a + .045)[0], .045, 8)
    a = np.linspace(0, TAU, 65)
    tube(q, "rims", B, shape(a, 0 * a + 5.05)[0], .042, 8, closed=True)
    for i in range(16):
        ball(q, "tips", B, shape(TAU * i / 16, 5.13)[0], .058, 10, 6)
    # what is left of the core stands behind: the dark ground of the works
    rng = np.random.default_rng(8)
    m = 41
    f = np.linspace(math.pi - 1.28, math.pi + 1.28, m)
    t = np.linspace(-1, 1, m)
    high = 2.28 - .75 * np.abs(t) ** 2.4 + .16 * np.interp(t, np.linspace(-1, 1, 12), rng.uniform(-1, 1, 12)) + .05 * rng.uniform(-1, 1, m)
    k = np.linspace(0, 1, 12)[:, None]
    X = {}
    for out, look, e in ((-.17, "calm", -1), (-.07, "earth", 1)):
        P, N = shape(np.repeat(f[None], 12, 0), k * high[None], out)
        q.add("rest", look, P, N * e, np.stack([np.repeat(f[None] * 1.4, 12, 0), k * high[None]], -1), faces(12, m))
        X[e] = P
    for A, D in ((X[-1][-1], X[1][-1]), (X[-1][:, 0], X[1][:, 0]), (X[-1][:, -1], X[1][:, -1])):
        P = np.stack([A, (A + D) / 2 + UP * .02 * rng.uniform(0, 1, len(A))[:, None], D])
        N = normals(P)
        N = N * np.where(np.einsum("ijk,ijk->ij", N, P - at(NET, 0, -1.2, .9)) < 0, -1.0, 1.0)[..., None]
        q.add("rest", "clayin", P, N, np.stack([np.stack([arc(A)] * 3), np.repeat(np.array([[0], [.05], [.1]]), len(A), 1)], -1), faces(3, len(A)))


# --- how the works are held ----------------------------------------------------------------------------------------------
def tray(p, r, tail, look, press=None):
    """A small dark dish; the thread that holds it rolls itself once and a half round its edge."""
    turned(q, "holder", "deep", [(.02, -.026), (r, -.012), (r + .002, .002)], p, 28)
    top(q, "felt", "felt", r + .002, .002, p, n=28)
    d = tail - p
    a1 = math.atan2(d[0], -d[2]) - .9
    t = np.linspace(0, 1, 42)
    a = a1 - TAU * 1.35 * (1 - t)
    k = r + .010 + .016 * np.clip((t * 1.35 - .35) / 1.0, 0, 1)
    L = np.stack([p[0] + k * np.sin(a), p[1] + .004 - .018 * np.clip((t * 1.35 - .35) / 1.0, 0, 1), p[2] - k * np.cos(a)], -1)
    e = L[-1] + (L[-1] - L[-2]) * 2.4
    m = e * .45 + tail * .55 - UP * .05
    L = np.concatenate([L, way([L[-1], e, m, tail], 6)[1:]])
    r = (.0125 + .006 * np.clip(np.linspace(-1, 1, len(L)), 0, 1)) * np.minimum(1, .15 + np.arange(len(L)) / 9)
    if look == "pad":                                     # rolled and laid by hand: thinner, uneven, its join pressed on with the thumb
        g, i = np.random.default_rng(int(abs(p[0]) * 1e4) % 9973), np.arange(len(L))
        a, b, c = g.uniform(0, TAU, 3)
        r = r * .80 * (1 + .13 * np.sin(i * .9 + a) + .09 * np.sin(i * 2.1 + b))
        L = L + (UP * .0022)[None] * np.sin(i * .7 + c)[:, None] * (i < 42)[:, None]
        pearl("pearls", look, L[40] + UP * .004, UP, .022, 14)
    tube(q, "holder", look, L, r, 8)
    if press is not None:                                 # where the thread meets the clay or the metal, a ball of wax pressed flat
        pearl("pearls", look, press[0], press[1], .034, 12)


def pillar():
    """Under the small horse: a core of clay, wound with threads from its foot almost to its top."""
    c, _, _ = frame(SMALL)
    P_ = curve([(.255, 0), (.235, .05), (.185, .30), (.172, .55), (.195, .85), (.232, 1.00), (.238, 1.045)], 4)
    s, a = arc(P_), np.linspace(0, TAU, 29)
    e = unit(np.gradient(P_, axis=0))
    G = np.stack([c[0] + P_[:, :1] * np.sin(a), np.repeat(P_[:, 1:], 29, 1), c[2] - P_[:, :1] * np.cos(a)], -1)
    N = np.stack([e[:, 1:] * np.sin(a), np.repeat(-e[:, :1], 29, 1), -e[:, 1:] * np.cos(a)], -1)
    T = np.stack([np.repeat(s[:, None], 29, 1), np.repeat(a[None] * .2, len(s), 0)], -1)
    i, j = int(np.argmin(np.abs(P_[:, 1] - .08))), int(np.argmin(np.abs(P_[:, 1] - .86)))
    for look, u, v in (("earth", 0, i + 1), ("wound", i, j + 1), ("earth", j, len(s))):
        q.add("horse", look, G[u:v], N[u:v], T[u:v], faces(v - u, 29))
    for k, w in ((i, .013), (j, .013), (j + 2, .010)):
        a_ = np.linspace(0, TAU, 41)
        lay("laid", "wax", np.stack([c[0] + P_[k, 0] * np.sin(a_), 0 * a_ + P_[k, 1], c[2] - P_[k, 0] * np.cos(a_)], -1), np.stack([np.sin(a_), 0 * a_, -np.cos(a_)], -1), w, 5, True)
    top(q, "horse", "earth", .239, 1.045, c, n=28)
    turned(q, "holder", "deep", [(.205, 1.044), (.205, 1.058), (.200, 1.0585)], c, 32)
    top(q, "felt", "felt", .201, 1.0585, c, n=28)


SLAB = .46


def slab(u, y=0.0, out=0.0):
    """The front of the half mould behind the two votive figures: hollowed a little, its sides nearer to the visitor."""
    return at(VOTIVE, u, -.66 + .13 * (np.asarray(u, float) / SLAB) ** 2 + out, y)


def valve():
    """One half of an opened mould stands behind the two small figures and the enlargement: a dark hollow with a broken edge."""
    c, front, side = frame(VOTIVE)
    rng = np.random.default_rng(14)
    m, k = 29, np.linspace(0, 1, 10)[:, None]
    t = np.linspace(-1, 1, m)
    high = 2.16 - .62 * np.abs(t) ** 2.6 + .11 * np.interp(t, np.linspace(-1, 1, 9), rng.uniform(-1, 1, 9)) + .03 * rng.uniform(-1, 1, m)
    u = t[None] * SLAB * (1 - .06 * k ** 2)
    g = 2 * .13 * u / SLAB ** 2
    N = unit(front - side * g[..., None])
    X = {}
    for e, look, out in ((1, "calm", 0.0), (-1, "earth", -.085)):
        P = slab(u, k * high[None], out - (.05 * (1 - k) ** 3 if e < 0 else 0 * k))
        q.add("rest", look, P, N * e, np.stack([u, k * high[None]], -1), faces(10, m))
        X[e] = P
    for A, D, o in ((X[1][-1], X[-1][-1], UP), (X[1][:, 0], X[-1][:, 0], -side), (X[1][:, -1], X[-1][:, -1], side)):
        P = np.stack([A, (A + D) / 2 + o * .02 * rng.uniform(.2, 1, len(A))[:, None], D])
        M = normals(P)
        M = M * np.where((M @ o) < 0, -1.0, 1.0)[..., None]
        q.add("rest", "clayin", P, M, np.stack([np.stack([arc(A)] * 3), np.repeat(np.array([[0], [.045], [.09]]), len(A), 1)], -1), faces(3, len(A)))


def pin(n, k, u, w, y):
    """A thin pin of bronze behind a flat figure that does not stand by itself."""
    s = size(n) * k
    r = .0011 * max(1, k * .6)
    b = w - s[2] / 2 - r
    tube(q, "holder", "ring", at(VOTIVE, np.array([u, u, u]), np.array([b, b, b]), np.array([y - .004, y + s[1] * .3, y + s[1] * .62])), r, 5)


def size(n):
    w = WORKS["thread"][n]
    return np.array([w["width"], w["height"], w["depth"]])


def on_rim(u):
    """The place on the lower edge of the mould's window below u."""
    a, lo, hi = WINDOW
    f = math.asin(u / 1.25)
    y = (lo + hi) / 2 - (hi - lo) / 2 * (1 - (f / a) ** 2) ** (1 / 2.3)
    return body(-f, np.array(y), .0)[0]


def on_horse(u, w, y):
    e = np.sign(w)
    if u < -.7:                                           # on the fore leg
        side, front = frame(CORE)[2], frame(CORE)[1]
        n = unit(front * e - side * .35)
        return at(CORE, -.66, e * .345, y + .07) + n * .178, n
    p, n = DRUM[0].on(np.array([1.2 - u * .8]), np.array([(math.pi if e < 0 else 0) - e * (.30 + .15 * (abs(w) > 1))]), .0)
    return p[0], n[0]


def on_rest(u, y):
    r = 1.6 - .175
    x = u * 1.3
    p = at(NET, x, -math.sqrt(r ** 2 - x ** 2), y - .16)
    return p, unit(at(NET, 0, 0, y - .16) - p)


HOLES, RIM = ((.0905, .0878, -.0177), (-.0906, .0902, -.0143)), (0, .162, -.064)      # in the frame of the vessel's file


def hang(b, u, w, y):
    """The vessel hangs from a thread of bronze that bends over from the rest behind it. Two thin threads go down to the holes in its neck.
    Alone they would let the heavy belly sink; a third holds the top of the mouth's rim back to the rest, and so the two lean 30 degrees to the front."""
    foot, hook = on_rest(u, 2.10)[0], at(b, u, w + .256, y + .56)
    L = way([foot, (foot + hook) / 2 + UP * .12, hook + UP * .03, hook + (hook - foot) * .07 - UP * .015, hook - (hook - foot) * .02 - UP * .035], 7)
    tube(q, "holder", "ring", L, .0125 + .003 * np.linspace(1, -1, len(L)), 8)
    pearl("pearls", "ring", L[-1], UP, .018, 14)
    for x, h, z in HOLES:
        tube(q, "holder", "ring", np.array([hook - UP * .005, at(b, u + x, w + z, y + h)]), .0022, 5)
    rim, tie = at(b, u + RIM[0], w + RIM[2], y + RIM[1]), on_rest(u, y + .45)[0]
    tube(q, "holder", "ring", np.array([rim, tie]), .0018, 5)
    pearl("pearls", "ring", tie, unit(rim - tie), .016, 10)


def held():
    """Trays of all works; gives the enlargements: number, scale, place."""
    larges = []
    ends = {MOULD: lambda u, w, y: on_rim(u), CORE: lambda u, w, y: on_horse(u, w, y), NET: lambda u, w, y: on_rest(u, y), VOTIVE: lambda u, w, y: (slab(u * 1.5, y - .16), unit(frame(VOTIVE)[1]))}
    look = {MOULD: "cast", CORE: "pad", NET: "ring", VOTIVE: "ring"}
    pillar()
    valve()
    for n, (b, u, w, y) in SPOTS.items():
        s = size(n)
        if n in HANGS:
            hang(b, u, w, y)
            continue
        if b == SMALL:
            continue
        if b == VOTIVE:
            pin(n, 1, u, w, y)
        end = lambda *k: ends[b](*k) if b != MOULD else (ends[b](*k), None)
        hold = lambda p, r, e: tray(p, r, e[0] if e[1] is None else e[0] - e[1] * .03, look[b], e if e[1] is not None else None)
        hold(at(b, u, w, y), max(.055, .5 * math.hypot(s[0], s[2]) + .025) * (1.33 if b == MOULD else 1), end(u, w, y))
        if n in BIG:
            k, u, w, y = BIG[n]
            p = at(b, u, w, y)
            hold(p, .5 * k * math.hypot(s[0], s[2]) + .03, end(u + (.24 if b == MOULD else 0), w, y))   # in the mould its arm passes beside the true piece
            larges.append((n, k, p))
            if b == VOTIVE:
                pin(n, k, u, w, y)
    return larges
