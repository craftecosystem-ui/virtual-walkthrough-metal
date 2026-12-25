import json
import math
import sys
import time

import numpy as np

from relief import *

OUT = HERE / "parts"
F = PLAN["floors"]
POST, SHAFT, GONG, LAY = PLAN["post"], PLAN["shaft"], PLAN["gong"], PLAN["lay"]
RINGS = {r["id"]: r for r in PLAN["rings"]}
ORDER = [r["id"] for r in PLAN["rings"]]
rad = math.radians
lampeast = [s for s in PLAN["stands"] if s["room"] == "lamp-east" and s.get("sacred")]
AZ = sorted(math.degrees(math.atan2(s["x"], -s["z"])) for s in lampeast)
PITCH = AZ[1] - AZ[0]
SIDE = AZ[0] - PITCH / 2
GATE = 8.5
R0 = SHAFT["r"]
FACE = R0 + .12
THICK = .06
TOP = 63.85 - .25
LOW = 8.4
RISE = 1.8
TALL = 3.2
levels = [("house", F["house"], F["market"]), ("market", F["market"], F["field"]), ("field", F["field"], F["voice"]), ("voice", F["voice"], F["body"]), ("body", F["body"], F["sky"]), ("sky", F["sky"], F["lamp"]), ("lamp", F["lamp"], TOP)]
MESH, PLACE, FLAMES = {}, {}, {}


def put(name, skin, M, places=((0, 0, 0, 0, 1),), smooth_=True):
    MESH[name] = (skin, M)
    PLACE.setdefault(name, []).extend(places)


def ringof(n, y=0.0, a0=0.0, skip=lambda a: False):
    return [(0, y, 0, a0 + k * TAU / n, 1) for k in range(n) if not skip(math.degrees(a0 + k * TAU / n) % 360)]


def petals(s, y0, y1, n, high, base, up=True, gap=.94, x0=None, vein=.25, back=True, tone=None):
    p = s.w / n
    x0 = s.x0 if x0 is None else x0
    h = y1 - y0
    f = lambda k, a, b: [leaf(PETAL, p * a, h * b, (x0 + (i + k) * p, y0 if up else y1), up=1 if up else -1) for i in range(-1, n + 1)]
    if back:
        d = s.sd(s.polys(f(0, gap, .97)))
        s.H = np.where(d > 0, np.maximum(s.H, base + dome(d, p * .14, high * .55)), s.H)
    sh = f(.5, gap, .86)
    d = s.sd(s.polys(sh))
    u = np.abs(((s.X - x0) / p) % 1 - .5) * p
    z = dome(d, p * .11, high * .85) - high * .30 * smooth(p * .12, p * .36, d) + high * vein * np.exp(-(u / (p * .045)) ** 2)
    s.H = np.where(d > 0, np.maximum(base + z, s.H if not back else -9), np.where(d > -p * .035, np.minimum(s.H, base + high * .1), s.H))


def torus(s, y, r, base, high, beads=0):
    t = np.clip(np.abs(s.Y - y) / r, 0, 1)
    s.H = np.where(t < 1, np.maximum(s.H, base + high * np.sqrt(1 - t * t)), s.H)


def flower(s, c, r, n, high, base, turn=0.0):
    sh = [leaf(PETAL, r * 2.0 * math.sin(math.pi / n) * .98, r * .80, (c[0] + math.sin(k * TAU / n + turn) * r * .2, c[1] + math.cos(k * TAU / n + turn) * r * .2), turn=-(k * TAU / n + turn)) for k in range(n)]
    d = s.sd(s.polys(sh))
    s.H = np.where(d > 0, np.maximum(s.H, base + dome(d, r * .14, high) - high * .4 * smooth(r * .1, r * .25, d)), s.H)
    s.balls([c], r * .22, high * 1.5, base)


def spiral(c, r, turns, start, hand, w0, w1=.35, leaves=5, n=70):
    t = np.linspace(0, 1, n)
    rho = r * (1 - .86 * t ** .85)
    a = start + hand * TAU * turns * t
    q = np.stack([c[0] + rho * np.cos(a), c[1] + rho * np.sin(a)], 1)
    w = w0 * (1 - (1 - w1) * t)
    lv = []
    for k in range(leaves):
        j = int((k + .5) / leaves * n * .72)
        z = 1 - .45 * t[j]
        d = q[j] - np.array(c)
        an = math.atan2(d[1], d[0])
        lv.append(leaf(PETAL, r * .46 * z, r * .60 * z, tuple(q[j] - d / np.linalg.norm(d) * w0 * .2), turn=an - math.pi / 2 + hand * .85))
    return q, w, lv


def scrolls(s, items, high, base, wide):
    paths, ws, lv, ends = [], [], [], []
    for c, r, start, hand in items:
        q, w, l = spiral(c, r, 1.35, start, hand, wide)
        paths.append(q); ws.append(w); lv += l; ends.append(tuple(q[-1]))
    d1 = s.sd(s.lines(paths, ws))
    d2 = s.sd(s.polys(lv))
    s.H = np.where(d1 > 0, np.maximum(s.H, base + dome(d1, wide * .5, high)), s.H)
    s.H = np.where(d2 > 0, np.maximum(s.H, base + dome(d2, wide * .45, high * .8) - high * .25 * smooth(wide * .3, wide * .8, d2)), s.H)
    for c in ends:
        s.balls([c], wide * 1.15, high * 1.4, base)


def vine(s, cx, y0, y1, amp, high, base, wide, first=1):
    n = max(1, int(round((y1 - y0) / (amp * 2.05))))
    hf = (y1 - y0) / n
    y = np.linspace(y0, y1, 24 * n)
    k = np.minimum(((y - y0) / hf).astype(int), n - 1)
    sg = np.where(k % 2 == 0, 1, -1) * first
    x = cx - sg * amp * np.sin(np.pi * (y - y0 - k * hf) / hf)
    paths, ws, lv, ends = [np.stack([x, y], 1)], [np.full(len(y), wide)], [], []
    for i in range(n):
        g = (1 if i % 2 == 0 else -1) * first
        c = (cx + g * amp * .12, y0 + (i + .5) * hf)
        r = hf * .47
        q, w, _ = spiral(c, r, 1.25, rad(-90), g, wide * .95, .45, 0)
        paths.append(q); ws.append(w); ends.append(tuple(q[-1]))
        for f, z in ((.10, 1.0), (.30, .95), (.50, .8), (.68, .62)):
            j = int(f * len(q))
            d = q[j] - np.array(c)
            an = math.atan2(d[1], d[0])
            lv.append(leaf(PETAL, r * .46 * z, r * .62 * z, tuple(q[j] - d / np.linalg.norm(d) * wide * .2), turn=an - math.pi / 2 + g * .85))
        for f in (.3, .62):
            yy = y0 + (i + f) * hf
            xx = cx - g * amp * math.sin(math.pi * f)
            lv.append(leaf(PETAL, r * .34, r * .55, (xx, yy), turn=(math.pi / 2 if g > 0 else -math.pi / 2) * .62))
    d2 = s.sd(s.polys(lv))
    a = dome(d2, wide * .7, high * .75) - high * .30 * smooth(wide * .45, wide * 1.3, d2)
    s.H = np.where(d2 > 0, np.maximum(s.H, base + a), s.H)
    d1 = s.sd(s.lines(paths, ws))
    s.H = np.where(d1 > 0, np.maximum(s.H, base + dome(d1, wide * .5, high)), s.H)
    for c in ends:
        s.balls([(c[0] + math.cos(j * TAU / 6) * wide * 1.2, c[1] + math.sin(j * TAU / 6) * wide * 1.2) for j in range(6)], wide * .62, high * .8, base)
        s.balls([c], wide * .72, high * 1.25, base)


def niche(s, cx, w, sill, spring, apex, base, deep, lobes=4, frame=.026, shell=11, roundness=.55, pearls=True, rays=0):
    q = arch(w, sill, spring, apex, lobes, .5, cx=cx)
    tall = arch(w, sill - w, spring, apex, lobes, .5, cx=cx)
    d, d2 = s.sd(s.polys([q])), s.sd(s.polys([tall]))
    t = np.clip(d2 / (w * roundness), 0, 1)
    z = base - .012 - (deep - .012) * np.sqrt(np.maximum(0, 1 - (1 - t) ** 2.4))
    if shell:
        th = np.arctan2(s.X - cx, np.maximum(s.Y - spring, 0) + 1e-6)
        z = z + deep * .055 * np.cos(th * shell * 2) * smooth(spring - w * .05, spring + w * .12, s.Y) * smooth(0, w * .16, d2)
    if rays:
        o = (cx, sill + (spring - sill) * .42)
        r, th = np.hypot(s.X - cx, s.Y - o[1]), np.arctan2(s.X - cx, s.Y - o[1])
        R = (spring - sill) * .50
        k = np.abs((th / (TAU / rays) + .5) % 1 - .5) * TAU / rays * r
        for f, len_ in ((0, .92), (.5, .74)):
            k = np.abs((th / (TAU / rays) + f) % 1 - .5) * TAU / rays * r
            v = (r / R - .36) / (len_ - .36)
            wd = R * .062 * np.maximum(1 - np.clip(v, 0, 1), 0) ** .7 * smooth(0, .12, v)
            z = z + np.where((v > 0) & (v < 1) & (k < wd), .006 * np.sqrt(np.maximum(0, 1 - (k / np.maximum(wd, 1e-6)) ** 2)), 0)
        z = z + .006 * np.sqrt(np.maximum(0, 1 - ((r - R * .30) / .008) ** 2)) + .004 * np.sqrt(np.maximum(0, 1 - ((r - R * .23) / .005) ** 2))
    before = s.H.copy()
    out = -d
    f = np.where(out < frame, np.maximum(base + roll(out, frame, frame * .8), base), s.H)
    s.H = np.where(d > 0, z, np.where(out < frame, f, s.H))
    m = (out >= frame * 1.18) & (out < frame * 1.9)
    s.H = np.where(m, np.maximum(s.H, base + roll(out - frame * 1.18, frame * .72, frame * .35)), s.H)
    if pearls:
        o = arch(w + 2 * frame * 2.75, sill, spring, apex + frame * 3.4, plain=True, cx=cx)
        s.balls(steps(o[1:-1], frame * 1.05), frame * .36, frame * .40, base)
    s.K = np.where((d <= 0) & (np.abs(s.H - before) > 2e-4), 1, s.K)
    return d


def column(s, cx, y0, y1, r, base, rings=(.12, .5, .88), flutes=0):
    dx = np.abs(s.X - cx)
    k = np.where((s.Y > y0) & (s.Y < y1), 1, 0)
    t = (s.Y - y0) / (y1 - y0)
    rr = r * (.86 + .10 * np.cos((t - .5) * np.pi))
    for c in rings:
        rr = rr + r * .34 * np.exp(-((s.Y - y0 - c * (y1 - y0)) / (r * .42)) ** 2)
    rr = rr + r * .75 * smooth(.95, 1, t) + r * .75 * smooth(.05, 0, t)
    z = base + np.sqrt(np.maximum(0, rr ** 2 - dx ** 2)) * 1.1
    if flutes:
        z = z + r * .07 * np.cos(TAU * (np.arcsin(np.clip((s.X - cx) / np.maximum(rr, 1e-6), -1, 1)) / math.pi * flutes + s.Y / (r * 5.5)))
    s.H = np.where((k > 0) & (dx < rr), np.maximum(s.H, z), s.H)


def rivets(s, c, r=.014, base=0.0, high=None):
    s.balls(c, r * 1.35, r * .12, base)
    s.balls(c, r, high or r * .72, base)


def post_():
    R = POST["r"]
    w = TAU * R / 8
    for kind in (0, 1):
        s = Sheet(w, RISE, .004, fine=3, ring=True)
        s.H[:] = -.055
        s.H = np.where(s.Y < .36, -.062 + .016 * smooth(.10, .34, s.Y), s.H)
        torus(s, .045, .045, -.05, .05)
        torus(s, .100, .012, -.06, .016)
        with tone(s, 1):
            petals(s, .112, .325, 8, .034, -.060)
        torus(s, .340, .016, -.056, .028)
        torus(s, .372, .010, -.058, .012)
        torus(s, 1.548, .012, -.058, .014)
        torus(s, 1.576, .016, -.056, .028)
        with tone(s, 1):
            petals(s, 1.592, 1.738, 12, .028, -.060, up=False)
        torus(s, 1.768, .030, -.052, .046)
        base = -.055
        bx = w / 2
        dx = np.minimum(np.abs(s.X - s.x0), np.abs(s.X - s.x0 - w))
        mid = (s.Y > .384) & (s.Y < 1.536)
        s.H = np.where(mid & (dx < .062), base + .010 * smooth(.062, .054, dx) + .007 * np.exp(-((dx - .044) / .004) ** 2), s.H)
        if kind == 0:
            for y in np.arange(.46, 1.50, .125):
                with tone(s, 2):
                    flower(s, (s.x0, y), .030, 8, .012, base + .010); flower(s, (s.x0 + w, y), .030, 8, .012, base + .010)
            niche(s, 0, .54, .475, 1.03, 1.40, base, .30, rays=20)
            for sx in (-1, 1):
                with tone(s, 2):
                    column(s, sx * .325, .47, 1.03, .021, base, flutes=6)
                with tone(s, 1):
                    vine(s, sx * .437, .485, 1.525, .062, .015, base, .0125, sx)
                with tone(s, 2):
                    flower(s, (sx * .335, 1.455), .050, 8, .016, base)
            with tone(s, 1):
                petals(s, .395, .465, 14, .012, base, up=False, back=False)
        else:
            col = [(s.x0 + dx0, y) for y in np.arange(.44, 1.52, .052) for dx0 in (0, w)]
            with tone(s, 2):
                s.balls(col, .017, .015, base + .010)
            niche(s, 0, .54, .475, .98, 1.40, base, .30, lobes=5, shell=8, rays=16)
            for sx in (-1, 1):
                with tone(s, 2):
                    column(s, sx * .327, .47, .98, .021, base, rings=(.1, .3, .5, .7, .9))
                with tone(s, 1):
                    flower(s, (sx * .395, 1.400), .098, 14, .020, base)
                with tone(s, 2):
                    flower(s, (sx * .432, 1.205), .070, 10, .016, base)
                for j, yy in enumerate((.52, .84)):
                    for f, hh, up in ((1, .030, .012), (.62, .020, .010), (.30, .012, .010)):
                        d = s.sd(s.polys([leaf(FLAME, .125 * f, .30 * (f + .02), (sx * .432, yy + .012 * (1 - f)))]))
                        with tone(s, {1: 1, .62: 3, .30: 2}[f]):
                            s.H = np.where(d > 0, np.maximum(s.H, base + (1 - f) * .012 + dome(d, .010, up) - .006 * smooth(.010, .024, d)), s.H)
            with tone(s, 1):
                petals(s, .395, .465, 10, .012, base, up=False, back=False)
        E = s.wear(k1=70, k2=9)
        d = np.maximum(0, -.09 - s.H)
        E = np.where(s.H < -.075, .5 + .4 * np.clip(E, 0, 1), E)
        G = smooth(-.066, -.085, s.H) * ((s.Y > .47) & (s.Y < 1.42))
        if "look" in sys.argv:
            shade(s.H, s.px, HERE / f"renders/h-post{kind}.png", 1100, E)
        s.K = np.where(G > .5, 1, s.K)
        M = s.mesh(E=E)
        n = int(math.ceil((POST["head"] - POST["from"]) / RISE)) + 1
        pl, fl = [], []
        for m in range(n):
            if m % 2 != kind:
                continue
            for k in range(8):
                a = (k + (.5 if kind else 0)) * TAU / 8
                y = POST["from"] + m * RISE - .85
                pl.append((0, y, 0, a, 1))
                fl.append(((R - .175) * math.sin(a), y + .478, -(R - .175) * math.cos(a), 1.55))
        put(f"post{kind}", "post", bend(M, outward(R)), pl)
        FLAMES.setdefault("post", []).extend(fl)


def sandfield(level, r, a):
    n, m = {"mouth": (4, 2), "house": (5, 2), "market": (6, 2), "field": (7, 2), "voice": (8, 2), "body": (6, 3), "sky": (12, 1), "lamp": (11, 3), "crown": (8, 2)}[level]
    t = (r - GONG["hole"]) / (GONG["table"] - GONG["hole"])
    return np.cos(n * a) * np.sin(np.pi * m * (.12 + .88 * t)) + .42 * np.cos(np.pi * (m + 1) * t) + .16 * np.cos(2 * n * a) * np.sin(np.pi * t)


def clouds(shape, soft, seed):
    g = gaussian_filter(np.random.default_rng(seed).standard_normal(shape), soft, mode="wrap")
    return g / g.std()


def gong(level="lamp"):
    G = GONG
    n = 48
    Rm = 7.0
    s = Sheet(TAU * Rm / n, G["edge"] - G["table"], .006, fine=3, y0=G["table"], ring=True)
    r = s.Y
    s.H[:] = 0
    for c in (5.2, 6.1, 7.0, 7.9, 8.8):
        d = np.abs(r - c)
        s.H += np.where(d < .034, .007 * np.sqrt(np.maximum(0, 1 - (d / .034) ** 2)), 0) - .006 * np.exp(-((d - .046) / .007) ** 2) - .004 * np.exp(-((d - .070) / .004) ** 2)
    def lot(ra, rb, k, h, up=True):
        p = Rm * TAU / (n * k)
        for off, sc, hh in ((0, 1, .5), (.5, .84, 1)):
            t = np.abs(((s.X - s.x0) / p + off) % 1 - .5) * p * r / Rm
            v = (r - ra) / (rb - ra) / sc if up else (rb - r) / (rb - ra) / sc
            w_ = PETAL(np.clip(v, 0, 1)) * p * r / Rm * .48
            d = np.where((v > 0) & (v < 1), w_ - t, -1)
            z = dome(d, .012, h * hh) - .45 * h * hh * smooth(.012, .05, d) + .4 * h * hh * np.exp(-(t / .006) ** 2) * (d > 0)
            s.H = np.where(d > 0, np.maximum(z, s.H if off == 0 else -9), np.where((d > -.008) & (off > 0), -.003, s.H))
    lot(6.20, 6.90, 2, .0042)
    lot(8.00, 8.70, 4, .0040, up=False)
    s.balls([(s.x0 + (k + .5) * s.w / 16, 8.90) for k in range(16)], .011, .006, 0)
    e = G["walkTo"]
    s.H += .030 * roll(r - e - .10, .16, 1) - .010 * np.exp(-((r - e - .30) / .012) ** 2)
    s.H -= .075 * (1 - np.sqrt(np.maximum(0, 1 - np.clip((r - G["edge"] + .10) / .10, 0, 1) ** 2)))
    petal = s.wear(.012, .05, 170, 60)
    if "look" in sys.argv:
        shade(s.H * 6, s.px, HERE / "renders/h-gong.png", 1400, petal)
    y = F[level]
    put("gong-top", "gong", bend(s.mesh(E=petal), above(Rm)), ringof(n, y))
    pr = [(G["hole"], -.55), (G["table"] + .3, -.65), (G["walkTo"] - .1, -.55), (G["edge"] - .45, -G["rim"]), (G["edge"], -G["rim"]), (G["edge"], -.075)]
    n = 32
    Rm = 6.0
    f, L = along(pr, Rm)
    s = Sheet(TAU * Rm / n, L[-1], .010, fine=3, ring=True)
    v = s.Y
    rr = np.interp(v, L, [p[0] for p in pr])
    def ray(va, vb, k, h, sc=1.0, off=0.0, prof=PETAL):
        p = Rm * TAU / (n * k)
        t = np.abs(((s.X - s.x0) / p + off) % 1 - .5) * p * rr / Rm
        u = (v - va) / (vb - va) / sc
        w_ = prof(np.clip(u, 0, 1)) * p * rr / Rm * .485
        d = np.where((u > 0) & (u < 1), w_ - t, -1)
        z = dome(d, .05, h) - .55 * h * smooth(.05, .20, d) + .5 * h * np.exp(-(t / .016) ** 2) * (d > 0)
        s.H = np.where(d > 0, np.maximum(z, 0), np.where(d > -.02, np.minimum(s.H, -.01), s.H))
    torus(s, .07, .06, 0, .05)
    torus(s, .19, .03, 0, .025)
    ray(.28, 2.9, 1, .055, off=0)
    ray(.28, 2.45, 1, .080, off=.5)
    torus(s, 3.06, .055, 0, .06)
    s.balls([(s.x0 + (k + .5) * s.w / 14, 3.23) for k in range(14)], .040, .034, 0)
    torus(s, 3.38, .035, 0, .035)
    ray(3.50, 5.35, 2, .045, off=0)
    ray(3.50, 5.05, 2, .062, off=.5)
    torus(s, 5.55, .05, 0, .055)
    for q in np.arange(5.80, 7.2, .17):
        s.H -= .012 * np.exp(-((v - q) / .014) ** 2)
    torus(s, 7.45, .06, 0, .05)
    a, b = L[3], L[4]
    torus(s, (a + b) / 2, .17, 0, .05)
    s.balls([(s.x0 + (k + .5) * s.w / 8, (a + b) / 2) for k in range(8)], .055, .05, .045)
    s.H = np.where(v > b, np.maximum(s.H, 0), s.H)
    petals(s, b + .16, b + .80, 8, .020, 0, up=False)
    torus(s, b + .10, .045, 0, .02); torus(s, b + .90, .035, 0, .02); torus(s, b + 1.12, .05, 0, .022)
    E = s.wear(.02, .10, 34, 10)
    if "look" in sys.argv:
        shade(s.H, s.px, HERE / "renders/h-under.png", 1400, E)
    M = s.mesh(E=E)
    put("gong-under", "sun", bend(M, f), ringof(n, y))
    k = 96
    b_ = [(G["edge"] - .62, y - G["rim"] + .20)]
    FLAMES.setdefault("rim", []).extend(((b_[0][0]) * math.sin((i + .5) * TAU / k), b_[0][1], -(b_[0][0]) * math.cos((i + .5) * TAU / k), 1.9) for i in range(k))
    n = 32
    R = G["table"]
    s = Sheet(TAU * R / n, G["tableHigh"], .004, fine=3, ring=True)
    s.H[:] = -.06
    s.H = np.where(s.Y < .10, -.004, s.H)
    torus(s, .125, .028, -.05, .045)
    torus(s, .170, .012, -.055, .016)
    with tone(s, 1):
        petals(s, .185, .600, 6, .060, -.068)
    torus(s, .622, .020, -.062, .034)
    with tone(s, 2):
        s.balls([(s.x0 + (i + .5) * s.w / 26, .665) for i in range(26)], .0145, .013, -.056)
    torus(s, .705, .014, -.060, .022)
    p = s.w / 3
    it = []
    for i in range(3):
        c = s.x0 + (i + .5) * p
        it += [((c - p * .245, .805), .070, rad(200), 1), ((c + p * .245, .805), .070, rad(-20), -1)]
    with tone(s, 2):
        scrolls(s, it, .016, -.058, .015)
    with tone(s, 1):
        for i in range(4):
            flower(s, (s.x0 + i * p, .805), .040, 8, .016, -.058)
    torus(s, .902, .014, -.060, .022)
    with tone(s, 1):
        petals(s, .915, .985, 12, .020, -.055, back=False)
    s.H = np.where(s.Y > .985, -.006 - .02 * smooth(1.03, 1.05, s.Y) ** 2, s.H)
    E = s.wear(k1=70, k2=9)
    if "look" in sys.argv:
        shade(s.H, s.px, HERE / "renders/h-table.png", 1100, E)
    put("table", "post", bend(s.mesh(E=E), outward(R)), ringof(n, y))
    h = G["tableHigh"]
    q = bevelled([(4.385, h - .075), (4.418, h - .062, .008), (4.436, h - .030, .016), (4.436, h + .040, .014), (4.385, h + .040, .014), (4.385, h - .05)], .012, 7)
    put("table-lip", "polish", lathe(q, 360, wear=.8), [(0, y, 0, 0, 1)])
    ri = G["hole"]
    q = bevelled([(1.65, h - .05), (1.65, h + .040, .012), (1.602, h + .040, .012), (1.602, -.5)], .012, 7)
    put("table-eye", "polish", lathe(q, 256, wear=.8), [(0, y, 0, 0, 1)])
    disc = lathe([(4.39, 0), (1.645, 0)], 200, wear=.5)
    put("plate", "plate", (disc[0], np.stack([disc[0][:, 0], -disc[0][:, 2]], 1), disc[2], disc[3], disc[4]), [(0, y + h, 0, 0, 1)])
    na, nr = 4096, 440
    aa = np.linspace(0, TAU, na + 1)
    rr = np.linspace(1.655, 4.38, nr)
    A, Rr = np.meshgrid(aa, rr)
    fv = sandfield(level, Rr, A)
    ga = np.gradient(fv, axis=1) / (np.gradient(A, axis=1) * Rr)
    gr = np.gradient(fv, axis=0) / np.gradient(Rr, axis=0)
    g = np.hypot(ga, gr)
    ring = lambda q: np.concatenate([q, q[:, :1]], 1)
    c1, c2, c3 = ring(clouds((nr, na), 4, 1)), ring(clouds((nr, na), 18, 2)), ring(clouds((nr, na), 1.6, 3))
    c4 = ring(clouds((nr, na), 60, 6))
    dd = np.abs(fv) / np.maximum(g, .5)
    calm = np.clip((1.5 / np.maximum(g, .4)) ** .55, .62, 1.45)
    half = .038 * calm * (1 + .16 * c2 + .22 * c4) + .0022 * c1
    tall = np.clip(.0155 * calm ** .8 * (1 + .18 * c2), .008, .021)
    u = dd / np.maximum(half, .006)
    z = tall * (1 - np.clip(u, 0, 3) ** 1.7) + .0011 * c1 * np.exp(-u) + .0009 * c3 * np.exp(-u * .6) - .0004
    edge_ = smooth(4.38, 4.33, Rr) * smooth(1.655, 1.70, Rr)
    z = z - .02 * (1 - edge_)
    P = np.stack([Rr * np.sin(A), h + z, -Rr * np.cos(A)], -1).reshape(-1, 3)
    ids = np.arange(na * nr + nr).reshape(nr, na + 1)
    ok = z > -.0045
    k = ok[:-1, :-1] & ok[:-1, 1:] & ok[1:, 1:] & ok[1:, :-1]
    Fc = np.stack([ids[:-1, :-1], ids[:-1, 1:], ids[1:, 1:], ids[1:, :-1]], -1)[k]
    T = np.stack([P[:, 0], -P[:, 2]], 1)
    put("sand", "sand", tidy(P, T, np.clip(.5 + z.reshape(-1) * 30, 0, 1), Fc), [(0, y, 0, 0, 1)])
    rng = np.random.default_rng(8)
    m = 1500000
    ra, rr_ = rng.uniform(0, TAU, m), np.sqrt(rng.uniform(1.67 ** 2, 4.36 ** 2, m))
    ia, ir = (ra / TAU * na).astype(int), np.clip(((rr_ - 1.655) / (4.38 - 1.655) * (nr - 1)).astype(int), 0, nr - 1)
    uu = u[ir, ia]
    want_ = np.where(uu > .86, 1.0 * np.exp(-(uu - .9) / .16) + .085 * np.exp(-(uu - .9) / 1.1) + .0035, .02)
    s_ = rng.random(m) < want_ * 1.7
    ra, rr_ = ra[s_], rr_[s_]
    size = .0011 * np.exp(rng.normal(0, .42, len(ra)))
    base = np.maximum(z[ir[s_], ia[s_]], 0)
    print("grains", len(ra))
    oc = np.array([(1, 0, 0), (0, 0, 1), (-1, 0, 0), (0, 0, -1), (0, 1, 0), (0, -.6, 0)], float)
    of = np.array([(4, 1, 0), (4, 2, 1), (4, 3, 2), (4, 0, 3), (5, 0, 1), (5, 1, 2), (5, 2, 3), (5, 3, 0)])
    tw = rng.uniform(0, TAU, len(ra))
    st = rng.uniform(.75, 1.3, (len(ra), 3)) * size[:, None]
    Q = oc[None] * st[:, None]
    ct, sn = np.cos(tw)[:, None], np.sin(tw)[:, None]
    Q = np.stack([Q[..., 0] * ct - Q[..., 2] * sn, Q[..., 1], Q[..., 0] * sn + Q[..., 2] * ct], -1)
    Q += np.stack([rr_ * np.sin(ra), h + base + size * .5, -rr_ * np.cos(ra)], 1)[:, None]
    G_ = (of[None] + 6 * np.arange(len(ra))[:, None, None]).reshape(-1, 3)
    Q = Q.reshape(-1, 3)
    put("grains", "sand", (Q.astype(np.float32), np.stack([Q[:, 0], -Q[:, 2]], 1).astype(np.float32), np.repeat(rng.random(len(ra)), 6).astype(np.float32), G_.astype(np.int32), None), [(0, y, 0, 0, 1)])


def rail(level="lamp"):
    y, R, h = F[level], GONG["walkTo"], 1.1
    big = curve([(0, 0), (.052, 0), (.055, .03), (.040, .05), (.030, .075), (.038, .10), (.046, .16), (.040, .24), (.024, .33), (.021, .42), (.030, .47), (.022, .52), (.021, .62), (.030, .70), (.041, .78), (.044, .84), (.036, .90), (.026, .93), (.036, .96), (.036, .99), (.024, 1.0), (.024, 1.10), (.034, 1.12), (.030, 1.135), (.018, 1.15), (.030, 1.175), (.041, 1.21), (.036, 1.25), (.018, 1.29), (.006, 1.325), (0, 1.34)], 4)
    small = curve([(.012, .10), (.0125, .30), (.018, .33), (.0125, .36), (.0095, .48), (.016, .53), (.024, .58), (.016, .63), (.0095, .68), (.0125, .82), (.018, .85), (.0125, .88), (.012, 1.04)], 4)
    A = lambda a: abs((a + 90) % 180 - 90) < GATE + .1
    n = 24
    gates = [rad(q + s * (GATE + .6)) for q in (0, 180) for s in (-1, 1)]
    a = [a for a in np.arange(n) * TAU / n + TAU / n / 2 if not A(math.degrees(a))] + gates
    at = lambda r, a: (r * math.sin(a), y, -r * math.cos(a), a, 1)
    put("rail-post", "polish", lathe(big, 28, wear=.7), [at(R, q) for q in a])
    k = 24 * 7
    b = [q for q in np.arange(k) * TAU / k + TAU / k / 2 if not A(math.degrees(q)) and min(abs((q - c + math.pi) % TAU - math.pi) for c in a) > .008]
    put("rail-bar", "polish", lathe(small, 14, wear=.65), [at(R, q) for q in b])
    for i, c in enumerate((0, 180)):
        g = np.radians(np.linspace(c + GATE + .6, c + 180 - GATE - .6, 200))
        for nm, yy, r in (("top", 1.055, .030), ("foot", .105, .017), ("mid", .955, .011)):
            put(f"rail-{nm}{i}", "polish", tube(np.stack([R * np.sin(g), np.full(200, yy), -R * np.cos(g)], 1), r, 16, wear=.85 if nm == "top" else .6), [(0, y, 0, 0, 1)])


def bandunit(deg, n, name):
    w = rad(deg) * R0
    s = Sheet(w, .90, .005, fine=3, y0=-.62, ring=True)
    s.H[:] = -.05
    s.H = np.where(s.Y < -.48, -.085 + .03 * smooth(-.62, -.48, s.Y), s.H)
    with tone(s, 1):
        petals(s, -.615, -.485, n * 2, .024, -.075, up=False)
    torus(s, -.462, .020, -.055, .045)
    torus(s, -.432, .010, -.055, .020)
    p = w / n
    for i in range(n):
        niche(s, s.x0 + (i + .5) * p, p * .60, -.392, -.215, -.092, -.05, .24, lobes=3, frame=.013, shell=7, pearls=False)
    s.H = np.where((s.Y > -.405) & (s.Y < -.392), np.maximum(s.H, -.032), s.H)
    for i in range(n + 1):
        with tone(s, 2):
            column(s, s.x0 + i * p, -.392, -.115, .016, -.05, rings=(.2, .8))
    torus(s, -.072, .010, -.055, .020)
    with tone(s, 2):
        s.balls([(s.x0 + (i + .5) * w / (n * 7), -.048) for i in range(n * 7)], .0115, .011, -.05)
    torus(s, -.006, .030, -.05, .050)
    torus(s, .036, .010, -.058, .020)
    with tone(s, 1):
        petals(s, .046, .262, n * 2, .030, -.075)
    s.H = np.where(s.Y > .262, -.10, s.H)
    E = s.wear(k1=70, k2=9)
    E = np.where(s.H < -.07, .5 + .4 * E, E)
    G = (s.H < -.062) & (s.Y > -.392) & (s.Y < -.09)
    if "look" in sys.argv:
        shade(s.H, s.px, HERE / f"renders/h-{name}.png", 1500, E)
    fl = [(math.radians(deg) * ((i + .5) / n - .5), -.388) for i in range(n)]
    s.K = np.where(G, 1, s.K)
    return bend(s.mesh(E=E, thick=.3, close=("t", "b")), inward(R0)), fl


def bands():
    a = [rad(z) for z in AZ] + [rad(180 + z) for z in AZ]
    b = [rad(z) for z in (-SIDE / 2, SIDE / 2, 180 - SIDE / 2, 180 + SIDE / 2)]
    ys = [LOW] + [F[k] for k in ORDER] + [TOP]
    for nm, deg, n, az in (("band", PITCH, 8, a), ("bandgate", SIDE, 8, b)):
        M, fl = bandunit(deg, n, nm)
        put(nm, "post", M, [(0, y, 0, q, 1) for y in ys for q in az])
        for y in ys:
            r = R0 + .05 + .13
            FLAMES.setdefault(f"band-{ys.index(y)}", []).extend((r * math.sin(q + u), y + v, -r * math.cos(q + u), 1.25) for q in az for u, v in fl)


def ribs():
    a = [rad(s0 + SIDE + k * PITCH) for s0 in (0, 180) for k in range(12)]
    for i, (id_, y0, y1) in enumerate(levels):
        lo, hi = .28, y1 - y0 - .62
        near = id_ == "lamp"
        s = Sheet(.27, hi - lo, .005 if near else .008, fine=3, y0=lo)
        dx = np.abs(s.X)
        s.H = -.055 + .018 * smooth(.135, .127, dx) - .006 * np.exp(-((dx - .112) / .004) ** 2)
        n = max(3, int(round((hi - lo) / 1.15)))
        t = (s.Y - lo) / (hi - lo)
        rr = np.full_like(dx, .062)
        q = (t * n) % 1
        kn = np.minimum(q, 1 - q) * (hi - lo) / n
        rr = rr + .024 * np.sqrt(np.maximum(0, 1 - (kn / .034) ** 2)) + .012 * np.sqrt(np.maximum(0, 1 - ((kn - .060) / .016) ** 2)) + .008 * np.sqrt(np.maximum(0, 1 - ((kn - .088) / .010) ** 2))
        z = -.045 + np.sqrt(np.maximum(0, rr ** 2 - dx ** 2)) * .52
        tw = np.arcsin(np.clip(s.X / rr, -1, 1))
        z = z + np.where(kn > .105, .0052 * np.cos(tw * 7 + s.Y * TAU / .30), 0)
        s.H = np.where(dx < rr, np.maximum(s.H, z), s.H)
        ys = np.arange(lo + .07, hi - .04, .165)
        with tone(s, 2):
            rivets(s, [(x, y) for y in ys for x in (-.099, .099)], .0125, -.037)
        s.K = np.where((dx < rr) & (kn < .100), 1, s.K)
        E = s.wear(k1=70, k2=9)
        if "look" in sys.argv and near:
            shade(s.H, s.px, HERE / "renders/h-rib.png", 1500, E)
        put(f"rib-{id_}", "iron" if id_ in ("field",) else "post", bend(s.mesh(E=E, thick=.10, close=("l", "r")), inward(R0)), [(0, y0, 0, q, 1) for q in a])


def bars_ogee(X, Y, cw, ch, bar, y0=0.0):
    out = np.zeros(X.shape, bool)
    k0 = np.round((X + cw / 4) / (cw / 2))
    c, sn = np.cos(TAU * (Y - y0) / ch), np.sin(TAU * (Y - y0) / ch)
    cs = 1 / np.sqrt(1 + ((cw / 4) * TAU / ch * sn) ** 2)
    for dk in (-1, 0, 1):
        k = k0 + dk
        x = cw / 2 * k - cw / 4 + np.where(k % 2 == 0, 1, -1) * cw / 4 * c
        out |= np.abs(X - x) * cs < bar / 2
    return out


def cells_ogee(w, y0_, y1_, cw, ch, y0=0.0):
    out = []
    for k in range(-int(w / cw) - 3, int(w / cw) + 4):
        x = cw / 2 * (k + .5) - cw / 4
        for j in range(int((y0_ - y0) / ch) - 2, int((y1_ - y0) / ch) + 2):
            y = y0 + ch * (j + (.5 if k % 2 == 0 else 0))
            if abs(x) < w / 2 + cw and y0_ - ch < y < y1_ + ch:
                out.append((x, y))
    return out


def flames_in(cells, cw, ch, a=.60, b=.80):
    sol, off, core = [], [], []
    for i, (x, y) in enumerate(cells):
        sw = .06 * cw * (1 if int(round(x / cw * 2)) % 2 else -1)
        sol.append(leaf(FLAME, cw * a, ch * b, (x, y - ch * .43), sway=sw))
        off.append(leaf(FLAME, cw * a * .60, ch * b * .64, (x, y - ch * .34), sway=sw * .6))
        core.append(leaf(FLAME, cw * a * .27, ch * b * .42, (x, y - ch * .355), sway=sw * .5))
    return sol, off, core


def lattice(s, id_, X, Y, lo, hi):
    w = s.w - .17
    if id_ == "lamp":
        cw, ch = w / 5, .82
        m = bars_ogee(X, Y, cw, ch, .034, lo + .05)
        c = cells_ogee(w, lo, hi, cw, ch, lo + .05)
        a, b, k = flames_in(c, cw, ch)
        s.lit = s.polys(a) | getattr(s, "lit", np.zeros(X.shape, bool)) & (Y < lo)
        m = ((m | s.polys(a)) & ~s.polys(b)) | s.polys(k) | bars_ogee(X, Y, cw, ch, .034, lo + .05)
        node = [(x, y - ch / 2) for x, y in c]
        return m, node, .030
    if id_ == "house":
        r = w / 8
        m = np.ones(X.shape, bool)
        got = np.zeros(X.shape, bool)
        j0 = np.floor((Y - lo) / r)
        for dj in (-1, 0, 1):
            j = j0 + dj
            x = X - r * (j % 2)
            i = np.round(x / (2 * r))
            u, v = x - i * 2 * r, Y - lo - j * r
            rho = np.hypot(u, v)
            on = (rho < r) & ~got
            th = np.degrees(np.arctan2(u, v))
            q = np.round(th / 25) * 25
            e = np.abs(np.radians(th - q)) * rho
            t = (rho / r - .40) / .46
            hole = (t > 0) & (t < 1) & (e < r * .150 * np.maximum(np.sin(np.pi * np.clip(t, 0, 1)), 0) ** .55 * (.55 + .6 * np.clip(t, 0, 1))) & (np.abs(q) < 90)
            m = np.where(on & hole, False, m)
            got |= rho < r
        node = [(2 * r * i + r * (j % 2), lo + j * r + r) for j in range(int((hi - lo) / r) + 1) for i in range(-5, 6)]
        return m, node, .018
    if id_ == "market":
        p = w / 6
        R = p / math.sqrt(2)
        u, v = (X / p + .5) % 1 * p - p / 2, ((Y - lo) / p) % 1 * p - p / 2
        m = np.zeros(X.shape, bool)
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                m |= np.abs(np.hypot(u - dx * p, v - dy * p) - R) < .017
        rho = np.hypot(u, v)
        m |= (rho < p * .215) & ~(np.maximum(np.abs(u), np.abs(v)) < p * .060)
        m |= (np.abs(u) < .008) | (np.abs(v) < .008)
        node = [((i) * p, lo + (j + .5) * p) for i in range(-4, 5) for j in range(int((hi - lo) / p) + 1)]
        return m, [], .02
    if id_ == "field":
        p = w / 4
        u, v = (X / p + .5) % 1 * p - p / 2, ((Y - lo) / p) % 1 * p - p / 2
        q = .015
        a, b = np.abs(u) + np.abs(v), np.maximum(np.abs(u), np.abs(v))
        m = (np.abs(a - p / 2) / math.sqrt(2) < q) | (np.abs(b - p / (2 * math.sqrt(2))) < q)
        th, rho = np.arctan2(u, v), np.hypot(u, v)
        k = np.round(th / (TAU / 8)) * TAU / 8
        e = np.abs(np.sin(th - k)) * rho
        m |= (e < .045 * np.clip(1 - rho / (p * .36), 0, 1) ** .8 + .0045) & (rho < p * .40)
        m |= rho < p * .085
        s.lit = (((e < .045 * np.clip(1 - rho / (p * .36), 0, 1) ** .8 + .0045) & (rho < p * .40)) | (rho < p * .10)) & (Y > lo) | getattr(s, "lit", np.zeros(X.shape, bool)) & (Y < lo)
        gap = (np.abs(u) > p / 2 - .010) | (np.abs(v) > p / 2 - .010)
        m |= gap & (a > p / 2)
        node = [(i * p, lo + (j + .5) * p) for i in range(-3, 4) for j in range(int((hi - lo) / p) + 1)]
        return m, node, .030
    if id_ == "voice":
        p, h = w / 2, .56
        m = np.zeros(X.shape, bool)
        j0 = np.round((Y - lo) / h)
        for dj in (-1, 0, 1):
            j = j0 + dj
            for k, amp in ((1, .5), (1, .30), (1, .12)):
                f = np.cos(np.pi * (X / p * 1.0) + np.pi * (j % 2) * .5 * 0) * (1 if k else 1)
                g = np.sin(np.pi * (X / (p / 2)) + np.pi / 2 * 0 + (np.pi / 2) * (j % 2)) * h * amp
                sl = np.cos(np.pi * (X / (p / 2)) + (np.pi / 2) * (j % 2)) * h * amp * np.pi / (p / 2)
                for sg in (-1, 1):
                    m |= np.abs(Y - lo - j * h - sg * g) / np.sqrt(1 + sl ** 2) < (.018 if amp == .5 else .011)
        m |= np.abs((X / (p / 4) + .5) % 1 - .5) * p / 4 < .010
        node = []
        for j in range(int((hi - lo) / h) + 2):
            for i in range(-9, 10):
                x = (i - (.5 if j % 2 else 0)) * p / 2
                if abs(x) < w / 2:
                    node.append((x, lo + j * h))
        return m, node, .024
    if id_ == "body":
        p = w / 5
        m = np.ones(X.shape, bool)
        for off in (0, 1):
            u, v = (X / p + .5 * (1 - off)) % 1 * p - p / 2, ((Y - lo) / p + .5 * off) % 1 * p - p / 2
            rho, th = np.hypot(u, v), np.arctan2(u, v)
            if off == 0:
                k = np.round(th / (TAU / 16)) * TAU / 16
                e = np.hypot(rho * np.sin(th - k), rho * np.cos(th - k) - p * .335)
                m &= ~(e < p * .047)
                m &= ~(rho < p * (.205 + .028 * np.cos(8 * th)))
                m |= rho < p * .085
                m |= (np.abs(u) < .008) & (rho < p * .28)
                s.lit = ((rho < p * .12) | (rho > p * .235) & (rho < p * .425)) & (Y > lo)
            else:
                m &= ~((rho < p * (.215 + .085 * np.cos(4 * th))) & (rho > p * .15))
        node = [(i * p, lo + (j + .5) * p) for i in range(-3, 4) for j in range(int((hi - lo) / p) + 1)]
        return m, node, .026
    if id_ == "sky":
        rng = np.random.default_rng(4)
        m = np.ones(X.shape, bool)
        p = w / 4
        u, v = (X / p) % 1 * p - p / 2, ((Y - lo) / p) % 1 * p - p / 2
        i, j = np.floor(X / p), np.floor((Y - lo) / p)
        odd = (i + j) % 2 == 0
        rho, th = np.hypot(u, v), np.arctan2(u, v)
        n = 12
        k = np.abs((th / (TAU / n) + .5) % 1 - .5) * 2
        star = rho < p * (.40 - .235 * k ** .75)
        moon = (rho < p * .33) & (np.hypot(u - p * .10, v - p * .06) > p * .26)
        eight = rho < p * (.16 - .09 * (np.abs((th / (TAU / 8) + .5) % 1 - .5) * 2) ** .8)
        m &= ~np.where(odd, star & (rho > p * .21), moon | (np.hypot(u - p * .12, v - p * .07) < p * .085) & (np.hypot(u - p * .12, v - p * .07) > 0))
        uu, vv = (X / p + .5) % 1 * p - p / 2, ((Y - lo) / p + .5) % 1 * p - p / 2
        r2, t2 = np.hypot(uu, vv), np.arctan2(uu, vv)
        m &= ~(r2 < p * (.12 - .062 * (np.abs((t2 / (TAU / 8) + .5) % 1 - .5) * 2) ** .8))
        for dx, dy in ((.25, 0), (-.25, 0), (0, .25), (0, -.25)):
            m &= ~(np.hypot((X / p + .5 + dx) % 1 * p - p / 2, ((Y - lo) / p + .5 + dy) % 1 * p - p / 2) < p * .022)
        return m, [], .02


def panel(id_, y0, y1, px, plain=False, core=False):
    w = rad(PITCH) * FACE - .25
    lo, hi = .24, y1 - y0 - .58
    s = Sheet(w, hi - lo, px, fine=3 if px > .0065 else 2, y0=lo)
    X, Y = s.fine()
    fr = .080
    inn = (np.abs(X) < w / 2 - fr) & (Y > lo + fr) & (Y < hi - fr)
    bar = TALL + .10
    solid = ~inn
    nodes, nr = [], .02
    high = hi - lo
    parts = []
    if high > 6.0:
        parts = [(lo + fr, bar - .10, "dense"), (bar + .10, hi - fr, "open")]
        solid |= np.abs(Y - bar) < .10
    else:
        parts = [(lo + fr, hi - fr, "open")]
    arches = []
    for a, b, kind in parts:
        z = inn & (Y >= a) & (Y <= b)
        if kind == "dense":
            cw, ch = (w - 2 * fr) / 9, .40
            if id_ == "lamp":
                m = bars_ogee(X, Y, cw, ch, .022, a)
                c = cells_ogee(w, a, b, cw, ch, a)
                q, o, k = flames_in(c, cw, ch, .64, .80)
                m = m | (s.polys(q) & ~s.polys(o))
                s.lit = s.polys(q) & (Y < b)
                nodes += [(x, y - ch / 2) for x, y in c if a < y - ch / 2 < b]
            elif id_ == "field":
                p = (w - 2 * fr) / 8
                u, v = (X / p + .5) % 1 * p - p / 2, ((Y - a) / p) % 1 * p - p / 2
                m = (np.abs(np.abs(u) + np.abs(v) - p / 2) < .017) | (np.abs(u) + np.abs(v) < p * .20) | (np.abs(u) < .006) | (np.abs(v) < .006)
                s.lit = (np.abs(u) + np.abs(v) < p * .21) & (Y < b)
            elif id_ == "voice":
                p = (w - 2 * fr) / 10
                m = (np.abs((X / p) % 1 - .5) * p < p * .5 - .018 - .022 * np.abs(np.sin((Y - a) * np.pi / .42)))
                m = ~m | (np.abs(((Y - a) / .42 + .5) % 1 - .5) * .42 < .010)
            else:
                p = (w - 2 * fr) / 9
                u, v = (X / p + .5) % 1 * p - p / 2, ((Y - a) / p) % 1 * p - p / 2
                rho, th = np.hypot(u, v), np.arctan2(u, v)
                m = ~((rho < p * (.36 - .15 * (np.abs((th / (TAU / 8) + .5) % 1 - .5) * 2) ** .8)))
            solid |= z & m | plain
        else:
            m, nd, nr = lattice(s, id_, X, Y, a, b) if not plain else (np.ones(X.shape, bool), [], .02)
            top = b - .02
            span = w - 2 * fr
            spring = top - span * (.62 if b - a > 3.2 else .46)
            q = arch(span - .02, a - 1, spring, top, lobes=5, sag=.34, tip=.30)
            din = s.polys([q])
            rho = distance_transform_edt(~din) * s.fp
            solid |= z & din & m
            ring = z & ~din & (rho < .062)
            solid |= ring
            sp = z & ~din & (rho >= .062)
            p = .118
            u, v = (X / p) % 1 * p - p / 2, (Y / p) % 1 * p - p / 2
            r_, t_ = np.hypot(u, v), np.arctan2(u, v)
            solid |= sp & ~(r_ < p * (.27 + .10 * np.cos(4 * t_))) | plain & z
            arches.append(q)
            nodes += [n for n in nd if a < n[1] < b and abs(n[0]) < w / 2 - fr]
    d = s.sd(solid)
    s.H = dome(d, .016, .011) - .011
    if plain:
        s.H[:] = -.012
    elif hasattr(s, "lit"):
        s.K = np.where(s.sd(s.lit) > 0, 1, 0)
    dx, dy = np.minimum(s.X + w / 2, w / 2 - s.X), np.minimum(s.Y - lo, hi - s.Y)
    e = np.minimum(dx, dy)
    s.H = np.where(e < fr - .004, .012 - .012 * smooth(fr - .014, fr - .004, e) + .008 * np.exp(-((e - fr + .020) / .006) ** 2), s.H)
    if len(parts) == 2:
        k = np.abs(s.Y - bar)
        z = (e >= fr - .004) & (k < .10)
        s.H = np.where(z, .010 * smooth(.10, .09, k) + .012 * np.exp(-((k - .076) / .008) ** 2), s.H)
        n = 9
        for i in range(n):
            with tone(s, 2):
                flower(s, (-w / 2 + fr + (i + .5) * (w - 2 * fr) / n, bar), .052, 8, .016, .010)
    for q in arches:
        o = s.polys([q])
        k = s.sd(o)
        z = (k < 0) & (k > -.062) & (e >= fr - .004) & (s.Y > q[:, 1].min() + 1.0)
        with tone(s, 1):
            s.H = np.where(z, .004 + roll(-k, .034, .020) + roll(-k - .036, .024, .010), s.H)
        s.K = np.where((k < -.062) & (e >= fr - .004) & (s.Y > q[:, 1].min() + 1.0) & ((s.K == 0) | hasattr(s, 'lit')), 3, s.K)
    nodes = [n for n in nodes if min(abs(n[0] + w / 2), abs(w / 2 - n[0])) > fr - .02 and s.y0 + fr < n[1] < hi - fr]
    seen = {}
    for n in nodes:
        seen[(round(n[0], 2), round(n[1], 2))] = n
    keep = [n for n in seen.values() if d[min(s.ny - 1, max(0, int(round((n[1] - lo) / s.px)))), min(s.nx - 1, max(0, int(round((n[0] + w / 2) / s.px))))] > -.004]
    with tone(s, 2):
        s.balls(keep, nr, nr * .62, -.002)
    if plain:
        c = (0, 4.78)
        rr = np.hypot(s.X - c[0], s.Y - c[1])
        ringed = lambda r0, hw, h: np.where(np.abs(rr - r0) < hw, -.012 + h * np.sqrt(np.maximum(0, 1 - ((rr - r0) / hw) ** 2)), -9)
        s.H = np.where(rr < .84, np.maximum(s.H, -.012 + .010 * smooth(.84, .80, rr)), s.H)
        with tone(s, 1):
            s.H = np.maximum(s.H, ringed(.79, .022, .022))
        for k, r0, r1, h, tn, tw in ((32, .56, .755, .030, 4, 0), (32, .56, .755, .036, 4, math.pi / 32), (16, .30, .545, .046, 1, 0), (16, .30, .545, .055, 1, math.pi / 16)):
            sh = [leaf(PETAL, TAU * r1 / k * .90, r1 - r0, (c[0] + math.sin(q * TAU / k + tw) * r0, c[1] + math.cos(q * TAU / k + tw) * r0), turn=-(q * TAU / k + tw)) for q in range(k)]
            dd = s.sd(s.polys(sh))
            with tone(s, tn):
                s.H = np.where(dd > 0, np.maximum(s.H, -.004 + dome(dd, .030, h) - .010 * np.exp(-((dd - .011) / .0035) ** 2)), s.H)
        with tone(s, 2):
            s.H = np.maximum(s.H, ringed(.295, .020, .060))
            s.balls([(c[0] + .295 * math.sin(q * TAU / 40), c[1] + .295 * math.cos(q * TAU / 40)) for q in range(40)], .017, .020, .040)
        with tone(s, 1):
            s.H = np.where(rr < .27, np.maximum(s.H, .015 + .11 * np.sqrt(np.maximum(0, 1 - (rr / .27) ** 2))), s.H)
            s.H = np.maximum(s.H, np.where(rr < .07, .125 + .05 * np.sqrt(np.maximum(0, 1 - (rr / .07) ** 2)), -9))
    g = steps([(-w / 2 + .036, lo + .06), (-w / 2 + .036, hi - .06)], .16)
    s.K = np.where(e < fr - .002, 4, s.K)
    with tone(s, 1):
        rivets(s, np.concatenate([g, g * [-1, 1], steps([(-w / 2 + .14, lo + .036), (w / 2 - .14, lo + .036)], .16), steps([(-w / 2 + .14, hi - .036), (w / 2 - .14, hi - .036)], .16)]), .013, .012)
    E = s.wear(k1=60, k2=10)
    if "look" in sys.argv:
        shade(s.H, s.px, HERE / f"renders/h-panel-{id_}.png", 1700, E, d)
    M = s.mesh(d, THICK, back=False, edge=.007, E=E)
    open_ = float((d[(e > fr)] < 0).mean())
    print("panel", id_, "plain" if plain else "", "open", round(open_, 2), "quads", len(M[3]))
    return bend(M, inward(FACE))


SKINS = {"house": "brass", "market": "pale", "field": "steel", "voice": "gold", "body": "copper", "sky": "night", "lamp": "flamed"}


def panels(which=None):
    a = [rad(z) for z in AZ] + [rad(180 + z) for z in AZ]
    for id_, y0, y1 in levels:
        if which and id_ not in which:
            continue
        if id_ == "lamp":
            row = "ACBACBACPBA"
            for key, kind in (("A", "lamp"), ("B", "field"), ("C", "body"), ("P", "body")):
                at = [(0, y0, 0, rad(z + s0), 1) for s0 in (0, 180) for z, c in zip(AZ, row) if c == key]
                put(f"panel-lamp-{key}", "coppered" if key == "P" else "flamed", panel(kind, y0, y1, .0062 if key != "P" else .012, plain=key == "P"), at)
            continue
        put(f"panel-{id_}", SKINS[id_], panel(id_, y0, y1, .008), [(0, y0, 0, q, 1) for q in a])


def gate(id_, y0, y1, open_, px):
    w = 2 * rad(SIDE) * FACE
    lo, hi = .02, y1 - y0 - .58
    s = Sheet(w, hi - lo, px, fine=2, y0=lo)
    X, Y = s.fine()
    half = rad(GATE) * FACE
    head = min(TALL, y1 - y0 - 1.0)
    spr = head - .55
    o = arch(2 * half, lo - .5, spr, head + .12, lobes=5, sag=.36, tip=.34)
    door = s.polys([o])
    t0 = head + .30
    fr = .07
    solid = np.ones(X.shape, bool)
    m, nd, nr = lattice(s, id_, X, Y, t0 + .06, hi)
    top = hi - .10
    tall = top - t0 > 1.2
    tq = None
    if tall:
        tw = 2 * half - .04
        tq = arch(tw, t0 - 1, t0 + (top - t0) * .30, top, lobes=7, sag=.30, tip=.34)
        tin = s.polys([tq]) & (Y > t0 + .05)
        if id_ == "lamp":
            cw, ch = tw / 5, 1.02
            m = bars_ogee(X, Y, cw, ch, .036, t0 + .05)
            c = cells_ogee(tw, t0, top, cw, ch, t0 + .05)
            q, f, k = flames_in(c, cw, ch, .50, .66)
            m |= s.polys(q) & ~s.polys(f)
            nd = [(x, y - ch / 2) for x, y in c]
        solid &= ~tin | m
        far = distance_transform_edt(~s.polys([tq])) * s.fp
        gp = .150
        u, v = (X / gp) % 1 * gp - gp / 2, ((Y - t0) / gp) % 1 * gp - gp / 2
        solid &= ~((far > .15) & (Y > t0 + .12) & (Y < hi - .09) & (np.abs(X) < half + .06) & (np.hypot(u, v) < gp * (.25 + .11 * np.cos(4 * np.arctan2(u, v)))))
    if open_:
        solid &= ~door
    else:
        p = half / 5
        u, v = (X / p) % 1 * p - p / 2, ((Y - .1) / p) % 1 * p - p / 2
        rho, th = np.hypot(u, v), np.arctan2(u, v)
        hole = rho < p * (.34 - .14 * (np.abs((th / (TAU / 8) + .5) % 1 - .5) * 2) ** .8)
        solid &= ~(door & hole & (np.abs(X) > .10) & (np.abs(X) < half - .08) & (Y > .18) & (np.abs(Y - 1.25) > .12))
    d = s.sd(solid)
    s.H = dome(d, .016, .011) - .011
    k = s.sd(door)
    if not open_:
        s.H = np.where(k > 0, s.H - .05, s.H)
        s.H = np.where((k > 0) & (np.abs(s.X) < .012), -.075, s.H)
        rivets(s, [(x * p, .1 + (j + 0) * p) for x in range(-4, 5) for j in range(1, int(spr / p)) if x], .024, -.055, .024)
    z = (k < 0) & (k > -.12)
    with tone(s, 1):
        s.H = np.where(z, .010 + roll(-k, .050, .034) + roll(-k - .055, .030, .016) + roll(-k - .090, .024, .010), s.H)
    side = np.abs(s.X) > half + .125
    base = 0.0
    s.H = np.where(side, base, s.H)
    jw = w / 2 - half - .125
    cx = half + .125 + jw / 2
    mod = 1.62
    n = max(1, int((hi - lo - .1) / mod))
    st = (hi - lo - .1) / n
    fl = []
    for i in range(n):
        b = lo + .05 + i * st
        for sx in (-1, 1):
            niche(s, sx * cx, .50, b + .32, b + .32 + (st - .75) * .62, b + st - .32, base, .30, frame=.024)
            for q in (-.30, .30):
                with tone(s, 2):
                    column(s, sx * cx + q, b + .30, b + .32 + (st - .75) * .62, .020, base, flutes=6)
            fl.append((sx * cx / FACE, b + .325))
            with tone(s, 1):
                flower(s, (sx * cx - .27, b + st - .30), .060, 8, .018, base); flower(s, (sx * cx + .27, b + st - .30), .060, 8, .018, base)
        z = np.abs(s.X) > half + .125
        for yy, r in ((b + .02, .026), (b + .075, .012), (b + st - .055, .012)):
            q = np.clip(np.abs(s.Y - yy) / r, 0, 1)
            s.H = np.where(z & (q < 1), np.maximum(s.H, base + r * .9 * np.sqrt(1 - q * q)), s.H)
        pn = 7
        pw = jw / pn
        for sx in (-1, 1):
            sh = [leaf(PETAL, pw * .94, .15, (sx * cx - jw / 2 + (j + .5) * pw, b + .09)) for j in range(pn)]
            dd = s.sd(s.polys(sh))
            with tone(s, 1):
                s.H = np.where(dd > 0, np.maximum(s.H, base + dome(dd, .012, .022) - .008 * smooth(.012, .04, dd)), s.H)
    for i in range(-6, 7):
        with tone(s, 2):
            flower(s, (i * half / 6.4, head + .24), .062, 8, .018, .012)
    lin = (np.abs(s.X) < half + .125) & (s.H < .013) & (np.abs(s.Y - head - .24) < .10) & (k < -.115)
    s.H = np.where(lin, .012 + .010 * np.exp(-((np.abs(s.Y - head - .24) - .08) / .008) ** 2), s.H)
    if tq is not None:
        kk = s.sd(s.polys([tq]))
        z = (kk < 0) & (kk > -.10) & (s.Y > t0 + .02) & (np.abs(s.X) < half + .125)
        with tone(s, 1):
            s.H = np.where(z, .006 + roll(-kk, .050, .028) + roll(-kk - .055, .030, .014), s.H)
        rv = [(x, y) for x, y in nd if t0 < y < top]
        rv = [q for q in rv if kk[min(s.ny - 1, max(0, int((q[1] - lo) / s.px))), min(s.nx - 1, max(0, int((q[0] + w / 2) / s.px)))] > .03]
        with tone(s, 2):
            s.balls(rv, .034, .022, -.002)
    E = s.wear(k1=60, k2=8)
    G = side & (s.H < -.02)
    E = np.where(G, .5 + .4 * np.clip(E, 0, 1), E)
    s.K = np.where(G, 1, s.K)
    if "look" in sys.argv:
        shade(s.H, s.px, HERE / f"renders/h-gate-{id_}.png", 1700, E, d)
    M = s.mesh(d, .12 if open_ else .10, back=False, edge=.009, E=E)
    print("gate", id_, "quads", len(M[3]))
    put(f"gate-{id_}", "post", bend(M, inward(FACE)), [(0, y0, 0, 0, 1), (0, y0, 0, math.pi, 1)])
    r = FACE + .14
    FLAMES.setdefault(f"gate-{id_}", []).extend((r * math.sin(q + u), y0 + v, -r * math.cos(q + u), 1.5) for q in (0, math.pi) for u, v in fl)


def gates(which=None):
    for id_, y0, y1 in levels:
        if which and id_ not in which:
            continue
        gate(id_, y0, y1, id_ == "lamp", .0085 if id_ == "lamp" else .011)


ROOF = np.array(PLAN["lampRoof"])
STEP = .42


def stepped():
    r = np.arange(11.12, LAY["lamp"]["edge"], .002)
    h = np.round(np.interp(r, ROOF[:, 0], ROOF[:, 1]) / STEP) * STEP
    k = np.nonzero(np.diff(h))[0]
    pts, a = [(r[0], h[0])], h[0]
    for i in k:
        pts += [(r[i], h[i]), (r[i], h[i + 1])]
    pts.append((r[-1], h[-1]))
    return pts


def vault():
    pts = stepped()
    n = 44
    Rm = 16.5
    f, L = along(pts, Rm)
    s = Sheet(TAU * Rm / n, L[-1], .012, fine=2, ring=True)
    for i in range(len(pts) - 1):
        a, b = L[i], L[i + 1]
        if i % 2 == 0:
            m = (s.Y >= a) & (s.Y < b)
            e = np.minimum(s.Y - a, b - s.Y)
            s.H = np.where(m, .026 * smooth(.10, .085, e) + .012 * np.exp(-((e - .125) / .012) ** 2), s.H)
            if b - a > .42:
                c = max(3, int(round(TAU / n * pts[i][0] / min(.62, (b - a) * .9))))
                for q in range(c):
                    with tone(s, 1):
                        flower(s, (s.x0 + (q + .5) * s.w / c, (a + b) / 2), min(.20, (b - a) * .30), 12, .030, 0)
        else:
            c = max(6, int(round(TAU / n * pts[i][0] / .20)))
            with tone(s, 1):
                petals(s, a + .035, a + .315, c, .034, 0, up=False)
            torus(s, a + .345, .016, 0, .018)
            torus(s, a + .392, .030, 0, .034)
    E = s.wear(.018, .08, 45, 9)
    if "look" in sys.argv:
        shade(s.H, s.px, HERE / "renders/h-vault.png", 1700, E)
    M = bend(s.mesh(E=E), f)
    put("vault", "vault", M, ringof(n, F["lamp"]))
    bud = lathe(curve([(0, -.105), (.006, -.10), (.010, -.088), (.006, -.078), (.018, -.062), (.026, -.042), (.022, -.022), (.010, -.010), (.013, -.004), (.008, .012)], 3), 10, wear=.75)
    pl = []
    for i in range(1, len(pts) - 1, 2):
        r, y = pts[i + 1]
        c = int(round(TAU * r / .34))
        pl += [((r + .02) * math.sin(q * TAU / c), F["lamp"] + y, -(r + .02) * math.cos(q * TAU / c), 0, 1) for q in range(c)]
    put("bud", "polish", bud, pl)


def cup():
    q = curve([(0, -.004), (.018, -.002), (.032, .006), (.041, .017), (.0445, .0225), (.0425, .0245), (.038, .018), (.028, .010), (0, .008)], 4)
    put("cup", "polish", lathe(q, 18, wear=.8), [])
    t = np.linspace(0, 1, 13)
    for k, (lean, fat) in enumerate(((.0012, 1.0), (-.0022, .92), (.0030, .86), (-.0006, 1.08))):
        r = .0064 * fat * np.sin(np.pi * t ** .60) ** .92 * (1 - t * .38)
        h = .040 * t
        g = np.linspace(0, TAU, 11)
        P = np.stack([r[:, None] * np.sin(g) + (lean * t ** 2 * 3)[:, None], np.repeat(h[:, None], 11, 1), -r[:, None] * np.cos(g)], -1).reshape(-1, 3)
        ids = np.arange(13 * 11).reshape(13, 11)
        fc = np.stack([ids[:-1, 1:], ids[:-1, :-1], ids[1:, :-1], ids[1:, 1:]], -1).reshape(-1, 4)
        put(f"flame{k}", "flame", tidy(P, P[:, :2], np.repeat(t, 11), fc), [])


def lamp_():
    q = curve([(0, -.215), (.010, -.212), (.020, -.192), (.012, -.172), (.017, -.162), (.030, -.150), (.044, -.128), (.030, -.112), (.052, -.100), (.105, -.074), (.152, -.034), (.172, -.004), (.178, .006), (.170, .012), (.150, -.004), (.100, -.030), (.045, -.036), (.022, -.028), (.016, .02), (.014, .06), (.030, .082), (.016, .104), (.012, .160), (.024, .186), (.058, .212), (.082, .242), (.086, .250), (.078, .254), (.040, .240), (.018, .252), (.012, .300), (.024, .326), (.012, .352), (.010, .420), (.024, .440), (.030, .462), (.020, .484), (.008, .496), (0, .50)], 4)
    parts = [lathe(q, 40, wear=.7)]
    for k in range(7):
        a = k * TAU / 7
        u = np.array([math.sin(a), 0, -math.cos(a)])
        c = np.array([u * r + [0, y, 0] for r, y in ((.150, -.012), (.175, -.002), (.198, .010), (.214, .022))])
        parts.append(tube(c, [.022, .019, .014, .008], 10, wear=.8))
    put("lamp", "polish", join(parts), [])
    ln = []
    for k in range(15):
        a = np.linspace(0, TAU, 17)[:-1]
        u, v = .016 * np.cos(a), .040 * np.sin(a)
        c = np.stack([u, v + .034 + k / 15, 0 * a], 1) if k % 2 == 0 else np.stack([0 * a, v + .034 + k / 15, u], 1)
        ln.append(tube(c, .0042, 7, wear=.6, closed=True, up=(0, 0, 1) if k % 2 == 0 else (1, 0, 0)))
    put("chain", "polish", join(ln), [])
    tall = curve([(0, 0), (.21, 0), (.215, .02), (.20, .035), (.15, .05), (.13, .075), (.095, .09), (.060, .13), (.045, .17), (.062, .20), (.045, .23), (.030, .34), (.028, .44), (.050, .47), (.030, .50), (.026, .66), (.026, .80), (.048, .83), (.028, .86), (.026, .98)], 4)
    pa = [lathe(tall, 40, wear=.7)]
    at = []
    for i, (y, r, k) in enumerate(((.98, .215, 11), (1.22, .165, 9), (1.42, .120, 7), (1.59, .080, 5))):
        pa.append(lathe(curve([(.024, y), (.05, y + .008), (r * .7, y + .018), (r * .96, y + .042), (r, y + .050), (r * .95, y + .054), (r * .6, y + .034), (.03, y + .034), (.022, y + .06), (.020, y + .10), (.036, y + .12), (.020, y + .14), (.018, y + .20)], 3), 36, wear=.75))
        for j in range(k):
            a = j * TAU / k + i * .2
            u = np.array([math.sin(a), 0, -math.cos(a)])
            pa.append(tube(np.array([u * (r * f) + [0, y + h, 0] for f, h in ((.86, .036), (1.0, .046), (1.14, .058))]), [.014, .012, .006], 8, wear=.8))
            at.append((r * 1.10 * math.sin(a), y + .058, -r * 1.10 * math.cos(a), 1.0))
    pa.append(lathe(curve([(.018, 1.79), (.030, 1.81), (.040, 1.85), (.030, 1.89), (.012, 1.92), (.020, 1.94), (.010, 1.97), (0, 2.0)], 4), 24, wear=.8))
    put("standlamp", "polish", join(pa), [])
    return at


def hang(at):
    top = stepped()
    r0 = np.array([p[0] for p in top]); h0 = np.array([p[1] for p in top])
    for x, y, z in at:
        r = math.hypot(x, z)
        h = float(np.interp(r, r0, h0)) + F["lamp"]
        PLACE["lamp"].append((x, y, z, (x * 7.3 + z * 3.1) % TAU, 1))
        c = y + .50
        while c < h + .05:
            PLACE["chain"].append((x, c, z, 0, 1))
            c += 1.0
        FLAMES.setdefault("lamp", []).extend((x + .205 * math.sin(k * TAU / 7 + (x * 7.3 + z * 3.1) % TAU), y + .018, z - .205 * math.cos(k * TAU / 7 + (x * 7.3 + z * 3.1) % TAU), 1.15) for k in range(7))


def wallsheet(w, h, px, doors, name):
    s = Sheet(w, h, px, fine=2, x0=0)
    n = int(round(w / .62))
    p = w / n
    X, Y = s.X, s.Y
    s.H = np.where(Y < .30, .03 - .03 * smooth(.26, .30, Y), 0)
    torus(s, .33, .025, 0, .035)
    for i in range(n + 1):
        d = np.abs(X - i * p)
        z = (d < .060) & (Y > .36) & (Y < 3.08)
        s.H = np.where(z, .020 * smooth(.060, .050, d) + .012 * np.exp(-((d - .030) / .006) ** 2), s.H)
    torus(s, 3.12, .030, 0, .040)
    m = max(4, int(round(w / .16)))
    with tone(s, 1):
        petals(s, 3.16, 3.42, m, .034, 0)
    torus(s, 3.46, .024, 0, .030)
    for i in range(n):
        for j in range(int((h - 3.6) / p)):
            with tone(s, 2):
                flower(s, ((i + .5) * p, 3.62 + (j + .5) * p), p * .40, 12, .026, 0)
    solid = np.ones((s.n, s.m), bool)
    sh = [arch(2.96, -1, 2.45, 3.12, lobes=5, sag=.34, tip=.34, cx=c) for c in doors]
    if sh:
        solid = ~s.polys(sh)
    d = s.sd(solid)
    z = (d > 0) & (d < .20)
    s.H = np.where(z, .012 + roll(d, .070, .045) + roll(d - .080, .040, .020) + roll(d - .13, .060, .032), s.H)
    E = s.wear(k1=60, k2=8)
    if "look" in sys.argv:
        shade(s.H, s.px, HERE / f"renders/h-{name}.png", 1500, E, d)
    return s.mesh(d if sh else None, .30, edge=.010, E=E)


def hall7():
    y = F["lamp"]
    v = {q["id"]: q for q in PLAN["voids"]}
    poly = np.array(v["lamp-hall-north"]["poly"])
    a = np.degrees(np.arctan2(poly[:, 0], -poly[:, 1]))
    r = np.hypot(poly[:, 0], poly[:, 1])
    wa, r0, r1 = float(np.abs(a).max()), float(r.min()), float(r.max())
    door = [math.hypot(*q["p"]) for q in PLAN["doors"] if q["level"] == "lamp" and q["a"] == "lamp-hall-north" and q["b"] == "lamp-east"][0]
    st = (r0 - .2)
    M = wallsheet(r1 - st + .05, 7.7, .014, [door - st], "sidewall")
    V = M[0]
    u, nn = np.array([math.sin(rad(wa)), 0, -math.cos(rad(wa))]), np.array([-math.cos(rad(wa)), 0, -math.sin(rad(wa))])
    W = (st + V[:, 0])[:, None] * u + V[:, 2][:, None] * nn
    W[:, 1] = V[:, 1]
    put("side", "rack", (W.astype(np.float32), M[1], M[2], M[3], None), [(0, y, 0, q, k) for q in (0, math.pi) for k in (1, -1)])
    for sg in (1, -1):
        an = rad(wa) * sg
        u = np.array([math.sin(an), 0, -math.cos(an)])
        nn = np.array([-math.cos(an), 0, -math.sin(an)]) * sg
        g = [math.pi * k for k in (0, 1)]
        for j in range(11):
            for c in np.arange(st + .55, r1 - .15, .205):
                if abs(c - door) < 1.98:
                    continue
                for tt in g:
                    b = c * u + .085 * nn
                    x, z = b[0] * math.cos(tt) - b[2] * math.sin(tt), b[0] * math.sin(tt) + b[2] * math.cos(tt)
                    FLAMES.setdefault("rack", []).append((x, y + .52 + j * .235, z, 1.0))
    w = 2 * rad(wa) * r1
    s = wallsheet(w, 3.6, .012, [w / 2], "endwall")
    V = s[0].copy(); V[:, 0] -= w / 2
    put("endwall", "rack", (inward(r1)(V).astype(np.float32),) + s[1:], [(0, y, 0, 0, 1), (0, y, 0, math.pi, 1)])
    for j in range(10):
        for c in np.arange(-w / 2 + .25, w / 2 - .2, .205):
            if abs(c) < 1.98:
                continue
            for tt in (0, math.pi):
                FLAMES["rack"].append(((r1 - .085) * math.sin(c / r1 + tt), y + .52 + j * .235, -(r1 - .085) * math.cos(c / r1 + tt), 1.0))
    wide = 1.69 / (LAY["lamp"]["ramp"] + 1.4)
    pro = [(LAY["lamp"]["ramp"] + 1.4, 3.75), (LAY["lamp"]["ramp"] + .9, 4.15), (LAY["lamp"]["ramp"], 4.3), (r1 + .3, 4.2)]
    q = join([lathe(([(pro[0][0], 0)] + pro)[::-1], 30, rad(-14), -wide, wear=.5), lathe(([(pro[0][0], 0)] + pro)[::-1], 30, wide, rad(14), wear=.5), lathe(pro[::-1], 12, -wide, wide, wear=.5)])
    put("landing", "wallplain", q, [(0, y, 0, 0, 1), (0, y, 0, math.pi, 1)])
    R = LAY["lamp"]["ramp"] + 1.38
    s = Sheet(3.4, 3.9, .008, fine=2, y0=0)
    s.H[:] = 0
    torus(s, .10, .09, 0, .05); torus(s, .24, .03, 0, .03); torus(s, .84, .035, 0, .04); torus(s, 3.72, .05, 0, .05); torus(s, 3.30, .02, 0, .03)
    with tone(s, 1):
        petals(s, .30, .78, 14, .040, -.005)
        petals(s, 3.36, 3.62, 20, .030, 0, up=False)
    s.k_ = niche(s, 0, 1.36, .92, 2.10, 3.02, 0, .62, lobes=5, frame=.045, shell=12)
    s.K = np.where((s.H < -.02) & (s.Y > .9), 1, s.K)
    for sx in (-1, 1):
        with tone(s, 2):
            column(s, sx * .785, .90, 2.10, .042, 0, flutes=7)
        with tone(s, 1):
            vine(s, sx * 1.11, .95, 3.20, .13, .026, 0, .024, sx)
            column(s, sx * 1.42, .90, 3.25, .030, 0)
    E = s.wear(k1=60, k2=8)
    ground = (s.H < -.02) & (s.Y > .90) & (s.Y < 2.13)
    s.K, E = np.where(ground, 0, s.K), np.where(ground, .05, E)
    if "look" in sys.argv:
        shade(s.H, s.px, HERE / "renders/h-shrine.png", 1300, E)
    put("shrine", "post", bend(s.mesh(E=E), inward(R)), [(0, y, 0, 0, 1), (0, y, 0, math.pi, 1)])
    base = lathe(bevelled([(.30, 0), (.30, .035, .01), (.26, .05, .008), (.24, .075, .01), (.28, .10, .015), (.28, .125, .01), (.25, .135), (0, .135)], .008, 5), 48, wear=.7)
    put("lotus-base", "polish", base, [((R + .30) * math.sin(q), y + .92, -(R + .30) * math.cos(q), q, 1) for q in (0, math.pi)])
    for q in (0, math.pi):
        for sx in (-.42, .42):
            FLAMES.setdefault("shrine", []).append(((R + .10) * math.sin(q + sx / R), y + .925, -(R + .10) * math.cos(q + sx / R), 1.9))
    st_ = [s for s in PLAN["stands"] if s["level"] == "lamp" and not s.get("sacred")]
    ped = lathe(bevelled([(.46, 0), (.46, .05, .012), (.41, .075, .012), (.385, .11, .012), (.33, .15, .02), (.285, .22, .03), (.27, .34, .04), (.275, .60, .05), (.30, .74, .04), (.36, .80, .02), (.385, .83, .012), (.385, .875, .012), (.36, .895, .010), (0, .895)], .012, 6), 72, wear=.55)
    put("stand7", "post", ped, [(s["x"], y, s["z"], 0, 1) for s in st_])
    fl = lathe([(27.2, 0), (R0 + .02, 0)], 240, wear=.5)
    put("floor7", "floor", (fl[0], np.stack([fl[0][:, 0], -fl[0][:, 2]], 1), fl[2], fl[3], fl[4]), [(0, y, 0, 0, 1)])
    cp = lathe(bevelled([(R0 - .34, -.02), (R0 - .34, .004, .004), (R0 + .62, .004, .004), (R0 + .62, -.02)], .004)[::-1], 24, rad(-GATE), rad(GATE), wear=.8)
    put("bridge", "polish", cp, [(0, y, 0, 0, 1), (0, y, 0, math.pi, 1)])
    edge = LAY["lamp"]["edge"] - 1.0
    for s0 in (0, 180):
        for j in range(6):
            for q in np.arange(SIDE + .7, 180 - SIDE - .5, .98):
                FLAMES.setdefault("outer", []).append(((edge - .085) * math.sin(rad(q + s0)), y + .52 + j * .43, -(edge - .085) * math.cos(rad(q + s0)), 1.0))
        for j in range(5):
            for q in (-5.55, -4.6, 4.6, 5.55):
                e2 = LAY["lamp"]["ramp"] + 1.31
                FLAMES.setdefault("outer", []).append((e2 * math.sin(rad(q + s0)), y + .62 + j * .40, -e2 * math.cos(rad(q + s0)), 1.0))
    q = lathe([(edge, 3.3), (edge, 0)], 200, rad(SIDE), rad(180 - SIDE), wear=.5)
    put("outer", "wallplain", q, [(0, y, 0, 0, 1), (0, y, 0, math.pi, 1)])


def piers():
    y = F["lamp"]
    hw = rad(PITCH) / 6
    ri, ro = 11.3, 12.5
    n = 5
    a = np.linspace(-hw, hw, n)
    pts = [(ri, -hw)] + [(ro, q) for q in a] + [(ri, hw)]
    xy = np.array([(r * math.sin(q), -r * math.cos(q)) for r, q in pts])
    H = 3.42
    parts = []
    for p, q in zip(xy[:-1], xy[1:]):
        L = np.hypot(*(q - p))
        P = np.array([[p[0], 0, p[1]], [q[0], 0, q[1]], [q[0], H, q[1]], [p[0], H, p[1]]])
        nn = np.array([(q - p)[1], 0, -(q - p)[0]]) / L
        parts.append((P, np.array([[0, 0], [L, 0], [L, H], [0, H]]), np.full(4, .5), np.array([[0, 1, 2, 3]]), np.repeat([nn], 4, 0)))
    at = [rad(s0 + SIDE + k * PITCH) for s0 in (0, 180) for k in range(12)]
    put("pier", "rack", join(parts), [(0, y, 0, q, 1) for q in at])
    k = lathe(bevelled([(11.14, 3.42), (12.62, 3.42, .02), (12.68, 3.50, .02), (12.62, 3.56, .02), (12.74, 3.70, .03), (12.70, 3.78, .02), (11.14, 3.78)], .02, 6), 200, rad(SIDE - 1), rad(180 - SIDE + 1), wear=.6)
    put("ledge", "polish", k, [(0, y, 0, 0, 1), (0, y, 0, math.pi, 1)])
    for s0 in (0, 180):
        for q in np.arange(SIDE, 180 - SIDE, 1.05):
            FLAMES.setdefault("ledge", []).append((12.55 * math.sin(rad(q + s0)), y + 3.785, -12.55 * math.cos(rad(q + s0)), 1.1))


def lamps7():
    at = lamp_()
    y = F["lamp"]
    P = []
    for q in (0, math.pi):
        P.append(((LAY["lamp"]["ramp"] + 1.0) * math.sin(q), y + 2.62, -(LAY["lamp"]["ramp"] + 1.0) * math.cos(q)))
    for s0 in (0, 180):
        for r, azs, hh in ((13.0, (-5.5, 5.5), 4.5), (14.9, (-7, 0, 7), 4.05), (16.9, (-6.5, 6.5), 3.75), (18.8, (-7, 7), 3.35), (20.4, (-4.8, 4.8), 2.55)):
            for i, q in enumerate(azs):
                P.append((r * math.sin(rad(q + s0)), y + hh + (.22 if i % 2 else 0), -r * math.cos(rad(q + s0))))
        for i, z in enumerate(AZ):
            for r, hh in ((14.3, 4.6), (16.6, 4.0), (18.9, 3.1)):
                q = z + (PITCH / 2 if r == 16.6 else 0)
                if q > 180 - SIDE:
                    continue
                P.append((r * math.sin(rad(q + s0)), y + hh + .35 * math.sin(i * 1.9 + r), -r * math.cos(rad(q + s0))))
    hang(P)
    for s0 in (0, 180):
        for sx in (-1, 1):
            for r, q in ((21.7, 6.0), (13.2, 8.3)):
                x, z = r * math.sin(rad(q * sx + s0)), -r * math.cos(rad(q * sx + s0))
                PLACE["standlamp"].append((x, y, z, 0, 1))
                FLAMES.setdefault("stand", []).extend((x + u, y + v, z + w, k) for u, v, w, k in at)


def lid():
    r0, r1 = 4.56, R0 + .1
    n = 32
    Rm = 7.0
    s = Sheet(TAU * Rm / n, r1 - r0, .009, fine=2, y0=r0, ring=True)
    r = s.Y
    def ray(ra, rb, k, h, sc, off, prof=PETAL):
        p = Rm * TAU / (n * k)
        t = np.abs(((s.X - s.x0) / p + off) % 1 - .5) * p * r / Rm
        u = (r - ra) / (rb - ra) / sc
        w_ = prof(np.clip(u, 0, 1)) * p * r / Rm * .485
        d = np.where((u > 0) & (u < 1), w_ - t, -1)
        z = dome(d, .05, h) - .55 * h * smooth(.05, .20, d) + .5 * h * np.exp(-(t / .014) ** 2) * (d > 0)
        s.H = np.where(d > 0, np.maximum(z, 0), np.where(d > -.02, np.minimum(s.H, -.01), s.H))
    ray(4.75, 7.3, 1, .07, 1, 0); ray(4.75, 7.3, 1, .10, .84, .5)
    for c, rr, h in ((4.55, .09, .07), (4.70, .04, .035), (7.42, .06, .06), (7.72, .03, .03), (9.40, .06, .06), (9.62, .03, .03), (10.35, .10, .08)):
        torus(s, c, rr, 0, h)
    s.balls([(s.x0 + (k + .5) * s.w / 10, 7.57) for k in range(10)], .055, .045, 0)
    ray(7.85, 9.3, 2, .05, 1, 0); ray(7.85, 9.3, 2, .07, .84, .5)
    s.balls([(s.x0 + (k + .5) * s.w / 6, 9.98) for k in range(6)], .11, .07, 0)
    E = s.wear(.018, .09, 36, 8)
    if "look" in sys.argv:
        shade(s.H, s.px, HERE / "renders/h-lid.png", 1400, E)
    put("lid", "sun", bend(s.mesh(E=E), below(Rm)), ringof(n, TOP + .25))
    q = lathe(bevelled([(4.45, .97), (4.45, .02), (4.56, .02), (4.56, .05)], .01), 160, wear=.6)
    put("lid-eye", "polish", (q[0], q[1], q[2], q[3][:, ::-1], -q[4]), [(0, TOP + .25, 0, 0, 1)])


def roof(id_, r):
    if id_ == "house":
        return 5.9 * np.minimum(1, .72 + .28 * np.maximum(0, np.sin((r - 11.3) / 10.6 * np.pi)) ** .7)
    if id_ == "market":
        return np.where(np.floor((r - 11.3) / 1.33) % 2 > 0, 4.1, 4.5)
    if id_ == "field":
        return 3 + 5.1 * (1 - np.abs((r - 18.45) / 7.15) ** 1.5)
    if id_ == "voice":
        return 3.4 + 6.2 * ((r - 11.3) / 14.6) ** 2.1
    if id_ == "body":
        return np.full_like(r, 4.9)
    return 8.6 - 4.4 * ((r - 11.3) / 12.2) ** 1.6


def shells():
    for id_, y0, y1 in levels[:-1]:
        e = LAY[id_]["edge"]
        r = np.linspace(11.3, e, 90)
        h = roof(id_, r)
        q = [(11.08, y1 - y0 - .35), (11.08, float(h[0]) + .02)] + list(zip(r, h)) + [(e, 0), (11.08, 0)]
        q = np.array(q, float)
        L = lathe(q, 120, wear=.5)
        yy = L[0][:, 1]
        put(f"shell-{id_}", f"glow-{id_}", (L[0], np.stack([L[1][:, 0], yy], 1), L[2], L[3], L[4]), [(0, y0, 0, 0, 1)])


def round_():
    y = F["mouth"]
    hole = [np.hypot(*q).max() if 0 else float(np.hypot(*np.array(v["hole"]).T).max()) for v in PLAN["voids"] if v["id"] == "round"][0]
    e = LAY["mouth"]["edge"]
    n = 36
    Rm = 16
    r = np.linspace(hole, e + .4, 40)
    pts = [(hole + .02, 8.2)] + [(a, 7.6 + .5 * math.sin(math.pi * (a - 10.9) / 11)) for a in r]
    f, L = along(pts, Rm)
    s = Sheet(TAU * Rm / n, L[-1], .016, fine=2, ring=True)
    rr = np.interp(s.Y, L, [p[0] for p in pts])
    petals(s, .10, .50, 14, .035, 0)
    torus(s, .56, .04, 0, .05)
    p = s.w / 2
    for off, sc, h in ((0, 1, .05), (.5, .84, .075)):
        t = np.abs(((s.X - s.x0) / p + off) % 1 - .5) * p * rr / Rm
        u = (s.Y - .75) / 5.2 / sc
        d = np.where((u > 0) & (u < 1), PETAL(np.clip(u, 0, 1)) * p * rr / Rm * .485 - t, -1)
        z = dome(d, .06, h) - .55 * h * smooth(.06, .25, d) + .5 * h * np.exp(-(t / .018) ** 2) * (d > 0)
        s.H = np.where(d > 0, np.maximum(z, 0), np.where((d > -.03) & (s.Y > .7), np.minimum(s.H, -.01), s.H))
    for c in (6.2, 6.5, 8.6, 8.9):
        torus(s, c, .06, 0, .05)
    E = s.wear(.03, .12, 24, 6)
    put("round-vault", "post", bend(s.mesh(E=E), f), ringof(n, y))
    q = lathe([(e + .3, 8.1), (e + .3, 0)], 200, wear=.5)
    put("round-wall", "wallplain", q, [(0, y, 0, 0, 1)])
    fl = lathe([(e + .4, 0), (hole, 0), (hole, -.9)], 240, wear=.5)
    put("round-floor", "floor", (fl[0], np.stack([fl[0][:, 0], -fl[0][:, 2]], 1), fl[2], fl[3], fl[4]), [(0, y, 0, 0, 1)])
    R = hole + .10
    big, small = MESH.get("rail-post"), MESH.get("rail-bar")
    g = np.radians(np.linspace(0, 360, 361))
    for nm, yy, rr in (("top", 1.055, .032), ("foot", .105, .018), ("mid", .955, .011)):
        put(f"round-rail-{nm}", "polish", tube(np.stack([R * np.sin(g), np.full(361, yy), -R * np.cos(g)], 1), rr, 16, wear=.8), [(0, y, 0, 0, 1)])
    lava = lathe([(10.2, 0), (0, 0)], 96, wear=.5)
    put("fire", "fire", (lava[0], np.stack([lava[0][:, 0], -lava[0][:, 2]], 1), lava[2], lava[3], lava[4]), [(0, F["fire"] + .3, 0, 0, 1)])


def save(name):
    OUT.mkdir(exist_ok=True)
    total = 0
    for k, (skin, M) in MESH.items():
        d = dict(P=M[0], T=M[1], E=M[2].astype(np.float32), F=M[3], skin=skin)
        if M[4] is not None:
            d["N"] = M[4]
        np.savez(OUT / f"{k}.npz", **d)
        np.save(OUT / f"{k}.at.npy", np.array(PLACE[k], float))
        total += 2 * len(M[3])
        print(f"{k:16s} {skin:8s} {2 * len(M[3]):9d} triangles {len(PLACE[k]):6d} places")
    for k, v in FLAMES.items():
        np.save(OUT / f"{k}.flames.npy", np.array(v, float))
    print(name, "triangles in store", total, "flames", {k: len(v) for k, v in FLAMES.items()})


if __name__ == "__main__":
    t = time.time()
    todo = [a for a in sys.argv[1:] if a != "look"]
    for a in todo:
        f, _, q = a.partition(":")
        {"post": post_, "gong": gong, "rail": rail, "bands": bands, "ribs": ribs, "panels": panels, "gates": gates, "vault": vault, "cup": cup, "hall7": hall7, "piers": piers, "lamps7": lamps7, "lid": lid, "shells": shells, "round": round_}[f](*([q.split(",")] if q and f in ("panels", "gates") else [q] if q else []))
        print(a, round(time.time() - t, 1), "s", flush=True)
    save(" ".join(todo))
