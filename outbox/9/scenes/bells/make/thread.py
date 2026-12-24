import json
import math
import sys

import numpy as np
from scipy.ndimage import gaussian_filter1d

import web
from common import disc_below, fitted, rail, stands, works_on
from form import BELLS, Form
from solid import Outline, Parts, around, ball, curve, faces, normals, soft, tube, turned
from thread_wall import CELL, LACE

ME = "thread"
F = Form(ME, thin=.17, bow=0.0)
OUT = BELLS / "shapes" / ME
O = Outline(F, [k * 45 for k in range(8)], 192)
C = (F.c[0], 0, F.c[1])
N, TAN = 40, .84
V = np.r_[0, np.cumsum(np.hypot(np.diff(F.rin), np.diff(F.y)))]
PHI = np.r_[0, np.cumsum(np.diff(V) * .5 * (1 / F.rin[1:] + 1 / F.rin[:-1]))] * TAN / .955
g_ = np.arange(3600) * np.pi / 1800
SOFT = gaussian_filter1d(F.factor(g_), 24, mode="wrap")
fac = lambda a: np.interp(np.asarray(a) % (2 * np.pi), np.r_[g_, 2 * np.pi], np.r_[SOFT, SOFT[0]])
ROWS = int(np.interp(-1.9, -F.rin, PHI) * N / np.pi)
row = lambda m: np.interp(np.asarray(m, float) * np.pi / N, PHI, V)
at = lambda v: (np.interp(v, V, F.rin), np.interp(v, V, F.y))
phi = lambda v: np.interp(v, V, PHI)
thick = lambda v: .043 * (at(v)[0] / F.rin[0]) ** .72


def spot(a, v, off=0.0):
    a, v = np.broadcast_arrays(np.asarray(a, float), np.asarray(v, float))

    def raw(a, v):
        r, y = at(v)
        R = r * fac(a)
        t = a + math.radians(F.az)
        return np.stack([F.c[0] + R * np.sin(t), y, F.c[1] - R * np.cos(t)], -1)

    e = .012
    P = raw(a, v)
    d = raw(a + e, v) - raw(a - e, v)
    u = raw(a, np.minimum(v + .04, V[-1])) - raw(a, np.maximum(v - .04, 0))
    n = np.cross(d, u)
    n /= np.maximum(np.linalg.norm(n, axis=-1, keepdims=True), 1e-12)
    c = P - np.array([F.c[0], 0, F.c[1]])
    c[..., 1] = 0
    n = np.where((np.sum(n * c, -1) > 0)[..., None], -n, n)
    return P + n * np.asarray(off)[..., None], n


def net(q):
    for lo, hi, name, k, sides, only in ((0, 6, "netlow", 8, 7, "near"), (6, 14, "netmid", 6, 5, "near"), (14, ROWS, "nethigh", 4, 5, "near"), (0, ROWS, "netfar", .5, 3, "far")):
        m = np.linspace(lo, hi, int((hi - lo) * k) + 1)
        q.only = only
        v = row(m)
        rr = thick(v)
        for i in range(N):
            for way, skin in ((1, "wound"), (-1, "bundle")):
                a = 2 * np.pi * (i + .5) / N + way * phi(v)
                P, n = spot(a, v, way * rr * .92 * np.cos(np.pi * m))
                tube(q, name, skin, P, rr, sides, up=n)
    q.only = None


def patches(q):
    for m in range(0, ROWS - 1):
        lo, hi = max(0, m - 1), m + 1
        big = m <= 1
        W, H = CELL if big else LACE
        lev = np.linspace(-1, 1, 5 if m <= 4 else 3)
        if m == 0:
            lev = np.linspace(0, 1, 3)
        for i in range(N):
            a0 = 2 * np.pi * (i + (m + 1) / 2 + .5) / N
            col, r_, flip = (i % 8, 0, 1) if m == 1 else ((6, 0, 1) if m == 0 else ((i * 3 + m * 5) % 8, 0, 1))
            P, T, I, n0 = [], [], [], None
            rows_ = []
            for b in lev:
                x = np.array([-1, 0, 1]) * (1 - abs(b)) if abs(b) < 1 else np.array([0.0])
                rows_.append((len(P), len(x)))
                v = np.interp((m + b) * np.pi / N, PHI, V)
                p, n = spot(a0 + x * np.pi / N, np.full(len(x), v))
                P += list(p)
                T += [((col % 4 + .5 + e * .5) * W, (1 - col // 4 + .5 + b * .5) * H) for e in x]
                n0 = n if n0 is None else np.concatenate([n0, n])
            for (s, k), (t, l) in zip(rows_[:-1], rows_[1:]):
                if k == 1:
                    I += [[s, t + j, t + j + 1] for j in range(l - 1)]
                elif l == 1:
                    I += [[s + j, s + j + 1, t] for j in range(k - 1)]
                else:
                    for j in range(k - 1):
                        I += [[s + j, s + j + 1, t + j + 1], [s + j, t + j + 1, t + j]]
            P, T, I = np.array(P), np.array(T), np.array(I)
            L = np.stack([T[:, 0] - (col % 4) * W, T[:, 1]], 1)
            for e in (1, -1):
                q.only = None if big else "far" if e < 0 and m > 9 else "near" if e > 0 else None
                q.add("cells" if big else "lace", "figures" if big else "lace", P + n0 * .006 * e, n0 * e, T, I, L=L, chart=f"cell{m}-{i}-{e}")
    q.only = None


def lip(q):
    s = np.linspace(0, 2 * np.pi, 72 * 8 * 5 + 1)
    r0, y0 = float(F.rin[0]) + .02, F.lip - .015
    R = r0 * F.factor(s)
    R = np.convolve(np.pad(R, 14, mode="wrap")[:-1], np.ones(28) / 28, mode="valid")[:len(s)]
    per = np.r_[0, np.cumsum(np.hypot(np.diff(R * np.sin(s)), np.diff(R * np.cos(s))))]
    n = int(round(per[-1] / .74))
    t = np.linspace(0, per[-1], n * 12 + 1)
    a = np.interp(t, per, s)
    R = np.interp(t, per, R)
    out = np.stack([np.sin(a + math.radians(F.az)), -np.cos(a + math.radians(F.az))], 1)
    for k in range(3):
        w = 2 * np.pi * (t * n / per[-1] / 1.0 / 2 + k / 3)
        P = np.stack([F.c[0] + out[:, 0] * (R + .020 + .062 * np.sin(2 * w)), y0 + .125 * np.sin(w), F.c[1] + out[:, 1] * (R + .020 + .062 * np.sin(2 * w))], 1)
        q.only = "near"
        tube(q, "lip", ("wound", "bundle", "wound")[k], P, .070, 6, up=np.stack([out[:, 0], 0 * a, out[:, 1]], 1))
    q.only = "far"
    tube(q, "lipfar", "wound", np.stack([F.c[0] + out[::36, 0] * R[::36], np.full(len(a[::36]), y0), F.c[1] + out[::36, 1] * R[::36]], 1), .16, 5, up=np.stack([out[::36, 0], 0 * a[::36], out[::36, 1]], 1))
    q.only = None


def hoops(q):
    for m, r in ((2, .046), (8, .042), (16, .036), (24, .028)):
        if m >= ROWS:
            continue
        a = np.linspace(0, 2 * np.pi, 40 * 6 + 1)
        P, n = spot(a, np.full(len(a), row(m)), np.full(len(a), thick(row(m)) * 1.9 + r))
        tube(q, "hoops", "plait", P, r * 1.35, 7, up=n, closed=True)
    v = np.linspace(.05, row(ROWS - 1), 90)
    for k in range(8):
        P, n = spot(np.full(len(v), k * np.pi / 4), v, np.full(len(v), .04))
        tube(q, "ribs", "plait", P, thick(v) * 1.75, 8, up=n)


def knots(q):
    for m in (1, 2, 3, 4, 5):
        v = float(row(m))
        r = (.165 if m % 2 else .125) * float(at(v)[0]) / F.rin[0]
        for i in range(N):
            a = 2 * np.pi * (i + (m + 1) / 2) / N
            p, n = spot(a, v, thick(v) * 1.75)
            side = np.cross([0, 1, 0], n)
            side /= np.linalg.norm(side)
            up = np.cross(n, side)
            if abs((a % (np.pi / 4)) - (np.pi / 4 if a % (np.pi / 4) > np.pi / 8 else 0)) < .02:
                p = p + n * .055
            g = np.linspace(0, 2 * np.pi, 13)
            rings = np.array([(0, .034), (.58, .034), (1.0, -.010)]) * [r, 1]
            P = p + rings[:, 0][:, None, None] * (np.cos(g)[None, :, None] * side + np.sin(g)[None, :, None] * up) + rings[:, 1][:, None, None] * n
            M = normals(P)
            M = np.where((np.sum(M * n, -1) < -.2)[..., None], -M, M)
            M[0] = n
            T = np.stack([rings[:, :1] * np.cos(g) / r * .16, rings[:, :1] * np.sin(g) / r * .16], -1) + [.16 + .32 * ((i + m) % 2), .16]
            q.add("knots", "knot", P, M, T, faces(len(rings), 13), out=n, L=rings[:, :1, None] * np.stack([np.cos(g), np.sin(g)], -1)[None])


def crown(q):
    v = float(row(ROWS - 1))
    r, y = at(v)
    top = F.lip + F.high
    turned(q, "crown", "coil", curve([(r + .12, y - .10), (r + .02, y - .12), (r - .08, y - .06), (r - .10, y + .04)], 6), C, 96)
    turned(q, "crown", "bundle", curve([(r - .06, y + .05), (r * .72, y + .20), (r * .38, y + .30), (.16, y + .34), (0, y + .34)], 7), C, 96, outward=False, scale=1.0)
    g = np.linspace(0, 2 * np.pi, 13)
    for i in range(12):
        a = g[i]
        p = np.array([C[0] + (r - .10) * math.sin(a), y - .07, C[2] - (r - .10) * math.cos(a)])
        tube(q, "tassels", "wound", np.stack([p, p - [0, .16, 0]]), .012, 6)
        ball(q, "tassels", "ring", p - [0, .22, 0], .060, 8, 6)
    return y


WREATH, HIGH = 3.35, 6.35


def wreath(q):
    a = np.linspace(0, 2 * np.pi, 24 * 6 + 1)
    ringat = lambda r, y: np.stack([C[0] + r * np.sin(a), np.full(len(a), y), C[2] - r * np.cos(a)], 1)
    up = np.stack([np.sin(a), 0 * a, -np.cos(a)], 1)
    tube(q, "wreath", "plait", ringat(WREATH, HIGH), .072, 12, up=up, closed=True)
    tube(q, "wreath", "wound", ringat(WREATH + .02, HIGH - .46), .030, 8, up=up, closed=True)
    for e in (1, -1):
        P = np.stack([ringat(WREATH + .02, HIGH - .46), ringat(WREATH, HIGH - .05)])
        W = 2 * np.pi * WREATH
        k = round(W / (LACE[0] * .5))
        T = np.stack([np.repeat((a / (2 * np.pi) * 40 * .60)[None], 2, 0), np.array([[0.0], [.45]]) + 0 * a[None]], -1)
        q.add("wreathlace", "band", P, np.repeat(up[None] * e, 2, 0), T, faces(2, len(a)), L=T, chart=f"band{e}")
    lamps = []
    for i in range(24):
        b = 2 * np.pi * (i + .5) / 24
        d = np.array([math.sin(b), 0, -math.cos(b)])
        p = np.array([C[0], HIGH, C[2]]) + d * WREATH
        turned(q, "bowls", "ring", curve([(0, .062), (.020, .064), (.040, .070), (.058, .092), (.064, .108), (.058, .109), (.046, .092), (0, .084)], 3), tuple(p), 12)
        lamps.append((p[0], p[1] + .086, p[2]))
        ball(q, "tassels", "ring", p - [0, .585, 0] + d * .02, .046, 8, 6)
        tube(q, "tassels", "wound", np.stack([p - [0, .46, 0] + d * .02, p - [0, .55, 0] + d * .02]), .008, 5)
    v = float(row(17))
    for i in range(8):
        b = np.pi / 4 * i
        p1, n = spot(b, v, .10)
        p0 = np.array([C[0] + WREATH * math.sin(b + math.radians(F.az)), HIGH + .04, C[2] - WREATH * math.cos(b + math.radians(F.az))])
        t = np.linspace(0, 1, 12)[:, None]
        P = p0 * (1 - t) + p1 * t - np.array([0, 1, 0]) * (4 * t * (1 - t)) * .16
        tube(q, "ropes", "plait", P, .026, 6)
    return lamps


def floor(q):
    for k in range(4):
        b = np.radians(90 * k + np.linspace(0, 90, 41))
        rel = (b - math.radians(F.az)) % (2 * np.pi)
        r = F.floor_r * F.factor(rel)
        P = np.stack([np.r_[0, r * np.sin(b)], np.zeros(42), np.r_[0, -r * np.cos(b)]], 1)
        flat = np.stack([P[:, 0], -P[:, 2]], 1)
        c, s = math.cos(math.radians(90 * k)), math.sin(math.radians(90 * k))
        T = np.stack([flat[:, 0] * c - flat[:, 1] * s, flat[:, 0] * s + flat[:, 1] * c], 1)
        q.add("floor", "floor", P + C, np.tile([0, 1, 0], (42, 1)), T, np.array([[0, i, i + 1] for i in range(1, 41)]), L=flat, chart="floor")
    disc_below(q, O, F, "coil", "bundle")
    for r, y0, y1 in ((1.22, 0, .15), (.84, .15, .30)):
        h = (y1 - y0) / 2
        prof = [(r - .05 + .036 * math.cos(g), y0 + h * (j + .5) + h * .5 * math.sin(g)) for j in range(2) for g in np.radians(np.linspace(-90, 90, 9))]
        turned(q, "dais", "bundle", prof, C, 56, scale=r)
        turned(q, "daistop", "coil", [(r - .05, y1), (r * .55 if y1 < .2 else .30, y1)], C, 56, scale=r * .8)


def fence(q, r, high=.98, open_=1.25):
    s = np.linspace(0, 2 * np.pi, 7201)
    P = O.rim(r, s, 0.0)
    per = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
    shut = np.ones(len(s), bool)
    for b in F.entrances():
        u = np.array([math.sin(math.radians(b)), -math.cos(math.radians(b))])
        d = P[:, [0, 2]] - F.c
        shut &= ~((d @ u > 0) & (np.abs(d @ np.array([-u[1], u[0]])) < open_))
    k = np.flatnonzero(np.diff(shut.astype(int)) != 0)
    cuts = [c + 1 for c in k]
    runs = [(a, b) for a, b in zip(cuts, cuts[1:] + [cuts[0] + 7200]) if shut[(a + 5) % 7200]]
    posts = []
    for a, b in runs:
        i = np.arange(a, b)
        w = np.concatenate([P[:-1]] * 2)[i]
        l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(w, axis=0), axis=1))]
        n = max(1, int(round(l[-1] / 1.55)))
        t = np.linspace(0, l[-1], n * 4 + 1)
        p = np.stack([np.interp(t, l, w[:, j]) for j in range(3)], 1)
        out = p - np.array([F.c[0], 0, F.c[1]])
        out /= np.linalg.norm(out, axis=1, keepdims=True)
        tube(q, "rail", "plait", p + [0, high, 0], .040, 8, up=out)
        tube(q, "rail", "wound", p + [0, high - .085, 0], .016, 6, up=out)
        tube(q, "rail", "wound", p + [0, .070, 0], .022, 6, up=out)
        for e in (1, -1):
            G = np.stack([p + [0, .075, 0], p + [0, high - .08, 0]])
            q.add("rail-panel", "band", G, np.repeat(out[None] * e, 2, 0), np.stack([np.repeat((t / l[-1] * n * 1.2)[None], 2, 0), np.array([[.50], [1.30]]) + 0 * t[None]], -1), faces(2, len(t)), chart=f"rail{a}{e}")
        posts += [p[j] for j in range(0, len(p), 4)]
    prof = [(.052, 0), (.054, .030), (.034, .055), (.027, .30), (.030, .55), (.027, .80), (.036, .90), (.052, .945), (.050, 1.03), (.022, 1.06)]
    for p in posts:
        turned(q, "rail", "bundle", curve(prof, 1), tuple(p), 8, scale=.06)
        ball(q, "rail", "ring", p + [0, 1.10, 0], .046, 8, 6)
    return posts


def cups(q):
    lamps = []
    P = np.concatenate([around(O, 10.75, 1.34), np.array([[C[0] + 1.03 * math.sin(a), .15, C[2] - 1.03 * math.cos(a)] for a in np.arange(16) * np.pi / 8])])
    for x, y, z in P:
        turned(q, "cups", "ring", curve([(0, 0), (.032, 0), (.024, .012), (.034, .026), (.046, .040), (.040, .041), (.028, .030), (0, .026)], 2), (x, y, z), 8)
        lamps.append((x, y + .034, z))
    return lamps


if __name__ == "__main__":
    q = Parts()
    net(q)
    patches(q)
    lip(q)
    hoops(q)
    knots(q)
    crown(q)
    big = wreath(q)
    floor(q)
    works = fitted(F)
    spots = stands(q, F, centre=(.36, .84, .30), forms={1: 0, 2: 0, 3: 1, 4: 2, 5: 0, 6: 1, 7: 2, 8: 1, 9: 0, 10: 2, 11: 1}, works=works, arms=True, riser=.08)
    fence(q, F.floor_r - .20)
    small = cups(q)
    q.save(OUT)
    near = [("netlow", .0055), ("netmid", .009), ("nethigh", .012), ("cells", .01), ("lace", .02), ("lip", .016), ("hoops", .018), ("ribs", .006), ("knots", .003), ("crown", .008), ("tassels", .005), ("wreath", .004), ("bowls", .003), ("ropes", .006), ("cups", .003), ("rail", .004), ("stands", .0024), ("arms", .0008), ("dais", .004), ("edge", .012)]
    far = [("netfar", .001), ("lipfar", .001), ("cells", .05), ("lace", .05), ("lip", .03), ("hoops", .09), ("ribs", .05), ("crown", .05), ("wreath", .03), ("ropes", .03), ("rail", .03), ("stands", .016), ("dais", .03), ("edge", .05)]
    dense = [("floor", 44), ("stands", 42), ("dais", 42), ("rail-panel", 20), ("rail", 20), ("lip", 24), ("netlow", 22), ("netfar", 4), ("lipfar", 4), ("netmid", 16), ("nethigh", 14), ("cells", 9), ("lace", 6), ("hoops", 14), ("ribs", 14), ("knots", 24), ("wreath", 18), ("bowls", 26), ("tassels", 18), ("cups", 30), ("arms", 28), ("crown", 14), ("ropes", 10), ("edge", 16)]
    web.export(ME, q, near, far, dense, skip_far=("cups", "arms", "tassels", "bowls", "knots", "ropes", "wreathlace"), turn=46, turn_far=80)
    from form import PLAN
    lights = [dict(kind="POINT", at=[p[0], p[1] + .05, p[2]], power="wreath", size=.03) for p in big[::2]]
    (OUT / "info.json").write_text(json.dumps(dict(centre=F.c.tolist(), lantern=None, lamps=small + big, big=len(big), stars=[], lights=lights, works=works_on(F, spots, works), spots=spots, floor=F.floor_r, lip=F.lip, high=F.high, entrances=F.entrances())), encoding="utf-8")
    print("rows", ROWS, "lamps", len(small), len(big), [(w["spot"], w["id"]) for w in works_on(F, spots, works)])
