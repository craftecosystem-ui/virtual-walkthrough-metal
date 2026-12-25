import json
import math

import numpy as np

import ground
import heart
import panels
from base import BAY, BAY2, C, DOME, F, FAR, FRINGE, GROUPS, H, HEM, HIGH, LOW, N, NIGHT, O, REF, REF2, TIP, TOP, V0, drop, length, place, q, surf
from form import BELLS, WORKS
from parts import TAU, arm, below, bead, cup, curve, faces, high, loft, normals, rail, scallop, soft, spun, stand, top, torus, tube, turned, unit, works
from paint import V as _

PI = math.pi
WALL = math.radians(45)
DEEP, HANG = .25, 3.90
STEP = F.round / N
bigs = []


def grid(name, skin, u, v, k, lift=0.0, ref=REF, v0=V0, move=0.0, T=None, chart=None, only=None):
    P, n = place(k, u, v, lift, ref, v0)
    N_ = normals(P)
    bad = np.linalg.norm(N_, axis=-1) < .5
    N_[bad] = n[bad]
    N_ = N_ * np.where(np.einsum("ijk,ijk->ij", N_, n) < 0, -1.0, 1.0)[..., None]
    if name in ("night", "hem", "dome"):
        edge = (STEP / 2 - .003) * ref
        N_ = place(k, np.clip(u, -edge, edge), v, lift, ref, v0)[1]
    B = STEP * ref
    T = np.stack([np.asarray(u, float) * (-1 if name == "night" and k // 2 % 2 else 1) + (k % 2 + .5) * B, np.broadcast_to(v, P.shape[:2]) + move], -1) if T is None else T
    q.add(name, skin, P, N_, T, faces(*P.shape[:2]), chart=chart, only=only, L=np.stack([np.asarray(u, float) + 0 * T[..., 0], np.broadcast_to(v, P.shape[:2])], -1))
    return P, n


def walls():
    t = np.linspace(PI, 0, 23)
    w_, v_ = drop(t)
    w_[0] = w_[-1] = 0
    rows = np.r_[np.linspace(0, LOW, 3)[:-1], v_, np.linspace(TIP, NIGHT, 11)[1:]]
    wide = np.r_[0, 0, w_, np.zeros(10)]
    for k in range(N):
        x = np.linspace(-BAY / 2, BAY / 2, 7)
        h = np.linspace(-HEM, 0, 4)
        grid("hem", "hem", np.repeat(x[None], 4, 0), h[:, None], k, move=HEM, T=np.stack([np.repeat(x[None], 4, 0) + (k % 4 + .5) * STEP * REF, np.repeat(h[:, None] + HEM, 7, 1)], -1), chart=f"hem{k}")
        y = np.linspace(0, DOME, 9)
        grid("dome", "dome", np.repeat(np.linspace(-BAY2 / 2, BAY2 / 2, 7)[None], 9, 0), y[:, None], k, ref=REF2, v0=float(F.q(TOP)) * REF2, chart=f"dome{k}")
        if k % 2 == 0:
            grid("night", "night", np.repeat(x[None], len(rows), 0), rows[:, None], k, chart=f"night{k}")
            continue
        for e in (-1, 1):
            u = e * np.stack([np.linspace(w, BAY / 2, 4) for w in wide])
            grid("night", "night", u, rows[:, None], k, chart=f"night{k}")
        P0, n0 = place(k, w_[:, None] * np.linspace(-1, 1, 7), v_[:, None], 0, REF, V0)
        s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P0[:, 3], axis=0), axis=1))]
        half = np.linalg.norm(P0[:, -1] - P0[:, 3], axis=1)
        x = np.linspace(-1, 1, 7)
        Tc = np.stack([half[:, None] * x + .6 * (k % 4), np.repeat(s[:, None], 7, 1)], -1)
        puff = .055 * (1 - x[None] ** 2) * np.sin(np.linspace(0, PI, 23))[:, None] ** .5
        grid("cloth", "cloth", w_[:, None] * x, v_[:, None], k, -DEEP + puff, T=Tc, chart=f"cloth{k}")
        for e in (-1, 1):
            A = [place(k, e * w_, v_, l, REF, V0)[0] for l in (0, -DEEP * .5, -DEEP - .004)]
            R = np.stack(A)
            c = place(k, 0 * w_, v_, -DEEP * .5, REF, V0)[0]
            M = normals(R)
            M[np.linalg.norm(M, axis=-1) < .5] = [0, 1, 0]
            M = M * np.where(np.einsum("ijk,jk->ij", M, c - R[1]) < 0, -1.0, 1.0)[..., None]
            M[:, 0], M[:, -1] = [0, 1, 0], [0, -1, 0]
            q.add("reveal", "cloth", R, M, np.stack([np.repeat(s[None], 3, 0) * 1.12, np.array([[0], [DEEP / 2], [DEEP]]) + 0 * s[None]], -1), faces(3, 23))
        g = np.linspace(0, TAU, 37)
        a, b = drop(np.minimum(g, TAU - g))
        P, n = place(k, np.where(g > PI, -1, 1) * a, b, .012, REF, V0)
        rope("frame", P, n, .046, 5, close=True)


    panels.shapes(grid, rope, N)


def rope(name, P, n, r, sides=8, close=False, half=False, only=None, skin="rope"):
    P = np.asarray(P, float)
    r = np.broadcast_to(np.asarray(r, float), (len(P),))
    t = np.gradient(P, axis=0)
    if close:
        t[0] = t[-1] = P[1] - P[-2]
    t = unit(t)
    n = unit(n - t * np.einsum("ij,ij->i", n, t)[:, None])
    b = np.cross(t, n)
    g = np.linspace(-2.05, 2.05, sides + 1) if half else np.linspace(-PI, PI, sides + 1)
    M = np.cos(g)[None, :, None] * n[:, None] + np.sin(g)[None, :, None] * b[:, None]
    l = np.linalg.norm(np.diff(P, axis=0), axis=1)
    k = .12 / (2 * PI) * max(1, round(r.mean() / (.12 / (2 * PI))))
    s = np.r_[0, np.cumsum(l * k / np.maximum(.5 * (r[1:] + r[:-1]), 1e-6))]
    if close:
        s *= max(1, round(s[-1] / .12)) * .12 / s[-1]
    real = np.r_[0, np.cumsum(l)]
    q.add(name, skin, P[:, None] + r[:, None, None] * M, M, np.stack([np.repeat(s[:, None], sides + 1, 1), np.repeat((g * k)[None], len(P), 0)], -1), faces(len(P), sides + 1), L=np.stack([np.repeat(real[:, None], sides + 1, 1), np.repeat((g * r.mean())[None], len(P), 0)], -1), only=only)


def ribs():
    y = np.r_[np.linspace(F.lip + .02, 12.4, 18), np.linspace(12.9, HIGH + .02, 12)]
    for k in range(N):
        a = F.angle(np.full(len(y), k * STEP))
        P = F.point(a, F.r(y), y)
        e = np.array([P[0, 0] - C[0], 0, P[0, 2] - C[2]])
        n = np.repeat(-unit(e)[None], len(y), 0)
        r = np.interp(y, [2.2, 9, 14, HIGH], [.078, .066, .054, .040])
        rope("ribs", P + n * .006, n, r, 5, half=True, only="near", skin=("rope", "braid", "scroll")[k % 3])


def around(r, y, each):
    s = (np.arange(N * each) + .5) / each * STEP
    a = F.angle(s)
    return F.point(a, np.full(len(a), r), np.full(len(a), y)), a


def lip():
    H.lip("deep", "gold")
    r = float(F.r(2.24))
    for y, w in ((2.235, .034), (2.415, .022)):
        r = float(F.r(y)) - .008
        L = np.concatenate([O.line(r, y), O.line(r, y)[:1]])
        c = np.array(C) - L
        c[:, 1] = 0
        rope("lipwire", L, unit(c), w, 5, close=True)


def fringe():
    R = float(F.r(FRINGE)) - .17
    L = np.concatenate([O.line(R, FRINGE), O.line(R, FRINGE)[:1]])
    c = np.array(C) - L
    c[:, 1] = 0
    rope("fringerope", L, unit(c), .050, 6, close=True)
    r0 = float(F.r(FRINGE))
    O.sweep(q, "cove", "deep", [(R + .02, FRINGE - .035), (R + .02, FRINGE + .035), (r0 + .03, FRINGE + .20)], inward=True)
    O.sweep(q, "cove", "deep", [(r0 + .05, FRINGE - .13), (R + .02, FRINGE - .035)], inward=True)
    P, a = around(R, HANG, 8)
    rng = np.random.default_rng(4)
    for i, p in enumerate(P):
        f = (i % 8 + .5) / 8
        l = length(i) + rng.normal(0, .012)
        hanging(p, l, .062 + .016 * math.sin(PI * f), "drops")


def hanging(p, l, r, name, skin="drops", n=6, far_=True):
    p = np.array(p, float)
    y = -l
    low = [(0, y), (r * .52, y + r * .16), (r * .93, y + r * .62), (r, y + r * 1.05), (r * .60, y + r * 2.05), (r * .10, y + r * 3.5)]
    q.only = "near" if far_ else None
    turned(q, name, skin, low, p, n, scale=.68 * r)
    b = y + r * 4.1
    turned(q, name, skin, [(0, b - r * .52), (r * .52, b), (0, b + r * .52)], p, 6, scale=.45 * r)
    turned(q, name, skin, [(r * .11, b + r * .4), (r * .11, 0)], p, 3)
    if far_:
        q.only = "far"
        turned(q, name, skin, [(0, y), (r, y + r), (0, y + r * 3.4)], p, 4)
        turned(q, name, skin, [(r * .2, y + r * 3), (r * .2, 0)], p, 3)
    q.only = None


def jewels():
    for j, k in enumerate(range(1, N, 2)):
        a = float(F.angle(np.array((k + .5) * STEP)))
        y1 = float(F.y_of_q((TIP - .06 + V0) / REF))
        r1 = float(F.factor(a)) * float(F.r(y1)) + .02
        kind = j % 4
        p = H.at(a, r1, 0)
        x = unit(np.array([math.cos(a + H.az), 0, math.sin(a + H.az)]))
        z = unit(np.array([C[0] - p[0], 0, C[2] - p[2]]))
        up = np.array([0, 1.0, 0])
        at = lambda u, v, d=0.0: p + x * u + up * v + z * d
        c = [6.95, 7.05, 6.85, 7.0][kind]
        disc = lambda u, v, R, d=0.0, n=14, skin="gold": spun(q, "jewels", skin, curve([(0, R * .30), (R * .40, R * .24), (R * .62, R * .06), (R * .74, R * .13), (R * .92, R * .13), (R, 0)], 2), at(u, v, d), z, n)
        top_ = {0: c + .46, 1: c + .62, 2: c + .50, 3: c + .40}[kind]
        tube(q, "jewels", "gold", np.array([at(0, y1), at(0, top_)]), .010, 4, up=z)
        for v in np.linspace(top_ + .2, y1 - .25, 5):
            turned(q, "jewels", "gold", [(0, -.030), (.028, 0), (0, .030)], at(0, v), 6)
        if kind == 0:
            disc(0, c + .28, .20)
            shell = curve([(.05, .06), (.13, .02), (.23, -.09), (.29, -.25), (.33, -.38), (.36, -.42)], 3)
            loft(q, "jewels", "grains", shell, at(0, c), scallop(12, .08), 0, 36)
            torus(q, "jewels", "gold", at(0, c - .42), .355, .022, 0, 30, 6)
            loft(q, "jewels", "liner", [(.34, -.41), (.27, -.25), (.17, -.07), (.05, .02), (0, .03)], at(0, c), None, 0, 20, inside=True)
            for i in range(12):
                g = TAU * i / 12
                hanging(at(.35 * math.sin(g), c - .43, .35 * math.cos(g)), .30, .032, "jewels", "gold", 5, False)
        elif kind == 1:
            disc(0, c + .46, .15)
            turned(q, "jewels", "gold", curve([(0, -.50), (.15, -.46), (.255, -.32), (.27, -.20), (.18, .06), (.07, .25), (.03, .32)], 3), at(0, c), 20)
            for v, R in ((-.20, .276), (-.02, .222)):
                turned(q, "jewels", "grains", [(R - .012, v - .040), (R + .012, v - .02), (R + .010, v + .02), (R - .034, v + .044)], at(0, c), 24)
            turned(q, "jewels", "gold", [(0, -.60), (.035, -.555), (0, -.50)], at(0, c), 8)
        elif kind == 2:
            g = np.linspace(-1.95, 1.95, 25)
            P = np.array([at(.40 * math.sin(t), c - .40 * math.cos(t) + .05) for t in g])
            tube(q, "jewels", "grains", P, .014 + .080 * np.cos(g / 1.95 * PI / 2) ** 1.2, 8, up=z)
            disc(0, c + .30, .17)
            for e in (-1, 1):
                tube(q, "jewels", "gold", np.array([at(0, c + .44), at(e * .38, c + .20)]), .009, 4, up=z)
            for i in range(7):
                t = (i - 3) * .36
                hanging(at(.44 * math.sin(t), c - .44 * math.cos(t) + .03), .30 - .035 * abs(i - 3), .034, "jewels", "gold", 5, False)
        else:
            for i in range(10):
                t = TAU * (i + .5) / 10
                o = at(.255 * math.sin(t), c + .10 + .255 * math.cos(t))
                spun(q, "jewels", "gold", [(.088, 0), (.080, .028), (.045, .048), (0, .054)], o, z, 10)
            disc(0, c + .10, .19, .03)
            g = np.linspace(0, TAU, 41)
            tube(q, "jewels", "rope", np.array([at(.365 * math.sin(t), c + .10 + .365 * math.cos(t)) for t in g]), .020, 6, up=z, closed=True)
            for i in range(5):
                t = (i - 2) * .40
                hanging(at(.375 * math.sin(t), c + .10 - .375 * math.cos(t)), .36 - .05 * abs(i - 2), .036, "jewels", "gold", 5, False)


def lotus():
    y = 17.0
    s = scallop(24, .10)
    for prof, skin in (([(2.50, -.56), (2.42, -.64), (2.10, -.66), (1.78, -.58), (1.62, -.50)], "petal"), ([(1.66, -.60), (1.58, -.76), (1.32, -.86), (1.04, -.80), (.94, -.70)], "petal"), ([(.98, -.74), (.92, -.94), (.72, -1.10), (.48, -1.12), (.30, -1.02), (.12, -.98), (0, -.97)], "grains")):
        loft(q, "lotus", skin, curve(prof[::-1], 2), (C[0], y, C[2]), s if skin == "petal" else None, H.az, 144 if skin == "petal" else 48, scale=None if skin == "petal" else .5)
    torus(q, "lotus", "rope", (C[0], y - .60, C[2]), 1.72, .045, 0, 72, 8)
    torus(q, "lotus", "rope", (C[0], y - .80, C[2]), .99, .035, 0, 60, 8)


LAMP = 5.75


def lamp():
    at = (C[0], 0, C[2])
    s = scallop(12, .035)
    dome_ = curve([(.40, 9.00), (.80, 8.64), (1.10, 8.08), (1.30, 7.38), (1.44, 6.80), (1.66, 6.34)], 5)[::-1]
    loft(q, "lamp", "lace", dome_, at, s, 0, 96, scale=6.6 / TAU)
    loft(q, "lampin", "liner", [(1.60, 6.33), (1.38, 6.80), (1.10, 7.20), (.6, 7.5), (.15, 7.59), (0, 7.6)], at, None, 0, 40, inside=True, only="near")
    loft(q, "lamp", "gold", curve([(.07, 9.42), (.16, 9.36), (.20, 9.26), (.14, 9.16), (.30, 9.10), (.44, 9.02), (.40, 8.96)], 3)[::-1], at, None, 0, 40)
    torus(q, "lamp", "rope", (C[0], 6.33, C[2]), 1.655, .046, 0, 84, 8)
    torus(q, "lamp", "rope", (C[0], 6.46, C[2]), 1.60, .030, 0, 84, 6)
    torus(q, "lamp", "rope", (C[0], 8.99, C[2]), .44, .030, 0, 40, 6)
    for i in range(24):
        g = TAU * (i + .5) / 24
        hanging((C[0] + 1.655 * math.sin(g), 6.29, C[2] - 1.655 * math.cos(g)), .46 + .10 * (i % 2), .052, "lampdrops", "gold", 7, False)
    for t in (np.linspace(-PI / 2, 0, 7), np.linspace(0, PI / 2, 7)):
        turned(q, "pearl", "pearl", np.stack([.46 * np.cos(t), .46 * np.sin(t)], 1), (C[0], LAMP + .42, C[2]), 28)
    turned(q, "lamp", "gold", curve([(.0, .84), (.12, .84), (.30, .82), (.40, .70), (.42, .60)], 2), (C[0], LAMP, C[2]), 24)
    tube(q, "lamp", "gold", np.array([[C[0], LAMP + .80, C[2]], [C[0], 7.62, C[2]]]), .022, 6)
    H.ghosts += ["pearl"]
    q.only = "near"
    for i in range(6):
        g = PI * i / 6
        u = np.array([math.sin(g), 0, math.cos(g)])
        w = np.linspace(0, TAU, 25)
        tube(q, "lamp", "gold", np.array([C[0], LAMP + .42, C[2]]) + np.sin(w)[:, None] * u * .485 + np.cos(w)[:, None] * np.array([0, .485, 0]), .010, 4, up=np.cross(u, [0, 1.0, 0]), closed=True)
    torus(q, "lamp", "gold", (C[0], LAMP + .42, C[2]), .487, .014, 0, 36, 4)
    q.only = None
    a, b = 9.40, 16.02
    n = 14
    l = (b - a) / n
    for i in range(n):
        m = a + l * (i + .5)
        w = np.array([1.0, 0, 0]) if i % 2 else np.array([0, 0, 1.0])
        g = np.linspace(0, TAU, 17)
        P = np.array([C[0], m, C[2]]) + np.sin(g)[:, None] * w * .085 + np.cos(g)[:, None] * np.array([0, l * .60, 0])
        tube(q, "chain", "gold", P, .020, 6, up=np.cross(w, [0, 1.0, 0]), closed=True)
    H.light("lantern", "POINT", (C[0], LAMP + .42, C[2]), 1800, (1, .93, .82), size=.42, dark=True)
    H.light("crown", "AREA", (C[0], 9.55, C[2]), 1.5, (1, .94, .84), size=.8, to=(C[0], 17, C[2]), spread=170, seen=True)
    H.light("floor", "AREA", (C[0], LAMP - .55, C[2]), 420, (1, .93, .82), size=1.5, to=(C[0], 0, C[2]), spread=165, seen=True)
    H.lamps.append(dict(at=[C[0], LAMP + .42, C[2]], size=.95, kind="lantern"))


def lights():
    for k in range(N):
        a = float(F.angle(np.array((k + .5) * STEP)))
        f = float(F.factor(a))
        p = H.at(a, 9.90, .035)
        H.light("wash", "AREA", p, 96 if k % 2 else 108, (1, .97, .90), size=(1.5, .26), to=H.at(a, 9.3 * f, 7.8), spread=56, seen=True)
        if k % 2:
            s, _n = place(k, 0.0, LOW + .16, -DEEP + .085, REF, V0)
            e, _n = place(k, 0.0, LOW + 2.6, -DEEP * .55, REF, V0)
            H.light("niche", "AREA", s, .9, (1, .78, .54), size=(.70, .05), to=e, spread=120)
            y1 = 7.0
            H.light("jewel", "SPOT", H.at(a, 6.2, 9.7), 420, (1, .94, .84), size=.05, to=H.at(a, f * 9.0, 6.95), wide=20, blend=.8)


def around_lamp():
    for i in range(4):
        a = TAU * (i + .5) / 4
        H.light("lampwash", "SPOT", H.at(a, 7.6, 11.4), 420, (1, .94, .84), size=.06, to=(C[0], 7.9, C[2]), wide=26, blend=.9)


def bands():
    for n, r, y, w, h, power, way in ((12, 9.9, 3.10, 4.2, 1.3, 5.1, -1), (6, 1.9, 8.30, 1.6, 3.8, 5.2, 1)):
        for i in range(n):
            a = TAU * (i + .5) / n
            H.light("band", "AREA", H.at(a, r, y), power, (.82, .98, .86), size=(w, h), to=H.at(a, r + way, y), spread=180, seen=True)


def floors():
    ground.ground()
    ground.isles([(C[0] + (FAR + e) * math.sin(math.radians(b)), C[2] - (FAR + e) * math.cos(math.radians(b)), math.radians(b), 2.75 + .40 * (e > 0)) for b, e in zip(GROUPS, (0, 0, .28))])
    below(q, O, F, "dark", "gold")
    for k in range(N):
        a = float(F.angle(np.array((k + .5) * STEP)))
        b = H.at(a, 9.90)
        spun(q, "studs", "gold", [(.052, 0), (.046, .007), (.026, .012), (0, .013)], b + [0, .001, 0], [0, 1.0, 0], 12, up=(1, 0, 0))
        f = H.at(a, 10.95)
        if k % 2:
            H.flames.append(cup(q, f[0], .003, f[2], "gold", 1.15))
    heart.heart(hanging, rope)
    for i in range(12):
        g = TAU * (i + .5) / 12 + H.az
        H.flames.append(cup(q, C[0] + 1.76 * math.sin(g), .12, C[2] - 1.76 * math.cos(g), "gold", .9))


FORMS = {1: 2, 2: 0, 3: 1, 4: 2, 5: 0, 6: 1, 7: 0, 8: 2, 9: 1, 10: 0, 11: 2}
SMALL = {2: .055, 4: .085, 5: .070, 6: .040, 7: .040, 8: .070, 9: .060, 11: .070}
FRONT = {}


def stands():
    tops = {}
    for s in F.stands:
        spot = int(s["id"].split("-")[-1])
        w = WORKS["gold"].get(spot)
        x, z = s["x"], s["z"]
        to = math.atan2(x - C[0], -(z - C[2])) if spot > 1 else H.az
        out = np.array([math.sin(to), 0, -math.cos(to)])
        if spot == 1:
            stand(q, x, z, .33, .84, 2, None, (), to, "stand", "gold", "felt", 48, y0=.36)
            y = 1.20
            turned(q, "holder", "felt", soft([(.074, 0), (.074, .134), (.066, .142), (0, .142)], .008), (x, y, z), 32)
            turned(q, "holder", "gold", [(.080, 0), (.082, .006), (.075, .012)], (x, y, z), 32)
            tops[1] = y + .018
            for e in (1,):
                g = H.az + .9 * e
                o = np.array([C[0] + 1.6 * math.sin(g), 4.9, C[2] - 1.6 * math.cos(g)])
                H.light("work", "SPOT", o, 105, (1, .90, .74), size=.03, to=(x, y + .16, z), wide=16, blend=.7)
            continue
        h = high(w) if w else 1.10
        if w and max(w["width"], w["height"]) < .15:
            h = 1.26
        R = min(.30, max(.185, .5 * math.hypot(w["width"], w["depth"]) * 1.08 + .05)) if w else .22
        stand(q, x, z, R, h, FORMS[spot], None, (), to, "stand", "gold", "felt", 28)
        up = 0
        if spot in SMALL:
            up = SMALL[spot]
            f = np.array([x, h, z]) - out * (R * .46 if spot in LARGE else 0)
            FRONT[spot] = f[0], f[2]
            r = max(.030, .5 * w["width"] + .014) if w else .030
            turned(q, "holder", "cloth", soft([(r * 1.35, 0), (r, up * .6), (r * .96, up), (0, up)], .006), f, 20)
            turned(q, "holder", "gold", [(r * 1.42, 0), (r * 1.46, .004), (r * 1.34, .009)], f, 20)
        elif spot == 3:
            side = np.cross(out, [0, 1.0, 0])
            c = np.array([x, h, z])
            cut = [(-.082, .001), (.070, .086), (.084, .080), (.084, .001)]
            A = np.array([[c + side * e * .10 + out * d + [0, y, 0] for d, y in cut] for e in (-1, 1)])
            for m in range(3):
                Q = A[:, m:m + 2]
                t = np.cross(Q[1, 0] - Q[0, 0], Q[0, 1] - Q[0, 0])
                t = unit(t * np.sign(t @ (Q.mean((0, 1)) - A.mean((0, 1))) or 1))
                long = float(np.linalg.norm(Q[0, 1] - Q[0, 0]))
                q.add("holder", "felt", Q, np.broadcast_to(t, (2, 2, 3)), np.array([[(0, 0), (0, long)], [(.2, 0), (.2, long)]]), faces(2, 2))
            for e in (0, 1):
                Q = np.array([[A[e, 0], A[e, 1]], [A[e, 3], A[e, 2]]])
                T = np.array([[cut[0], cut[1]], [cut[3], cut[2]]])
                q.add("holder", "felt", Q, np.broadcast_to(side * (2 * e - 1), (2, 2, 3)), T, faces(2, 2))
            up = 0
        tops[spot] = h + up
        p = shrine((x, h, z), R, out)
        aim = (x, h + up + .02, z)
        if spot in LARGE:
            big_at = enlarged((x, h, z), R, out, w, LARGE[spot])
            aim = big_at + [0, .06, 0]
            if w:
                bigs.append(dict(spot=spot, k=LARGE[spot], at=big_at.tolist()))
        tall = float(np.linalg.norm(p - aim))
        H.light("work", "SPOT", p, 1.7 * tall * tall / .12, (1, .92, .80), size=.02, to=aim, wide=62, blend=.75)
    for b in GROUPS:
        a = math.radians(b)
        d = np.array([math.sin(a), 0, -math.cos(a)])
        H.light("stand", "SPOT", np.array([C[0], 6.15, C[2]]) + d * 1.85, 2300, (1, .91, .77), size=.05, to=np.array([C[0], .9, C[2]]) + d * FAR, wide=66, blend=.85)
    return tops


WIDEST, TALL = .40, 1.12


def shrine(at, R, out):
    side = np.cross(out, [0, 1.0, 0])
    o = np.array(at, float) + out * R * .66
    up = np.array([0, 1.0, 0])
    o = o + up * .055
    g = np.linspace(0, TAU, 29)
    w, v = drop(np.minimum(g, TAU - g), .0, TALL, WIDEST)
    P = o + side * (np.where(g > PI, -1, 1) * w)[:, None] + up * (v + .020)[:, None]
    tube(q, "shrine", "rope", P, .027, 6, up=out, closed=True)
    t = np.linspace(PI, 0, 11)
    w, v = drop(t, .0, TALL, WIDEST)
    w[0] = w[-1] = 0
    x = np.linspace(-1, 1, 5)
    swell = ((1 - x[None] ** 2) * np.sin(np.linspace(0, PI, 11))[:, None] ** .5)[..., None]
    for e, skin, k, rise, far_off in ((-1, "cloth", 1, 0, -.005), (1, "cloth", 1, 0, .005), (1, "scroll", .60, .17, .016)):
        Q = o + side * (k * w[:, None] * x)[..., None] + up * (np.repeat(k * v[:, None], 5, 1) + .020 + rise)[..., None] + out * (.045 * swell * (1 if skin == "cloth" else .8) + far_off)
        M = normals(Q)
        M = M * np.where(np.einsum("ijk,k->ij", M, out * e) < 0, -1.0, 1.0)[..., None]
        M[np.linalg.norm(M, axis=-1) < .5] = out * e
        q.add("shrine", skin, Q, M, np.stack([k * w[:, None] * x + .3, np.repeat(k * v[:, None], 5, 1)], -1), faces(11, 5))
    turned(q, "shrine", "gold", [(.105, 0), (.085, .022), (.060, .035), (.095, .085)], np.array(at, float) + out * R * .55, 12)
    turned(q, "shrine", "gold", curve([(0, .10), (.012, .080), (.032, .040), (.022, .010), (.012, -.02)], 2)[::-1], o + up * (TALL + .045), 10)
    c = o + up * (TALL + .03) - out * .24
    tube(q, "shrine", "gold", np.array([o + up * (TALL + .04), o + up * (TALL + .10) - out * .12, c + up * .03]), .008, 5, up=side)
    turned(q, "shrine", "gold", [(.012, .045), (.032, .030), (.043, 0)], c, 12)
    turned(q, "shrine", "lampglow", [(.038, .003), (0, .006)], c, 12)
    return c


LARGE = {4: 20, 5: 10, 6: 2.5, 7: 3, 8: 7, 9: 3.5, 11: 8}


def enlarged(at, R, out, w, k):
    c = np.array(at, float) + out * R * .30
    r = max(.045, min(.11, .42 * k * w["width"])) if w else .06
    high = .30
    turned(q, "holder", "gold", [(r * .95, 0), (r * .95, .010), (r * .40, .022), (.016, .050), (.012, high * .55), (.016, high - .045), (r * .55, high - .022), (r, high - .014), (r, high - .004)], c, 16)
    turned(q, "holder", "felt", [(r, high - .004), (r - .006, high), (0, high)], c, 16)
    return c + [0, high, 0]


def fence():
    posts = [(.060, 0), (.060, .03), (.028, .07), (.024, .50), (.028, .92), (.046, .97), (.046, 1.01), (.020, 1.03)]
    r = .048
    cap = [(.018, 1.03), (r, 1.075), (r * .98, 1.10), (r * .5, 1.17), (.006, 1.24), (0, 1.25)]
    rail(q, F, O, F.floor_r - .20, "fence", "gold", "dark", 1.60, posts=posts, cap=cap, posts_n=8)


def square():
    for key, group in q.p.items():
        for i, (P, N_, T, I) in enumerate(group):
            n = np.bincount(I.ravel(), minlength=len(P))
            d = np.stack([P[I[:, j]] - P[I[:, (j + 1) % 3]] for j in range(3)], 1)
            _u, same, count = np.unique(np.round(P, 6), axis=0, return_inverse=True, return_counts=True)
            pole = (count[same.ravel()] > 2) & (n == 1)
            T = T.copy()
            for j in range(3):
                k = pole[I[:, j]]
                a, b, c = I[k, j], I[k, (j + 1) % 3], I[k, (j + 2) % 3]
                T[a, 0] = (T[b, 0] + T[c, 0]) / 2
            if key[0] not in ("lines", "floor", "isle") and abs(N_[:, 1]).min() > .9:
                T = P[:, [0, 2]].copy()
            size = q.m[key][i]["grid"]
            if key[0] == "lines":
                X = P.reshape(*size, 3)
                T = T.copy()
                T[:, 1] = np.concatenate([np.zeros((1, size[1])), np.cumsum(np.linalg.norm(np.diff(X, axis=0), axis=2), axis=0)]).ravel()
            if key in (("lotus", "petal"), ("pearl", "pearl")):
                X = P.reshape(*size, 3) - [C[0], 0, C[2]]
                r = np.hypot(X[:, 0, 0], X[:, 0, 2])
                s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(X[:, 0], axis=0), axis=1))]
                s = r.min() + (s if r[0] < r[-1] else s[-1] - s)
                e = X[int(np.argmax(r))][:, [0, 2]] / r.max()
                T = (s[:, None, None] * e[None]).reshape(-1, 2)
            group[i] = (P, N_, T, I)


def main():
    for f in (walls, ribs, lip, fringe, jewels, lamp, around_lamp, lights, bands, floors):
        f()
    H.crown = lotus
    tops = stands()
    fence()
    H.shut()
    H.shut = lambda: None
    square()
    spots = works(F, tops)
    for b in bigs:
        w = next(v for v in spots if v["spot"] == b["spot"])
        spots.append({**w, "x": b["at"][0], "y": b["at"][1], "z": b["at"][2], "scale": b["k"], "size": [v * b["k"] for v in w["size"]], "large": True})
        w["x"], w["z"] = (float(v) for v in FRONT[b["spot"]])
    near = [("lid", .002), ("hem", .0001), ("night", .0001), ("dome", .0001), ("cloth", .0001), ("reveal", .0001), ("frame", .002), ("ribs", .0005), ("lipwire", .0005), ("fringerope", .0005), ("cove", .001), ("beads", .0001), ("drops", .0001), ("jewels", .020), ("lotus", .012), ("lampin", .004), ("lampdrops", .0005), ("lamp", .008), ("pearl", .002), ("chain", .004), ("floor", .002), ("isle", .002), ("islerim", .002), ("panels", .0001), ("shrine", .0018), ("calyx", .003), ("stems", .005), ("leaves", .004), ("edge2", .05), ("lines", .006), ("dais", .0015), ("cups", .005), ("rail", .012), ("stands", .005), ("holder", .0018), ("arms", .003), ("lip", .005), ("outer", .02), ("edge", .01)]
    far = [("isle", .02), ("panels", .06), ("shrine", .03), ("calyx", .04), ("stems", .02), ("leaves", .03), ("hem", .05), ("night", .06), ("dome", .05), ("cloth", .05), ("frame", .05), ("outer", .03), ("fringerope", .07), ("lipwire", .06), ("lotus", .05), ("lamp", .03), ("chain", .04), ("rail", .02), ("stands", .012), ("dais", .02), ("lip", .01), ("edge", .03), ("drops", .0001)]
    middle = [("isle", .004), ("panels", .008), ("shrine", .006), ("calyx", .010), ("stems", .006), ("leaves", .008), ("hem", .01), ("night", .008), ("dome", .01), ("cloth", .006), ("reveal", .006), ("frame", .006), ("ribs", .006), ("lipwire", .010), ("fringerope", .010), ("cove", .01), ("drops", .010), ("jewels", .012), ("lotus", .012), ("lampin", .01), ("lampdrops", .008), ("lamp", .010), ("pearl", .01), ("chain", .008), ("floor", .002), ("dais", .004), ("rail", .010), ("stands", .009), ("holder", .003), ("arms", .006), ("lip", .006), ("outer", .02), ("edge", .015), ("lid", .01)]
    dense = [("isle", 40), ("islerim", 14), ("panels", 20), ("shrine", 24), ("calyx", 24), ("stems", 24), ("leaves", 24), ("floor", 40), ("stands", 40), ("holder", 60), ("dais", 40), ("rail-panel", 16), ("rail", 18), ("hem", 20), ("night", 20), ("dome", 20), ("cloth", 26), ("reveal", 20), ("frame", 14), ("ribs", 12), ("lipwire", 14), ("fringerope", 14), ("drops", 18), ("jewels", 26), ("lotus", 18), ("lampin", 14), ("lampdrops", 16), ("lamp", 18), ("chain", 10), ("lip", 18), ("beads", 18), ("lines", 14), ("cups", 26), ("arms", 24), ("outer", 7), ("edge", 10)]
    H.captures = [dict(file="cap-1.npy", at=[C[0], 3.0, C[2]]), dict(file="cap-2.npy", at=[round(float(v), 4) for v in (C[0] + 7.6 * math.sin(WALL), 3.4, C[2] - 7.6 * math.cos(WALL))])]
    ring = [[round(float(C[0] + (heart.DAIS + .02) * math.sin(a)), 3), round(float(C[2] - (heart.DAIS + .02) * math.cos(a)), 3)] for a in np.linspace(0, TAU, 24, endpoint=False)]
    H.finish(spots, dict(tops=tops, moves={"drops": "tremble"}, blocked=[{"what": "dais", "floor": 0, "high": .36, "poly": ring}]), near, far, dense, skip=("cups", "lines", "islerim", "arms", "holder", "lid", "beads", "studs", "jewels", "lampdrops", "reveal", "lampin", "cove", "edge2", "ribs", "pearl"), export=True, turn=30, middle=middle, skip_middle=("cups", "studs", "lines"))
    p = BELLS / "shapes/gold/info.json"
    p.write_text(json.dumps({**json.loads(p.read_text(encoding="utf-8")), "captures": H.captures}), encoding="utf-8")


if __name__ == "__main__":
    main()
