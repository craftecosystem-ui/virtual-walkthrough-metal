import math

import numpy as np

from parts import TAU, curve, faces, top, torus, tube, turned, unit
from solid import ball

UP = np.array([0, 1.0, 0])
SHELF = 1.10
GREAT = dict(high=1.70, R=2.70, planes=(36, 96), flat=.30, thick=.095, hoop=(24, 9, 246), pole=61)
SPHERES = {
    "heaven": dict(at=240, turn=34, far=6.6, R=1.62, high=1.76, make="degree", works={4: -48, 5: 0, 6: 48}, planes=(24, -24), lean=((36, 0), (64, 12)), pole=58),
    "sound": dict(at=292.5, turn=-10, far=6.6, R=1.62, high=1.76, make="lathe", works={3: -48, 7: 0, 8: 48}, planes=(24, -24), lean=((50, 180), (24, 60)), pole=60),
    "hand": dict(at=22.5, turn=0, far=6.6, R=1.62, high=1.76, make="pierced", works={2: -57, 9: -19, 10: 19, 11: 57}, planes=(38, -38), lean=((42, 0), (-58, 24)), pole=60),
}
DISC = {1: .62, 2: .27, 3: .33, 4: .30, 5: .38, 6: .33, 7: .43, 8: .22, 9: .26, 10: .30, 11: .27}
RAISE = {8: .10}


class Sphere:
    def __init__(self, C, name, **k):
        self.__dict__.update(k)
        self.name = name
        a = math.radians(self.at)
        self.c = np.array(C, float) + np.array([math.sin(a), 0, -math.cos(a)]) * self.far + UP * self.high
        a += math.radians(self.turn)
        self.out = np.array([math.sin(a), 0, -math.cos(a)])
        self.along = np.array([math.cos(a), 0, math.sin(a)])
        self.shelf = math.sqrt(self.R ** 2 - (self.high - SHELF) ** 2) + .21

    def way(self, d):
        t = math.radians(d)
        return self.out * math.cos(t) + self.along * math.sin(t)

    def places(self):
        p = {}
        for n, d in self.works.items():
            v = self.out * -math.cos(math.radians(d)) + self.along * math.sin(math.radians(d))
            p[n] = self.c * [1, 0, 1] + v * self.shelf
        return p

    def faces(self):
        front = self.c * [1, 0, 1] - self.out * self.far
        return {n: unit((front - p) * [1, 0, 1]) for n, p in self.places().items()}


def moulding(w, t):
    half = [(-.5, 0), (-.5, .38), (-.44, .50), (-.36, .36), (-.27, .36), (-.20, .50), (-.11, .66), (0, .72)]
    side = half + [(-x, y) for x, y in half[-2::-1]]
    return np.array([(x * w, y * t) for x, y in side] + [(-x * w, -y * t) for x, y in side[1:]])


def moulded(q, name, c, n, R, w, t, m=64, arc=(0, TAU), start=None, across=False):
    q.only = "far"
    ring(q, name, c, n, R, *((t, w) if across else (w, t)), ("worn",) * 4, 36, bevel=.001)
    q.only = None
    name = "turned-" + name
    n = unit(np.asarray(n, float))
    u = unit(np.array([1.0, 0, 0]) if abs(n[1]) > .9999 else np.cross(n, UP)) if start is None else np.asarray(start, float)
    v = np.cross(n, u)
    g = np.linspace(arc[0], arc[1], m + 1)
    d = np.cos(g)[:, None] * u + np.sin(g)[:, None] * v
    P = moulding(w, t)
    e = np.diff(P, axis=0)
    f = unit(np.stack([-e[:, 1], e[:, 0]], 1))
    k = len(e)
    l = np.r_[0, np.cumsum(np.linalg.norm(e, axis=1))]
    put = lambda a: (d * a[0] + n * a[1]) if not across else (d * a[1] + n * a[0])
    for i in range(k):
        a, b = f[i - 1], f[(i + 1) % k]
        N = [unit(f[i] + a) if a @ f[i] > .60 else f[i], unit(f[i] + b) if b @ f[i] > .60 else f[i]]
        q.add(name, "bright" if i in (1, 12, 15, 26) else "worn", np.stack([c + d * R + put(P[i]), c + d * R + put(P[i + 1])]), np.stack([put(N[0]), put(N[1])]), np.stack([np.stack([g * R, 0 * g + l[i]], -1), np.stack([g * R, 0 * g + l[i + 1]], -1)]), faces(2, m + 1))


def ring(q, name, c, n, R, a, b, skins, m=80, arc=(0, TAU), start=None, bevel=.009, tile=.96, high=.16):
    n = unit(np.asarray(n, float))
    flatly = abs(n[1]) > .9999
    u = unit((np.array([1.0, 0, 0]) if flatly else np.cross(n, UP)) if start is None else np.asarray(start, float) - n * (np.asarray(start, float) @ n))
    v = np.cross(n, u)
    g = np.linspace(arc[0], arc[1], m + 1)
    d = np.cos(g)[:, None] * u + np.sin(g)[:, None] * v
    e = bevel
    P = [(a / 2, -b / 2 + e), (a / 2, b / 2 - e), (a / 2 - e, b / 2), (-a / 2 + e, b / 2), (-a / 2, b / 2 - e), (-a / 2, -b / 2 + e), (-a / 2 + e, -b / 2), (a / 2 - e, -b / 2)]
    F = [(1, 0), (0, 1), (-1, 0), (0, -1)]
    pt = lambda k: c + d * (R + P[k % 8][0]) + n * P[k % 8][1]
    nn = lambda f: d * F[f % 4][0] + n * F[f % 4][1]
    signs = skins.count("degrees") > 0
    if signs:
        g = np.unique(np.round(np.r_[g, [x for x in np.arange(-4, 9) * math.pi / 2 if arc[0] < x < arc[1]]], 9))
        d = np.cos(g)[:, None] * u + np.sin(g)[:, None] * v
    s = g / (math.pi / 6) * tile
    for f in range(4):
        i = 2 * f
        wide = float(np.hypot(*np.subtract(P[(i + 1) % 8], P[i])))
        skin = skins[f]
        plain = skin in ("bright", "worn", "cast")
        l, k = (g * R, wide) if plain else (s, high)
        turn = f in (1, 2) and not plain
        A, B, N = pt(i), pt(i + 1), nn(f)
        if turn:
            A, B, l = B, A, -l
        if skin == "degrees":
            mid = (g[1:] + g[:-1]) / 2
            w = np.floor((-mid if turn else mid) / (math.pi / 2))
            for j in np.unique(w):
                c0 = np.nonzero(w == j)[0]
                z = np.arange(c0[0], c0[-1] + 2)
                row = (j % 4) * high
                h = (l / tile * 1.28)[z] - j * 3 * 1.28
                q.add(name, skin, np.stack([A[z], B[z]]), np.stack([N[z]] * 2), np.stack([np.stack([h, 0 * h + row], -1), np.stack([h, 0 * h + row + high], -1)]), faces(2, len(z)))
        else:
            q.add(name, skin, np.stack([A, B]), np.stack([N] * 2), np.stack([np.stack([l, 0 * l], -1), np.stack([l, 0 * l + k], -1)]), faces(2, len(g)))
        q.add(name, "bright", np.stack([pt(i + 1), pt(i + 2)]), np.stack([nn(f), nn(f + 1)]), np.stack([np.stack([g * R, 0 * g], -1), np.stack([g * R, 0 * g + e * 1.4], -1)]), faces(2, len(g)))
    if arc[1] - arc[0] < TAU - 1e-6:
        for j, w in ((0, -1), (-1, 1)):
            E = np.array([[pt(7)[j], pt(0)[j]], [pt(6)[j], pt(1)[j]], [pt(5)[j], pt(2)[j]], [pt(4)[j], pt(3)[j]]])
            t = np.cross(n, d[j]) * w
            q.add(name, "bright", E, np.broadcast_to(t, E.shape), np.stack([(E - c) @ n, (E - c) @ d[j]], -1), faces(4, 2), out=t)


def above(c, n, R, y=-.05):
    n = unit(np.asarray(n, float))
    u = unit(np.cross(n, UP))
    v = np.cross(n, u)
    s = (y - c[1]) / (R * v[1])
    if abs(s) >= 1:
        return u, (0, TAU)
    a = math.asin(abs(s))
    return u, ((-a, math.pi + a) if v[1] > 0 else (math.pi - a, TAU + a))


def rivet(q, p, n, r=.017, skin="bright"):
    n = unit(np.asarray(n, float))
    u = unit(np.cross(n, UP + [.01, 0, .02]))
    v = np.cross(n, u)
    g = np.linspace(0, TAU, 9)
    f = [(1, 0), (.80, .62), (0, .95)]
    P = np.stack([p + (np.cos(g)[:, None] * u + np.sin(g)[:, None] * v) * r * a + n * r * b for a, b in f])
    N = np.stack([unit((np.cos(g)[:, None] * u + np.sin(g)[:, None] * v) * a + n * (b + .05)) for a, b in f])
    q.add("rivets", skin, P, N, np.stack([(P - p) @ u, (P - p) @ v], -1), faces(3, 9))


def shoe(q, p, k=1.0):
    b = p * [1, 0, 1]
    g = lambda pts: [(r * k, y * k) for r, y in pts]
    turned(q, "shoes", "cast", curve(g([(.250, 0), (.250, .035), (.205, .060), (.175, .110)]), 3), b, 20)
    turned(q, "shoes", "bright", g([(.183, .108), (.190, .122), (.183, .138), (.150, .142)]), b, 20)
    top(q, "shoes", "cast", .150 * k, .142 * k, b, n=20)
    for i in range(6):
        a = TAU * (i + .5) / 6
        rivet(q, b + np.array([.222 * math.sin(a), .050, .222 * math.cos(a)]) * k, UP, .018)


def legs(q, s):
    b = s.c * [1, 0, 1]
    turned(q, "foot", "cast", curve([(1.02, 0), (1.02, .035), (.99, .060), (.93, .075), (.86, .078)], 3), b, 40)
    turned(q, "foot", "bright", [(.865, .078), (.857, .096), (.840, .102), (.823, .096), (.815, .078)], b, 40)
    turned(q, "foot", "cast", [(.815, .078), (.78, .06), (.77, 0)], b, 40)
    r = s.shelf
    for i in range(4):
        w = s.way(45 + 90 * i)
        L = np.array([b + w * x + UP * y for x, y in curve([(.90, .07), (1.10, .22), (1.12, .42), (.94, .62), (.98, .84), (r - .06, .98), (r, SHELF - .035)], 6)])
        t = np.linspace(0, 1, len(L))
        tube(q, "legs", "cast", L, np.interp(t, [0, .25, .55, .8, 1], [.075, .060, .036, .040, .060]), 6, up=np.cross(w, UP), flat=.72)
        turned(q, "legs", "bright", [(.050, -.024), (.066, 0), (.050, .024)], L[int(.52 * len(L))], 12)
        turned(q, "legs", "bright", curve([(.105, 0), (.110, .018), (.070, .045), (.050, .075)], 2), b + w * .90 + UP * .07, 14)
    turned(q, "foot", "cast", curve([(.16, 0), (.165, .02), (.07, .05), (.06, .085)], 2), b, 20)
    turned(q, "foot", "bright", curve([(.06, .085), (.12, .105), (.17, s.c[1] - s.R - .012)], 2) if s.c[1] - s.R > .12 else [(.06, .085), (.12, .12)], b, 20)


def shelf(q, s):
    ring(q, "shelf", s.c * [1, 0, 1] + UP * (SHELF - .022), UP, s.shelf, .36, .044, ("bright", "horizon", "worn", "cast"), 72, bevel=.010, tile=.96, high=.34)


def knob(q, pole, k=1.0):
    turned(q, "pole", "bright", [(r * k, y * k) for r, y in curve([(.14, -.10), (.155, -.05), (.11, .045), (.055, .075), (.050, .10), (.095, .15), (.100, .20), (.055, .26), (.022, .29), (.030, .325), (.012, .37), (0, .385)], 3)], pole, 16)


def globe(q, s):
    make, flat, plain = s.make, .190, s.make == "lathe"
    for i, d in enumerate(s.planes):
        w = s.way(d)
        n = np.cross(UP, w)
        if plain:
            moulded(q, "meridian", s.c, n, s.R, flat, .066, 44)
        else:
            ring(q, "meridian", s.c, n, s.R, flat, .056 + i * .004, ("worn", make, "worn", make), 64)
        for e in (-1, 1):
            p = s.c * [1, 0, 1] + w * e * (s.shelf - .155) + UP * SHELF
            for v in (-1, 1):
                rivet(q, p + n * v * .058, UP)
    for i, (t, d) in enumerate(s.lean):
        w = -s.way(d)
        a = math.radians(t)
        n = unit(UP * math.cos(a) - w * math.sin(a))
        r = s.R - flat / 2 - .034 - i * .056
        broad = .180 if i == 0 else .140
        if plain:
            moulded(q, "leaning", s.c, n, r, broad, .040, 44, across=True)
        else:
            ring(q, "leaning", s.c, n, r, .036, broad, (make, "worn", make, "worn"), 64)
        for pl in s.planes:
            x = unit(np.cross(n, np.cross(UP, s.way(pl))))
            for e in (-1, 1):
                p = s.c + x * e * (r - .020)
                for h in (-.045, .045):
                    rivet(q, p + n * h, -x * e, .014)
    a = math.radians(s.pole)
    c, r = s.c + UP * s.R * math.sin(a), (s.R - flat / 2 + .02) * math.cos(a)
    if plain:
        moulded(q, "polar", c, UP, r, .130, .036, 40, across=True)
    else:
        ring(q, "polar", c, UP, r, .032, .130, ("ticks" if make == "degree" else make, "worn", "ticks" if make == "degree" else make, "worn"), 56, tile=.48)
    knob(q, s.c + UP * s.R)


def great(q, C):
    k = GREAT
    c, R, flat, thick = np.array(C, float) + UP * k["high"], k["R"], k["flat"], k["thick"]
    foot = math.sqrt(R ** 2 - k["high"] ** 2)
    way = lambda b: np.array([math.sin(math.radians(b)), 0, -math.cos(math.radians(b))])
    look = dict(bevel=.014, tile=1.28, high=.30)
    for i, b in enumerate(k["planes"]):
        n = np.cross(UP, way(b))
        u, arc = above(c, n, R, .03)
        ring(q, "great", c, n, R, flat, thick + i * .006, ("worn", "degrees", "worn", "degrees"), 84, arc=arc, start=u, **look)
        for e in (-1, 1):
            shoe(q, c + way(b) * foot * e, 1.2)
    b, t = (math.radians(v) for v in k["hoop"][:2])
    n = unit(UP * math.cos(t) + way(k["hoop"][2]) * math.sin(t))
    r = R - flat / 2 - .030
    ring(q, "great", c + n * r * math.sin(b), n, r * math.cos(b), .050, .28, ("degrees", "worn", "degrees", "worn"), 96, **look)
    for pl in k["planes"]:
        for e in (-1, 1):
            w = way(pl) * e
            h = math.hypot(n @ w, n @ UP)
            f = math.asin(math.sin(b) / h) - math.atan2(n @ w, n @ UP)
            x = w * math.cos(f) + UP * math.sin(f)
            m = np.cross(UP, w)
            for i in (-.085, .085):
                rivet(q, c + x * (r - .025) + unit(np.cross(m, x)) * i, -x, .024)
    a = math.radians(k["pole"])
    ring(q, "great", c + UP * R * math.sin(a), UP, (R - flat / 2 + .02) * math.cos(a), .045, .22, ("ticks", "worn", "ticks", "worn"), 60, bevel=.012, tile=.48)
    knob(q, c + UP * (R + .06), 1.5)
    for j in range(4):
        g = np.linspace(j, j + 1, 25) * math.pi / 2
        d = np.stack([np.sin(g), 0 * g, -np.cos(g)], -1)
        P = np.stack([np.array(C) + UP * .0100 + d * v for v in (foot - .15, foot + .15)])
        T = np.stack([np.stack([(g / (math.pi / 6) - 3 * j) * 1.28, 0 * g + v + .30 * j], -1) for v in (0, .30)])
        q.add("horizon", "degrees", P, np.broadcast_to(UP, P.shape), T, faces(2, 25), out=UP)


def portal(q, C, bearing, r=8.8, R=1.62, high=1.30):
    """A broad dark ring to step through behind the first door: the frame of the first sight."""
    b = math.radians(bearing)
    w = np.array([math.sin(b), 0, -math.cos(b)])
    c = np.array(C, float) + w * r + UP * high
    u, arc = above(c, w, R, .03)
    ring(q, "portal", c, w, R, .13, .60, ("cast", "cast", "cast", "cast"), 44, arc=arc, start=u, bevel=.012)
    side, x = np.cross(UP, w), math.sqrt(R ** 2 - high ** 2)
    return [c * [1, 0, 1] + side * e * x for e in (-1, 1)]


def disc(q, s, n, p, d, side, y, behind, foot=SHELF):
    R = DISC[n]
    o = p - d * behind + UP * (y + R * .86 + RAISE.get(n, 0))
    g = np.linspace(0, TAU, 33)
    e = np.cos(g)[:, None] * side + np.sin(g)[:, None] * UP
    for skin, z, f in (("patina", .012, 1), ("starnet", -.012, -1)):
        P = np.stack([np.repeat((o + d * z)[None], 33, 0), o + d * z + e * R])
        T = .6 * np.stack([np.full((33, 2), .5), .5 + .5 * np.stack([np.cos(g), np.sin(g)], -1)])
        q.add("disc", skin, P, np.broadcast_to(d * f, P.shape), T, faces(2, 33), out=d * f)
    rim = [(R - .004, -.014), (R + .004, -.024), (R + .026, -.012), (R + .026, .012), (R + .004, .024), (R - .004, .012)]
    e2 = np.cos(g)[:, None] * side + np.sin(g)[:, None] * UP
    P = np.stack([o + e2 * r + d * z for r, z in rim])
    N = np.stack([e2 * (r - R - .010) + d * z for r, z in rim])
    q.add("disc", "bright", P, N / np.linalg.norm(N, axis=2, keepdims=True), np.stack([np.stack([g * R, 0 * g + i * .012], -1) for i in range(len(rim))]), faces(len(rim), 33))
    t = o + UP * (R + .026)
    for v in (-1, 1):
        L = np.array([t + side * v * x + UP * h for x, h in curve([(R * .42, -R * .10), (R * .30, .012), (R * .12, .020), (R * .05, .065), (0, .085)], 2)])
        tube(q, "disc", "bright", L, np.interp(np.linspace(0, 1, len(L)), [0, 1], [.008, .012]), 5, up=d)
    turned(q, "disc", "bright", [(0, .070), (.016, .080), (.018, .098), (.008, .118), (0, .130)], t, 10)
    for v in (-1, 1):
        b = p - d * behind + side * v * R * .62 + UP * foot
        L = np.array([b, b + UP * .05, o + side * v * R * .66 - UP * R * .76])
        tube(q, "disc", "bright", L, .013, 5, up=d)
        turned(q, "disc", "bright", [(.034, 0), (.034, .008), (.016, .018)], b, 12)
    for v in (-1, 1):
        k = curve([(.98, .10), (1.16, .30), (1.18, .58), (1.02, .82), (1.10, 1.06), (1.30, 1.16)], 3)
        L = np.array([o + side * v * R * x + UP * R * h for x, h in k])
        tube(q, "pointers", "bright", L, np.interp(np.linspace(0, 1, len(L)), [0, .35, 1], [.010, .019, .002]) * (R / .3), 4, up=d, flat=.55)


def drum(q, p, r, y, body="cast"):
    turned(q, "drums", "bright", curve([(r + .012, 0), (r + .014, .010), (r, .022)], 2), p + UP * SHELF, 18)
    turned(q, "drums", body, [(r, .022), (r - .008, y - SHELF - .022)], p + UP * SHELF, 18)
    turned(q, "drums", "bright", [(r - .008, y - SHELF - .022), (r + .006, y - SHELF - .014), (r + .006, y - SHELF - .003), (r, y - SHELF)], p + UP * SHELF, 18)
    top(q, "drums", "green", r, y, p * [1, 0, 1], n=18)
