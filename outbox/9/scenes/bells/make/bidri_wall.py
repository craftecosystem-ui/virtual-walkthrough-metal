import json
import math
import sys
import time

import numpy as np
from PIL import Image, ImageDraw

import sky
from form import Facets
from kit import BELLS, DISC, HEART, KITE, LOTUS, RING, ROUND, Sheet, bez, blade, blend, bud, clear, dots, draw_leaf, flower, grape, iris, petal, poppy, ribbon, spine, tendril, turn, vineleaf

F = Facets("bidri")
PX, WIDE, HIGH = .0032, 9.6, 18.8
OUT = BELLS / "skins/bidri"
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
half = lambda v: float(np.interp(v, F.v, F.w))
KINDS = ["rose", "poppy", "rose", "rose", "rose", "iris", "vine", "iris"]
SORTS = [
    dict(n=8, heart=1.0, rows=2, fat=1.0, m=0.0), dict(n=6, heart=.0, rows=2, fat=1.05, m=.42), dict(n=12, heart=.3, rows=3, fat=1.0, m=.0), dict(n=5, heart=1.0, rows=3, fat=.98, m=.0),
    dict(n=16, heart=0, rows=2, fat=1.05, m=.40), dict(n=7, heart=.8, rows=2, fat=1.0, m=.05), dict(n=10, heart=0, rows=3, fat=1.0, m=.35), dict(n=9, heart=.6, rows=2, fat=1.02, m=.12),
]
K = np.stack([np.cos(np.linspace(0, 2 * np.pi, 25)[:-1]), np.sin(np.linspace(0, 2 * np.pi, 25)[:-1])], 1)
FIELD, TOP, SEAM = 1.36, 8.0, 7.4


def level(s, v, w, kind="s", inset=.10):
    h = half(v) - inset
    s.line([(-h, v), (h, v)], w, kind, mark=True)


def hem(kind):
    s = Sheet(-4.6, -.05, 9.2, 1.6, .0012, 60 + kind)
    s.nib = .9
    for v, w in ((.075, .016), (.245, .016), (1.035, .016), (1.245, .012)):
        level(s, v, w)
    h = half(.16) - .11
    s.mode = "ground"
    n = int(round(2 * h / .13))
    keep = len(s.items)
    for i in range(n):
        x = -h + (i + .5) * 2 * h / n
        if x < 0:
            continue
        s.poly(RING * .043 + (x, .16), "s")
        for j in range(8):
            s.poly(turn(petal(.030, .0085, LOTUS, .006), j * math.pi / 4, (x, .16)), "k", mark=False)
        s.poly(DISC * .0042 + (x, .16), "b", mark=False)
    s.mode = "sheet"
    h = half(1.12) - .11
    n = int(round(2 * h / .150))
    for i in range(n):
        x = -h + (i + .5) * 2 * h / n
        if x < 0:
            continue
        s.poly(turn(petal(.155, .062, LOTUS), 0, (x, 1.060)), "s")
        s.line(turn(petal(.118, .044, LOTUS), 0, (x, 1.076)), .0022, "e")
        s.poly(turn(petal(.090, .024, LOTUS), 0, (x, 1.074)), "b" if i % 4 == 0 else "k", mark=False)
        if i % 4:
            s.poly(turn(petal(.056, .012, LOTUS), 0, (x, 1.090)), "s", mark=False)
        if i < n - 1:
            c = (x + h / n, 1.205)
            s.poly(DISC * .010 + c, "s")
            s.line([(c[0], 1.075), (c[0], 1.19)], .0042, "s")
    mid = .64
    h = half(mid) - .16
    if kind == 0:
        n = 11
        P = 2 * h / n
        s.strand(np.stack([np.linspace(0, h, 60), np.full(60, mid)], 1), .020, .020)
        for i in range(n // 2, n):
            c = -h + (i + .5) * P
            if i < n - 1:
                x = c + P / 2
                for e in (1, -1):
                    for g in (1, -1):
                        draw_leaf(s, (x - e * .012, mid + g * .012), (0 if e > 0 else math.pi) + e * g * .62, .215, -e * g * .75, .30, 3, need=-1)
                s.poly(RING * .030 + (x, mid), "b")
                for g in (1, -1):
                    bud(s, np.array([x, mid + g * .035]), g * math.pi / 2, .17, need=-1)
                    for e in (1, -1):
                        s.poly(RING[::2] * .011 + (x + e * .10, mid + g * .285), "s")
                    s.poly(RING[::2] * .015 + (x, mid + g * .285), "s")
        for i in range(n // 2, n):
            c = -h + (i + .5) * P
            R = .215 if i % 2 == 0 else .175
            s.poly(RING * (R + .012) + (c, mid), "k")
            flower(s, (c, mid), R, n=8 if i % 2 == 0 else 6, m=.05 if i % 2 == 0 else .42, rot=math.pi / 2, rows=3 if i % 2 == 0 else 2, heart=.8, veins=False)
    else:
        n = 7
        P = 2 * h / n
        for i in range(n // 2, n):
            c = -h + (i + .5) * P
            W, H = P * .5 - .115, .325
            g = np.linspace(0, 2 * np.pi, 241)
            C, S_ = np.cos(g), np.sin(g)
            r = (np.abs(C) ** 3.4 + np.abs(S_) ** 3.4) ** (-1 / 3.4)
            r = r * (1 + .11 * np.exp(-(np.minimum(np.abs(g % math.pi), math.pi - g % math.pi) / .16) ** 2) - .05 * np.exp(-((np.abs(np.abs(C) - .86)) / .05) ** 2))
            O = np.stack([C * W * r, S_ * H * r], 1) + (c, mid)
            s.poly((O - (c, mid)) * [1.055, 1.085] + (c, mid), "s", tag=150)
            s.poly((O - (c, mid)) * [1.028, 1.045] + (c, mid), "k", mark=False)
            s.mode = "ground"
            s.poly(O, "s", tag=110)
            s.mode = "sheet"
            cut = len(s.items)
            f = (poppy, iris, flower)[i % 3]
            b = np.array([c, mid - .262])
            for e, L, a in ((0, .275, 0), (1, .20, .62), (-1, .20, -.62)):
                p = b + (e * .215, .255 if e == 0 else .175)
                q = bez(b, b + (e * .02, .10), p - (math.sin(a) * .10, math.cos(a) * .10), p, 16)
                s.strand(q, .011, .008, kind="k", mark=False)
                if f is flower:
                    flower(s, p + (0, .06), .115 if e == 0 else .085, n=8 if e == 0 else 6, heart=.6, rows=2, veins=False, heartmetal="b", mark=False)
                else:
                    f(s, p, math.pi / 2 - a, L if f is iris else L * .82, mark=False)
            for e in (1, -1):
                for a, L in ((1.14, .29), (.74, .17), (1.50, .20)):
                    O2, P2, n2, w2, t2 = __import__("kit").leaf(b + (e * .01, .015), math.pi / 2 - e * a, L, e * -.9, .21, 5, .28)
                    s.poly(O2, "k", mark=False)
                    s.line(P2[4:34], .0032, "s")
                    for j in range(8, 32, 5):
                        for side in (1, -1):
                            s.line(np.stack([P2[j], P2[j + 3] + side * n2[j + 3] * w2[j + 3] * .55]), .0018, "s")
        for i in range(n // 2, n):
            c = -h + (i + .5) * P
            if i < n - 1:
                x = c + P / 2
                flower(s, (x, mid), .088, n=8, heart=.9, rot=math.pi / 2, rows=2, veins=False)
                for g in (1, -1):
                    s.strand(np.array([[x, mid + g * .10], [x, mid + g * .17]]), .009, .006)
                    bud(s, np.array([x, mid + g * .165]), g * math.pi / 2, .15, need=-1)
                    for e in (1, -1):
                        draw_leaf(s, (x, mid + g * .145), g * math.pi / 2 - e * g * 1.0, .115, e * g * .8, .3, 3, need=-1)
    rails(s)
    return s


def rails(s):
    v = np.linspace(.30, 15.4, 260)
    for off, w in ((.085, .014),):
        x = np.interp(v, F.v, F.w) - off
        for q in (-1, 1):
            s.line(np.stack([q * x, v], 1), w, "s", mark=True)
    v = np.arange(FIELD, 9.6, .16)
    for i, y in enumerate(v):
        r = .024 * (1 - .55 * (y - FIELD) / 8.3)
        for q in (-1, 1):
            s.poly(K[::2] * r + (q * (half(y) - .145), y), "s")


VASES = [
    [(.30, 0), (.30, .05), (.13, .12), (.12, .20), (.40, .38), (.50, .62), (.42, .84), (.20, .98), (.15, 1.08), (.27, 1.16), (.29, 1.21)],
    [(.26, 0), (.28, .06), (.10, .16), (.24, .30), (.43, .50), (.46, .70), (.32, .90), (.13, 1.02), (.12, 1.12), (.24, 1.19), (.25, 1.24)],
    [(.32, 0), (.32, .05), (.18, .10), (.38, .24), (.54, .48), (.52, .66), (.34, .84), (.18, .94), (.16, 1.04), (.31, 1.13), (.33, 1.18)],
    [(.55, 0), (.55, .05), (.42, .10), (.40, .16), (.66, .28), (.78, .44), (.76, .56), (.70, .62), (.80, .68), (.82, .73)],
    [(.38, 0), (.38, .05), (.24, .10), (.22, .15), (.44, .28), (.52, .42), (.50, .52), (.45, .58), (.55, .63), (.56, .68)],
    [(.24, 0), (.26, .05), (.09, .14), (.09, .26), (.32, .40), (.44, .62), (.36, .86), (.16, 1.00), (.13, 1.12), (.22, 1.20), (.25, 1.25)],
    [(.34, 0), (.34, .05), (.12, .11), (.10, .22), (.20, .30), (.56, .42), (.60, .58), (.44, .70), (.26, .80), (.24, .92), (.38, 1.04), (.40, 1.09)],
    [(.28, 0), (.28, .05), (.15, .11), (.17, .20), (.33, .36), (.36, .62), (.30, .88), (.17, 1.00), (.13, 1.14), (.17, 1.24), (.31, 1.31), (.33, 1.36)],
]


def vase(s, sort, k, front=False):
    from scipy.interpolate import PchipInterpolator
    b = FIELD + .05
    q = np.array(VASES[k])
    t = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]
    f = np.linspace(0, t[-1], 110)
    x, y = PchipInterpolator(t, q[:, 0])(f), PchipInterpolator(t, q[:, 1])(f)
    P = np.concatenate([np.stack([x, y + b], 1), np.stack([-x, y + b], 1)[::-1]])
    if front:
        s.poly(np.concatenate([np.stack([x + .05, y + b], 1), np.stack([-x - .05, y + b], 1)[::-1]]) + (0, 0), "k")
    s.mode = "ground"
    s.poly(P, "s", grow=.05, tag=190)
    s.mode = "sheet"
    wide = lambda h: float(np.interp(h, y, x))
    i = int(np.argmax(x))
    belly, top = float(y[i]), float(y[-1])
    neck = [float(y[j]) for j in range(2, len(x) - 2) if x[j] < x[j - 1] and x[j] <= x[j + 1]]
    low, high = (neck[0] if neck else .12), (neck[-1] if len(neck) > 1 else top - .10)
    row = lambda h, w=.013, kind="k", in_=.0: s.line([(-wide(h) + in_, b + h), (wide(h) - in_, b + h)], w, kind)
    for h in (low + .02, high - .02, .055, top - .045):
        row(h)
    y0, y1 = low + .06, high - .06
    curveat = lambda u, h: np.array([wide(h) * math.sin(u * math.pi / 2), b + h])
    if k % 8 in (0, 5):
        row(belly - .15), row(belly + .15)
        n = 9
        w = wide(belly)
        for i in range(n):
            u = -1 + 2 * (i + .5) / n
            c, z = w * math.sin(u * math.pi / 2) * .97, math.cos(u * math.pi / 2)
            s.poly(turn(petal(.24, .052 * z + .006, LOTUS), 0, (c, b + belly - .12)), "k", mark=False)
            s.poly(turn(petal(.17, .030 * z + .003, LOTUS), 0, (c, b + belly - .09)), "s", mark=False)
        for i in range(-4, 5):
            for g, h in ((y0, belly - .17), (belly + .17, y1)):
                v = np.linspace(g, h, 9)
                s.line(np.stack([curveat(i / 5, q) for q in v]), .009)
    elif k % 8 in (1, 7):
        for i in range(-5, 6):
            v = np.linspace(y0, y1, 26)
            for e in (1, -1):
                s.line(np.stack([curveat(np.clip((i + e * (h - y0) / (y1 - y0) * 3.2) / 5, -1, 1), h) for h in v]), .0085)
        h = belly
        for i in range(-2, 3):
            c = curveat(i / 2.9, h)
            z = math.cos(i / 2.9 * math.pi / 2)
            s.poly(RING * [.080 * z + .01, .080] + c, "k", mark=False)
            for j in range(8):
                s.poly(turn(petal(.062, .020, HEART), j * math.pi / 4) * [z, 1] + c, "s", mark=False)
            s.poly(RING * [.014 * z, .014] + c, "b", mark=False)
    elif k % 8 in (2, 6):
        row(belly - .17), row(belly + .13)
        for i in range(-3, 4):
            c = curveat(i / 3.8, belly - .02)
            z = math.cos(i / 3.8 * math.pi / 2)
            for j in range(3):
                a = (j - 1) * .55
                O = turn(petal(.085 if j == 1 else .070, .024, HEART, .03), -a)
                s.poly(O * [z, 1] + c + (0, .0), "k", mark=False)
            s.line(np.array([c - (0, .115), c + (0, .03)]), .008)
            for e in (1, -1):
                s.poly(turn(petal(.075, .016, LOTUS), -e * .95) * [z, 1] + c - (0, .11), "k", mark=False)
        v = np.linspace(-1, 1, 90)
        for g in (belly + .16, y0 + .04):
            if y0 < g < y1:
                s.line(np.stack([wide(g) * v * .97, b + g + .022 * np.cos(v * 26)], 1), .009)
        for i in range(-6, 7):
            v = np.linspace(belly + .20, y1, 9)
            s.line(np.stack([curveat(i / 7, h) for h in v]), .008)
    else:
        for i in range(-6, 7):
            v = np.linspace(y0, y1, 14)
            C = np.stack([curveat(i / 6.6, h) for h in v])
            s.line(C, .011)
            if i < 6:
                D = np.stack([curveat((i + .5) / 6.6, h) for h in np.linspace(y0 + .04, y1 - .04, 12)])
                s.poly(ribbon(D, .030 * math.cos((i + .5) / 6.6 * math.pi / 2) + .006, .010), "k", mark=False)
                s.line(D[1:-3], .0042, "s")
    v = np.linspace(-1, 1, 15)
    for u in v[1:-1]:
        s.poly(DISC * .011 + (u * wide(top - .02) * .97, b + top - .020), "k", mark=False)
        s.poly(DISC * .010 + (u * wide(.028) * .97, b + .028), "k", mark=False)
    return b + top


class Ring:
    def __init__(self, c, r, up=None):
        self.c, self.r, self.up = np.array(c, float), r, up
        self.s, self.a, self.kids = -1, math.pi, []


def pack(rng, top, first, target):
    lim = lambda y: half(y) - .24
    R = [Ring((first + .10, FIELD + first + .20), first)]
    fits = lambda c, r: c[0] - r > .05 and c[0] + r < lim(c[1]) and c[1] - r > FIELD + .10 and all(np.hypot(*(c - q.c)) > r + q.r - 1e-4 for q in R)

    def spots(i):
        a, out = R[i], []
        want = target(a.c[1]) * rng.uniform(.84, 1.16)
        for _ in range(3):
            pass
        for r in (want, want * .74, want * .52):
            for th in np.linspace(-math.pi, math.pi, 121):
                c = a.c + (a.r + r) * np.array([math.cos(th), math.sin(th)])
                r2 = min(r, target(c[1]) * 1.2)
                c = a.c + (a.r + r2) * np.array([math.cos(th), math.sin(th)])
                if c[1] < top and fits(c, r2):
                    near = min([c[0] - r2 - .05, lim(c[1]) - c[0] - r2, c[1] - r2 - FIELD - .10] + [np.hypot(*(c - q.c)) - r2 - q.r for q in R if q is not a])
                    out.append((near * 3 + c[1] * .10 - r2 * .8, c, r2))
        return min(out, key=lambda q: q[0]) if out else None

    i = 0
    while i < len(R) and len(R) < 90:
        q = spots(i)
        if q is None:
            i += 1
            continue
        R.append(Ring(q[1], q[2], R[i]))
        R[i].kids.append(R[-1])
    for q in R[1:]:
        q.s = -q.up.s
        d = q.up.c - q.c
        q.a = math.atan2(d[1], d[0])
    return R


def scroll(s, q, sort, rng, base):
    m = float(smooth(5.0, 8.0, q.c[1]))
    fade = float(smooth(5.4, 7.8, q.c[1]))
    full = 2 * math.pi * 1.12
    eye = .46 + .12 * m
    rad = lambda t: q.r * (.97 - (.97 - eye) * (t / full) ** 1.25)
    at = lambda t: q.c + rad(t)[..., None] * np.stack([np.cos(q.a + q.s * t), np.sin(q.a + q.s * t)], -1)
    q.at = at
    thick = max(.012, .052 * q.r ** .8)
    if q.up is None:
        start = np.array(base)
        t0 = .55
        p, d = at(np.array(t0)), at(np.array(t0 + .02)) - at(np.array(t0))
        d /= np.linalg.norm(d)
        lead = bez(start, start + [0, (p[1] - start[1]) * .45], p - d * q.r * .45, p, 26)
    else:
        u = q.up
        away = (u.s * (math.atan2(*(q.c - u.c)[::-1]) - u.a)) % (2 * math.pi)
        from_ = max(.12, away - .95)
        a, b = u.at(np.array(from_)), u.at(np.array(from_ + .02))
        da = (b - a) / np.linalg.norm(b - a)
        t0 = .62
        p = at(np.array(t0))
        d = at(np.array(t0 + .02)) - p
        d /= np.linalg.norm(d)
        L = np.linalg.norm(p - a)
        lead = bez(a, a + da * L * .42, p - d * L * .38, p, 26)
    t = np.linspace(t0, full, 80)
    path = np.concatenate([lead, at(t)[1:]])
    grow = 1 - .55 * fade
    if q.c[1] < 7.5:
        s.strand(path, thick * grow, thick * .34 * grow, .8)
    R = q.r * eye * (1 - .06 * fade) * .93
    if sort.get("kind") == "vine" and m < .42:
        for e in (1, -1):
            vineleaf(s, q.c + (e * R * .22, R * .42), math.pi / 2 - e * .95, R * .78, need=.55)
        grape(s, q.c + (0, R * .84), -math.pi / 2, R * 1.78)
        return t0, full, thick, m, fade
    flower(s, q.c, R, n=sort["n"] if m < .5 else 8, m=min(1.0, sort["m"] + m * 1.15), rot=rng.uniform(0, 6.28), rows=sort["rows"] if m < .35 else 2, heart=sort["heart"], fat=sort["fat"])
    return t0, full, thick, m, fade


def leaves(s, q, info, rng, sort):
    t0, full, thick, m, fade = info
    if q.c[1] > 7.4:
        return
    step = .46
    t = t0 - .25
    i = 0
    while t < full * .95:
        p, p2 = q.at(np.array(max(t, .02))), q.at(np.array(max(t, .02) + .02))
        d = p2 - p
        a = math.atan2(d[1], d[0])
        k = 1 - .45 * max(0, t) / full
        for side, size in (((1, .56), (-1, .30)) if i % 2 else ((1, .40), (-1, .44))):
            out = -q.s * side
            L = q.r * size * k * rng.uniform(.88, 1.14) * (1 - .3 * fade)
            if L > .10 and sort.get("kind") == "vine":
                g = a + out * rng.uniform(.75, 1.1)
                d_ = np.array([math.cos(g), math.sin(g)])
                if vineleaf(s, p + d_ * L * .34, g, L * .80, need=.96, shrink=5):
                    s.strand(np.stack([p, p + d_ * L * .32]), .012, .009, mark=False)
                elif i % 3 == 0:
                    tendril(s, p + d_ * .02, g, L * 1.5, out, .009)
            elif L > .055:
                draw_leaf(s, p + thick * .3 * out * np.array([-d[1], d[0]]) / np.linalg.norm(d), a + out * rng.uniform(.62, .86), L, -out * rng.uniform(.7, 1.25), .27, 5 if L > .4 else 4 if L > .22 else 3, .32, need=.985, shrink=5)
        t += step * (1 + .2 * rng.random())
        i += 1


def fill(s, sort, rng, axis, y0, y1, least, most=520, cap=.30):
    n = 0
    ys = s.y0 + np.arange(s.occ.size[1]) * s.cell
    xs = s.x0 + np.arange(s.occ.size[0]) * s.cell
    edge = np.interp(ys, F.v, F.w)[:, None] - .175 - np.abs(xs)[None]
    span = (ys < y0) | (ys > y1)
    j = int(round((0 - s.x0) / s.cell))
    while n < most:
        e = np.minimum(clear(s), edge)
        e[span] = 0
        need = (least * (1 + 1.1 * smooth(5.2, 7.2, ys)))[:, None]
        if axis:
            i = int(np.argmax(e[:, j] - need[:, 0]))
            r = e[i, j]
            best, c = r - need[i, 0], (0.0, ys[i])
        else:
            e = np.minimum(e, np.maximum(xs[None] - .012, 0))
            i, jj = np.unravel_index(int(np.argmax(e - need)), e.shape)
            r = e[i, jj]
            best, c = r - need[i, 0], (xs[jj], ys[i])
        if best <= 0:
            return n
        n += 1
        m = float(smooth(4.6, 7.4, c[1]))
        rot = math.pi / 2 if axis else rng.uniform(0, 6.28)
        r = min(r, cap)
        dice = rng.random()
        if r > .075:
            a = rng.uniform(0, 6.28)
            back = lambda q: np.array(c) - q * np.array([math.cos(a), math.sin(a)])
            if m < .5 and axis and r > .11:
                a = math.pi / 2
                if bud(s, back(r * .80), a, r * 1.5, need=.7):
                    continue
            kind = sort.get("kind")
            if m < .5 and not axis and r > .085 and kind in ("poppy", "iris") and dice < .40:
                a = math.pi / 2 + rng.uniform(-.5, .5)
                if (poppy if kind == "poppy" else iris)(s, back(r * .78), a, r * (1.55 if kind == "poppy" else 1.75), need=.80):
                    continue
            if m < .55 and not axis and kind == "vine" and dice < .62:
                if vineleaf(s, back(r * .30), a, r * 1.15, need=.94):
                    continue
            if m < .55 and not axis and dice < .52:
                if draw_leaf(s, back(r * .98), a - .45, r * 2.05, .9, .27, 5 if r > .16 else 4, .32, need=.93):
                    continue
            if m < .45 and not axis and dice < .74:
                if bud(s, back(r * .72), a, r * 1.42, need=.80):
                    continue
            flower(s, c, r * .84, n=sort["n"] if r > .16 and sort["n"] < 11 else 6 if m < .4 else 8, m=min(1.0, sort["m"] + m * 1.15), rot=rot, rows=2 if r > .15 else 1, heart=sort["heart"], fat=sort["fat"], veins=r > .2)
        elif r > .046:
            a = rng.uniform(0, 6.28) if not axis else math.pi / 2
            if m < .5:
                O = turn(petal(r * 1.72, r * .50, LOTUS), a - math.pi / 2, np.array(c) - r * .84 * np.array([math.cos(a), math.sin(a)]))
                s.poly(O, "s")
            else:
                flower(s, c, r * .85, n=8, m=1, rot=rot)
        else:
            dots(s, c, r * .46, 1)
    return n


def sparks(s, sort, rng):
    ys = s.y0 + np.arange(s.occ.size[1]) * s.cell
    xs = s.x0 + np.arange(s.occ.size[0]) * s.cell
    edge = np.interp(ys, F.v, F.w)[:, None] - .16 - np.abs(xs)[None]
    e = np.minimum(clear(s), edge)
    X, Y = np.meshgrid(xs, ys)
    n = 0
    for _ in range(9000):
        y = TOP - 1.4 + 5.6 * rng.random() ** 1.25
        if rng.random() > 1 - float(smooth(TOP - .4, TOP + 4.2, y)):
            continue
        x = rng.uniform(-1, 1) * (half(y) - .2)
        t = float(smooth(TOP - 1.4, TOP + 3.6, y))
        r = (.20 - .145 * t) * float(np.exp(rng.normal(-.25, .45)))
        r = min(r, .24)
        both = y - r < SEAM
        x = abs(x) if both else x
        i, j = int((y - s.y0) / s.cell), int((x - s.x0) / s.cell)
        if e[i, j] < r * 1.12 or both and x < r * 1.1:
            continue
        keep = len(s.items)
        m = float(np.clip(.52 + .6 * smooth(TOP - 1.4, TOP + 1.2, y) + rng.normal(0, .08), .4, 1))
        if r < .035:
            s.poly(turn(petal(r, r * .36, KITE), 0, (x, y)), "s")
            dots(s, (x, y), r * .5, 1)
        else:
            flower(s, (x, y), r, n=8, m=m, rot=math.pi / 2 if m >= 1 else rng.uniform(0, 6.28), rows=2 if r > .10 else 1, heart=0, veins=False)
        for x in (x, -x) if both else (x,):
            j = int((x - s.x0) / s.cell)
            i0, i1, j0, j1 = max(0, i - 70), i + 70, max(0, j - 70), j + 70
            e[i0:i1, j0:j1] = np.minimum(e[i0:i1, j0:j1], np.hypot(X[i0:i1, j0:j1] - x, Y[i0:i1, j0:j1] - y) - r)
        if both:
            s.mirror(keep)
        n += 1
    return n


def crown(s):
    v0 = 17.15
    n = 3
    for i in range(n):
        a, y, w = F.at(v0)
        x = (i - (n - 1) / 2) * 2 * w / n
        L, W = 1.05, w / n * .90
        P = petal(L, W, LOTUS)
        P = P * [1, 1]
        sq = np.interp(v0 + P[:, 1], F.v, F.w) / w
        s.poly(np.stack([(x + P[:, 0]) * sq, v0 + P[:, 1]], 1), "s")
        Q = petal(L * .62, W * .5, LOTUS, .12)
        sq = np.interp(v0 + Q[:, 1], F.v, F.w) / w
        s.poly(np.stack([(x + Q[:, 0]) * sq, v0 + Q[:, 1]], 1), "k")
        Q = petal(L * .50, W * .34, LOTUS, .17)
        sq = np.interp(v0 + Q[:, 1], F.v, F.w) / w
        s.poly(np.stack([(x + Q[:, 0]) * sq, v0 + Q[:, 1]], 1), "b", mark=False)
    level(s, v0 - .10, .014, inset=.05)
    h = half(v0 - .2) - .06
    k = int(round(2 * h / .11))
    for i in range(k):
        s.poly(K[::2] * .030 + (-h + (i + .5) * 2 * h / k, v0 - .2), "s")
    level(s, v0 - .30, .014, inset=.05)


def heavens(s, k, sort, rng):
    a = sky.stars(6.4)
    a = a[a[:, 1] > 8]
    kk, u, v = F.project(a[:, 0], a[:, 1])
    on = kk == k
    out = []
    lamps = []
    order = np.argsort(a[on, 2])
    e = clear(s)
    for (az, alt, mag, bv, hr), x, y in zip(a[on][order], u[on][order], v[on][order]):
        r = float(np.interp(mag, [-1.5, 0, 1, 2, 3, 4, 5, 6.4], [.52, .40, .31, .225, .155, .098, .056, .032]))
        if y < SEAM + r * 1.3 + .05 or abs(x) > half(y) - .17 or y > 16.8:
            continue
        if mag < 2.7:
            r = min(r, half(y) - .13 - abs(x))
            s.items[s.lit:] = [q for q in s.items[s.lit:] if np.hypot(*(np.asarray(q[1], float).reshape(-1, 2).mean(0) - (x, y))) > r * 1.22]
            ImageDraw.Draw(s.occ).ellipse([(x - r * 1.22 - s.x0) / s.cell, (y - r * 1.22 - s.y0) / s.cell, (x + r * 1.22 - s.x0) / s.cell, (y + r * 1.22 - s.y0) / s.cell], fill=0)
            e = clear(s)
        keep = float(smooth(5.6, 8.4, y))
        room = float(e[min(e.shape[0] - 1, int((y - s.y0) / s.cell)), min(e.shape[1] - 1, int((x - s.x0) / s.cell))])
        if room < r * 1.05:
            if room < .02 or mag > 3.5:
                continue
            r = room * .9
        if mag < 2.55:
            lamps.append((float(x), float(y), float(mag), float(bv), int(hr)))
        warm = bv > 1.2
        if r > .05:
            flower(s, (x, y), r, 8, 1.0, rot=math.pi / 2 + rng.uniform(-.12, .12), heartmetal="b")
            if warm:
                for it in range(len(s.items) - 1, len(s.items) - 12, -1):
                    if s.items[it][2] == "s" and s.items[it][0] == "p":
                        s.items[it] = (*s.items[it][:2], "b", *s.items[it][3:])
        elif r > .024:
            for j in range(2):
                P = petal(r, r * .36, KITE)
                for i in range(2):
                    s.poly(turn(P, j * math.pi / 2 + i * math.pi, (x, y)), "b" if warm else "s")
        else:
            s.poly(K[::3] * r + (x, y), "b" if warm else "s")
        if r > .05:
            e = np.minimum(e, np.hypot(*(np.meshgrid(s.x0 + np.arange(e.shape[1]) * s.cell - x, s.y0 + np.arange(e.shape[0]) * s.cell - y))) - r)
    g = rng.normal(0, 1, (60000, 2))
    l = rng.uniform(0, 360, len(g))
    b = g[:, 0] * (4.2 + 3.0 * np.abs(np.sin(np.radians(l * 1.7)))) + 1.6 * np.sin(np.radians(l * 3.1))
    keep = rng.random(len(l)) < .35 + .4 * np.sin(np.radians(l * 5 + 40)) ** 2
    az, alt = sky.horizon(*sky.galactic(l[keep], b[keep]))
    up = alt > 14
    kk, u, v = F.project(az[up], alt[up])
    q = (kk == k) & (v > SEAM + .06) & (v < 16.8) & (np.abs(u) < np.interp(v, F.v, F.w) - .16)
    q &= rng.random(len(q)) < smooth(6.6, 10.0, v)
    e = clear(s)
    n = 0
    far = rng.random((900, 2)) * [2, 9.5] + [-1, SEAM + .06]
    u, v = np.r_[u[q], far[:, 0] * (np.interp(far[:, 1], F.v, F.w) - .16)], np.r_[v[q], far[:, 1]]
    q = np.r_[np.ones(len(u) - 900, bool), rng.random(900) < np.interp(far[:, 1], F.v, F.w) / 3.6 * .75]
    for x, y in zip(u[q], v[q]):
        i, j = int((y - s.y0) / s.cell), int((x - s.x0) / s.cell)
        if i < e.shape[0] and j < e.shape[1] and e[i, j] > .03:
            s.poly(K[::4] * float(rng.uniform(.0075, .0165)) + (x, y), "s")
            n += 1
    lon = np.arange(0, 360, .62)
    az, alt = sky.horizon(*sky.ecliptic(lon))
    up = alt > 12
    kk, u, v = F.project(np.where(up, az, 0), np.where(up, alt, 80))
    e = clear(s)
    for i in range(len(lon)):
        if up[i] and kk[i] == k and 8.4 < v[i] < 16.7 and abs(u[i]) < half(v[i]) - .12 and e[int((v[i] - s.y0) / s.cell), int((u[i] - s.x0) / s.cell)] > .02:
            s.poly(K[::3] * .0085 + (u[i], v[i]), "b")
    return lamps, n


def compose_vase(s, k, sort, rng):
    top = vase(s, sort, k)
    crown(s)
    keep = len(s.items)
    size = 1.18 + .10 * math.sin(k * 2.1)
    rings = pack(rng, TOP, size, lambda y: float(np.interp(y, [1.4, 2.8, 4.0, 5.2, 6.4, 7.6, 8.4], [1.0, .92, .74, .56, .42, .30, .22])))
    info = [scroll(s, q, sort, rng, (.05, top + .01)) for q in rings]
    for q, i in zip(rings, info):
        leaves(s, q, i, rng, sort)
    s.mirror(keep)
    fill(s, sort, rng, True, FIELD + 1.2, TOP - .6, .05, 60)
    keep = len(s.items)
    fill(s, sort, rng, False, FIELD, TOP - 1.0, .034)
    s.mirror(keep)


def stem(s, P, w0, w1, sort, rng, size, every=.42, first=.5, spread=.75):
    P = np.asarray(P)
    s.strand(P, w0, w1)
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
    t, i = first, 0
    while t < d[-1] * .93:
        p = np.array([np.interp(t, d, P[:, j]) for j in (0, 1)])
        q = np.array([np.interp(t + .02, d, P[:, j]) for j in (0, 1)])
        a = math.atan2(*(q - p)[::-1])
        e = 1 if i % 2 else -1
        k = 1 - .55 * t / d[-1]
        draw_leaf(s, p, a + e * spread, size * k * rng.uniform(.9, 1.15), -e * rng.uniform(.6, 1.1), .25, 5, .30, need=.96, shrink=5)
        t += every * (1 - .35 * t / d[-1])
        i += 1


def bouquet(s, k, sort, rng, kind):
    top = vase(s, sort, k)
    crown(s)
    keep = len(s.items)
    wide = VASES[k][-1][0]
    big = poppy if kind == "poppy" else iris
    spec = [(0.0, 7.0, .74 if kind == "poppy" else .92, 0.0), (1.20, 5.85, .56, .22), (2.28, 6.20, .52, .55), (1.85, 4.30, .50, .42), (2.92, 4.75, .46, .72), (2.95, 3.05, .42, .88)]
    if kind == "iris":
        spec = [(x, y, z * (1.0 if i == 0 else 1.28), w) for i, (x, y, z, w) in enumerate(spec)]
    lines = []
    s.right = True
    for i, (x, y, size, out) in enumerate(spec):
        p0 = np.array([out * wide * .62, top - .01])
        y1 = min(y, TOP - .9)
        lean = .28 * (i % 2 * 2 - 1) if x else 0
        P = bez(p0, p0 + (x * .10, (y1 - top) * .42), (x + lean * .5, top + (y1 - top) * .48), (x, y1), 70)
        d = P[-1] - P[-5]
        a = math.atan2(d[1], d[0])
        if kind == "poppy":
            big(s, P[-1] - d * .1, a, size, n=7 if i % 2 == 0 else 5, open_=1.28 if i % 2 == 0 else 1.10)
        else:
            big(s, P[-1] - d * .1, a, size)
        lines.append((P, size))
    for i, (P, size) in enumerate(lines):
        w = .050 * size / .6 + .008
        s.strand(P, w, w * .62)
        for h, e in ((.36, 1), (.52, -1), (.66, 1), (.80, -1)):
            if i == 0 and e < 0:
                continue
            j = int(h * 69)
            p, g = P[j], math.atan2(*(P[j + 1] - P[j])[::-1])
            L = size * 1.15 * (1.1 - h * .5)
            q = bez(p, p + L * .35 * np.array([math.cos(g + e * .5), math.sin(g + e * .5)]), p + L * .7 * np.array([math.cos(g + e * .75), math.sin(g + e * .75)]), p + L * np.array([math.cos(g + e * .55), math.sin(g + e * .55)]), 20)
            c = math.atan2(*(q[-1] - q[-3])[::-1])
            z = size * (.62 if h < .6 else .46)
            ok = big(s, q[-1], c, z, need=.97) if h < .7 else bud(s, q[-1], c, z, need=.97)
            if ok:
                s.strand(q, w * .55, w * .38)
        if kind == "iris":
            for h, e in ((.12, 1), (.24, -1), (.40, 1)):
                j = int(h * 69)
                for L in (1.35, 1.0, .7):
                    B = turn(__import__("kit").curl(petal(L, .052, LOTUS), -e * .55 / L), math.atan2(*(P[j + 1] - P[j])[::-1]) - math.pi / 2 - e * .30 * -1, P[j])
                    if s.free(B[4:-2]) > .96 and B[:, 0].min() > -.02:
                        s.poly(B, "s")
                        s.line(B[2:len(B) // 2], .004, "e")
                        break
        else:
            stem(s, P, w, w * .6, sort, rng, .60 * size / .6, every=.50, first=.55, strand=False)
    base = FIELD + .03
    for x, h, z in ((.92, .86, .25), (1.52, 1.18, .29), (2.22, .92, .25), (2.95, 1.12, .27), (3.62, .82, .22)):
        q = bez((x, base), (x + .06, base + h * .4), (x - .05, base + h * .7), (x + .02, base + h), 20)
        if big(s, q[-1], math.pi / 2, z * (1.0 if kind == "poppy" else 1.2), need=.95):
            s.strand(q, .032, .020)
        for e in (-1, 1):
            if kind == "iris":
                for g, L in ((.10, h * .92), (.28, h * .70), (.52, h * .48)):
                    B = turn(__import__("kit").curl(petal(L, .036, LOTUS), e * .7 / L), -e * g, (x + e * .015, base))
                    if s.free(B[3:-2]) > .90:
                        s.poly(B, "s")
                        s.line(B[2:len(B) // 2], .0035, "e")
            else:
                draw_leaf(s, (x, base + .03), math.pi / 2 - e * .55, h * .62, -e * .9, .17, 5, .24, need=.9, shrink=4)
    s.right = False
    s.mirror(keep)
    keep = len(s.items)
    fill(s, dict(sort, n=6), rng, False, FIELD, TOP - 1.2, .052, 260)
    s.mirror(keep)


def stem(s, P, w0, w1, sort, rng, size, every=.42, first=.5, spread=.75, strand=True):
    P = np.asarray(P)
    if strand:
        s.strand(P, w0, w1)
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
    t, i = first, 0
    while t < d[-1] * .93:
        p = np.array([np.interp(t, d, P[:, j]) for j in (0, 1)])
        q = np.array([np.interp(t + .02, d, P[:, j]) for j in (0, 1)])
        a = math.atan2(*(q - p)[::-1])
        e = 1 if i % 2 else -1
        k = 1 - .55 * t / d[-1]
        draw_leaf(s, p, a + e * spread, size * k * rng.uniform(.9, 1.15), -e * rng.uniform(.6, 1.1), .25, 5, .30, need=.96, shrink=5)
        t += every * (1 - .35 * t / d[-1])
        i += 1


def compose_lattice(s, k, sort, rng):
    crown(s)
    kind = sort.get("kind")
    n, H, rows = 4, 1.60, 8
    y0 = FIELD + .06
    X = lambda q, y: q * (half(y) - .20)
    for j in range(rows):
        for i in range(n + 1):
            for e in (-1, 1):
                q0 = -1 + 2 * (i + (.5 if j % 2 else 0)) / n
                t = np.linspace(0, 1, 40)
                q = q0 + e / n * (.5 - .5 * np.cos(np.pi * t))
                y = y0 + (j + t) * H / 2
                ok = np.abs(q) <= 1.001
                if ok.sum() < 6 or y[0] > TOP - 1.2:
                    continue
                w = .056 * float(1 - .72 * smooth(4.2, TOP - .6, y.mean()))
                P = np.stack([[X(a, b) for a, b in zip(q[ok], y[ok])], y[ok]], 1)
                if kind == "iris" and w > .02:
                    g = np.gradient(P, axis=0)
                    g = np.stack([-g[:, 1], g[:, 0]], 1) / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9)
                    for z in (-1, 1):
                        s.strand(P + g * w * .52 * z, w * .38, w * .38)
                    for v in range(3, len(P) - 2, 5):
                        s.poly(DISC * w * .20 + P[v], "s")
                    continue
                s.strand(P, w, w)
                if w > .024:
                    s.line(P, w * .16)
    for j in range(1, rows + 1):
        for i in range(n + 1):
            q0 = -1 + 2 * (i + (.5 if j % 2 else 0)) / n
            y = y0 + j * H / 2
            if abs(q0) > 1.001 or y > TOP - .5:
                continue
            r = .105 * float(1 - .5 * smooth(4, TOP, y))
            s.poly(K * (r + .012) + (X(q0, y), y), "k")
            flower(s, (X(q0, y), y), r, n=8, m=min(1, float(smooth(4.4, 7.2, y)) * 1.1), rot=math.pi / 2, rows=1, veins=False)
    for j in range(-1, rows):
        for i in range(n + 1):
            q0 = -1 + 2 * (i + (.5 if j % 2 == 0 else 0)) / n
            y = y0 + (j + 1) * H / 2
            if abs(q0) > 1.001 or y > TOP - .4 or y < y0 + .2:
                continue
            m = float(smooth(4.0, 7.0, y))
            z = half(y) / 3.75
            c = np.array([X(q0, y), y])
            sides = (-1, 1) if abs(q0) < .99 else (-1,) if q0 > 0 else (1,)
            if m > .62:
                if abs(q0) < .99:
                    flower(s, c, .26 * z, n=8, m=min(1.0, .5 + m * .6), rot=math.pi / 2, rows=2, heart=0, veins=False)
                continue
            b = c - (0, .57)
            k2 = 1 - .30 * m
            if abs(q0) < .99:
                f = c + (0, .13)
                R = .345 * z * k2
                s.strand(bez(b, b + (.02, .18), f - (.02, .5), f - (0, R * .8), 20), .034, .022)
            for e in sides:
                p = c + (e * .52 * z, -.03) if len(sides) > 1 else c + (e * .34, .10)
                q = bez(b, b + (e * .05, .22), p + (-e * .16, -.30), p, 22)
                g = math.atan2(*(q[-1] - q[-3])[::-1])
                bud(s, p, g, .30 * z * k2, need=-1)
                s.strand(q, .024, .014)
                draw_leaf(s, b + (e * .02, .02), math.pi / 2 - e * 1.05, .50 * z * k2, e * -1.0, .24, 5, .28, need=-1)
                draw_leaf(s, q[9], math.atan2(*(q[11] - q[9])[::-1]) + e * .85, .24 * z * k2, -e * .8, .28, 4, need=-1)
                draw_leaf(s, q[14], math.atan2(*(q[16] - q[14])[::-1]) - e * .85, .19 * z * k2, e * .8, .28, 3, need=-1)
            if abs(q0) < .99 and kind == "iris" and m < .55:
                iris(s, f - (0, R * .98), math.pi / 2, R * 2.15)
            elif abs(q0) < .99:
                flower(s, f, R, n=sort["n"] if m < .4 else 8, m=min(1.0, sort["m"] + m * 1.05), rot=math.pi / 2, rows=sort["rows"] if m < .5 else 2, heart=sort["heart"], fat=sort["fat"])
    top = vase(s, sort, k, front=True)
    for x, h, z in ((0, .46, .19), (.30, .33, .155), (-.30, .33, .155)):
        c = np.array([x, top + h])
        s.poly(RING * z * 1.28 + c, "k")
    for x, h, z in ((0, .46, .19), (.30, .33, .155), (-.30, .33, .155)):
        c = np.array([x, top + h])
        s.strand(bez((x * .3, top), (x * .35, top + h * .4), c - (0, z * 1.2), c - (0, z * .7), 12), .022, .014)
        if kind == "iris":
            poppy(s, c - (0, z * .75), math.pi / 2 - x * 1.6, z * 1.6)
        else:
            flower(s, c, z, n=sort["n"], rows=2, heart=sort["heart"], rot=math.pi / 2)
    keep = len(s.items)
    fill(s, dict(sort, n=6), rng, False, FIELD + 4.6, TOP - .8, .05, 60)
    s.mirror(keep)
    keep = len(s.items)
    fill(s, dict(sort, n=6, kind=None), rng, False, FIELD + .1, FIELD + 4.6, .135, 80, cap=.085)
    s.mirror(keep)


def compose_tree(s, k, sort, rng):
    crown(s)
    base = FIELD + .02
    t = np.linspace(0, 1, 50)
    trunk = np.stack([0 * t, base + 5.6 * t], 1)
    w = .40 * (1 - t) ** 1.5 + .045
    w = w + .55 * np.exp(-t / .035)
    s.poly(np.concatenate([trunk - np.stack([w / 2, 0 * t], 1), (trunk + np.stack([w / 2, 0 * t], 1))[::-1]]), "s")
    for q in np.linspace(-.42, .42, 9):
        s.line(np.stack([q * w[4:44] + .012 * np.sin(t[4:44] * 40 + q * 9), trunk[4:44, 1]], 1), .010 if abs(q) in (.21, .0) else .0065, "k" if abs(abs(q) - .21) < .01 else "e")
    vase(s, sort, k, front=True)
    flower(s, (0, base + 5.86), .27, n=8, m=.75, rot=math.pi / 2, rows=2)
    keep = len(s.items)
    ends = []
    for h, a, L, b in ((.27, 1.30, 3.65, .95), (.40, 1.12, 3.35, .72), (.53, .95, 2.95, .62), (.66, .78, 2.45, .52), (.79, .80, 1.75, .55), (.90, .72, 1.20, .50)):
        p = np.array([0, base + 5.6 * h])
        P, ang, _ = spine(p, math.pi / 2 - a, L, b, 60, 1.3)
        lim = np.array([half(y) - .34 for y in P[:, 1]])
        n = int((P[:, 0] < lim).sum())
        P, ang = P[:n], ang[:n]
        fade = float(smooth(4.8, 7.6, P[-1, 1]))
        s.strand(P, .105 * (1 - .5 * fade), .030)
        ends.append((P[-1], ang[-1], .34 - .12 * fade))
        d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
        v, i = .55, 0
        while v < d[-1] - .25:
            j = int(np.searchsorted(d, v))
            e = 1 if i % 2 else -1
            l = (.74 - .26 * v / d[-1]) * (1 - .25 * fade)
            Q, g, _ = spine(P[j], ang[j] + e * .85, l, -e * .75, 24)
            if abs(Q[-1, 0]) < half(Q[-1, 1]) - .30 and Q[-1, 0] > .12:
                ends.append((Q[-1], g[-1], (.245 - .06 * v / d[-1]) * (1 - .3 * fade)))
                s.strand(Q, .042 * (1 - .4 * fade), .018)
                draw_leaf(s, Q[9], g[9] + e * .8, .26, -e * .8, .27, 4, need=.95, shrink=4)
            v += .50
            i += 1
    for p, a, R in ends:
        m = float(smooth(4.6, 7.6, p[1]))
        c = p + R * .55 * np.array([math.cos(a), math.sin(a)])
        O = K * R * .9 + c
        for _ in range(4):
            if s.free(O) > .80 and c[0] > R * .8:
                flower(s, c, R, n=sort["n"] if m < .45 else 8, m=min(1.0, sort["m"] + m * 1.1), rot=a, rows=sort["rows"] if R > .2 and m < .4 else 2, heart=sort["heart"], fat=sort["fat"])
                break
            R *= .84
            O = K * R * .9 + c
    for x, h, z in ((1.22, .98, .26), (1.78, 1.28, .30), (2.42, 1.0, .26), (3.02, 1.20, .28), (3.60, .85, .22)):
        q = bez((x, base), (x + .06, base + h * .4), (x - .05, base + h * .7), (x + .02, base + h), 20)
        s.strand(q, .034, .020)
        poppy(s, q[-1], math.pi / 2, z, n=5)
        for e in (-1, 1):
            draw_leaf(s, (x, base + .03), math.pi / 2 - e * .55, h * .62, -e * .9, .17, 5, .24, need=.9, shrink=4)
    s.mirror(keep)
    fill(s, sort, rng, True, FIELD + 5.7, TOP - .6, .06, 12)
    keep = len(s.items)
    fill(s, sort, rng, False, FIELD, TOP - 1.0, .048)
    s.mirror(keep)


def compose_vine(s, k, sort, rng):
    compose_vase(s, k, sort, rng)


def compose_cypress(s, k, sort, rng):
    top = vase(s, sort, k)
    crown(s)
    v = np.linspace(0, 1, 120)
    high = TOP - .75 - top
    body = .66 * np.sin(np.pi * np.clip(v, 0, 1) ** .60) ** .85 * (1 - .10 * v)
    y = top + .34 + (high - .34) * v
    s.strand(np.array([[0, top - .01], [0, top + .5]]), .13, .10)
    O = np.concatenate([np.stack([body, y], 1), np.stack([-body, y], 1)[::-1][1:-1]])
    s.poly(O, "s", grow=.06, tag=120)
    step, j = .155, 0
    g = top + .42
    while g < TOP - 1.0:
        w = float(np.interp(g, y, body)) - .02
        z = 1 - .45 * (g - top) / high
        n = max(1, int(2 * w / (.135 * z)))
        for i in range(n):
            x = -w + (i + .5) * 2 * w / n if n > 1 else 0
            a = -.55 * x / .8
            L = .175 * z
            s.poly(turn(petal(L + .016, .046 * z + .010, LOTUS), a, (x, g - .008)), "k", mark=False)
            s.poly(turn(petal(L, .046 * z, LOTUS), a, (x, g)), "s", mark=False)
            s.line(turn(np.array([(0, L * .15), (0, L * .78)]), a, (x, g)), .0045 * z, "e")
        g += step * z * .80
        j += 1
    keep = len(s.items)
    s.right = True
    base = FIELD + .03
    h = np.linspace(0, 1, 160)
    for q in (0, 1):
        x = np.interp(top + .15 + (high - .25) * h, y, body, left=.25) + .17
        P = np.stack([x + .085 * np.sin(h * 2 * np.pi * 5.5 + q * np.pi), top + .15 + (high - .25) * h], 1)
        s.strand(P, .026, .012)
    for i, u in enumerate(np.linspace(.08, .93, 12)):
        yy = top + .15 + (high - .25) * u
        x = float(np.interp(yy, y, body, left=.25)) + .30
        m = float(smooth(4.8, 7.4, yy))
        R = .155 * (1 - .45 * m)
        flower(s, (x, yy), R, n=sort["n"], m=min(1, m * 1.1), heart=sort["heart"], rows=2, rot=rng.uniform(0, 6))
        draw_leaf(s, (x + R * .9, yy), .4 if i % 2 else -.4, .30 * (1 - .4 * m), .8 if i % 2 else -.8, .27, 4, need=.93, shrink=4)
    for x, y1, size, f in ((1.75, 5.2, .52, poppy), (2.72, 5.9, .62, iris), (3.35, 4.0, .44, poppy), (2.35, 3.5, .52, iris), (1.45, 3.1, .38, poppy)):
        P = bez((x + .02, base), (x - .10, base + (y1 - base) * .33), (x + .16, base + (y1 - base) * .66), (x, y1), 60)
        if f(s, P[-1], math.pi / 2, size, need=.90):
            s.strand(P, .046, .026)
            for u, e in ((.62, 1), (.76, -1)):
                p = P[int(u * 59)]
                q = bez(p, p + (e * .10, .20), p + (e * .30, .26), p + (e * .34, .48), 16)
                if bud(s, q[-1], math.pi / 2, size * .55, need=.96):
                    s.strand(q, .022, .014)
            if f is iris:
                for g, L in ((.10, 1.7), (-.12, 1.45), (.30, 1.05), (-.34, .9)):
                    B = turn(__import__("kit").curl(petal(L, .055, LOTUS), (.6 if g > 0 else -.6) / L), -g, (x + g * .1, base))
                    if s.free(B[4:-2]) > .90:
                        s.poly(B, "s")
                        s.line(B[2:len(B) // 2], .004, "e")
            else:
                stem(s, P, .03, .02, sort, rng, .60, every=.48, first=.35, strand=False)
    s.right = False
    s.mirror(keep)
    keep = len(s.items)
    fill(s, dict(sort, kind="poppy"), rng, False, FIELD, TOP - 1.0, .050, 260)
    s.mirror(keep)


DRAWN = [compose_vase, lambda *a: bouquet(*a, "poppy"), compose_lattice, compose_tree, compose_cypress, compose_lattice, compose_vine, lambda *a: bouquet(*a, "iris")]


def facet(k):
    t = time.time()
    rng = np.random.default_rng(100 + k)
    s = Sheet(-WIDE / 2, 0, WIDE, HIGH, PX, 200 + k)
    s.nib = 1.9
    v = np.linspace(-.2, HIGH, 200)
    for e in (1, -1):
        s.mark(np.concatenate([np.stack([e * (np.interp(v, F.v, F.w) - .165), v], 1), [[e * WIDE, HIGH], [e * WIDE, -.2]]]))
    sort = dict(SORTS[k], kind=KINDS[k])
    rails(s)
    s.seam = len(s.items)
    DRAWN[k](s, k, sort, rng)
    s.lit = len(s.items)
    n2 = sparks(s, sort, rng)
    lamps, dust = heavens(s, k, sort, np.random.default_rng(300 + k))
    (OUT / f"wall{k}.svg").write_text(s.svg(), encoding="utf-8")
    (OUT / f"kind{k}.svg").write_text(s.svg(kinds=True), encoding="utf-8")
    print("facet", k, KINDS[k], "looks to", F.middle(k) % 360, "sparks", n2, "dust", dust, "pieces", len(s.items), "lamps", len(lamps), round(time.time() - t, 1), "s", flush=True)
    return lamps


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    if sys.argv[1:] == ["hem"]:
        for k in (0, 1):
            s = hem(k)
            (OUT / f"hem{k}.svg").write_text(s.svg(), encoding="utf-8")
            (OUT / f"hemkind{k}.svg").write_text(s.svg(kinds=True), encoding="utf-8")
            print("hem", k, len(s.items), "pieces")
    else:
        for k in [int(q) for q in sys.argv[1:]] or range(8):
            (OUT / f"lamps{k}.json").write_text(json.dumps(facet(k)))
