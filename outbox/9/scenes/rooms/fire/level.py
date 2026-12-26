"""The building of the level: floor, pit, runner, walls, girders, vaults, furnace, slit of sky."""
import math

import numpy as np

from layout import *
from shape import *

TOL = 1.0


def arch_line(xa, xb, spring, rise, n=16, p=1.0):
    t = np.linspace(0, np.pi, n + 1)
    return np.stack([(xa + xb) / 2 - (xb - xa) / 2 * np.cos(t), spring + rise * np.sin(t) ** p], 1)


def arched(q, name, skin, M, x0, x1, y0, y1, hole=None, sill=None, extra=(), n=16, back=None):
    """A wall in x and y with one arched hole. M(x, y, deep) gives places and M.n(x, y) the way it looks."""
    def sheet(X, Y, sk=skin, deep=0.0, tag=name):
        grid(q, tag, sk, M(X, Y, deep), M.n(X, Y), np.stack([X + getattr(M, "u", 0), Y + getattr(M, "v", 0) - (4.75 if sk == "sootbrick" else 0)], -1))
    if hole is None:
        xs = np.array(sorted({x0, x1, *extra, *np.linspace(x0, x1, max(2, int(abs(x1 - x0) / .8) + 2)).round(4)}))
        X, Y = np.meshgrid(xs, [y0, y1])
        sheet(X, Y)
        return
    xa, xb, spring, rise = hole
    A = arch_line(xa, xb, spring, rise, n)
    s = y0 if sill is None else sill
    for a, b in ((x0, xa), (xb, x1)):
        if b - a > .01:
            X, Y = np.meshgrid(np.linspace(a, b, max(2, int((b - a) / .8) + 2)), [v for v in (y0, s, spring, y1) if v is not None])
            Y = np.array(sorted({y0, s, spring, y1}))
            X, Y = np.meshgrid(np.linspace(a, b, max(2, int((b - a) / .8) + 2)), Y)
            sheet(X, Y)
    if s > y0:
        X, Y = np.meshgrid(A[:, 0], [y0, s])
        sheet(X, Y)
    X = np.repeat(A[None, :, 0], 2, 0)
    sheet(X, np.stack([A[:, 1], np.full(n + 1, y1)]))
    if back is not None:
        deep, sk = back
        sheet(X, np.stack([np.full(n + 1, s), A[:, 1]]), sk, deep, name + "-back")


def reveal(q, name, skin, M, hole, sill, d0, d1, n=16, trim=None, floor=True, splay=0.0):
    xa, xb, spring, rise = hole
    A = np.concatenate([[(xa, sill)], arch_line(xa, xb, spring, rise, n), [(xb, sill)]])
    B = A if not splay else np.concatenate([[(xa - splay, sill - splay)], arch_line(xa - splay, xb + splay, spring, rise + splay, n), [(xb + splay, sill - splay)]])
    c = np.array([(xa + xb) / 2, (sill + spring) / 2])
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(A, axis=0), axis=1))]
    P = np.stack([M(B[:, 0], B[:, 1], d0), M(A[:, 0], A[:, 1], d1)])
    N = np.cross(np.gradient(P, axis=1), np.broadcast_to(P[1] - P[0], P.shape))
    e = M(np.array([c[0]]), np.array([c[1]]), (d0 + d1) / 2)[0]
    N = unit(N)
    N = N * np.where(np.einsum("ijk,ijk->ij", N, e - P) < 0, -1, 1)[..., None]
    grid(q, name, skin, P, N, np.stack([np.repeat(np.array([[0.], [abs(d1 - d0)]]), len(s), 1), np.repeat(s[None], 2, 0)], -1))
    if floor and sill > .02:
        P = np.stack([M(np.array([xa, xb]), np.array([sill, sill]), d) for d in (d0, d1)])
        grid(q, name, skin, P, np.broadcast_to([0., 1, 0], P.shape), np.array([[(0, 0), (xb - xa, 0)], [(0, abs(d1 - d0)), (xb - xa, abs(d1 - d0))]], float))
    if trim:
        wide, proud, sk = trim
        O = np.concatenate([[(xa - wide, sill)], arch_line(xa - wide, xb + wide, spring, rise + wide, n), [(xb + wide, sill)]])
        face = np.stack([M(B[:, 0], B[:, 1], d0 - proud), M(O[:, 0], O[:, 1], d0 - proud)])
        nn = np.stack([M.n(B[:, 0], B[:, 1]), M.n(O[:, 0], O[:, 1])])
        grid(q, name + "-ring", sk, face, nn, np.stack([np.repeat(np.array([[0.], [wide]]), len(s), 1), np.repeat(s[None], 2, 0)], -1))
        for R, sg in ((O, 1), (B, -1)):
            Q = np.stack([M(R[:, 0], R[:, 1], d0 - proud), M(R[:, 0], R[:, 1], d0 + (.01 if sg > 0 else 0))])
            m = unit(np.cross(np.gradient(Q, axis=1), np.broadcast_to(Q[1] - Q[0], Q.shape)))
            m = m * np.where(np.einsum("ijk,ijk->ij", m, e - Q) * sg > 0, -1, 1)[..., None]
            grid(q, name + "-ring", sk, Q, m, np.stack([np.repeat(np.array([[0.], [proud + .01]]), len(s), 1), np.repeat(s[None], 2, 0)], -1))


class Round:
    """Wall on a cylinder: x is the way along the arc from bearing az, deep goes outwards."""

    def __init__(self, az, r):
        self.az, self.r = az, r

    def __call__(self, x, y, deep=0.0):
        return polar(self.az + np.degrees(np.asarray(x) / self.r), self.r + deep, y)

    def n(self, x, y):
        a = np.radians(self.az + np.degrees(np.asarray(x) / self.r))
        return np.stack([-np.sin(a), 0 * a, np.cos(a)], -1)


class Radial:
    """Wall that stands on a radius: x is r itself, deep goes against the way it looks."""

    def __init__(self, az, sign):
        self.az, self.s = az, sign

    def __call__(self, x, y, deep=0.0):
        a = math.radians(self.az)
        t = np.array([math.cos(a), 0, math.sin(a)])
        return polar(self.az, x, y) - t * self.s * np.asarray(deep)[..., None]

    def n(self, x, y):
        a = math.radians(self.az)
        return np.broadcast_to(np.array([math.cos(a), 0, math.sin(a)]) * self.s, (*np.shape(x), 3))


def floors(q):
    h = RUN["half"]
    cut = lambda az, s: (lambda r: az + s * np.degrees((h + .035) / np.asarray(r)))
    r1 = RUN["r"] + h + .035

    def ring(ra, rb, a0, a1, skin, tile, seed=0, nr=1, k=0):
        rm = (ra + rb) / 2
        n = max(2, int(round((np.mean(a1(rm)) - np.mean(a0(rm))) / 2.0)) + 1)
        r = np.linspace(ra, rb, nr + 1)[::-1]
        t = np.linspace(0, 1, n)
        A = np.stack([a0(x) + (a1(x) - a0(x)) * t for x in r])
        R = np.repeat(r[:, None], n, 1)
        k = k or max(1, round(2 * np.pi * rm / tile))
        T = np.stack([A / 360 * k * tile + seed * .37 * tile, R - ra + seed * 0], -1)
        P = polar(A, R)
        grid(q, "floor", skin, P, np.broadcast_to([0., 1, 0], P.shape), T, L=np.stack([np.radians(A - A.min()) * rm, R], -1))
    c = lambda v: (lambda r: v)
    lo, hi = ARC["r"] - h - .035, ARC["r"] + h + .035
    bands = [r1, (r1 + lo) / 2, lo, hi, 17.0]
    ring(KERB["r1"] - .06, RUN["r"] - h - .035, c(0), c(360), "plate", 2.68)
    for i, (a, b) in enumerate(zip(bands[:-1], bands[1:])):  # between the channels that go out to the trees and the bell
        here = [g for g in CUTS if a < hi - .01 or g != ARC["a"]]
        for u, v in zip(here, here[1:] + [here[0] + 360]):
            if i != 2 or not ARC["a"] <= u < ARC["b"]:
                ring(a, b, cut(u, 1), cut(v, -1), "plate", 2.68, i)
    out = np.append(np.linspace(17.0, OUTER, 5), 22.06)
    w = math.degrees(1.53 / OUTER)
    for i, (a, b) in enumerate(zip(out[:-1], out[1:])):
        for m in (0, 180):
            for u, v in ((-12.2, 12.2),) if b <= OUTER else ((-12.2, -w), (w, 12.2)):  # at the doors our floor ends where the landing's begins
                ring(a, b, c(m + u), c(m + v), "plate", 2.68, i + 4)
    for a, b in zip([17.0, 19.5], [19.5, 22.3]):  # one picture 2.5 m deep, as often round the room in both rings: no seam between them; skins.ash reckons with it
        ring(a, b, c(12.2), c(167.8), "sand", 2.5, 1, k=50)
        ring(a, b, c(192.2), cut(RUN["start"], -1), "sand", 2.5, 2, k=50)
        ring(a, b, cut(RUN["start"], 1), c(347.8), "sand", 2.5, 3, k=50)


def runner(q):
    """The metal's way: from the tapping hole to the pit, round it, and out to the foot of every tree and to the bell."""
    h, r = RUN["half"], RUN["r"]
    deep, melt, step = -.34, -.034, .10  # the metal runs close under the bars
    az = np.linspace(0, 360, 145)
    grid(q, "melt", "molten", np.stack([polar(az, r + h, melt), polar(az, r - h, melt)]), np.broadcast_to([0., 1, 0], (2, 145, 3)), np.stack([np.repeat((az / 360 * 60 * 1.2)[None], 2, 0), np.repeat(np.array([[0.], [2 * h]]), 145, 1)], -1))
    band(q, "runner", "loam", [(r - h - .04, 0), (r - h, melt - .02)], 0, 360, (r, .5), step=2.5)
    for u, v in zip(CUTS, CUTS[1:] + [CUTS[0] + 360]):
        e = math.degrees(h / (r + h))
        band(q, "runner", "loam", [(r + h + .04, 0), (r + h, melt - .02)], u + e, v - e, (r, .5), step=2.5)
    bars = Bars()

    def straight(az0, r0, r1, bars_to, parts=None):
        ang = math.radians(az0)
        o, t = np.array([math.sin(ang), 0, -math.cos(ang)]), np.array([math.cos(ang), 0, math.sin(ang)])
        up = np.array([0, Y0, 0])
        ways = lambda k: [(r0, r1)] if parts is None else parts[k]
        for a, b in ways(0):
            s = np.linspace(a, b, 6)
            P = np.stack([o * s[:, None] + t * h * k + up + [0, melt, 0] for k in (-1, 1)])
            grid(q, "melt", "molten", P, np.broadcast_to([0., 1, 0], P.shape), np.stack([np.repeat(s[None], 2, 0), np.repeat(np.array([[0.], [2 * h]]), 6, 1)], -1))
        for k, a, b in [(k, *w) for k in (-1, 1) for w in ways(k)]:
            s = np.linspace(a, b, 6)
            P = np.stack([o * s[:, None] + t * k * (h + .04) + up, o * s[:, None] + t * k * h + up + [0, melt - .02, 0]])
            grid(q, "runner", "loam", P, np.broadcast_to(unit(-t * k + np.array([0, .3, 0])), P.shape), np.stack([np.repeat(s[None], 2, 0), np.repeat(np.array([[0.], [.067]]), 6, 1)], -1))
        if r1 <= bars_to and parts is None or parts is not None and az0 != ARC["a"]:  # where it ends
            e = o * r1 + up
            P = np.stack([np.stack([e - t * (h + .04), e + t * (h + .04)]), np.stack([e - t * h + [0, melt - .02, 0], e + t * h + [0, melt - .02, 0]])])
            grid(q, "runner", "loam", P, np.broadcast_to(-o, P.shape), np.array([[(0, 0), (.52, 0)], [(0, .067), (.52, .067)]]))
        for i in range(int((bars_to - r0) / step)):
            if parts is not None and abs(r0 + .03 + i * step - ARC["r"]) < h + .05:
                continue
            c = o * (r0 + .03 + i * step) + up + [0, -.004, 0]
            bars.bar(c - t * (h + .05), c + t * (h + .05), .018, .014)
        if r1 > bars_to:
            H = Heap(5)
            for i in range(int((r1 - bars_to) / .17) * 2):
                k = 1 if i % 2 else -1
                c = o * (bars_to + .1 + .085 * i) + t * k * (h + .13 + H.rng.uniform(0, .05)) + up + [0, .01, 0]
                H.lump(c, H.rng.uniform(.6, 1.2, 3) * [.13, .075, .13], .2)
            H.give(q, "bank", "loam")
    for a in CUTS:
        first = a == RUN["start"]
        lo, hi = ARC["r"] - h, ARC["r"] + h
        if a == ARC["a"]:
            straight(a, r + h, lo, lo, {0: [(r + h, lo + .01)], -1: [(r + h, hi)], 1: [(r + h, lo)]})
            continue
        if ARC["a"] < a < ARC["b"]:
            straight(a, r + h, RUN["out"], 17.0, {k: [(r + h, lo + (.01 if k == 0 else 0)), (hi - (.01 if k == 0 else 0), RUN["out"])] for k in (-1, 0, 1)})
            continue
        straight(a, r + h, RUN["back"] if first else 17.0 if a == BELLAT["az"] else RUN["out"], 17.0)
    # the bow to the bell
    A = ARC["r"]
    e = lambda x: math.degrees(h / x)
    az = np.linspace(ARC["a"] - e(A), ARC["b"], 61)
    grid(q, "melt", "molten", np.stack([polar(az, A + h, melt - .002), polar(az, A - h, melt - .002)]), np.broadcast_to([0., 1, 0], (2, 61, 3)), np.stack([np.repeat((np.radians(az) * A)[None], 2, 0), np.repeat(np.array([[0.], [2 * h]]), 61, 1)], -1))
    inside = [g for g in CUTS if ARC["a"] < g < ARC["b"]]
    for x, k, first in ((A - h, -1, ARC["a"] + e(A)), (A + h, 1, ARC["a"] - e(A))):
        cuts = [first] + [g + s * e(x) for g in inside for s in (-1, 1)] + [ARC["b"]]
        for u, v in zip(cuts[::2], cuts[1::2]):
            band(q, "runner", "loam", [(x + k * .04, 0), (x, melt - .02)], u, v, (A, .5), step=2.5)
    m = int(math.radians(ARC["b"] - ARC["a"]) * A / step)
    for i in range(m):
        g = ARC["a"] + (i + .5) * (ARC["b"] - ARC["a"]) / m
        bars.bar(polar(g, A - h - .05, -.004), polar(g, A + h + .05, -.004), .018, .014)
    n = int(2 * math.pi * r / step)
    for i in range(n):
        g = 360 * i / n
        bars.bar(polar(g, r - h - .05, -.004), polar(g, r + h + .05, -.004), .018, .014)
    bars.give(q, "grating", "blackiron", far=("gridfar", "gridfar"))


def lip(q, name, skin, prof, a, b, mid, **k):
    """A band that wraps round a body: every strip looks away from the point `mid` inside it."""
    for p, w in zip(prof[:-1], prof[1:]):
        c = ((p[0] + w[0]) / 2, (p[1] + w[1]) / 2)
        n = (w[1] - p[1], p[0] - w[0])
        s = 1 if n[0] * (c[0] - mid[0]) + n[1] * (c[1] - mid[1]) > 0 else -1
        band(q, name, skin, [p, w], a, b, (c[0] + s * n[0], c[1] + s * n[1]), **k)


def pit(q):
    r, K = KERB["r0"], KERB
    edges = [(6.5, 173.5), (186.5, 353.5)]
    band(q, "pit", "brickb", [(r, 0), (r, BED - .15)], 0, 360, (0, 0))
    for y in (-.08, -.95):
        lip(q, "pit", "blackiron", [(r + .01, y), (r - .035, y), (r - .035, y - .13), (r + .01, y - .13)], 0, 360, (r + .005, y - .065))
    for a, b in edges:
        band(q, "kerb", "brickb", [(r, 0), (r, K["high"] - .05)], a, b, (0, .2))
        lip(q, "kerb", "blackiron", [(r - .02, K["high"] - .06), (r - .02, K["high"]), (K["r1"] + .02, K["high"]), (K["r1"] + .02, K["high"] - .06)], a, b, (11.03, K["high"] - .05))
        band(q, "kerb", "blackiron", [(r - .02, K["high"] - .06), (r + .01, K["high"] - .06)], a, b, (11, 0))
        band(q, "kerb", "brickb", [(K["r1"], 0), (K["r1"], K["high"] - .05)], a, b, (13, .2))
        for e, s in ((a, -1), (b, 1)):
            t = polar(e, r, 0) - [0, Y0, 0]
            w = np.array([math.cos(math.radians(e)), 0, math.sin(math.radians(e))]) * s
            p = np.array([[polar(e, r, 0), polar(e, K["r1"], 0)], [polar(e, r, K["high"] - .03), polar(e, K["r1"], K["high"] - .03)]])
            grid(q, "kerb", "brickb", p, np.broadcast_to(w, p.shape), np.array([[(0, 0), (.22, 0)], [(0, .43), (.22, .43)]]))
        for y, rr in ((1.05, .024), (.86, .012), (.66, .012)):
            g = np.radians(np.linspace(a + .25, b - .25, 61))
            tube(q, "rail", "handiron" if y > 1 else "blackiron", np.stack([11.03 * np.sin(g), np.full(61, Y0 + y), -11.03 * np.cos(g)], 1), rr, 6 if y > 1 else 4, up=(0, 1, 0))
        n = 26
        for i in range(n + 1):
            p = polar(a + .25 + (b - a - .5) * i / n, 11.03, K["high"])
            big = i in (0, n)
            k = 1.5 if big else 1
            turned(q, "rail", "blackiron", [(.030 * k, 0), (.030 * k, .02), (.014 * k, .05), (.013 * k, .18), (.022 * k, .20), (.013 * k, .22), (.013 * k, .56), (.032 * k, .592), (0, .64 if not big else .70)], tuple(p), 6)
    for m in (0, 180):
        band(q, "kerb", "handiron", [(r - .02, 0), (r - .02, .012), (K["r1"] + .02, .012)], m - 6.6, m + 6.6, (11, 1))
    rng = np.random.default_rng(3)
    rr = np.array([1.5, 1.9, 2.4, 3.0, 3.7, 4.4, 5.2, 6.0, 6.8, 7.6, 8.4, 9.1, 9.8, 10.4, 10.97])
    a = np.linspace(0, 360, 73)
    H = rng.normal(0, .05, (len(rr), 73))
    H[:, -1] = H[:, 0]
    H += .16 * np.exp(-((rr - 9.9) / .9) ** 2)[:, None] + .10 * np.exp(-((rr - 2.6) / 1) ** 2)[:, None]
    P = polar(a[None], rr[:, None], BED - .06 + H)
    g = np.cross(np.gradient(P, axis=0), np.gradient(P, axis=1))
    g[:, 0] = g[:, -1] = (g[:, 0] + g[:, -1]) / 2
    N = unit(g)
    N *= np.sign(N[..., 1:2])
    uv = np.stack([P[..., 0], -P[..., 2]], -1)
    grid(q, "bed", "bed", P, N, uv)
    grid(q, "heat", "heat", (P + [0, .03, 0])[1:-1], N[1:-1], uv[1:-1])  # the yellow of the hottest places, added over the red (skins.bed)
    heap, dead = Heap(11), Heap(12)  # glowing pieces by the hot fields, burnt-out ones on the crust
    for i in range(220):
        d, g = math.sqrt(rng.uniform(2.0 ** 2, 10.75 ** 2)), rng.uniform(0, 360)
        k = np.interp(d, rr, np.arange(len(rr)))
        y = BED - .02 + .16 * math.exp(-((d - 9.9) / .9) ** 2) + .10 * math.exp(-((d - 2.6)) ** 2)
        c = polar(g, d, y)
        s = rng.uniform(.75, 1.7)
        near = min(np.linalg.norm((c - polar(w[0], w[1]))[[0, 2]]) / w[2] for w in WARM)
        on = heap if i % 9 == 0 or near < .75 else dead
        if i % 3:
            on.stick(c, [rng.normal(), rng.normal(0, .25), rng.normal()], .055 * s, .30 * s)
        else:
            on.lump(c, np.array([.12, .07, .10]) * s, .3)
    heap.give(q, "coals", "charcoal")
    dead.give(q, "coals", "coal")
    turned(q, "root", "blackiron", soft([(2.25, BED - .15), (2.25, BED + .30), (2.02, BED + .42), (1.86, BED + .62), (1.86, -.90), (1.70, -.78), (1.46, -.78)], .04), (0, Y0, 0), 48)


FIRES = (20, 40, 60, 100, 140, 240)


class Shift:
    """The same wall with its bricks begun elsewhere, so that no patch comes twice in one view."""

    def __init__(self, M, u, v):
        self.M, self.u, self.v = M, u, v

    def __call__(self, *a):
        return self.M(*a)

    def n(self, *a):
        return self.M.n(*a)


def bay(q, c, kind):
    """One bay of ten degrees of the outer wall between two piers."""
    M = Round(c, OUTER)
    w = math.radians(5) * OUTER
    door = kind == "door"
    if door:
        # the passage of the stairs ends at this wall, 3.00 m wide and 2.42 m high: the wall laps it by 5 cm at the sides and 7 cm above
        hole = LANDING
        arched(q, "wall", "brick", M, -w, w, 0, 4.85, hole)
        reveal(q, "doorway", "firebrick", M, hole, 0, 0, .06, trim=(.34, .05, "firebrick"), floor=False)
        A = arch_line(*hole, 16)
        for x in ((-1.62, hole[0]), (hole[1], 1.62)):  # the lap as one sees it from the landing
            X, Y = np.meshgrid(x, [0, hole[2], 2.52])
            grid(q, "doorway", "firebrick", M(X, Y, .06), -M.n(X, Y), np.stack([X, Y], -1))
        X = np.repeat(A[None, :, 0], 2, 0)
        Y = np.stack([A[:, 1], np.full(len(A), 2.52)])
        grid(q, "doorway", "firebrick", M(X, Y, .06), -M.n(X, Y), np.stack([X, Y], -1))
        a = math.degrees(1.449 / OUTER)
        for r0, y0, r1, y1, to in ((-.17, 0, -.15, .010, -1), (-.15, .010, .08, .010, 0), (.08, .010, .10, -.004, 1)):  # a cast sill over the joint of the two floors
            band(q, "doorway", "castplate", [(OUTER + r0, y0), (OUTER + r1, y1)], c - a, c + a, (OUTER + to, 1), step=1.0)
    else:
        hole = (-1.43, 1.43, 3.75, .62)
        arched(q, "wall", "brick" if c % 20 else "brickb", Shift(M, .75 * (c // 10 % 5), .3333 * (c // 10 % 3)), -w, w, 1.0, 4.85, hole)
        x = np.linspace(-1.43, 1.43, 17)
        A = arch_line(-1.43, 1.43, 3.75, .62)
        P = np.stack([M(A[:, 0], np.full(17, 1.0), .24), M(A[:, 0], A[:, 1], .24)])
        U = np.stack([np.stack([A[:, 0], np.full(17, 0.0)], -1), np.stack([A[:, 0], A[:, 1] - 1.0], -1)])
        fire = c in FIRES
        U = U + ([1.75, 0] if fire else [.5 * (c // 10 % 7), .3333 * (c // 10 % 4)])
        grid(q, "wall-back", "brickfire" if fire else "brick" if c // 10 % 3 else "brickb", P, np.stack([M.n(A[:, 0], 0)] * 2), U)
        reveal(q, "wall", "brickb", M, hole, 1.0, 0, .24, trim=(.24, .025, "firebrick"), floor=False)
        a, b = c - 5, c + 5
        band(q, "dado", "castplate", [(OUTER - .05, 0), (OUTER - .05, 1.0)], a, b, (0, .5))
        band(q, "dado", "blackiron", [(OUTER - .05, .98), (OUTER - .10, 1.0), (OUTER - .10, 1.05), (OUTER + .25, 1.075)], a, b, (OUTER - .4, 1.6))
    if kind == "slit":
        s = SLIT
        hole = (-s["wide"] / 2, s["wide"] / 2, s["y"][1] - .4, .4)
        arched(q, "wall", "sootbrick", M, -w, w, 4.8, 8.12, hole, sill=s["y"][0] + .1)
        reveal(q, "slit", "sootbrick", M, hole, s["y"][0] + .1, 0, 1.55, floor=True, trim=(.20, .03, "firebrick"))
        M2 = Round(c, OUTER)
        g = lambda x, y, d: M2(np.array([x]), np.array([y]), d)[0]
        for x in (-.21, .21):
            rod(q, "slit", "blackiron", g(x, s["y"][0] + .08, .7), g(x, s["y"][1] - .02, .7), .017)
        for y in (5.6, 6.25, 6.9):
            rod(q, "slit", "blackiron", g(-.66, y, .7), g(.66, y, .7), .014)
        P = np.array([[g(-.72, 4.8, 1.5), g(.72, 4.8, 1.5)], [g(-.72, 7.6, 1.5), g(.72, 7.6, 1.5)]])
        grid(q, "sky", "skylight", P, np.broadcast_to(M2.n(np.array([0.]), 0)[0], P.shape), np.array([[(0, 0), (1.44, 0)], [(0, 2.8), (1.44, 2.8)]]))
    else:
        T = Shift(M, .5 * (c // 10 * 3 % 8), 0)
        if c in SKYLIGHTS:
            arched(q, "wall", "sootbrick", T, -w, w, 4.8, 8.12, (-.55, .55, 6.05, .50), sill=5.5)
            reveal(q, "slit", "sootbrick", M, (-.55, .55, 6.05, .50), 5.5, 0, .55, trim=(.18, .03, "firebrick"), floor=True)
            P = np.stack([M(np.array([-.6, .6]), np.full(2, y), .52) for y in (5.45, 6.6)])
            grid(q, "sky", "skylight", P, np.stack([M.n(np.array([-.6, .6]), 0)] * 2), np.array([[(0, 0), (1.2, 0)], [(0, 1.15), (1.2, 1.15)]]))
            g = lambda x, y: M(np.array([x]), np.array([y]), .30)[0]
            rod(q, "slit", "blackiron", g(0, 5.5), g(0, 6.55), .016)
            rod(q, "slit", "blackiron", g(-.56, 6.05), g(.56, 6.05), .014)
        else:
            arched(q, "wall", "sootbrick", T, -w, w, 4.8, 8.12)


def walls(q):
    skip = [g for g in range(0, 360, 10) if FURNACE["a"] - 1 < g < FURNACE["b"] - 1 and False]
    for c in range(0, 360, 10):
        bay(q, c, "door" if c in (0, 180) else "slit" if c == SLIT["az"] else "")
    band(q, "string", "brickb", [(OUTER + .02, 4.66), (OUTER - .06, 4.72), (OUTER - .06, 4.79), (OUTER - .13, 4.83), (OUTER - .13, 4.92), (OUTER + .02, 4.98)], 0, 360, (OUTER - 1, 4.82), step=2.5)
    for g in GIRDERS:
        s = Parts()
        block(s, "pier", "brickb" if g % 20 == 5 else "brick", (-.26, .26), (0, 5.42), (-.12, .24), .015, uv=((g % 7) * .375, (g % 4) * .3333))
        block(s, "pier", "blackiron", (-.31, .31), (0, .34), (-.1, .29), .015)
        block(s, "pier", "brickb", (-.33, .33), (5.38, 5.62), (-.12, .32), .02)
        place(q, s, g, OUTER)
    for g in COLUMNS:
        top = float(under(OUTER - COLUMN))
        c = polar(g, COLUMN)
        turned(q, "column", "castiron", [(.21, 0), (.21, .06), (.17, .09), (.165, .30), (.125, .36), (.115, 3.4), (.105, top - .62), (.13, top - .59), (.13, top - .54), (.105, top - .50), (.12, top - .30), (.19, top - .08), (.21, top - .06), (.21, top + .01)], tuple(c), 16)


def under(z):
    """Lower edge of a girder, z metres in from the wall."""
    t = np.clip(np.asarray(z, float) / 10.9, 0, 1)
    return 6.62 + .86 * np.sin(t * np.pi / 2) ** .8


def girders(q):
    for gi, g in enumerate(GIRDERS):
        s = Parts()
        z = np.linspace(-.1, 10.90, 9)
        y = under(z)
        x = .02
        for k in (-1, 1):
            P = np.stack([np.stack([np.full(9, k * x), y, z], -1), np.stack([np.full(9, k * x), np.full(9, 7.86), z], -1)])
            grid(s, "girder", "ironweb", P, np.broadcast_to([float(k), 0, 0], P.shape), np.stack([np.repeat(z[None], 2, 0), np.stack([0 * z, 7.86 - y])], -1))
        l = np.r_[0, np.cumsum(np.hypot(np.diff(z), np.diff(y)))]
        slope = np.gradient(y, z)
        nn = unit(np.stack([0 * z, -np.ones(9), slope], -1))
        for dy, sg in ((0, 1), (.045, -1)):
            P = np.stack([np.stack([np.full(9, k * .17), y + dy, z], -1) for k in (-1, 1)])
            grid(s, "girder", "flange", P, np.broadcast_to(nn * sg, P.shape), np.stack([np.repeat(l[None], 2, 0), np.repeat(np.array([[0.], [.34]]), 9, 1)], -1))
        for k in (-1, 1):
            P = np.stack([np.stack([np.full(9, k * .17), y + d, z], -1) for d in (0, .045)])
            grid(s, "girder", "blackiron", P, np.broadcast_to([float(k), 0, 0], P.shape), np.stack([np.repeat(l[None], 2, 0), np.repeat(np.array([[0.], [.045]]), 9, 1)], -1))
        for zz in np.arange(1.3, 10.6, 1.55):
            y0 = float(under(zz)) + .04  # stiffeners: two plain sheets each
            for sg in (-1, 1):
                plane(s, "girder", "blackiron", (-.15 * sg, y0, zz + .012 * sg), (.30 * sg, 0, 0), (0, 7.80 - y0, 0))
        # brace from the pier, a ring in the corner
        t = np.linspace(0, 1, 9)
        c = np.stack([0 * t, 5.05 + 1.78 * np.sin(t * np.pi / 2), .22 + 3.0 * (1 - np.cos(t * np.pi / 2))], -1)
        tube(s, "brace", "blackiron", c[::2], .075, 5, up=(1, 0, 0), flat=1.0)
        hoop(s, "brace", "blackiron", (0, 6.12, .80), .37, .035, 12, 4, axis=(1, 0, 0))
        place(q, s, g, OUTER)
    # vaults
    for g in GIRDERS:
        rr = np.linspace(KERB["r0"], OUTER + .05, 6)
        t = np.linspace(0, 1, 11)
        half = np.degrees(.10 / rr)[:, None]
        A = g + half + (10 - 2 * half) * t[None]
        R = np.repeat(rr[:, None], 11, 1)
        Y = 7.60 + np.repeat((.40 * np.sin(np.pi * t))[None], 6, 0)
        P = polar(A, R, Y)
        N = unit(np.cross(np.gradient(P, axis=1), np.gradient(P, axis=0)))
        N *= -np.sign(N[..., 1:2])
        grid(q, "vault", "vaultbrick", P, N, np.stack([R + g * .037, np.radians(A - g - 5) * R * 1.12], -1))
    r = KERB["r0"] - .06
    band(q, "ringgirder", "ironweb", [(r, 7.22), (r, 8.24)], 0, 360, (0, 7.7), step=2.5)
    band(q, "ringgirder", "flange", [(r - .14, 7.22), (r + .20, 7.22)], 0, 360, (r, 5), step=2.5)
    lip(q, "ringgirder", "blackiron", [(r - .14, 7.22), (r - .14, 7.265), (r, 7.265)], 0, 360, (r - .01, 7.23), step=2.5)
    lip(q, "ringgirder", "blackiron", [(r, 8.06), (r - .10, 8.06), (r - .10, 8.02), (r, 8.02)], 0, 360, (r - .02, 8.04), step=2.5)
    band(q, "ringgirder", "ironweb", [(r + .20, 7.22), (r + .20, 8.0)], 0, 360, (30, 7.5), step=2.5)


def mouth(s, name, a, u, v):
    """The picture of coals and flame, whole, in the back of a mouth."""
    a, u, v = (np.asarray(x, float) for x in (a, u, v))
    P = np.array([[a, a + u], [a + v, a + u + v]])
    grid(s, name, "flames", P, np.broadcast_to(unit(np.cross(u, v)), P.shape), np.array([[(.004, .004), (.996, .004)], [(.004, .996), (.996, .996)]]) * MOUTH)


def lick(s, name, x, y, z, w, h, k):
    """One tongue of flame, w wide and h high, standing at (x, y, z)."""
    P = np.array([[(x - w / 2, y, z), (x + w / 2, y, z)], [(x - w / 2, y + h, z - .02), (x + w / 2, y + h, z - .02)]])
    k = k % 4
    a, b = (k / 4 + .004, (k + 1) / 4 - .004)
    grid(s, name, "licks", P, np.broadcast_to([0., 0, 1], P.shape), np.array([[(a, .004), (b, .004)], [(a, .996), (b, .996)]]) * LICK)


def furnace(q, glow):
    mid = (FURNACE["a"] + FURNACE["b"]) / 2
    s = Parts()

    class Flat:
        def __init__(self, z):
            self.z = z

        def __call__(self, x, y, deep=0.0):
            x, y = np.broadcast_arrays(np.asarray(x, float), np.asarray(y, float))
            return np.stack([x, y, np.full(x.shape, self.z) - deep], -1)

        def n(self, x, y):
            return np.broadcast_to([0., 0, 1], (*np.shape(x), 3))
    tap = math.radians(RUN["start"] - mid) * FURNACE["face"]
    w = 3.36
    hole = (tap - .72, tap + .72, .95, .58)
    F0 = Flat(0)
    arched(s, "furnace", "brickb", F0, -w, w, 0, 1.92, hole)
    reveal(s, "furnace", "slagged", F0, hole, 0, 0, .85, trim=(.26, .05, "firebrick"), floor=False)
    arched(s, "furnace", "slagged", Flat(-.80), tap - .8, tap + .8, 0, 1.6, (tap - .085, tap + .085, .10, .085))
    # the metal itself: it swells out of the hole and runs down the trough, higher in the middle than at the clay, which it wets unevenly
    n, m = 23, 9
    v, a = np.linspace(0, 1, n), np.linspace(-1, 1, m)
    z = -.99 + 1.05 * v
    half = np.interp(v, [0, .07, .16, 1], [.082, .10, .165, .205])
    lap = 1 + .06 * np.sin(11 * v + 1) * v + .035 * np.sin(27 * v)
    lap2 = 1 + .06 * np.sin(9 * v + 3) * v + .035 * np.sin(23 * v + 2)
    level = np.interp(v, [0, .05, .16, .5, 1], [.150, .125, .040, -.004, -.050]) + .004 * np.sin(17 * v) * v
    swell = np.interp(v, [0, .1, .3, 1], [.050, .046, .026, .017])
    side = np.where(a < 0, lap[:, None], lap2[:, None]) * a
    P = np.stack([tap + half[:, None] * side, level[:, None] + swell[:, None] * ((1 - a ** 2) ** .6 - .5) + .003 * np.sin(5 * a + 21 * v[:, None]) * (1 - a ** 2), np.repeat(z[:, None], m, 1)], -1)
    N = unit(np.cross(np.gradient(P, axis=1), np.gradient(P, axis=0)))
    N = N * np.sign(N[..., 1:2])
    along = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P[:, m // 2], axis=0), axis=1))])
    grid(s, "melt", "tapmelt", P, N, np.stack([np.repeat((a[None] + 1) * .2, n, 0), np.repeat(along[:, None], m, 1)], -1))
    plane(s, "furnace", "loam", (tap - .8, -.10, 0), (1.6, 0, 0), (0, .10, -.85))
    F1 = Flat(-.09)
    door = (1.05, 2.15, 2.72, .30)
    arched(s, "furnace", "brickb", F1, -w + .06, w - .06, 1.86, 3.42, door, sill=2.06)
    reveal(s, "furnace", "slagged", F1, door, 2.06, 0, .55, trim=(.22, .04, "firebrick"))
    mouth(s, "fire", (.98, 2.02, -.60), (1.24, 0, 0), (0, 1.08, 0))
    H = Heap(29)
    for i in range(26):
        H.lump((H.rng.uniform(1.10, 2.1), 2.08 + H.rng.uniform(0, .05), -H.rng.uniform(.12, .52)), H.rng.uniform(.6, 1.2) * np.array([.085, .055, .075]), .3)
    H.give(s, "coals", "charcoal")
    for i, (x, z, h) in enumerate(((1.22, -.44, .62), (1.45, -.28, .48), (1.70, -.40, .62), (1.93, -.22, .42), (2.05, -.46, .55))):
        lick(s, "fire", x, 2.09, z, .28, h, i)
    arched(s, "furnace", "brickb", Flat(-.18), -w + .12, w - .12, 3.36, FURNACE["high"])
    for k in (-1, 1):
        plane(s, "furnace", "brickb", (k * (w if k < 0 else w), 0, 0 if k > 0 else -1.2), (0, 0, -1.2 * k), (0, FURNACE["high"], 0))
    # shoulders and stack
    W, D, h = w - .12, -.18, FURNACE["high"]
    a, b = 1.35, -.42
    plane_ = [((-W, h, D), (2 * W, 0, 0), (0, .0, 0))]
    P = np.array([[(-W, h, D), (W, h, D)], [(-a, h + .95, b), (a, h + .95, b)]], float)
    n = unit(np.cross(P[0, 1] - P[0, 0], P[1, 0] - P[0, 0]))
    grid(s, "furnace", "brickb", P, np.broadcast_to(n, P.shape), np.array([[(-W, 0), (W, 0)], [(-a, .98), (a, .98)]]))
    for k in (-1, 1):
        P = np.array([[(k * W, h, D), (k * W, h, -1.3)], [(k * a, h + .95, b), (k * a, h + .95, -1.3)]], float)
        n = unit(np.cross(P[0, 1] - P[0, 0], P[1, 0] - P[0, 0]))
        n = n * np.sign(n[1])
        grid(s, "furnace", "brickb", P, np.broadcast_to(n, P.shape), np.array([[(0, 0), (1.1, 0)], [(0, 2.1), (1.1, 2.1)]]))
    block(s, "furnace", "brickb", (-a, a), (h + .85, 8.2), (-1.4, b), .02)
    # iron: bands with wedges, uprights
    for y, z in ((1.88, .02), (3.38, -.07), (4.9, -.16)):
        block(s, "furnaceiron", "blackiron", (-w - .03, w + .03), (y - .07, y + .07), (z - .1, z + .035), .008, under=True)
        for x in (-2.55, -1.95, .35, .75, 2.75):
            block(s, "furnaceiron", "handiron", (x - .035, x + .035), (y - .16, y + .16), (z, z + .075), .008, under=True, taper=.35)
    for x in (-3.12, -2.25, .55, 3.12):
        block(s, "furnaceiron", "blackiron", (x - .075, x + .075), (0, 5.55), (-.3, .055), .008)
        block(s, "furnaceiron", "blackiron", (x - .13, x + .13), (0, .10), (-.2, .13), .01)
    # charging door, drawn up on its chain
    block(s, "furnaceiron", "castplate", (1.0, 2.2), (2.98, 3.72), (-.17, -.02), .015, under=True)
    for x in (1.2, 2.0):
        rod(s, "furnaceiron", "blackiron", (x, 3.7, -.09), (1.6, 4.62, -.09), .014)
    rod(s, "furnaceiron", "blackiron", (1.6, 4.62, -.09), (1.6, 6.6, .02), .018)
    # the trough: two banks of clay, rounded by hand and burnt, from the tapping hole to the channel
    for k in (-1, 1):
        g = np.linspace(0, math.pi, 7)
        z = np.linspace(-.83, .07, 11)
        inner = np.interp(z, [-.83, .07], [.150, .195])
        wob = .010 * np.sin(13 * z + 2 * k) + .006 * np.sin(31 * z + k)
        top, low = np.interp(z, [-.83, .07], [.105, .070]) + .008 * np.sin(19 * z + 3 * k), np.interp(z, [-.83, .07], [-.02, -.115])
        c = .5 + .5 * np.cos(g)  # from the inside over the top to the outside
        P = np.stack([tap + k * (inner[:, None] + wob[:, None] + .125 * (1 - c)), low[:, None] + (top - low)[:, None] * np.sin(g) ** .7, np.repeat(z[:, None], 7, 1)], -1)
        N = unit(np.cross(np.gradient(P, axis=1), np.gradient(P, axis=0)))
        N = N * np.where((N * (P - np.array([1, 0, 1]) * P.mean((0, 1)) - [0, -.12, 0])).sum(-1).mean() < 0, -1, 1)
        w_ = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P[5], axis=0), axis=1))])
        grid(s, "furnace", "slagged", P if k > 0 else P, N, np.stack([np.repeat(z[:, None], 7, 1), np.repeat(w_[None], 11, 0)], -1))
    for step in ("near", "middle"):  # the same stones, from afar with a quarter of the faces
        H = Heap(21)
        for i in range(46):
            x = H.rng.choice([-1, 1]) * H.rng.uniform(.95, 2.9) + tap
            z = H.rng.uniform(.10, .75)
            k = H.rng.uniform(.5, 1.4) * (1.35 - z)
            H.stone((x, .05 * k, z), np.array([.19, .11, .16]) * k * 1.12, 200 + i, 2 if step == "near" else int(k > 1.0))
        H.give(s, "slag", "slag", only=step)
    # bars and ladle leaning at the side
    for i, (x, l) in enumerate(((2.55, 2.5), (2.72, 2.9), (2.9, 2.2))):
        rod(s, "furnacetools", "handiron", (x, .0, .55 + .05 * i), (x + .16, l, .10), .016, ends=True)
    to = place(q, s, mid, FURNACE["face"])
    glow.append(dict(name="tap", kind="AREA", at=to((tap, .55, .10)), to=to((tap, .2, 4)), power=420, colour=(1, .56, .25), size=(1.0, .8), spread=150))
    glow.append(dict(name="inner", kind="POINT", at=to((1.6, 2.42, -.14)), power=16, colour=(1, .50, .17), size=.10))
    glow.append(dict(name="charge", kind="AREA", at=to((1.6, 2.45, .02)), to=to((1.6, 1.6, 4)), power=520, colour=(1, .58, .27), size=(1.0, .75), spread=160))
    # wind from the blowing engine
    y, r = 4.30, 21.42
    g = np.radians(np.linspace(280.5, 322.9, 23))
    C = np.stack([r * np.sin(g), np.full(23, Y0 + y), -r * np.cos(g)], 1)
    tube(q, "wind", "ironpipe", C, .20, 12, up=(0, 1, 0))
    for a in np.arange(281.5, 322, 5):
        c = polar(a, r, y)
        d = np.array([math.cos(math.radians(a)), 0, math.sin(math.radians(a))])
        spun(q, "wind", "blackiron", [(.20, -.05), (.265, -.05), (.265, .05), (.20, .05)], c, d, 12)
    e = polar(280.5, r, y)
    o = unit(e - [0, Y0 + y, 0])
    p = [e, e + [0, -.12, 0], e - o * .25 + [0, -.7, 0], e - o * .7 + [0, -1.5, 0]]
    tube(q, "wind", "ironpipe", np.array(p), .20, 12, up=(math.cos(math.radians(280)), 0, math.sin(math.radians(280))))


def build(q, glow):
    floors(q)
    runner(q)
    pit(q)
    walls(q)
    girders(q)
    furnace(q, glow)
