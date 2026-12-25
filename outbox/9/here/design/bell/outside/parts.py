import json
import re
import sys
from pathlib import Path
import time

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from forms import *
from kit import *

t0 = time.time()
rng = np.random.default_rng(12)
SOLID, MANY, LIGHTS, INDEX = {}, {}, [], {}


def put(name, skin):
    s = Shape()
    SOLID[name] = (skin, s)
    return s


def many(name, skin, shape, M):
    M = np.concatenate([np.atleast_3d(m).reshape(-1, 3, 4) for m in M]) if isinstance(M, list) else M
    MANY[name] = (skin, shape, np.asarray(M, float).reshape(-1, 3, 4))


def light(kind, p, power, size, reach=None):
    LIGHTS.append(dict(kind=kind, at=[round(float(v), 3) for v in p], power=power, size=size))


def numbers(start, stop=None):
    line = next(l for l in TEXT.splitlines() if start in l)
    i = line.index(start)
    return line[i:line.index(stop, i) if stop else None]


AWAY = lambda az, l: np.min(np.abs((np.asarray(az, float)[..., None] - np.array(l) + 180) % 360 - 180), -1)
pairs = lambda s: [(float(a), float(b)) for a, b in re.findall(r"\[s \* ([\d.]+), ([\d.]+)\]", s)]
F = PLAN["floors"]
LIP, RIM = PLAN["lip"]["y"], PLAN["lip"]["to"]
SHELL = PLAN["shell"]
CORE = float(re.search(r"CORE = ([\d.]+)", TEXT).group(1))
HOLLOW = pairs(numbers("hollow = (s)", "[s * CORE, 15.9]")) + [(CORE, 15.9), (CORE, 13.2)]
YOKE = pairs(numbers("shape([[s * 29.7, 21.2]", "{ fill"))
DISH = [(float(a), F["fire"] - float(b or 0)) for a, b in re.findall(r"\[([\d.]+), F\.fire(?: - ([\d.]+))?\]", numbers("shape([[-26.2, F.fire]", "[-1.1"))]
LINK = [float(v) for v in re.search(r"const c = -([\d.]+) - i \* ([\d.]+), l = ([\d.]+)", TEXT).groups()]
BAR = [float(v) for v in re.search(r"\[c - l, (-[\d.]+)\], \[c \+ l, -[\d.]+\], \[c \+ l, (-[\d.]+)\]", TEXT).groups()]
CHAINY = (BAR[0] + BAR[1]) / 2
LINKH = float(re.search(r"c - l \+ ([\d.]+) \+ ", TEXT).group(1))
GAPD = float(re.search(r"GAP = \{[^}]*d: ([\d.]+)", (BELL / "plan.mjs").read_text(encoding="utf-8")).group(1))
RIBS = [22.5 + 45 * k for k in range(8)]
BAYS = [45 * k for k in range(8)]
away = lambda az, list_: np.min(np.abs((np.asarray(az, float)[..., None] - np.array(list_) + 180) % 360 - 180), -1)

ys = span(PROFILE[0, 0], PROFILE[-1, 0], 1400)
SKIN = Curve(np.stack([OUT(ys), ys], 1))
S = SKIN.of
rr = lambda y: float(OUT(y))

WASH = [(RIBS, 24.6, 1.0), (BAYS, 28.9, 1.3), (RIBS, 43.7, .8), (BAYS, 53.4, .55), (RIBS, 61.9, .5)]
ZONES = dict(petals=(19.5, 23.5), signs=(24.8, 28.0), field=(29.3, 36.2), arcade=(37.7, 42.7), ways=(44.0, 52.3), creeper=(53.7, 57.0), lotus=(57.3, 61.0), shoulder=(62.2, 69.3))
ROLLS = [(18.4, .55, .34), (19.2, .28, .16), (23.8, .32, .20), (24.45, .32, .20), (28.35, .32, .20), (29.0, .32, .20)] + [(y, .34, .22) for y in MOULDS]
STRINGS = [(18.85, .19, 1.05), (24.12, .17, 1.06), (28.68, .17, 1.06)] + [((MOULDS[i] + MOULDS[i + 1]) / 2, .17, 1.08) for i in range(0, len(MOULDS), 2)]


METAL = [(LIP, 19.35, "bell"), (19.35, 28.7, "copper"), (28.7, 36.95, "brass"), (36.95, 43.35, "iron"), (43.35, 52.95, "bidri"), (52.95, 61.55, "silver"), (61.55, 70, "gold")]
alloy = lambda y: next(m for a, b, m in METAL if a <= y < b)


def great_bell():
    N, c = 480, 0
    for a, b, m in METAL:
        o = put("field-" + m, "plates-" + m)
        s0, s1 = S(a), S(min(b, PROFILE[-1, 0]))
        n = max(1, round((s1 - s0) / 2.9))
        if m == "bidri":
            s = span(s0, s1, 13)
            r, y = SKIN.at(s)
            k = 8 * max(1, round(2 * pi * r.mean() / (4.6 * (s1 - s0) / 9.6) / 8))
            lathe(o, np.stack([r, y], 1), N, H=.2)
            o.t[-1][..., 0] *= k / (2 * pi * r.max())
            o.t[-1][..., 1] /= s1 - s0
            continue
        for _ in range(n):
            s = s0 + (s1 - s0) * (_ + span(0, 1, 4)) / n
            r, y = SKIN.at(s)
            k = 8 * max(1, round(2 * pi * r.mean() / 3.7 / 8))
            az = span(0, 360, N + 1)
            lathe(o, np.stack([r, y], 1), N, u0=r.mean(), K=((-az / 360 * k + .5 * (c % 2) + .13 * c)[None], (100 * (k // 8) + c + span(0, 1, 4))[:, None]), H=.2 + .5 * np.array([1, 0, 0, 1]))
            o.t[-1][..., 1] += s[0]
            c += 1
    G = {m: put("rolls-" + m, "polish-" + ("silver" if m == "bidri" else m)) for _, _, m in METAL}
    for y, w, h in ROLLS:
        g = G[alloy(y)]
        r, yy = SKIN.at(S(y))
        tr, ty = SKIN.tan(S(y))
        lathe(g, half_round(r, yy, w * 1.6, h, tr, ty), 480, E=span(-1, 1, 9) ** 2 * -.5 + .9, H=np.abs(span(-1, 1, 9)) ** 4)
    bead = sphere(Shape(), 1, 12, 8)
    small = sphere(Shape(), 1, 8, 5)
    for i, (y, r, gap) in enumerate(STRINGS):
        R = rr(y)
        k = 8 * round(2 * pi * R / (r * 2 * gap) / 8)
        m = alloy(y)
        SOLID[f"beads-{i}"] = ("polish-" + ("silver" if m == "bidri" else m), rows_of(small, SKIN.seat(np.arange(k) * 360 / k, S(y), r * .35, r)))
    for name, (a, b) in (("signs", ZONES["signs"]), ("creeper", ZONES["creeper"])):
        o = put("band-" + name, name)
        s = span(S(a), S(b), 7)
        r, y = SKIN.at(s)
        d = SKIN.tan(s)
        rows = np.stack([r + d[:, 1] * .06, y - d[:, 0] * .06], 1)
        L = s[-1] - s[0]
        cell = {"signs": 16 * 3.9 / 3.9, "creeper": 4 * 6.2 / 3.4}[name] * L
        k = 8 * max(1, round(2 * pi * r.mean() / cell / 8))
        az = span(0, 1, 481)
        P = np.stack([rows[:, :1] * np.sin(az[:-1] * 2 * pi), np.repeat(rows[:, 1:], 480, 1), -rows[:, :1] * np.cos(az[:-1] * 2 * pi)], -1)
        o.grid(P, -az[None] * k, span(0, 1, 7)[:, None], 0, 0, wrap=True)
    a, b = ZONES["petals"]
    L = S(b) - S(a)
    k = 96
    az = (np.arange(k) + .5) * 360 / k
    w = 2 * pi * rr((a + b) / 2) / k
    front = petal(w * .98, L * 1.02, .62, 8, 16, .55, .10, .11)
    back = petal(w * .90, L * .93, .36, 6, 12, .25, .06, .08)
    many("hang-front", "aged-copper", front, SKIN.seat(az, S(b), .10, 1, pi))
    many("hang-back", "deep-copper", back, SKIN.seat(az + 180 / k, S(b), .02, 1, pi))
    a, b = ZONES["lotus"]
    L, k = S(b) - S(a), 64
    w = 2 * pi * rr((a + b) / 2) / k
    az = (np.arange(k) + .5) * 360 / k
    many("up-front", "polish-silver", petal(w * .98, L * 1.03, .55, 7, 14, .50, .09, .10), SKIN.seat(az, S(a), .10))
    many("up-back", "deep-silver", petal(w * .90, L * .92, .30, 5, 10, .25, .06, .08), SKIN.seat(az + 180 / k, S(a), .02))
    a, b = ZONES["shoulder"]
    for i, (y0, y1, k) in enumerate(((62.2, 66.2, 56), (64.6, 68.2, 48), (67.0, 69.5, 40))):
        L = S(y1) - S(y0)
        w = 2 * pi * rr(y0) / k
        m = np.arange(k) * 360 / k + (180 / k if i % 2 else 0)
        m = m[AWAY(m, [0, 180]) > (3.9 if i < 2 else 0)]
        many(f"shoulder-{i}", "polish-gold" if i == 1 else "deep-gold", petal(w * .97, L, .34, 5, 10, .30, .07, .08), SKIN.seat(m, S(y0), .04 + .10 * i))


def ribs():
    o = put("ribs", "gilt")
    s = span(S(18.7), S(69.2), 90)
    r, y = SKIN.at(s)
    d = SKIN.tan(s)
    half = np.interp(s, [s[0], s[-1]], [1.15, .55])
    sec = [(-1, -.12, 0, 1), (-1, .36, .4, .4), (-.90, .52, 1, 0), (-.76, .52, 1, 0), (-.66, .30, .2, 1), (-.30, .30, .3, .4), (0, .36, .6, .1), (.30, .30, .3, .4), (.66, .30, .2, 1), (.76, .52, 1, 0), (.90, .52, 1, 0), (1, .36, .4, .4), (1, -.12, 0, 1)]
    for az in RIBS:
        a = rad(az)
        er, ex = np.array([math.sin(a), 0, -math.cos(a)]), np.array([math.cos(a), 0, math.sin(a)])
        ey = np.array([0, 1.0, 0])
        n = d[:, 1:] * er - d[:, :1] * ey
        P = (r[:, None] * er + y[:, None] * ey)[:, None] + np.stack([-ex[None] * (u * half)[:, None] + n * z for u, z, _, _ in sec], 1)
        o.grid(P, np.array([q[0] for q in sec])[None], s[:, None], np.array([q[2] for q in sec])[None], np.array([q[3] for q in sec])[None], flip=True)
    at_s = np.arange(s[0] + 1.6, s[-1] - .8, 1.75)
    many("rib-stars", "gilt", rosette(Shape(), 1, 8, .42), [SKIN.seat(az, at_s, .30, np.interp(at_s, s, half) * .60) for az in RIBS])


def field():
    a, b = ZONES["field"]
    mid = (S(a) + S(b)) / 2
    R = (S(b) - S(a)) / 2 * .92
    many("medals", "polish-brass", rosette(Shape(), 1, 16, .22), SKIN.seat(BAYS, mid, .10, (R, R, R)))
    eye = Shape()
    a_ = span(0, 2 * pi, 41)
    k = span(.02, 1, 5)
    eye.grid(np.stack([k[:, None] * np.cos(a_), k[:, None] * np.sin(a_), 0 * k[:, None] * a_], -1), flip=True)
    many("medal-eyes", "pane", eye, SKIN.seat(BAYS, mid, .34, R * .15))
    bead, bell = sphere(Shape(), 1, 8, 6), small_bell(Shape(), 1, 1.25)
    B, D = [], []
    for bay in BAYS:
        for side in (-1, 1):
            r = SKIN.at(mid)[0]
            z0, z1 = np.degrees(R * 1.05 / r), 22.5 - np.degrees(1.25 / r)
            for top, sag, size in ((S(b) - .45, 3.3, .20), (S(b) - .45, 5.6, .17)):
                t = span(0, 1, 200)
                s = top - sag * 4 * t * (1 - t) - (1 - t) * .8
                az = bay + side * (z0 + (z1 - z0) * t)
                rr_, yy_ = SKIN.at(s)
                P = at(az, rr_, yy_)
                L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
                q = np.interp(np.arange(0, L[-1], size * 2.15), L, t)
                B.append(SKIN.seat(np.interp(q, t, az), np.interp(q, t, s), size * .7, size))
                for f in ((.2, .5, .8) if sag > 5 else (.35, .65)):
                    s1, z = float(np.interp(f, t, s)), float(np.interp(f, t, az))
                    for j in range(1, 4):
                        B.append(SKIN.seat(z, s1 - j * .40, .16, .16))
                    D.append(SKIN.seat(z, s1 - 2.75, .20, .95))
    SOLID["garlands"] = ("polish-brass", rows_of(bead, np.concatenate(B)))
    many("field-bells", "polish-brass", bell, np.concatenate(D))
    a, b = ZONES["arcade"]
    k = 72
    H = S(b) - S(a)
    w = 2 * pi * rr((a + b) / 2) / k
    n = Shape()
    q = arch(w * .36, H * .62, H * .95)
    framed(n, q, [(-.02, -.1), (0, .16), (.07, .24), (.17, .24), (.22, .14), (.30, .10), (.32, -.1)], [0, .5, 1, 1, .3, .6, 0], [1, .5, 0, 0, 1, .3, 1])
    box(n, (w * .5, H * .36, .10), (.13, H * .36, .16), E=.6)
    sphere(n, .22, 10, 6, (w * .5, H * .78, .16))
    az = np.arange(k) * 360 / k + 180 / k
    ok = away(az, RIBS) > 1.8
    many("arcade", "polish-iron", n, SKIN.seat(az[ok], S(a), 0))
    g = Shape()
    pane(g, q, .02)
    many("gallery", "gallery", g, SKIN.seat(az[ok], S(a), 0))
    b_ = Shape()
    for x in (-.45, 0, .45):
        box(b_, (x * w * .36, H * .42, .10), (.035, H * .42, .04), E=.5)
    for y in (.16, .32, .48, .64):
        box(b_, (0, H * y, .10), (w * .35, .035, .04), E=.5)
    many("gallery-bars", "polish-iron", b_, SKIN.seat(az[ok], S(a), 0))
    f, p = window(1.25, 2.3, .34)
    az = (np.arange(96) + .5) * 3.75
    M = SKIN.seat(az, S(LIP + .02), 0, 1)
    many("walk-frames", "polish-bell", f, M); many("walk-panes", "gallery", p, M)


def window(w=1.0, h=1.9, deep=.34):
    q = arch(w / 2, h * .62, h, 18)
    f, g = Shape(), Shape()
    framed(f, q, [(-.01, -.05), (0, deep), (.05, deep + .06), (.15, deep + .06), (.20, deep - .06), (.27, deep * .4), (.29, -.1)], [0, .7, 1, 1, .4, .5, 0], [1, .3, 0, 0, .8, .5, 1])
    box(f, (0, -.08, deep * .55), (w / 2 + .32, .09, deep * .62), E=.8)
    for x in (-w * .17, w * .17):
        box(f, (x, h * .46, deep * .45), (.022, h * .46, .02), E=.3)
    for y in (.22, .42, .62, .80):
        box(f, (0, h * y, deep * .45), (w * .48, .022, .02), E=.3)
    pane(g, q, .03)
    return f, g


def ways():
    f, g = window()
    M = []
    free = lambda y: any(a <= y - .9 and y + 1.9 <= b for a, b in (ZONES["field"], ZONES["arcade"], ZONES["ways"]))
    for leg in PLAN["legs"]:
        L = np.array(leg["line"])
        step = np.degrees(2.35 / rr(np.clip(L[90, 1] + 1.4, 16, 69)))
        az = np.arange(L[0, 0] + step / 2, L[-1, 0], step)
        for z in az:
            y = np.interp(z, L[:, 0], L[:, 1]) + 1.3
            if free(y) and away(z, RIBS) > np.degrees(2.0 / rr(y)) and not (ZONES["field"][0] < y < ZONES["field"][1] and away(z, BAYS) < 9.5):
                M.append(SKIN.seat(z, S(y), 0)[0])
    for k, y in ((64, F["sky"] + 5.0),):
        z = (np.arange(k) + .5) * 360 / k
        M += list(SKIN.seat(z[away(z, RIBS) > np.degrees(1.9 / rr(y))], S(y), 0, .62))
    for list_, y, power in WASH:
        for m in SKIN.seat(list_, S(y), 1.25, 1):
            light("wash", m[:, 3], power, .50)
    many("way-frames", "gilt", f, np.array(M)); many("way-panes", "pane", g, np.array(M))
    k = 24
    boss = sphere(Shape(), .40, 12, 7)
    az = (np.arange(k) + .5) * 360 / k
    print("windows", len(M))


def lip():
    e = RIM + .1
    pts = [(rr(13.2) - SHELL, 13.9), (e - 5.55, 13.05), (e - 5.1, 12.78), (e - 4.4, 12.78), (e - 3.8, 13.0), (e - 3.4, 13.15), (e - 2.5, 13.4), (e - 1.6, 13.85), (e - .9, 14.4), (e - .45, 14.95), (e - .35, 15.06), (e - .02, 15.08), (e + .06, 15.24), (e, LIP), (e - .3, LIP)]
    q = np.array(pts)
    t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]
    u = np.unique(np.r_[span(0, t[-1], 60), t])
    C = Curve(np.stack([pchip(t, q[:, 0])(u), pchip(t, q[:, 1])(u)], 1))
    o = put("lip", "polish-bell")
    lathe(o, C.x, 480, E=smooth(.8, 1, C.s / C.total) * .8, H=.35)
    f = put("lip-floor", "deck")
    lathe(f, [(e - .3, LIP), (e - 1.8, LIP + .005), (e - 3.4, LIP + .005), (rr(LIP) - .1, LIP)], 240)
    s0, s1 = np.interp([e - 3.55, e - .5], C.x[:, 0], C.s)
    k = 128
    w = 2 * pi * (e - 2) / k
    az = (np.arange(k) + .5) * 360 / k
    many("lip-front", "polish-bell", petal(w * .98, (s1 - s0) * 1.06, .42, 8, 14, .16, .08, .09), C.seat(az, s0, .06))
    many("lip-back", "deep-bell", petal(w * .92, (s1 - s0), .20, 5, 10, .10, .05, .07), C.seat(az + 180 / k, s0, .02))
    k = 192
    az = np.arange(k) * 360 / k
    low, r0 = pts[2][1], (pts[2][0] + pts[3][0]) / 2
    hang = lambda az, r, y, size: np.stack([orient(at(z, r, y)[None], at(z, 1.0)[None], size=size)[0] for z in az])
    many("lip-bells", "gilt", small_bell(Shape(), .62, .80), hang(az, r0, low - .98, 1))
    many("lip-leaves", "gilt", pipal(Shape(), .50, .85), hang(az + 180 / k, r0, low - .08, 1))
    z = np.r_[np.arange(0, 360, 1.0), 0]
    rail(at(z, e - .22, LIP), 2.36, closed=True, lamps=9, name="lip")
    st = Shape()
    box(st, (0, .5, 0), (1.5, .5, .42), E=.4)
    box(st, (0, 1.02, 0), (1.6, .04, .52), E=.9)
    for x in (-1.75, 1.75):
        for zz in (-1.0, .85):
            tube(st, [(x, 0, zz), (x, 2.7, zz)], .05, 8)
    can = Shape()
    a = span(-1.12, 1.12, 13)
    P = np.stack([np.stack([1.95 * np.sin(a) * 1.08, 2.45 + 1.35 * np.cos(a) - .30 * abs(t_), np.full(13, t_ * 1.35)], -1) for t_ in span(-1, 1, 7)])
    can.grid(P, a[None], span(0, 2.7, 7)[:, None])
    M = []
    for i, (x, zz) in enumerate(PLAN["stalls"]):
        p = np.array([x, LIP, zz])
        M.append(orient(p[None], (np.array([x, 0, zz]) / math.hypot(x, zz))[None])[0])
        q_ = p * [.985, 1, .985] + [0, 2.75, 0]
        light("stall", q_, 1, .12)
    many("stalls", "cast", st, np.array(M))
    for c in range(3):
        many(f"canopy-{c}", f"awning{c}", can, np.array(M)[c::3])
    many("stall-lamps", "globe", sphere(Shape(), .13, 10, 7), np.array([orient(np.array(l["at"])[None], [[0, 0, 1.0]])[0] for l in LIGHTS if l["kind"] == "stall"]))


RAILS, POSTS, GLOBES, PINS = Shape(), [], [], []


def rail(path, every=2.05, closed=False, lamps=0, name="", high=1.05, rods=(.16, .46, .76), lift=.34):
    P = np.asarray(path, float)
    up = np.array([0, high, 0])
    tube(RAILS, P[:-1] + up if closed else P + up, .048, 8, closed, E=.9)
    for h in rods:
        tube(RAILS, (P[:-1] if closed else P) + [0, h, 0], .016, 4, closed, E=.5)
    L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
    n = max(1, round(L[-1] / every))
    s = span(0, L[-1], n + 1)[:-1] if closed else span(0, L[-1], n + 1)
    q = np.stack([np.interp(s, L, P[:, i]) for i in range(3)], 1)
    ahead = np.stack([np.interp(np.minimum(s + .2, L[-1]), L, P[:, i]) - np.interp(np.maximum(s - .2, 0), L, P[:, i]) for i in range(3)], 1) * [1, 0, 1]
    POSTS.append(orient(q, ahead))
    if lamps:
        GLOBES.append(orient(q[::lamps] + [0, high + lift * .5, 0], ahead[::lamps]))
    return q


def finish_rails():
    SOLID["rails"] = ("rail", RAILS)
    o = Shape()
    lathe(o, [(.075, 0), (.075, .05), (.045, .10), (.030, .16), (.032, .30), (.048, .42), (.036, .54), (.026, .70), (.034, .88), (.060, .96), (.060, 1.02), (.03, 1.06)], 10, E=.6)
    many("posts", "rail", o, POSTS)
    c = Shape()
    lathe(c, [(.02, -.12), (.03, -.10), (.09, -.05), (.10, -.02), (.02, -.015)], 10, E=.8)
    many("globe-cups", "rail", c, GLOBES)
    many("globes", "globe", sphere(Shape(), .092, 10, 7), GLOBES)


def hollow():
    o = put("hollow", "inner")
    y = span(13.4, 45.0, 60)
    r = OUT(y) - SHELL
    lathe(o, np.stack([r, y], 1), 360, flip=True)
    IN = Curve(np.stack([r, y], 1))
    core = put("core", "cast")
    ring = [(HOLLOW[0][0], HOLLOW[0][1])] + HOLLOW[1:]
    rows = ring[::-1]
    rows = [(rows[0][0], -.7)] + rows
    dense = np.concatenate([np.stack([span(a[0], b[0], 5)[:-1], span(a[1], b[1], 5)[:-1]], 1) for a, b in zip(rows[:-1], rows[1:])] + [np.array(rows[-1:])])
    lathe(core, dense, 192)
    CR = Curve(dense)
    g = put("hollow-ribs", "gilt")
    for i in range(64):
        a = rad((i + .5) * 5.625)
        P = np.stack([(r - .12) * math.sin(a), y, -(r - .12) * math.cos(a)], 1)
        tube(g, P, np.interp(y, [13, 45], [.26, .15]), 6, E=.7)
    for yy in (15, 17.5, 20.3, 23.4, 26.6, 30, 33.4, 36.8, 40.2):
        R = rr(yy) - SHELL - .10
        t = np.radians(np.arange(0, 360, 2.0))
        tube(g, np.stack([R * np.sin(t), 0 * t + yy, -R * np.cos(t)], 1), .20, 6, True, E=.7)
    f, p = window(1.5, 2.55, .30)
    f2, p2 = window(.95, 1.7, .26)
    az = (np.arange(40) + .5) * 9
    A = CR.seat(az, CR.of(.02))
    B = CR.seat(np.arange(48) * 7.5, CR.of(F["house"] + .9))
    C = CR.seat(np.arange(48) * 7.5, CR.of(4.6))
    many("arcade-frames", "gilt", f, A); many("arcade-panes", "pane", p, A)
    many("house-frames", "gilt", f2, [B, C]); many("house-panes", "pane", p2, [B, C])
    pets = petal(2 * pi * 28.4 / 48 * .98, 4.6, .4, 6, 10, .3)
    many("core-lotus", "gilt", pets, CR.seat((np.arange(48) + .5) * 7.5, CR.of(16.2), .05))
    for id_ in ("field", "voice"):
        for az0 in (0, 180):
            yb, R = F[id_], float(np.interp(F[id_], [q[1] for q in rows], [q[0] for q in rows]))
            t = span(az0 - 24, az0 + 24, 25)
            q = put(f"balcony-{id_}-{az0}", "cast")
            rowsb = [(R - .3, yb - 1.4), (R + .6, yb - 1.2), (R + 2.4, yb - .3), (R + 2.4, yb), (R - .3, yb)]
            lathe(q, rowsb, 24, a0=az0 - 24, a1=az0 + 24)
            rail(at(t, R + 2.3, yb), 1.6)


def bells():
    y0 = min(q[1] for q in YOKE)
    for b in PLAN["bells"]:
        C, R = np.array(b["centre"]), np.array(b["radius"], float)
        outl = np.array(b["out"], float)
        n = 192
        ang = np.arange(n) * 360 / n
        fac = np.interp(ang, np.r_[outl[:, 1], outl[0, 1] + 360], np.r_[outl[:, 0], outl[0, 0]])
        if b["id"] == "gold":
            exact = lambda a: .95 + .05 * np.abs(np.sin(12 * np.radians(a)))
            assert np.abs(exact(outl[:, 1]) - outl[:, 0]).max() < 2e-4, "the plan has another outline for the Gold Bell"
            fac = exact(ang)
        H, L = b["high"], b["lip"]
        h = np.unique(np.r_[span(0, .06, 6), span(.06, 1, 66)])
        r = np.interp(h, (R[:, 0] - L) / H, R[:, 1])
        s = np.r_[0, np.cumsum(np.hypot(np.diff(r), np.diff(h * H)))]
        v = s / s[-1]
        swell = .26 * np.exp(-((h - .025) / .028) ** 2) + sum(a * np.exp(-((v - c) / w) ** 2) for c, w, a in ((.095, .008, .10), (.80, .009, .12), (.865, .007, .09)))
        fade = 1 - .7 * smooth(.5, 1, h)
        a = np.radians(b["az"] + ang)
        D = np.stack([np.sin(a), -np.cos(a)], -1)
        def wall(off):
            q = (r + off)[:, None] * (1 + (fac[None] - 1) * fade[:, None])
            return np.stack([C[0] + q * D[None, :, 0], np.repeat((L + h * H)[:, None], n, 1), C[1] + q * D[None, :, 1]], -1)
        o = put("bell-" + b["id"], "bell-" + b["id"])
        outer, inner = wall(swell), wall(-.34)
        k = AROUND[b["id"]]
        u = -np.r_[ang, 360][None] / 360 * k
        o.grid(outer, u, v[:, None], np.clip(swell * 3.2, 0, 1)[:, None], .3, K=(np.radians(np.r_[ang, 360])[None] * -11.7, s[:, None]), wrap=True)
        i = put("bell-in-" + b["id"], "bellin-" + b["id"])
        i.grid(inner, u, v[:, None], 0, 0, wrap=True, flip=True)
        rim = np.stack([inner[0], (inner[0] + outer[0]) / 2, outer[0]])
        g = put("bell-rim-" + b["id"], "rim-" + b["id"])
        g.grid(rim, np.r_[a, a[0] + 2 * pi][None] * 11.7, np.array([[0], [.2], [.4]]), 1, 0, wrap=True)
        top = L + H
        sphere(g, 1.05, 24, 9, (C[0], top - .15, C[1]), .5, E=.6)
        lathe(g, [(.75, top + .1), (.95, top + .25), (.75, top + .42), (.35, top + .5)], 24, centre=(C[0], 0, C[1]), E=.9)
        t = np.radians(np.arange(0, 360, 12.0))
        rd = np.array([math.sin(rad(b["az"])), 0, -math.cos(rad(b["az"]))])
        tg = np.array([-rd[2], 0, rd[0]])
        c0 = np.array([C[0], top + 1.15, C[1]])
        tube(g, c0 + np.sin(t)[:, None] * rd * .85 + np.cos(t)[:, None] * [0, .95, 0], .19, 8, True)
        c1 = np.array([C[0], (top + 1.9 + y0 + .5) / 2, C[1]])
        hh = max(.8, (y0 + .9 - top - 1.4) / 2)
        tube(g, c1 + np.sin(t)[:, None] * tg * .62 + np.cos(t)[:, None] * [0, hh, 0], .16, 8, True)
        q = np.array(YOKE)
        y = put("yoke-" + b["id"], "gilt")
        for side in (-.75, .75):
            P = q[:, :1] * rd + q[:, 1:] * [0, 1, 0] + tg * side
            half = len(q) // 2
            up_, dn = P[:half], P[half:][::-1]
            y.grid(np.stack([up_, dn]), q[None, :half, 0], np.array([[0], [1]]), .5, flip=side > 0)
        for row, fl in ((q[:len(q) // 2], False), (q[len(q) // 2:][::-1], True)):
            P = row[:, :1] * rd + row[:, 1:] * [0, 1, 0]
            y.grid(np.stack([P - tg * .75, P + tg * .75]), row[None, :, 0], np.array([[0], [1.5]]), .7, flip=fl)
        w = np.array(b["floor"])
        f = put("floor-" + b["id"], "deck")
        star_floor(f, C, w, 0, -1.1, .9, E=.2)
        kk = 24
        idx = np.linspace(0, len(w), kk, endpoint=False).astype(int)
        for j in idx:
            p, z = w[j], C + (w[j] - C) * .945
            tube(RAILS, [(p[0] * 1 - (p[0] - C[0]) * .02, 0, p[1] - (p[1] - C[1]) * .02), (z[0], L + .15, z[1])], .03, 5)
        edge = np.stack([w[:, 0], 0 * w[:, 0] - .12, w[:, 1]], 1)
        m = np.linspace(0, len(w), 14, endpoint=False).astype(int)
        PINS.append(edge[m] + (edge[m] - [C[0], 0, C[1]]) * [.004, 0, .004])
        light("bell", (C[0], 7.4, C[1]), 1, .55)
        sphere(put("lamp-" + b["id"], "bellamp"), .62, 20, 12, (C[0], 7.4, C[1]))
        tube(g, [(C[0], 8, C[1]), (C[0], top - .6, C[1])], .04, 5)
        if b["id"] == "gold":
            d = Shape()
            lathe(d, [(.01, 0), (.05, -.05), (.04, -.12), (.10, -.26), (.16, -.42), (.14, -.56), (.05, -.66), (.01, -.68)], 12, E=.8)
            j = np.linspace(0, n, 64, endpoint=False).astype(int)
            i = int(np.argmin(np.abs(v - .095)))
            top = L + h[i] * H - .07
            Y = L + h * H
            beside = (Y > top - .80) & (Y < top + .10)
            away = np.linalg.norm(outer[beside][:, :, [0, 2]] - C, axis=2).max(0)
            away = np.max([np.roll(away, q) for q in (-1, 0, 1)], 0)[j] + .19
            P = np.stack([C[0] + away * D[j, 0], np.full(len(j), top), C[1] + away * D[j, 1]], 1)
            many("drops", "rim-gold", d, orient(P, np.repeat([[0, 0, 1.0]], len(j), 0)))
            hooks = put("drop-hooks", "rim-gold")
            for p, q in zip(P, outer[i][j]):
                tube(hooks, [q - (p - q) * [.1, 0, .1], q * .5 + p * .5 + [0, .075, 0], p + [0, .05, 0], p - [0, .03, 0]], .018, 6)
    big = petal
    X = put("crossings", "deck")
    for k in range(8):
        c = at(45 * k, GAPD)
        lathe(X, [(2.3, -.4), (2.36, -.1), (2.3, 0), (.02, .004)], 36, centre=(c[0], 0, c[2]))
    gl = put("ringfloor", "deck")
    lathe(gl, [(25.4, -.55), (31.0 - 4.4, -.5), (31.0 - 4.4, 0), (22, 0)], 128)


def fire():
    k = 60
    fl = []
    for i in range(k):
        a = (i + rng.uniform(-.25, .25)) * 360 / k
        h = 3.6 + 4.2 * rng.random() ** 1.5
        p = at(a * 2.5, CORE - (3.2, 6.0, 9.5)[i % 3] - rng.uniform(0, 1.2), F["fire"] + .15)
        fl.append([round(float(v), 3) for v in p] + [round(float(h), 2), round(float(rng.uniform(0, 360)), 1), int(rng.integers(4))])
    INDEX["flames"] = fl
    y = span(F["fire"], -.7, 5)
    lathe(put("ember", "ember"), [(CORE - .5, F["fire"] - .1), (CORE - 1.6, F["fire"] + .05), (10, F["fire"] + .12), (.1, F["fire"] + .12)], 96)
    lathe(put("fire-roof", "cast"), [(CORE - .4, -.75), (12, -.9), (.1, -.95)], 96, flip=True)
    g = put("drum-ribs", "gilt")
    for yy, h in ((F["fire"] + .1, .5), (F["fire"] + 1.15, .14), (-.85, .4)):
        lathe(g, half_round(CORE - .3, yy, .7, h, 0, 1), 256, E=.8)
    for k in range(32):
        a = (k + .5) * 11.25
        P = at(a, CORE - .22, y)
        tube(g, P, .22, 8, E=.7)
    d = np.array(DISH)
    t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(d, axis=0), axis=1))]
    u = np.unique(np.r_[span(0, t[-1], 70), t])
    C = Curve(np.stack([np.maximum(pchip(t, d[:, 0])(u), .03), pchip(t, d[:, 1])(u)], 1)[::-1])
    lathe(put("dish", "cast"), C.x, 192, E=.2, H=.5)
    a, b = C.total - 1.0, C.total - 11.5
    many("dish-front", "gilt", petal(5.0, a - b, .8, 7, 16, .7, .12, .13), C.seat((np.arange(32) + .5) * 11.25, a, .10, 1, pi))
    many("dish-back", "cast", petal(4.8, (a - b) * 1.16, .4, 6, 12, .5, .1, .12), C.seat(np.arange(32) * 11.25, a, .02, 1, pi))
    for k in range(12):
        light("fire", at(k * 30, CORE + 6.5, F["fire"] + 3.6), 1, 1.4)
        light("fire", at(k * 30 + 15, CORE - 6, F["fire"] + 3.4), .10, 1.0)


OPEN = 45.0


def dial(rows, n=192, E=0.0, H=0.0, side=None):
    rows = np.asarray(rows, float)
    a = np.arange(n) * 2 * pi / n
    P = np.stack([rows[:, :1] * np.sin(a), rows[:, :1] * np.cos(a), np.repeat(rows[:, 1:2], n, 1)], -1)
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(rows, axis=0), axis=1))]
    e = np.r_[a, 2 * pi]
    c = lambda v: v if np.ndim(v) == 0 else np.asarray(v, float)[:, None]
    K = None if side is None else (rows[:, :1] * np.sin(e) / side + .5, rows[:, :1] * np.cos(e) / side + .5)
    return Shape().grid(P, e[None] * rows[:, 0].max(), s[:, None], c(E), c(H), K, wrap=True)


def faces(cy, R, Y):
    q = json.loads((HERE / "gate/places.json").read_text(encoding="utf-8"))
    side, field = 7.8, 3.9
    F_ = []
    for c in cy:
        s = 1 if c["x"] > 0 else -1
        a = rad(OPEN)
        n = np.array([s * math.cos(a), 0, -math.sin(a)])
        u = np.array([0, 1.0, 0])
        F_.append(np.stack([np.cross(n, u), u, -n, np.array([c["x"], Y, PLAN["gate"]["z"]])], -1))
    flat = dial([(.01, 0)] + [(r, 0) for r in span(.3, field + .02, 14)], 192, side=side)
    many("disc-west", "enamel", flat, F_[0][None]); many("disc-east", "ivory", flat, F_[1][None])
    rim = [(field - .012, -.02, 0, 1), (field - .008, .040, .6, .5), (field + .010, .060, 1, 0), (field + .030, .064, 1, 0), (field + .044, .050, .8, .3), (field + .050, .022, .1, 1), (field + .125, .022, .1, 1), (field + .131, .050, .8, .3), (field + .146, .066, 1, 0), (field + .170, .066, 1, 0), (field + .184, .050, .7, .4), (field + .190, .020, 0, 1), (R - .165, .020, 0, 1), (R - .158, .060, .6, .5), (R - .140, .092, 1, 0), (R - .105, .112, 1, 0), (R - .060, .108, 1, 0), (R - .025, .080, 1, 0), (R - .004, .035, .9, 0), (R, -.02, .8, 0), (R - .006, -.08, .6, .2), (R - .04, -.12, .3, .5), (R - .3, -.14, .2, .5)]
    many("disc-rim", "polish-gold", dial([(a, b) for a, b, _, _ in rim], 256, [v[2] for v in rim], [v[3] for v in rim]), np.array(F_))
    k = round(2 * pi * (field + .0875) / .070)
    a = np.arange(k) * 2 * pi / k
    bead = sphere(Shape(), .031, 10, 7, (0, 0, .030))
    spin = lambda a: np.stack([np.stack([np.cos(a), np.sin(a), 0 * a], -1), np.stack([-np.sin(a), np.cos(a), 0 * a], -1), np.repeat([[0, 0, 1.0]], len(a), 0)], -1)
    ring = rows_of(bead, [np.concatenate([m, [[(field + .0875) * -math.sin(b)], [(field + .0875) * math.cos(b)], [0]]], 1) for m, b in zip(spin(a), a)])
    many("disc-beads", "polish-silver", ring, np.array(F_))
    k, r0 = 84, field + .195
    a = np.arange(k) * 2 * pi / k
    leaf = petal(2 * pi * (r0 + .12) / k * .97, R - .170 - r0, .050, 5, 9, .012, .008, .010, .01)
    ring = rows_of(leaf, [np.concatenate([m, [[-r0 * math.sin(b)], [r0 * math.cos(b)], [.022]]], 1) for m, b in zip(spin(a), a)])
    many("disc-petals", "polish-copper", ring, np.array(F_))
    z = np.load(HERE / "gate/land.npz")
    P, T = z["P"].astype(float), z["T"]
    o = Shape()
    o.p.append(P); o.q.append(T); o.n = len(P)
    uv = P[:, :2]
    o.t.append(uv[o.q[0]]); o.k.append(uv[o.q[0]] / side + .5)
    o.e.append(np.clip(1.3 - np.abs(P[:, 2] - .07) * 16, 0, 1)); o.h.append(np.clip(1 - P[:, 2] / .05, 0, 1))
    many("land", "land", o, F_[0][None])
    from scipy.interpolate import LinearNDInterpolator
    top = LinearNDInterpolator(P[:, :2], P[:, 2], 0.0)
    S_ = np.array([[*p["xy"], float(top(*p["xy"]))] for p in q["places"]])
    at_ = lambda size: np.stack([np.concatenate([F_[0][:, :3] * size, (F_[0] @ np.r_[s, 1])[:, None]], 1) for s in S_])
    many("stones", "stone", dial([(.0005, .034), (.014, .032), (.027, .025), (.036, .012), (.039, -.01)], 20), at_(1.0))
    many("stone-beds", "polish-gold", dial([(.037, .004), (.040, .017), (.046, .020), (.052, .014), (.056, .004), (.060, -.012)], 24, [.6, 1, 1, 1, .7, .3]), at_(1.0))
    for m in F_:
        for x in (0, math.copysign(2.4, m[0, 3])):
            p = m @ np.array([x, -Y + .25, 3.4, 1])
            light("face", p + [0, .16, 0], 1, .10)
            LAMPS.append([[p[0], 0, p[2]]])


LAMPS = []


def gate():
    g = PLAN["gate"]
    q = np.stack([g["r"] * np.sin(np.radians(np.arange(0, 360, 3.0))), g["z"] - g["r"] * np.cos(np.radians(np.arange(0, 360, 3.0)))], 1)
    star_floor(put("gate-floor", "deck"), (0, g["z"]), q, 0, -1.2, .55, 8, E=.2)
    many("gate-lotus", "gilt", petal(2 * pi * g["r"] / 24 * .95, 3.4, .3, 6, 10, .2), Curve([(1.5, -2.2), (4.0, -1.75), (g["r"] - .25, -.62)]).seat((np.arange(24) + .5) * 15, 2.4, .05) + np.array([[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, g["z"]]]))
    round_ = lambda a0, a1: np.stack([(g["r"] - .18) * np.sin(np.radians(span(a0, a1, 24))), 0 * span(a0, a1, 24), g["z"] - (g["r"] - .18) * np.cos(np.radians(span(a0, a1, 24)))], 1)
    for a0, a1 in ((13.5, 71.0), (92.0, 167.5), (192.5, 268.0), (289.0, 346.5)):
        rail(round_(a0, a1), 1.45, lamps=4)
    cy = PLAN["cymbals"]
    R = (np.array(cy[0]["poly"])[:, 1].max() - np.array(cy[0]["poly"])[:, 1].min()) / 2
    deep = np.abs(np.array(cy[1]["poly"])[:, 0]).max() - abs(cy[1]["x"])
    Y = float(re.search(r"disc\(-58, ([\d.]+), 4\.5", TEXT).group(1))
    rows = [(.02, deep), (.35, deep * .98), (.75, deep * .80), (1.02, deep * .42), (1.14, .16), (1.24, .10), (1.36, .13)]
    x = span(1.5, R - .16, 26)
    rows += [(a, .13 - .06 * (a - 1.5) / (R - 1.5) + .012 * math.sin(a * 21)) for a in x] + [(R - .08, .05), (R, .06), (R + .02, 0), (R - .1, -.06)]
    faces(cy, R, Y)
    rows = [(a, b + .13) for a, b in rows]
    c = Shape()
    lathe(c, [(a, b) for a, b in rows], 160, E=np.interp([q[0] for q in rows], [0, 1.0, 1.2, R - .3, R], [.6, .8, .2, .5, 1]))
    back = [(a, b - .06) for a, b in rows]
    lathe(c, back, 160, E=np.interp([q[0] for q in rows], [0, 1.0, 1.2, R - .3, R], [.3, .4, .2, .5, 1]), flip=True)
    M = []
    for q in cy:
        side = 1 if q["x"] > 0 else -1
        a = rad(OPEN)
        n = np.array([side * math.cos(a), 0, -math.sin(a)])
        u = np.array([0, 1.0, 0])
        w = np.cross(n, u)
        p = np.array([q["x"], Y, g["z"]])
        M.append(np.stack([w * -1, n, np.cross(w * -1, n), p], -1))
        tube(RAILS, [p + [0, R - .3, 0], [q["x"], 13.0, g["z"]]], .09, 8)
        o = put("cymbal-strap-" + q["side"], "strap")
        tube(o, [p + n * (deep - .1), p + n * (deep + .25), p + n * (deep + .35) - [0, .5, 0], p + n * (deep + .3) - [0, 1.3, 0]], [.10, .14, .09, .16], 10)
    many("cymbals", "cymbal", c, np.array(M))
    v = next(v for v in PLAN["voids"] if v["id"] == "causeway")["poly"]
    z0, z1, x = min(q[1] for q in v), max(q[1] for q in v), max(q[0] for q in v)
    box(put("causeway", "deck"), (0, -.2, (z0 + z1) / 2), (x, .2, (z1 - z0) / 2 + .8))
    for s in (-1, 1):
        rail(np.array([[s * (x - .08), 0, z0], [s * (x - .08), 0, z1]]), 1.6, lamps=4)


def bowls():
    b = Shape()
    lathe(b, [(.01, .005), (.13, .005), (.15, .02), (.13, .05), (.07, .08), (.055, .12), (.075, .16), (.15, .19), (.23, .235), (.265, .29), (.27, .305), (.255, .305), (.21, .265), (.10, .225), (.01, .215)], 28, E=[0, .5, 1, .6, .2, .2, .5, .3, .4, .9, 1, .9, .3, .2, .1])
    M = np.concatenate([orient(p, [[0, 0, 1.0]]) for p in LAMPS])
    many("bowls", "polish-brass", b, M)
    g = Shape()
    lathe(g, [(.01, .40), (.05, .385), (.085, .345), (.095, .30), (.075, .262), (.01, .25)], 16)
    many("bowl-glow", "globe", g, M)


def stairs():
    for q in PLAN["stairs"]:
        L = np.array(q["line"], float)
        half = q["wide"] / 2
        o, e = put("stair-" + q["side"], "deck"), put("stair-body-" + q["side"], "cast")
        n = len(L)
        w = span(-half, half, 5)
        top = []
        for i in range(n):
            y = L[i, 1]
            if i:
                top.append((L[i, 0], y if False else L[i - 1, 1], L[i, 2]))
            top.append((L[i, 0], y, L[i, 2]))
        T = np.array(top)
        P = at(T[:, :1], T[:, 2:] + w[None], T[:, 1:2])
        s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P[:, 2], axis=0), axis=1))]
        o.grid(P, w[None], s[:, None], np.tile([.9, .3], n)[:len(T)][:, None], np.tile([0, .8], n)[:len(T)][:, None], flip=q["side"] == "west")
        sec = [(-half, .12), (-half - .10, .10), (-half - .12, -.20), (-half + .05, -.45), (-half * .5, -.72), (0, -.80), (half * .5, -.72), (half - .05, -.45), (half + .12, -.20), (half + .10, .10), (half, .12)]
        P = np.stack([at(L[:, 0], L[:, 2] + a, L[:, 1] + b) for a, b in sec], 1)
        e.grid(P, np.array([a for a, _ in sec])[None], s[::2][:n, None] if len(s[::2]) >= n else span(0, s[-1], n)[:, None], np.array([1, 1, .6, .2, .1, .3, .1, .2, .6, 1, 1])[None], 0, flip=q["side"] != "west")
        for side in (-1, 1):
            rail(at(L[:, 0], L[:, 2] + side * (half - .06), L[:, 1]), 1.5, lamps=5)
    o = put("spans", "deck")
    for v in PLAN["voids"]:
        if v["id"].startswith("span-"):
            p = np.array(v["poly"])
            z0, z1 = p[:, 1].min(), p[:, 1].max()
            t = span(0, 1, 25)
            z = z0 + (z1 - z0) * t
            half = np.abs(p[:, 0]).max()
            low = LIP - .35 - .45 * np.sin(pi * t)
            P = np.stack([np.stack([np.full(25, x), y, z], -1) for x, y in ((-half, 0 * t + LIP), (-half, low), (half, low), (half, 0 * t + LIP), (-half, 0 * t + LIP))])
            o.grid(P, z[None], np.array([[0], [.6], [3], [3.6], [6]]))
            for s in (-1, 1):
                rail(np.stack([np.full(12, s * (half - .06)), np.full(12, LIP), span(z0, z1, 12)], 1), 2.2)


def bridge():
    k = PLAN["chain"]
    x, z0, z1 = k["wide"] / 2, k["from"] - .4, k["to"] + .3
    d = put("bridge-deck", "deck")
    n = int((z1 - z0) / .5)
    z = span(z0, z1, n + 1)
    sec = [(-x, .02), (-x + .16, .02), (-x + .17, 0), (0, .015), (x - .17, 0), (x - .16, .02), (x, .02)]
    P = np.stack([np.stack([np.full(n + 1, a), np.full(n + 1, b), z], -1) for a, b in sec], 1)
    d.grid(P, np.array([a for a, _ in sec])[None], z[:, None], np.array([1, 1, 0, .3, 0, 1, 1])[None], 0)
    b = put("bridge-body", "cast")
    side = [(-x, .02), (-x - .10, 0), (-x - .10, -.16), (-x, -.28), (0, -.28), (x, -.28), (x + .10, -.16), (x + .10, 0), (x, .02)]
    P = np.stack([np.stack([np.full(n + 1, a), np.full(n + 1, c), z], -1) for a, c in side], 1)
    b.grid(P, np.array([a for a, _ in side])[None], z[:, None], np.array([1, 1, .6, .2, 0, .2, .6, 1, 1])[None], 0, flip=True)
    for zz in np.arange(k["from"] + 1.6, k["to"], 2.05):
        box(b, (0, -.42, zz), (x + .85, .14, .12), E=.5)
    for s in (-1, 1):
        rail(np.stack([np.full(60, s * (x - .06)), np.zeros(60), span(k["from"], k["to"], 60)], 1), 2.05)
        zz = np.arange(k["from"] + .5, k["to"], 2.05)
        PINS.append(np.stack([np.full(len(zz), s * (x - .155)), np.full(len(zz), .035), zz], 1))
    link = Shape()
    l, h = LINK[2], LINKH
    bar = .36
    R, st = h - bar, l - h
    t = span(-pi / 2, pi / 2, 25)
    line = np.vstack([np.stack([0 * t, R * np.sin(t), st + R * np.cos(t)], 1), np.stack([0 * t, -R * np.sin(t), -st - R * np.cos(t)], 1)])
    m = np.vstack([line, line[:1]])
    e = []
    for a, b_ in zip(m[:-1], m[1:]):
        q = max(1, int(np.linalg.norm(b_ - a) / .45))
        e += [a + (b_ - a) * j / q for j in range(q)]
    e = np.array(e)
    wear = np.clip(np.abs(e[:, 2]) / (st + R) * 1.6 - .62, 0, 1)
    th = bar * (1 + .10 * np.exp(-(e[:, 2] / .5) ** 2) * (e[:, 1] > 0) - .06 * wear)
    tube(link, e, th, 20, True, E=np.clip(wear * .9 + .25, 0, 1), up=(1, 0, 0))
    for zc in (-1.2, 1.2):
        for yy in (R, -R):
            tube(link, [(0, yy, zc - .12), (0, yy, zc + .12)], bar * 1.14, 20, up=(1, 0, 0), E=.9)
    M = []
    count = int((k["to"] - LINK[0]) / LINK[1]) + 1
    for s in (-1, 1):
        for i in range(count):
            p = np.array([s * (x + .95), CHAINY, LINK[0] + LINK[1] * i])
            A = np.eye(3) if i % 2 == 0 else np.array([[0, -1, 0], [1, 0, 0], [0, 0, 1.0]]).T
            M.append(np.concatenate([A, p[:, None]], 1))
    many("links", "chain", link, np.array(M))
    post = Shape()
    lathe(post, [(.16, 0), (.17, .10), (.12, .16), (.07, .26), (.055, .9), (.085, 1.02), (.055, 1.12), (.045, 2.0), (.09, 2.12), (.04, 2.2), (.035, 2.30)], 14, E=.6)
    lathe(post, [(.02, 2.95), (.05, 2.92), (.09, 2.84), (.20, 2.74), (.30, 2.62), (.33, 2.56), (.31, 2.57), (.18, 2.70), (.02, 2.80)], 18, E=.8)
    for a in range(4):
        q = a * pi / 2 + pi / 4
        tube(post, [(.05 * math.cos(q), 2.28, .05 * math.sin(q)), (.21 * math.cos(q), 2.36, .21 * math.sin(q)), (.24 * math.cos(q), 2.60, .24 * math.sin(q))], .012, 5)
    glow = sphere(Shape(), .13, 14, 10, (0, 2.46, 0))
    M = []
    for zz in np.arange(LINK[0] + LINK[1] / 2, k["to"], LINK[1]):
        for s in (-1, 1):
            M.append(orient([[s * (x + .04), 0, zz]], [[0, 0, 1.0]])[0])
            light("lantern", (s * (x + .04), 2.46, zz), 1, .13)
    many("lanterns", "rail", post, np.array(M)); many("lantern-glow", "globe", glow, np.array(M))
    c = PLAN["start"]
    q = np.stack([c["r"] * np.sin(np.radians(np.arange(0, 360, 3.0))), c["z"] - c["r"] * np.cos(np.radians(np.arange(0, 360, 3.0)))], 1)
    star_floor(put("start-floor", "deck"), (0, c["z"]), q, 0, -2, .56, 10, E=.2)
    a = np.radians(span(14, 346, 90))
    ring = np.stack([(c["r"] - .15) * np.sin(a), 0 * a, c["z"] - (c["r"] - .15) * np.cos(a)], 1)
    rail(ring, 1.45, lamps=6)
    zz = np.arange(0, 360, 20.0)
    PINS.append(np.stack([(c["r"] + .05) * np.sin(np.radians(zz)), 0 * zz - .06, c["z"] - (c["r"] + .05) * np.cos(np.radians(zz))], 1))


def crown():
    y0, y1 = PROFILE[-1, 0] - .4, 88.0
    t = span(0, 1, 40)
    ALLOY = dict(zip([22.5, 67.5, 112.5, 157.5, 202.5, 247.5, 292.5, 337.5], ["brass", "copper", "iron", "verdigris", "silver", "lattice", "gold", "bidri"]))

    def leaf(az, y1, off, curl, wide, skin, thick, name):
        y = y0 + (y1 - y0) * t
        r = np.where(y < PROFILE[-1, 0], OUT(np.minimum(y, PROFILE[-1, 0])), BUD(np.maximum(y, PROFILE[-1, 0]))) + off + curl * smooth(.62, 1, t) ** 1.6
        u = span(-1, 1, 33)
        f = np.where(t < .42, 1, np.maximum(1 - ((t - .42) / .58) ** 2.1, 0) ** .72) * wide
        f[-1] = .02
        au = np.abs(u)[None]
        fd = np.clip(f / wide * 3, 0, 1)[:, None]
        z = .46 * (1 - au ** 2.2) * fd + .24 * np.exp(-((.965 - au) / .045) ** 2) * fd - .10 * np.exp(-((.86 - au) / .05) ** 2) * fd + .22 * np.exp(-(au / .035) ** 2) * (1 - t[:, None] ** 4)
        for k in range(1, 6):
            q = au - (t[:, None] - k * .15) * 1.5
            z = z + .06 * np.exp(-(q / .03) ** 2) * (au < .82) * (au > .04) * fd
        a = np.radians(az + u[None] * f[:, None])
        R = r[:, None] + z
        P = np.stack([R * np.sin(a), np.repeat(y[:, None], 33, 1), -R * np.cos(a)], -1)
        E = np.clip(np.exp(-((.965 - au) / .06) ** 2) + np.exp(-(au / .04) ** 2) + .5 * smooth(.85, 1, t)[:, None], 0, 1)
        H = np.clip(np.exp(-((.86 - au) / .07) ** 2) + (1 - smooth(0, .12, t))[:, None], 0, 1)
        o = put(name, skin)
        mu, mv = u[None] * f[:, None] * r[:, None] * pi / 180, (y - y0)[:, None]
        o.grid(P, mu, mv, E, H, flip=False)
        Pi = P - np.stack([np.sin(a), 0 * a, -np.cos(a)], -1) * (thick + z[..., None])
        o.grid(Pi, mu, mv, 0, .3, flip=True)
        for j in (0, -1):
            o.grid(np.stack([P[:, j], Pi[:, j]], 1), np.array([[0, thick]]), mv, 1, 0, flip=j == 0)
    for az in RIBS:
        leaf(az, y1, 1.15, 3.0, 20.6, "leaf-gold", .28, f"leaf-out-{int(az)}")
        light("crown", at(az, float(BUD(72.0)) + 4.2, 69.9), 1.1, .3)
    for az in BAYS:
        for yy, k in ((71.0, .8), (75.5, 1), (80.5, .8), (85.0, .5)):
            light("crown", at(az, float(BUD(yy)) + 1.0, yy), k, .22)
        leaf(az, 91.2, -.30, .5, 21.0, "polish-gold", .25, f"leaf-in-{az}")
    y = span(86.2, DOME[-1][0], 70)
    r = BUD(y) * .62 + .02
    r = r + .42 * np.exp(-((y - 88.6) / .28) ** 2) + .34 * np.exp(-((y - 89.7) / .22) ** 2) + .55 * np.exp(-((y - 90.8) / .42) ** 2) + .16 * np.exp(-((y - 91.9) / .16) ** 2)
    lathe(put("finial", "gold"), np.stack([r, y], 1), 48, E=.8)
    yy = span(69.0, 88, 30)
    q = np.maximum(np.where(yy < PROFILE[-1, 0], OUT(np.minimum(yy, PROFILE[-1, 0])), BUD(np.maximum(yy, PROFILE[-1, 0]))) - 1.3, .2)
    lathe(put("crown-heart", "crownheart"), np.stack([q, yy], 1), 64)


class Copy:
    def __init__(self, prefix):
        self.prefix = prefix

    def grid(self, cell, skin, P, T, chart=None, L=None, dense=0, flip=False, N=None, ang=38, M=None, **_):
        T = np.asarray(T, float)
        s = Shape().grid(np.asarray(P, float), T[..., 0], T[..., 1], .35, .0, flip=not flip)
        many(f"{self.prefix}-{chart}", {"lamplight": "pane", "petal-gold": "polish-gold", "rail": "brass", "frame": "gilt"}.get(skin[8:], skin[8:]), s, np.eye(4)[None, :3] if M is None else M)


def shared():
    import outer
    was, outer.R = outer.R, Copy("web")
    outer.night_windows()
    outer.collars()
    outer.R = was
    a = span(-pi * .6, pi * .6, 13)
    lathe(put("crown-roll", "gold"), np.stack([float(OUT(69.3)) + .95 + .62 * np.cos(a), 69.25 + .46 * np.sin(a)], 1), 192, E=.6)


def rings():
    n = 360
    w, d = SPHERE["wide"] / 2, SPHERE["deep"] / 2
    col = Shape()
    for a, b, c in ((0, 0, .62), (0, 0, .50)):
        k = .10 if c > .6 else .15
        for s in (-1, 1):
            box(col, (s * (w + k / 2), 0, 0), (k / 2 + .03, d + k, c), E=.8)
            box(col, (0, s * (d + k / 2), 0), (w + k, k / 2 + .02, c), E=.8)
    for s in (-1, 1):
        for x in (-.95, -.32, .32, .95):
            for z in (-.36, .36):
                sphere(col, .075, 8, 5, (x, s * (d + .16), z), .7)
        lathe(col, [(.13, d + .10), (.16, d + .16), (.07, d + .22), (.05, d + .30)] if s > 0 else [(.05, -d - .30), (.07, -d - .22), (.16, -d - .16), (.13, -d - .10)], 12, E=.9)
    lamp = Shape()
    for s in (-1, 1):
        sphere(lamp, .20, 12, 8, (0, s * (d + .46), 0))
    for o in ORBITS:
        R, id_ = o["r"], o["id"]
        f = put("frame-" + id_, "frame-" + id_)
        az = np.arange(n + 1) * 360 / n
        for s in (-1, 1):
            c = .06
            sec = [(-d, .92), (-d, .92 + c), (-d, w - c), (-d + c, w), (d - c, w), (d, w - c), (d, .92 + c), (d, .92), (d - .10, .90)]
            sec = [(-d + .10, .90)] + sec
            e = [.2, .7, 1, 1, 1, 1, 1, 1, .7, .2]
            r = np.array([R + a for a, _ in sec])
            y = np.array([s * b for _, b in sec])
            a = np.radians(az)
            P = np.stack([r[:, None] * np.sin(a[:-1]), np.repeat(y[:, None], n, 1), -r[:, None] * np.cos(a[:-1])], -1)
            V = np.array([-2 if abs(b - w) > 1e-6 else p for p, b in sec])
            f.grid(P, az[None] * 1.0, V[:, None], np.array(e)[:, None], 0, wrap=True, flip=s < 0)
        q = put("sign-" + id_, "ring-" + id_)
        rep = round(2 * pi * R / (8 * 2.55))
        for s in (-1, 1):
            r = R + s * (d - .09)
            y = span(-.92, .92, 3)
            a = np.radians(az)
            P = np.stack([np.repeat((r * np.sin(a[:-1]))[None], 3, 0), np.repeat(y[:, None], n, 1), np.repeat((-r * np.cos(a[:-1]))[None], 3, 0)], -1)
            q.grid(P, (-s * az / 360 * rep)[None], span(0, 1, 3)[:, None], 0, 0, K=((-s * az / 360 * 2 * pi * R)[None], y[:, None]), wrap=True, flip=s < 0)
        lathe(put("light-" + id_, "glow-" + id_), [(R, -.86), (R, .86)], 180)
        k = 24
        a = np.radians((np.arange(k) + .5) * 360 / k)
        er = np.stack([np.sin(a), 0 * a, -np.cos(a)], -1)
        t = np.stack([np.cos(a), 0 * a, np.sin(a)], -1)
        M = np.stack([np.repeat([[0, 1.0, 0]], k, 0), er, np.cross(np.repeat([[0, 1.0, 0]], k, 0), er), er * R], -1)
        many("collar-" + id_, "frame-" + id_, col, M)
        many("beacon-" + id_, "beacon", lamp, M[::3])
        a = np.radians((np.arange(rep) + .75) * 360 / rep)
        a = np.concatenate([a, -a + 2 * pi])
        side = np.r_[np.full(rep, -1), np.full(rep, 1)]
        er = np.stack([np.sin(a), 0 * a, -np.cos(a)], -1)
        up_ = np.repeat([[0, 1.0, 0]], len(a), 0)
        fwd = er * side[:, None]
        x_ = np.cross(up_, fwd)
        boss = rosette(Shape(), .62, 8, .34)
        many("boss-" + id_, "frame-" + id_, boss, np.stack([x_, up_, fwd, er * (R + side * (d - .10))[:, None]], -1))


def dots(P, r):
    o = Shape()
    a = np.arange(6) * pi / 3
    P = np.asarray(P, float)
    ring = lambda y, k: np.stack([k * np.cos(a), np.full(6, y), k * np.sin(a)], 1) * r
    base = [ring(-.95, .3), ring(-.35, .94), ring(.35, .94), ring(.95, .3)]
    G = np.stack([P[:, None] + b[None] for b in base], 1)
    nq = []
    n = len(P)
    idx = np.arange(n * 4 * 6).reshape(n, 4, 6)
    q = np.stack([idx[:, :-1], idx[:, 1:], np.roll(idx, -1, 2)[:, 1:], np.roll(idx, -1, 2)[:, :-1]], -1).reshape(-1, 4)
    o.p.append(G.reshape(-1, 3)); o.q.append(q); o.n = n * 24
    o.e.append(np.zeros(o.n)); o.h.append(np.zeros(o.n)); o.t.append(np.zeros((len(q), 4, 2))); o.k.append(np.zeros((len(q), 4, 2)))
    return o


def folk():
    def loft(o, rows, n=30, folds=0.0, k=13, seed=0):
        rows = np.array(rows, float)
        y = np.unique(np.r_[span(rows[0, 0], rows[-1, 0], 34), rows[:, 0]])
        c = [pchip(rows[:, 0], rows[:, i])(y) for i in range(1, 5)]
        a = np.arange(n) * 2 * pi / n
        g = np.random.default_rng(seed)
        ph = g.uniform(0, 2 * pi, 3)
        low = 1 - (y - y[0]) / (y[-1] - y[0])
        m = 1 + folds * low[:, None] ** .8 * (np.sin(k * a + ph[0] + 1.2 * low[:, None]) + .6 * np.sin((k * 2 - 5) * a + ph[1]) + .5 * np.sin(3 * a + ph[2]))
        P = np.stack([c[0][:, None] + c[2][:, None] * m * np.sin(a), np.repeat(y[:, None], n, 1), c[1][:, None] + c[3][:, None] * m * np.cos(a)], -1)
        return o.grid(P, np.r_[a, 2 * pi][None] * .2, y[:, None], 0, 0, wrap=True, flip=True)

    def arm(o, h, s, pose):
        p = {"down": [(.185, 1.40, 0), (.235, 1.14, -.02), (.225, .90, .06)], "bent": [(.185, 1.40, 0), (.245, 1.15, .02), (.12, 1.12, .20)], "up": [(.185, 1.40, .0), (.27, 1.22, .12), (.16, 1.50, .24)], "hold": [(.185, 1.40, 0), (.25, 1.15, -.02), (.27, .90, .10)]}[pose]
        q = np.array([(s * x, y, z) for x, y, z in p])
        t = span(0, 1, 12)[:, None]
        c = (1 - t) ** 2 * q[0] + 2 * t * (1 - t) * (q[1] * 1.5 - (q[0] + q[2]) * .25) + t * t * q[2]
        tube(o, c, np.interp(t[:, 0], [0, .5, 1], [.056, .046, .036]), 8)
        return c[-1]

    def person(kind, seed):
        g = np.random.default_rng(seed)
        cloth, second, skin, hair = Shape(), Shape(), Shape(), Shape()
        poses = [["down", "bent"], ["down", "down"], ["bent", "down"], ["down", "up"], ["hold", "down"]][seed % 5]
        if kind == "sari":
            loft(cloth, [(.02, 0, .02, .25, .22), (.25, 0, .01, .215, .185), (.55, 0, 0, .195, .16), (.90, 0, -.01, .185, .15), (1.04, 0, 0, .145, .115), (1.20, 0, .01, .160, .118), (1.34, 0, 0, .175, .10), (1.42, 0, 0, .12, .075), (1.46, 0, 0, .055, .052)], folds=.05, k=15, seed=seed)
            path = np.array([(-.12, 1.10, .12), (-.12, 1.32, .10), (-.13, 1.44, .0), (-.11, 1.30, -.11), (-.07, 1.05, -.145), (-.03, .80, -.18), (.0, .52, -.215)])
            t = span(0, 1, 26)
            c = np.stack([pchip(span(0, 1, 7), path[:, i])(t) for i in range(3)], 1)
            u = span(-1, 1, 11)
            P = np.stack([np.stack([c[:, 0] + v * (.085 + .07 * t), c[:, 1], c[:, 2] - .012 * np.cos(v * 9 + 4 * t) - .02 * (1 - v * v)], -1) for v in u], 1)
            second.grid(P); second.grid(P - [0, 0, .008], flip=True)
        elif kind == "kurta":
            for s in (-1, 1):
                tube(second, [(s * .085, .82, 0), (s * .10, .45, .02 * s * (1 if seed % 2 else -1)), (s * .10, .06, -.03 * s * (1 if seed % 2 else -1))], [.10, .085, .062], 10)
            loft(cloth, [(.46, 0, 0, .205, .165), (.70, 0, 0, .190, .15), (.95, 0, 0, .172, .135), (1.10, 0, 0, .165, .125), (1.30, 0, 0, .195, .12), (1.40, 0, 0, .165, .095), (1.47, 0, 0, .06, .058)], folds=.028, k=9, seed=seed)
        else:
            for s in (-1, 1):
                tube(second, [(s * .085, .92, 0), (s * .10, .48, .03 * s), (s * .10, .06, -.04 * s)], [.105, .08, .068], 10)
            loft(cloth, [(.84, 0, 0, .165, .128), (1.02, 0, 0, .165, .125), (1.20, 0, 0, .178, .125), (1.34, 0, 0, .195, .115), (1.42, 0, 0, .15, .09), (1.47, 0, 0, .06, .058)], folds=.02, k=7, seed=seed)
            if seed % 3 == 0:
                sphere(second, .15, 14, 10, (0, 1.20, -.19), 1.25)
        for s, p in zip((-1, 1), poses):
            e = arm(cloth if kind != "sari" else skin, 1.4, s, p)
            sphere(skin, .043, 8, 6, e, 1.2)
        tube(skin, [(0, 1.42, 0), (0, 1.54, .012)], .052, 10)
        sphere(skin, .082, 16, 12, (0, 1.615, .018), 1.36)
        sphere(hair, .092, 16, 12, (0, 1.640, -.006), 1.16)
        if kind == "sari" or seed % 4 == 1:
            sphere(hair, .052, 12, 8, (0, 1.60, -.105))
        for s in (-1, 1):
            sphere(second if kind != "sari" else skin, .05, 10, 6, (s * .09, .035, .04), .6)
        if kind == "kurta" and seed % 3 == 1:
            sphere(second, .115, 16, 10, (0, 1.70, -.004), .62)
        return dict(cloth=cloth, second=second, skin=skin, hair=hair)
    kinds = [("sari", 1), ("kurta", 2), ("shirt", 3), ("sari", 4), ("shirt", 6), ("kurta", 7), ("sari", 8), ("shirt", 9), ("kurta", 5), ("sari", 13)]
    folk_ = [person(k, s) for k, s in kinds]
    spots = [[] for _ in kinds]
    count = [0]

    def stand(x, y, z, face, size=1.0, who=None):
        i = count[0] * 7 % len(kinds) if who is None else who
        count[0] += 1
        a = rad(face)
        spots[i].append(orient([[x, y, z]], [[math.sin(a), 0, -math.cos(a)]], size=size * (.96 + .08 * rng.random()))[0])
    for x, z, f, s, w in [(-1.0, 121.4, 8, 1, 0), (-.42, 121.8, 354, 1, 5), (.95, 125.8, 336, 1, 1), (-.85, 117.6, 0, 1, 1), (-.30, 117.2, 4, .62, 4), (.22, 117.9, 356, 1, 3), (.95, 110.5, 60, 1, 7), (1.05, 109.6, 40, 1, 6), (-.9, 104, 182, 1, 8), (-.3, 103.6, 175, 1, 9), (.5, 97, 0, 1, 2), (-.7, 92, 5, 1, 0), (-.1, 91.6, 355, 1, 5), (.8, 86, 185, 1, 1), (-.4, 81, 0, 1, 7), (.6, 77.5, 0, 1, 3), (.1, 77, 0, .66, 4), (-.8, 72, 180, 1, 6)]:
        stand(x, 0, z, f, s, w)
    g = PLAN["gate"]
    for a, r, f in ((200, 6.2, 20), (212, 6.0, 40), (160, 5.8, 330), (150, 6.4, 350), (185, 2.0, 350), (100, 3.0, 270), (260, 3.2, 90), (20, 5, 0), (340, 5.4, 10), (172, 7.0, 5)):
        p = at(a, r)
        stand(p[0], 0, g["z"] + p[2], f)
    for q in PLAN["stairs"]:
        L = np.array(q["line"])
        for i in (9, 24, 27, 44, 58, 71, 85, 88, 104, 115):
            p = at(L[i, 0], L[i, 2] + rng.uniform(-.7, .7), L[i, 1])
            stand(*p, L[i, 0] + (90 if q["side"] == "west" else 270) + (0 if rng.random() < .65 else 180))
    a = 0
    while a < 360:
        if away(a, [round(math.degrees(math.atan2(x, -z)) % 360, 1) for x, z in PLAN["stalls"]]) > 2:
            p = at(a, rng.uniform(62.2, 64.1), LIP)
            stand(*p, a + rng.choice([0, 20, -30, 90, 270, 180]))
        a += rng.choice([1.1, 1.3, 4.2, 6.5, 8.0])
    for b in PLAN["bells"]:
        for k in range(11):
            t, r = rng.uniform(0, 360), rng.uniform(3, 10.6)
            p = at(t, r)
            stand(b["centre"][0] + p[0], 0, b["centre"][1] + p[2], rng.uniform(0, 360))
    for z in (33, 36, 40, 41, 45):
        stand(rng.uniform(-1, 1), 0, z, rng.choice([0, 180]))
    for i, q in enumerate(folk_):
        for part, sh in q.items():
            if sh.n and spots[i]:
                many(f"folk-{i}-{part}", {"cloth": f"cloth{i}", "second": f"second{i}", "skin": "skin", "hair": "hair"}[part], sh, np.array(spots[i]))
    print("people", count[0])


from marks import AROUND
for f in (great_bell, ribs, field, ways, lip, hollow, bells, fire, gate, bowls, stairs, bridge, crown, shared, rings, folk):
    f()
finish_rails()
SOLID["pins"] = ("pin", dots(np.concatenate(PINS), .045))

far = 0
C0 = CENTRE
low = min(o["r"] for o in ORBITS) - SPHERE["deep"] / 2 - 6
bad = {}
for name, (skin, s) in SOLID.items():
    if name.split("-")[0] in ("frame", "sign", "light", "pins", "boss") or name.startswith(("bridge", "start", "rails")):
        continue
    d = np.linalg.norm(np.concatenate(s.p) - C0, axis=1).max()
    if d > low:
        bad[name] = round(float(d), 2)
for name, (skin, s, M) in MANY.items():
    if name.split("-")[0] in ("collar", "beacon", "boss") or name in ("links", "lanterns", "lantern-glow", "posts", "globes", "globe-cups") or name.startswith("folk"):
        continue
    v = np.concatenate(s.p)
    d = max(float(np.linalg.norm(v @ m[:, :3].T + m[:, 3] - C0, axis=1).max()) for m in M)
    if d > low:
        bad[name] = round(d, 2)
print("farther than", round(low, 2), "m from the rings' centre:", bad or "nothing")

out = HERE / "parts"
for f in out.glob("*.npz"):
    f.unlink()
index, faces, seen = [], 0, 0
for name, (skin, s) in SOLID.items():
    np.savez(out / f"{name}.npz", **s.arrays())
    index.append(dict(name=name, skin=skin)); faces += s.faces(); seen += s.faces()
for name, (skin, s, M) in MANY.items():
    np.savez(out / f"{name}.npz", M=M.astype(np.float32), **s.arrays())
    index.append(dict(name=name, skin=skin, many=len(M))); faces += s.faces(); seen += s.faces() * len(M)
(out / "index.json").write_text(json.dumps(dict(parts=index, lights=LIGHTS, **INDEX)), encoding="utf-8")
print("parts", len(index), "quads stored", faces, "quads seen", seen, "objects", sum(q.get("many", 1) for q in index), "lights", len(LIGHTS), round(time.time() - t0, 1), "s")
print("skins", sorted({q["skin"] for q in index}))
