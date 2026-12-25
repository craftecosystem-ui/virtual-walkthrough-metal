import json
import math
import sys

import numpy as np
from scipy.ndimage import gaussian_filter1d

import web
from common import arm, fitted, holder, stands, works_on
from form import BELLS, Form
from solid import Outline, Parts, around, ball, curve, faces, normals, soft, tube, turned
from thread_wall import CELL, LACE, bodies

ME = "thread"
F = Form(ME, thin=.17, bow=0.0)
OUT = BELLS / "shapes" / ME
O = Outline(F, [k * 45 for k in range(8)], 192)
C = (F.c[0], 0, F.c[1])
N, TAN, G_ = 40, .84, 10
V = np.r_[0, np.cumsum(np.hypot(np.diff(F.rin), np.diff(F.y)))]
PHI = np.r_[0, np.cumsum(np.diff(V) * .5 * (1 / F.rin[1:] + 1 / F.rin[:-1]))] * TAN / .955
g_ = np.arange(3600) * np.pi / 1800
SOFT = gaussian_filter1d(F.factor(g_), 24, mode="wrap")
fac = lambda a: np.interp(np.asarray(a) % (2 * np.pi), np.r_[g_, 2 * np.pi], np.r_[SOFT, SOFT[0]])
WEST = 285
SPIN, FLAT = 5.9, .0008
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


def aged(a, m, i, way=0):
    off = abs((math.degrees(a) + F.az - WEST + 180) % 360 - 180)
    near_, high_ = np.clip((92 - off) / 44, 0, 1), np.clip((19 - m) / 7, 0, 1)
    dice = math.sin(i * 12.9898 + m * 78.233 + way * 37.719) * 43758.5453
    return bool(near_ * high_ > .02 + .96 * (dice - math.floor(dice)))


def roll(P, n, by):
    T = np.gradient(P, axis=0)
    T /= np.maximum(np.linalg.norm(T, axis=1, keepdims=True), 1e-9)
    return n * math.cos(math.radians(by)) + np.cross(T, n) * math.sin(math.radians(by))


def strand(q, name, skin, P, rr, sides, n, a, m, i, way):
    one = Parts()
    tube(one, name, skin, P, rr, sides, up=roll(P, n, 13 * way if sides == 7 else 0))
    p, u, t, _ = one.p[(name, skin)][0]
    rows_, cols = len(P), sides + 1
    p, u, t = p.reshape(rows_, cols, 3), u.reshape(rows_, cols, 3), t.reshape(rows_, cols, 2)
    old_ = [aged(float(a[k]), 2 * (int(m[k] + 1e-6) // 2), i, way) for k in range(rows_ - 1)]
    k = 0
    while k < rows_ - 1:
        e = k + 1
        while e < rows_ - 1 and old_[e] == old_[k]:
            e += 1
        q.add(name, skin + "old" * old_[k], p[k:e + 1], u[k:e + 1], t[k:e + 1], faces(e + 1 - k, cols))
        k = e


def net(q):
    for lo, hi, name, k, sides, only in ((0, 6, "netlow", 8, 7, "near"), (6, 14, "netmid", 4, 4, "near"), (14, 21, "nethigh", 1, 4, "near"), (21, ROWS, "nethigh", 1, 3, "near"), (0, ROWS, "netfar", .5, 3, "far")):
        m = np.linspace(lo, hi, int((hi - lo) * k) + 1)
        q.only = only
        v = row(m)
        rr = thick(v)
        for i in range(N):
            for way, skin in ((1, "wound"), (-1, "bundle")):
                a = 2 * np.pi * (i + .5) / N + way * phi(v)
                P, n = spot(a, v, way * rr * .92 * np.cos(np.pi * m))
                strand(q, name, skin, P, rr, sides, n, a, m, i, way)
    q.only = None


def cells():
    wide = True
    for m in range(ROWS):
        wide = wide and 2 * np.pi * at(row(m))[0] / N >= .62 * LACE[0]
        for i in range(N):
            side = abs((i + (m + 1) / 2 + .5) * 8 / N % 1 - .5) * N / 8
            yield m, i, 2 * np.pi * (i + (m + 1) / 2 + .5) / N, m < ROWS - 1 and wide and not (m > 4 and m > 4.2 + 3.7 * (2.5 - side))


def openings():
    out = []
    for m, i, a0, closed in cells():
        if not closed:
            corners = [(a0, m - 1), (a0 + np.pi / N, m), (a0, m + 1), (a0 - np.pi / N, m)]
            P = spot([a for a, _ in corners], row([k for _, k in corners]))[0] - np.array(C)
            out.append([[round(float(v), 3) for v in p] for p, (_, k) in zip(P, corners) if k < ROWS])
    return {"why": "The sky is seen through the open cells of the net: that is the idea of this bell.", "outlines": out}


def patches(q):
    for m, i, a0, closed in cells():
        if not closed:
            continue
        big = m <= 1
        W, H = CELL if big else LACE
        lev = np.linspace(0, 1, 3) if m == 0 else np.linspace(-1, 1, 5 if m <= 4 else 3)
        col = i % 8 if m == 1 else 6 if m == 0 else (i * 3 + m * 5) % 8
        P, T, I, n0 = [], [], [], None
        rows_ = []
        for b in lev:
            x = np.array([-1, 0, 1] if m <= 14 else [-1, 1]) * (1 - abs(b)) if abs(b) < 1 else np.array([0.0])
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
            q.add("cells" if big else "lace", ("figures" if big else "lace") + "old" * aged(a0, m, i, 5), P + n0 * FLAT * e, n0 * e, T, I, L=L, chart=f"cell{m}-{i}-{e}")
    q.only = None


def figures(q):
    W, H = CELL
    q.only = "near"
    for k in range(8):
        for j, (P, r, z) in enumerate(bodies(k)):
            s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
            t = np.linspace(0, s[-1], max(3, int(s[-1] / .016)))
            x, y = np.interp(t, s, P[:, 0]), np.interp(t, s, P[:, 1])
            e = np.minimum(t, s[-1] - t)
            rr = r * 1.04 * np.sqrt(np.clip(1 - np.clip(1 - e / r, 0, 1) ** 2, 1e-5, 1))
            for i in range(k, N, 8):
                a0 = 2 * np.pi * (i + 1.5) / N
                C_, n = spot(a0 + x / (W / 2) * np.pi / N, np.interp((1 + y / (H / 2)) * np.pi / N, PHI, V))
                tube(q, "bodies", ("wound" if (i // 8 + k) % 2 else "bundle") + "old" * aged(a0, 1, i, 5), C_, rr, 5, up=roll(C_, n, (7 + j * SPIN % 21) * (1 if j % 2 else -1)), move=.11 * i)
    q.only = None


def lip(q):
    s = np.linspace(0, 2 * np.pi, 72 * 8 * 5 + 1)
    r0, y0 = float(F.rin[0]) + .02, F.lip + .115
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
            g = np.linspace(0, 2 * np.pi, G_ + 1)
            rings = np.array([(0, .034), (.58, .034), (1.0, -.010)]) * [r, 1]
            P = p + rings[:, 0][:, None, None] * (np.cos(g)[None, :, None] * side + np.sin(g)[None, :, None] * up) + rings[:, 1][:, None, None] * n
            M = normals(P)
            M = np.where((np.sum(M * n, -1) < -.2)[..., None], -M, M)
            M[0] = n
            T = np.stack([rings[:, :1] * np.cos(g) / r * .16, rings[:, :1] * np.sin(g) / r * .16], -1) + [.16 + .32 * ((i + m) % 2), .16]
            q.add("knots", "knot", P, M, T, faces(len(rings), G_ + 1), out=n, L=rings[:, :1, None] * np.stack([np.cos(g), np.sin(g)], -1)[None])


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
        P = np.stack([ringat(WREATH + .02 + .005 * e, HIGH - .46), ringat(WREATH + .005 * e, HIGH - .05)])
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
    R = F.floor_r
    rings = [(.27, 6), (.52, 12), (.78, 24), (1.0, 48)]
    for k in range(4):
        P, I, at_ = [np.zeros(2)], [], [(0, 0)]
        for share, n in rings:
            b = np.radians(90 * k + np.linspace(0, 90, n + 1))
            edge = (R - .014) * F.factor((b - math.radians(F.az)) % (2 * np.pi))
            r = edge if share == 1 else np.full(n + 1, share * R * .87)
            at_.append((len(P), n))
            P += list(np.stack([r * np.sin(b), r * np.cos(b)], 1))
        s, n = at_[1]
        I += [[0, s + i, s + i + 1] for i in range(n)]
        for (s, n), (o, m) in zip(at_[1:-1], at_[2:]):
            for i in range(n):
                I += [[s + i, o + 2 * i, o + 2 * i + 1], [s + i, o + 2 * i + 1, s + i + 1], [s + i + 1, o + 2 * i + 1, o + 2 * i + 2]]
        flat = np.array(P)
        c, s = math.cos(math.radians(90 * k)), math.sin(math.radians(90 * k))
        T = np.stack([flat[:, 0] * c - flat[:, 1] * s, flat[:, 0] * s + flat[:, 1] * c], 1)
        W = np.stack([flat[:, 0] + C[0], np.zeros(len(flat)), C[2] - flat[:, 1]], 1)
        q.add("floor", "floor", W, np.tile([0, 1, 0], (len(W), 1)), T, np.array(I), L=flat, chart="floor")
    O.sweep(q, "edge", "bundle", [(R, -.20), (R, -.01)])
    O.sweep(q, "edge2", "coil", curve([(R + .012, -.05), (R + .016, -.028), (R + .006, -.008), (R - .012, -.0025), (R - .075, -.012)], 3))
    O.sweep(q, "edge2", "coil", curve([(R - .06, -.42), (R + .012, -.33), (R + .03, -.24), (R - .004, -.17)], 5))
    for r, y0, y1 in ((1.22, 0, .15), (.84, .15, .30)):
        h = (y1 - y0) / 2
        prof = [(r - .05 + .036 * math.cos(g), y0 + h * (j + .5) + h * .5 * math.sin(g)) for j in range(2) for g in np.radians(np.linspace(-90, 90, 9))]
        turned(q, "dais", "bundle", prof, C, 56, scale=r)
        g = np.linspace(0, 2 * np.pi, 57)
        ring_ = np.stack([np.stack([k * np.sin(g), np.cos(g) * k], 1) for k in (r - .05, r * .55 if y1 < .2 else .30)])
        W = np.stack([ring_[..., 0] + C[0], np.full(ring_.shape[:2], y1), C[2] - ring_[..., 1]], -1)
        q.add("daistop", "coil", W, np.broadcast_to([0, 1, 0], W.shape), ring_, faces(2, 57))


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
        tube(q, "rail", "plait", p + [0, high, 0], .040, 7, up=out)
        tube(q, "rail", "wound", p + [0, high - .085, 0], .016, 5, up=out)
        tube(q, "rail", "wound", p + [0, .070, 0], .022, 5, up=out)
        for e in (1, -1):
            G = np.stack([p + [0, .075, 0], p + [0, high - .08, 0]]) + out * .005 * e
            q.add("rail-panel", "band", G, np.repeat(out[None] * e, 2, 0), np.stack([np.repeat((t / l[-1] * n * 1.2)[None], 2, 0), np.array([[.50], [1.30]]) + 0 * t[None]], -1), faces(2, len(t)), chart=f"rail{a}{e}")
        posts += [p[j] for j in range(0, len(p), 4)]
    prof = [(.052, 0), (.054, .030), (.034, .055), (.027, .30), (.030, .55), (.027, .80), (.036, .90), (.052, .945), (.050, 1.03), (.022, 1.06)]
    for p in posts:
        turned(q, "rail", "bundle", curve(prof, 1), tuple(p), 8, scale=.06)
        ball(q, "rail", "ring", p + [0, 1.10, 0], .046, 7, 5)
    return posts


def cups(q):
    lamps = []
    P = np.concatenate([around(O, 10.75, 1.34), np.array([[C[0] + 1.03 * math.sin(a), .15, C[2] - 1.03 * math.cos(a)] for a in np.arange(16) * np.pi / 8])])
    for x, y, z in P:
        turned(q, "cups", "ring", curve([(0, 0), (.032, 0), (.024, .012), (.034, .026), (.046, .040), (.040, .041), (.028, .030), (0, .026)], 2), (x, y, z), 7)
        lamps.append((x, y + .034, z))
    return lamps


HOLD = {3: (.0009, .010, .30, .55), 6: (.0026, .030, .20, .60), 7: (.0008, .012, .24, .60), 8: (.0017, .014, .20, .62), 9: (.0011, .016, .24, .66)}


FACE = 180 - float(np.mean(F.entrances()))
SLOPE = {5: 35}


def local(s, y):
    a = math.radians(FACE)
    R = np.array([[math.cos(a), 0, math.sin(a)], [0, 1, 0], [-math.sin(a), 0, math.cos(a)]])
    return R, np.array([s["x"], y, s["z"]])


def slab(q, s, y, line, z, thick_, wire):
    R, o = local(s, y)
    n = len(line)
    shut = np.vstack([line, line[:1]])
    mid = line.mean(0)
    for zz, e in ((z, 1), (z - thick_, -1)):
        P = np.stack([np.column_stack([shut, np.full(n + 1, zz)]), np.column_stack([np.repeat(mid[None], n + 1, 0), np.full(n + 1, zz)])]) @ R.T + o
        T = np.stack([shut, np.repeat(mid[None], n + 1, 0)]) + [.07 * s["spot"], .11 * s["spot"]]
        q.add("plates", "wax", P, np.broadcast_to(R @ np.array([0, 0, e]), P.shape), T, faces(2, n + 1))
    d = np.gradient(np.vstack([line[-1:], shut, line[1:2]]), axis=0)[1:-1]
    out = np.column_stack([d[:, 1], -d[:, 0], 0 * d[:, 0]])
    out *= np.sign(np.einsum("ij,ij->i", out[:, :2], shut - mid))[:, None]
    out /= np.linalg.norm(out, axis=1, keepdims=True)
    C_ = np.column_stack([shut, np.full(n + 1, z - thick_ / 2)]) + out * wire * .2
    tube(q, "plates", "wound", C_ @ R.T + o, max(wire, thick_ / 2 + .0006), 6, up=(out * .866 + [0, 0, .5]) @ R.T, closed=True)


def tablet(q, s, w, foot, r, z):
    top = s["y"] - foot + w["height"] + .024
    half = .88 * math.sqrt(max(r * r - (z - .008) ** 2, 1e-6))
    g = np.linspace(0, np.pi, 13)
    arch = np.column_stack([half * np.cos(g), top - half * .8 + half * .8 * np.sin(g)])
    low = np.array([(-half * .90, top * .28), (-half * .82, -.013), (0, -.013), (half * .82, -.013), (half * .90, top * .28)])
    slab(q, s, foot, np.vstack([arch, low]), z, .006, .0034)


def rest(q, s, w, y):
    R, o = local(s, y)
    a = math.radians(SLOPE[s["spot"]])
    half, up_, down = w["width"] / 2 + .004, .046, .0225
    fall = down * math.sin(a) + .005
    turn_ = lambda P: np.asarray(P, float) @ np.array([[1, 0, 0], [0, math.cos(a), -math.sin(a)], [0, math.sin(a), math.cos(a)]]).T @ R.T + o + [0, fall, 0]
    flat_ = lambda P: np.asarray(P, float) @ R.T + o + [0, fall, 0]
    zf, zb, yb = down * math.cos(a), -up_ * math.cos(a), up_ * math.sin(a)
    x = np.linspace(-half, half, 5)
    face = np.stack([np.column_stack([x, 0 * x - .0003, 0 * x + down]), np.column_stack([x, 0 * x - .0003, 0 * x - up_])])
    normal = turn_([[0, 1, 0]])[0] - turn_([[0, 0, 0]])[0]
    q.add("plates", "wax", turn_(face.reshape(-1, 3)).reshape(2, 5, 3), np.broadcast_to(normal, face.shape), np.stack([x[None] + 0 * face[..., 0], -face[..., 2]], -1), faces(2, 5))
    back = np.stack([np.column_stack([x, 0 * x + yb, 0 * x + zb]), np.column_stack([x, 0 * x - fall - .004, 0 * x + zb])])
    q.add("plates", "wax", flat_(back.reshape(-1, 3)).reshape(2, 5, 3), np.broadcast_to(R @ np.array([0, 0, -1.0]), back.shape), back[..., :2], faces(2, 5))
    front_ = np.stack([np.column_stack([x, 0 * x - down * math.sin(a), 0 * x + zf]), np.column_stack([x, 0 * x - fall - .004, 0 * x + zf])])
    q.add("plates", "wax", flat_(front_.reshape(-1, 3)).reshape(2, 5, 3), np.broadcast_to(R @ np.array([0, 0, 1.0]), front_.shape), front_[..., :2], faces(2, 5))
    for e in (-1, 1):
        side = np.array([[(e * half, yb, zb), (e * half, -down * math.sin(a), zf)], [(e * half, -fall - .004, zb), (e * half, -fall - .004, zf)]])
        q.add("plates", "wax", flat_(side.reshape(-1, 3)).reshape(2, 2, 3), np.broadcast_to(R @ np.array([e, 0, 0.0]), side.shape), side[..., [2, 1]], faces(2, 2))
    loop = np.array([(-half, down), (half, down), (half, -up_), (-half, -up_)])
    line = np.concatenate([np.linspace(loop[i], loop[(i + 1) % 4], 6)[:-1] for i in range(4)])
    line = np.vstack([line, line[:1]])
    tube(q, "plates", "wound", turn_(np.column_stack([line[:, 0], np.full(len(line), .0004), line[:, 1]])), .0028, 6, up=turn_(np.column_stack([line[:, 0] * 4, np.full(len(line), .5), line[:, 1] * 8])) - turn_(np.zeros((1, 3))), closed=True)
    P = np.fromfile(BELLS / "works" / w["id"] / "0.P", np.float32).reshape(-1, 3).astype(float)
    s["y"] = y + fall - float((P[:, 1] + P[:, 2] * math.tan(a)).min())


def bases(q, spots, works):
    for s in spots:
        w = works[s["spot"]]
        if not w or s["spot"] == 1:
            continue
        foot = s["y"]
        if w["height"] < .10:
            r, h = max(w["width"], w["depth"]) / 2 + (.019 if s["spot"] in SLOPE else .032), .072
            n = 3
            prof = [(r + .010 * (1 - k / n) - .006 + .0075 * math.cos(g), h * (k + .5) / n + h / n / 2 * math.sin(g)) for k in range(n) for g in np.radians(np.linspace(-80, 80, 5))]
            turned(q, "bases", "ring", prof, (s["x"], foot, s["z"]), 32)
            g = np.linspace(0, 2 * np.pi, 33)
            flat = np.stack([np.stack([k * np.sin(g), np.cos(g) * k], 1) for k in (r + .001, 0)])
            W = np.stack([flat[..., 0] + s["x"], np.full(flat.shape[:2], foot + h), s["z"] - flat[..., 1]], -1)
            q.add("bases", "wax", W, np.broadcast_to([0, 1, 0], W.shape), flat, faces(2, 33))
            s["y"] = foot + h
        back = -w["depth"] / 2
        if s["spot"] in HOLD:
            back = holder(q, s, w, FACE, *HOLD[s["spot"]])
        if s["spot"] in SLOPE:
            rest(q, s, w, s["y"])
        elif w["height"] < .10:
            tablet(q, s, w, foot + h, r, back - .0056)
        if not w.get("sacred"):
            s["arm"] = arm(q, F, s, w, s["spot"], foot, front=FACE)


def tidy(q):
    for (name, skin), parts in q.p.items():
        for i, (P, N_, T, I) in enumerate(parts):
            if name == "stands" and skin in ("stand", "standb", "standc"):
                wide = float(np.ptp(T[:, 0]))
                step = .05 if skin == "stand" else .10
                c = P[:, [0, 2]].mean(0)
                R = np.linalg.norm(P[:, [0, 2]] - c, axis=1)
                want = 2 * np.pi * np.sqrt(max(R.min(), R.max() * .30) * R.max())
                T = T * [max(1, round(want / step)) * step / max(wide, 1e-6), 1]
            elif name == "stands" and skin == "polish":
                T = P[:, [0, 2]] * [1, -1]
            elif skin == "pearl":
                k, a = np.pi / 2 * .014 - T[:, 1], T[:, 0] / .014
                T = np.stack([k * np.cos(a), k * np.sin(a)], 1) * .8
                if q.m[(name, skin)][i]["L"] is None:
                    q.m[(name, skin)][i]["L"] = np.asarray(parts[i][2], np.float32)
            else:
                continue
            parts[i] = (P, N_, np.asarray(T, np.float32), I)


if __name__ == "__main__":
    q = Parts()
    net(q)
    patches(q)
    figures(q)
    lip(q)
    hoops(q)
    knots(q)
    crown(q)
    big = wreath(q)
    floor(q)
    works = fitted(F)
    spots = stands(q, F, centre=(.36, .84, .30), forms={1: 0, 2: 0, 3: 1, 4: 2, 5: 0, 6: 1, 7: 2, 8: 1, 9: 0, 10: 2, 11: 1}, works=works, arms=False, riser=.08)
    bases(q, spots, works)
    fence(q, F.floor_r - .20)
    small = cups(q)
    tidy(q)
    q.save(OUT)
    near = [("netlow", .0095), ("bodies", .009), ("netmid", .015), ("nethigh", .026), ("cells", .01), ("lace", .02), ("lip", .0205), ("hoops", .021), ("ribs", .006), ("knots", .003), ("crown", .008), ("tassels", .005), ("wreath", .004), ("bowls", .003), ("ropes", .006), ("cups", .0045), ("rail", .008), ("stands", .003), ("arms", .0008), ("bases", .0007), ("holders", .0002), ("plates", .0006), ("dais", .004), ("edge", .012)]
    far = [("netfar", .001), ("lipfar", .001), ("cells", .05), ("lace", .05), ("lip", .03), ("hoops", .09), ("ribs", .05), ("crown", .05), ("wreath", .03), ("ropes", .03), ("rail", .016), ("stands", .022), ("dais", .03), ("edge", .05)]
    dense = [("floor", 44), ("stands", 42), ("dais", 42), ("rail-panel", 20), ("rail", 20), ("lip", 24), ("bodies", 14), ("netlow", 22), ("netfar", 4), ("lipfar", 4), ("netmid", 16), ("nethigh", 14), ("cells", 9), ("lace", 6), ("hoops", 14), ("ribs", 14), ("knots", 24), ("wreath", 18), ("bowls", 26), ("tassels", 18), ("cups", 30), ("arms", 28), ("bases", 40), ("holders", 60), ("plates", 60), ("crown", 14), ("ropes", 10), ("edge", 16)]
    middle = [("netlow", .03), ("bodies", .03), ("netmid", .03), ("nethigh", .04), ("cells", .03), ("lace", .05), ("lip", .035), ("hoops", .06), ("ribs", .03), ("knots", .02), ("crown", .03), ("tassels", .02), ("wreath", .015), ("bowls", .010), ("ropes", .02), ("cups", .008), ("rail", .016), ("stands", .008), ("arms", .003), ("bases", .002), ("holders", .0006), ("plates", .002), ("dais", .015), ("edge", .03)]
    web.export(ME, q, middle, far, dense, skip_far=("cups", "arms", "bases", "holders", "plates", "tassels", "bowls", "knots", "ropes", "wreathlace"), turn=80, turn_far=80)
    (OUT / "next/room.glb").replace(OUT / "next/mid.glb")
    web.export(ME, q, near, far, dense, skip_far=("cups", "arms", "bases", "holders", "plates", "tassels", "bowls", "knots", "ropes", "wreathlace"), turn=46, turn_far=80)
    from form import PLAN
    lights = [dict(kind="POINT", at=[p[0], p[1] + .05, p[2]], power="wreath", size=.03) for p in big[::2]]
    (OUT / "info.json").write_text(json.dumps(dict(centre=F.c.tolist(), openings=openings(), lantern=None, spotRing=[WREATH, HIGH - .02], lamps=small + big, big=len(big), stars=[], lights=lights, works=[{**w, "turn": round(FACE, 2)} for w in works_on(F, spots, works)], spots=spots, floor=F.floor_r, lip=F.lip, high=F.high, entrances=F.entrances())), encoding="utf-8")
    print("rows", ROWS, "lamps", len(small), len(big), [(w["spot"], w["id"]) for w in works_on(F, spots, works)])
