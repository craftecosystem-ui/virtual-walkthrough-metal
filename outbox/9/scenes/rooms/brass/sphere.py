import math

import numpy as np

from parts import TAU, curve, faces, top, torus, tube, turned, unit
from solid import ball

UP = np.array([0, 1.0, 0])
SHELF = 1.10
SPHERES = {
    "heaven": dict(at=202.5, far=6.55, R=1.62, high=1.76, make="degree", side=-1, works={4: -48, 5: 0, 6: 48}, planes=(24, -24), lean=((36, 0), (64, 12)), pole=58),
    "sound": dict(at=292.5, far=6.45, R=2.25, high=1.56, make="lathe", side=1, works={3: -27, 7: 0, 8: 27}, planes=(45, -45), lean=(), hoop=(40, 19), pole=66),
    "hand": dict(at=22.5, far=6.55, R=1.62, high=1.76, make="pierced", side=-1, works={2: -57, 9: -19, 10: 19, 11: 57}, planes=(38, -38), lean=((42, 0), (-58, 24)), pole=60),
}
DISC = {2: .24, 3: .34, 4: .30, 5: .38, 6: .33, 7: .43, 8: .25, 9: .26, 10: .26, 11: .26}


class Sphere:
    def __init__(self, C, name, **k):
        self.__dict__.update(k)
        self.name = name
        a = math.radians(self.at)
        self.out = np.array([math.sin(a), 0, -math.cos(a)])
        self.along = np.array([math.cos(a), 0, math.sin(a)])
        self.c = np.array(C, float) + self.out * self.far + UP * self.high
        self.shelf = math.sqrt(self.R ** 2 - (self.high - SHELF) ** 2) + (.21 if self.side < 0 else -.06)

    def way(self, d):
        t = math.radians(d)
        return self.out * math.cos(t) + self.along * math.sin(t)

    def places(self):
        p = {}
        for n, d in self.works.items():
            v = self.out * math.cos(math.radians(d)) * self.side + self.along * math.sin(math.radians(d))
            p[n] = self.c * [1, 0, 1] + v * self.shelf
        return p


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
    s = g / (math.pi / 6) * tile
    for f in range(4):
        i = 2 * f
        wide = float(np.hypot(*np.subtract(P[(i + 1) % 8], P[i])))
        skin = skins[f]
        plain = skin in ("bright", "cast")
        l, k = (g * R, wide) if plain else (s, high)
        q.add(name, skin, np.stack([pt(i), pt(i + 1)]), np.stack([nn(f)] * 2), np.stack([np.stack([l, 0 * l], -1), np.stack([l, 0 * l + k], -1)]), faces(2, m + 1))
        q.add(name, "bright", np.stack([pt(i + 1), pt(i + 2)]), np.stack([nn(f), nn(f + 1)]), np.stack([np.stack([g * R, 0 * g], -1), np.stack([g * R, 0 * g + e * 1.4], -1)]), faces(2, m + 1))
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
    f = [(1, 0), (.92, .45), (.55, .80), (0, .95)]
    P = np.stack([p + (np.cos(g)[:, None] * u + np.sin(g)[:, None] * v) * r * a + n * r * b for a, b in f])
    N = np.stack([unit((np.cos(g)[:, None] * u + np.sin(g)[:, None] * v) * a + n * (b + .05)) for a, b in f])
    q.add("rivets", skin, P, N, np.stack([(P - p) @ u, (P - p) @ v], -1), faces(4, 9))


def shoe(q, p):
    turned(q, "shoes", "cast", curve([(.250, 0), (.250, .035), (.205, .060), (.175, .110)], 3), p * [1, 0, 1], 16)
    turned(q, "shoes", "bright", [(.183, .108), (.190, .122), (.183, .138), (.150, .142)], p * [1, 0, 1], 16)
    top(q, "shoes", "cast", .150, .142, p * [1, 0, 1], n=20)
    for i in range(5):
        g = TAU * (i + .5) / 5
        rivet(q, p * [1, 0, 1] + [.222 * math.sin(g), .050, .222 * math.cos(g)], UP, .016)


def legs(q, s):
    b = s.c * [1, 0, 1]
    turned(q, "foot", "cast", curve([(1.02, 0), (1.02, .035), (.99, .060), (.93, .075), (.86, .078)], 3), b, 56)
    turned(q, "foot", "bright", [(.865, .078), (.857, .096), (.840, .102), (.823, .096), (.815, .078)], b, 56)
    turned(q, "foot", "cast", [(.815, .078), (.78, .06), (.77, 0)], b, 56)
    r = s.shelf
    for i in range(4):
        w = s.way(45 + 90 * i)
        L = np.array([b + w * x + UP * y for x, y in curve([(.90, .07), (1.10, .22), (1.12, .42), (.94, .62), (.98, .84), (r - .06, .98), (r, SHELF - .035)], 4)])
        t = np.linspace(0, 1, len(L))
        tube(q, "legs", "cast", L, np.interp(t, [0, .25, .55, .8, 1], [.075, .060, .036, .040, .060]), 8, up=np.cross(w, UP), flat=.72)
        turned(q, "legs", "bright", [(.050, -.024), (.066, 0), (.050, .024)], L[int(.52 * len(L))], 12)
        turned(q, "legs", "bright", curve([(.105, 0), (.110, .018), (.070, .045), (.050, .075)], 2), b + w * .90 + UP * .07, 14)
    turned(q, "foot", "cast", curve([(.16, 0), (.165, .02), (.07, .05), (.06, .085)], 2), b, 20)
    turned(q, "foot", "bright", curve([(.06, .085), (.12, .105), (.17, s.c[1] - s.R - .012)], 2) if s.c[1] - s.R > .12 else [(.06, .085), (.12, .12)], b, 20)


def shelf(q, s):
    c = s.c * [1, 0, 1] + UP * (SHELF - .022)
    k = dict(bevel=.010, tile=.96, high=.34)
    if s.side < 0:
        ring(q, "shelf", c, UP, s.shelf, .36, .044, ("bright", "horizon", "bright", "cast"), 96, **k)
        return
    a = math.radians(41)
    ring(q, "shelf", c, UP, s.shelf, .36, .050, ("bright", "horizon", "bright", "cast"), 30, arc=(-a, a), start=s.out, **k)
    for d in (-16, 16):
        w = s.way(d)
        b = s.c * [1, 0, 1]
        L = np.array([b + w * x + UP * y for x, y in curve([(s.shelf - .02, .10), (s.shelf + .10, .30), (s.shelf + .04, .60), (s.shelf - .06, .84), (s.shelf, SHELF - .045)], 4)])
        tube(q, "legs", "cast", L, np.interp(np.linspace(0, 1, len(L)), [0, .5, 1], [.060, .040, .062]), 8, up=np.cross(w, UP), flat=.72)
        shoe(q, b + w * (s.shelf - .02))


def globe(q, s):
    make = s.make
    flat = .170 if s.side < 0 else .205
    thick = .056 if s.side < 0 else .070
    pole = s.c + UP * s.R
    for i, d in enumerate(s.planes):
        w = s.way(d)
        n = np.cross(UP, w)
        u, arc = above(s.c, n, s.R)
        r = s.R - i * .0
        ring(q, "meridian", s.c, n, r, flat, thick + i * .004, ("bright", make, "bright", make), 96 if s.side > 0 else 84, arc=arc, start=u)
        if s.side > 0:
            k = math.sqrt(s.R ** 2 - s.c[1] ** 2)
            for e in (-1, 1):
                shoe(q, s.c + w * k * e)
        else:
            for e in (-1, 1):
                p = s.c * [1, 0, 1] + w * e * (s.shelf - .155) + UP * SHELF
                for v in (-1, 1):
                    rivet(q, p + n * v * .055, UP)
    for i, (t, d) in enumerate(s.lean):
        w = -s.way(d) if s.side < 0 else s.way(d)
        a = math.radians(t)
        n = unit(UP * math.cos(a) - w * math.sin(a))
        r = s.R - flat / 2 - .030 - i * .052
        u, arc = above(s.c, n, r)
        ring(q, "leaning", s.c, n, r, .036, .165 if i == 0 else .130, (make, "bright", make, "bright"), 88, arc=arc, start=u)
        if arc[1] - arc[0] < TAU - .01:
            v = np.cross(n, u)
            for g in arc:
                p = s.c + r * (math.cos(g) * u + math.sin(g) * v)
                shoe(q, p)
        for pl in s.planes:
            m = np.cross(UP, s.way(pl))
            x = unit(np.cross(n, m))
            for e in (-1, 1):
                p = s.c + x * e * (r - .020)
                if p[1] > .3:
                    for h in (-.045, .045):
                        rivet(q, p + n * h, -x * e, .014)
    if s.side > 0:
        b, t = (math.radians(v) for v in s.hoop)
        n = unit(UP * math.cos(t) + s.out * math.sin(t) * -1)
        r = s.R - flat / 2 - .012
        ring(q, "leaning", s.c + n * r * math.sin(b), n, r * math.cos(b), .040, .180, (make, "bright", make, "bright"), 88)
        for d in s.planes:
            for e in (-1, 1):
                w = s.way(d) * e
                m = np.cross(UP, w)
                k = math.atan2(n @ w, n @ UP)
                f = math.asin(min(1, math.sin(b) / math.hypot(n @ w, n @ UP))) - k
                x = w * math.cos(f) + UP * math.sin(f)
                for h in (-.05, .05):
                    rivet(q, s.c + x * (r - .022) + unit(np.cross(m, x)) * h, -x, .016)
    a = math.radians(s.pole)
    rr = (s.R - flat / 2 + .02) * math.cos(a)
    ring(q, "polar", s.c + UP * s.R * math.sin(a), UP, rr, .032, .125, (make, "bright", make, "bright"), 60, tile=.48 if s.side < 0 else .96)
    turned(q, "pole", "bright", curve([(.14, -.10), (.155, -.05), (.11, .045), (.055, .075), (.050, .10), (.095, .15), (.100, .20), (.055, .26), (.022, .29), (.030, .325), (.012, .37), (0, .385)], 3), pole, 24)


def disc(q, s, n, p, d, side, y, behind):
    R = DISC[n]
    o = p - d * behind + UP * (y + R * .86)
    g = np.linspace(0, TAU, 33)
    e = np.cos(g)[:, None] * side + np.sin(g)[:, None] * UP
    for skin, z, f in (("patina", .012, 1), ("starnet", -.012, -1)):
        P = np.stack([np.repeat((o + d * z)[None], 33, 0), o + d * z + e * R])
        T = .6 * np.stack([np.full((33, 2), .5), .5 + .5 * np.stack([np.cos(g), np.sin(g)], -1)])
        q.add("disc", skin, P, np.broadcast_to(d * f, P.shape), T, faces(2, 33), out=d * f)
    ring(q, "disc", o, d, R + .012, .030, .040, ("bright", "bright", "bright", "bright"), 32, bevel=.008, start=side)
    t = o + UP * (R + .026)
    for v in (-1, 1):
        L = np.array([t + side * v * x + UP * h for x, h in curve([(R * .42, -R * .10), (R * .30, .012), (R * .12, .020), (R * .05, .065), (0, .085)], 3)])
        tube(q, "disc", "bright", L, np.interp(np.linspace(0, 1, len(L)), [0, 1], [.008, .012]), 6, up=d)
    turned(q, "disc", "bright", [(0, .070), (.016, .080), (.018, .098), (.008, .118), (0, .130)], t, 10)
    for v in (-1, 1):
        b = p - d * behind + side * v * R * .62 + UP * SHELF
        L = np.array([b, b + UP * .05, o + side * v * R * .66 - UP * R * .76])
        tube(q, "disc", "bright", L, .013, 6, up=d)
        turned(q, "disc", "bright", [(.034, 0), (.034, .008), (.016, .018)], b, 12)
    for v in (-1, 1):
        k = curve([(.98, .10), (1.16, .30), (1.18, .58), (1.02, .82), (1.10, 1.06), (1.30, 1.16)], 3)
        L = np.array([o + side * v * R * x + UP * R * h for x, h in k])
        tube(q, "pointers", "bright", L, np.interp(np.linspace(0, 1, len(L)), [0, .35, 1], [.010, .019, .002]) * (R / .3), 4, up=d, flat=.55)


def drum(q, p, r, y):
    turned(q, "drums", "bright", curve([(r + .012, 0), (r + .014, .010), (r, .022)], 2), p + UP * SHELF, 18)
    turned(q, "drums", "cast", [(r, .022), (r - .008, y - SHELF - .022)], p + UP * SHELF, 18)
    turned(q, "drums", "bright", [(r - .008, y - SHELF - .022), (r + .006, y - SHELF - .014), (r + .006, y - SHELF - .003), (r, y - SHELF)], p + UP * SHELF, 18)
    top(q, "drums", "patina", r, y, p * [1, 0, 1], n=18)
