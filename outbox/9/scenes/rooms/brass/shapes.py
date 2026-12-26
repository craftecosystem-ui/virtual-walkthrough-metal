"""Shapes of the Brass Bell. `python shapes.py web` also writes room.glb and far.glb."""
import math
import sys

import numpy as np

import web
import sphere
from petals import LOW, ORDER, W, low
from form import WORKS
from hall import Hall
from parts import TAU, arm, ball, bead, below, cup, curve, faces, high, loft, rail, soft, stand, top, torus, tube, turned, unit, works
from solid import normals

CUSP = [k * 30 for k in range(12)]
H = Hall("brass", cap=6.5, cusps=CUSP, cuts=CUSP, n=192)
F, O, q, C = H.F, H.O, H.q, H.C
SPHERES = [sphere.Sphere(C, k, **v) for k, v in sphere.SPHERES.items()]
PLACES = {n: p for s in SPHERES for n, p in s.places().items()}
FACE = {n: d for s in SPHERES for n, d in s.faces().items()}
KEY = {2: 2.2, 5: .8, 6: 3.4, 7: 1.0, 8: 2.0, 9: 2.4, 10: 1.0, 11: 4.2}
SIDE = {n: np.array([d[2], 0, -d[0]]) for n, d in FACE.items()}
FLOWER = next(w for w in __import__("json").loads((__import__("form").DESIGN / "works.json").read_text(encoding="utf-8"))["works"] if w["id"] == "6e008199-flower")
# where the true pieces stand on the shelf (to the visitor, to the side), and where their enlargements stand, how large, and how high above the shelf
TRUE = {2: (.130, 0), 8: (.105, 0), 11: (.122, 0), 10: (0, -.105)}
MORE = {2: (5, -.030, 0, .235), 10: (5, 0, .150, .130), 8: (3, -.050, 0, .250), 11: (3, -.028, 0, .110)}
LEAN = {10: 15}
LARGE_LEAN = {10: 10}
POS = {n: p + FACE[n] * TRUE.get(n, (0, 0))[0] + SIDE[n] * TRUE.get(n, (0, 0))[1] for n, p in PLACES.items()}
BIG = {n: PLACES[n] + FACE[n] * f + SIDE[n] * r for n, (_, f, r, _) in MORE.items()}


def lying(size, lean):
    w, h, d = size
    a = math.radians(lean)
    pose = [[1, 0, 0], [0, math.cos(a), math.sin(a)], [0, -math.sin(a), math.cos(a)]]
    return dict(pose=pose, shift=[0, d / 2 * abs(math.sin(a)), h / 2 * math.sin(a)])


def leaning(size, lean, k=1.0):
    q = lying(size, lean)
    M, t = np.array(q["pose"]), np.array(q["shift"])
    return lambda x, y, z: (M @ np.array([x, y, z]) + t) * k

F.stands = [{**s, **({"x": float(PLACES[n][0]), "z": float(PLACES[n][2])} if n in PLACES else {})} for s in F.stands for n in [int(s["id"].split("-")[-1])]]
STEP = TAU / 12
BALL, RING = 8.9, 8.05
STOP = 2 ** .5
UP = np.array([0, 1.0, 0])
flower = lambda a: F.factor(np.asarray(a, float))


def walls():
    for k in range(12):
        n = ORDER[k]
        H.wall("wall", f"petal{n}", k * STEP, (k + 1) * STEP, F.lip, F.y1, 16, 44, chart=f"wall{k}")
        H.cap("cap", "cap", k * STEP, (k + 1) * STEP, F.y1, 10, 30, chart="cap", at=(7.05, 7.05))


def spot(a, v, lift=0.0):
    """Place on the wall at angle a and height v (metres of the skin), with its own right, up and inward."""
    f = lambda a, v: H.at(a, float(F.factor(a)) * float(F.r(F.y_of_q(v / F.ref))), float(F.y_of_q(v / F.ref)))
    e = 2e-3
    p, u, w = f(a, v), unit(f(a + e, v) - f(a - e, v)), unit(f(a, v + e) - f(a, max(v - e, 0)))
    n = unit(np.cross(u, w))
    d = np.array(C) - p
    d[1] = 0
    n = n if n @ d > 0 else -n
    return p + n * lift, u, w, n


def dish(p, u, w, n, r, m=20, name="dishes", hollow=False):
    """One turned dish that stands out from the wall."""
    prof = np.array([(1.0, -.03), (.92, .15), (.64, .29), (0, .455)]) * r
    a = np.linspace(0, TAU, m + 1)
    P = p + prof[:, None, :1] * (np.cos(a)[None, :, None] * u + np.sin(a)[None, :, None] * w) + prof[:, None, 1:] * n
    N = normals(P)
    N *= np.where(np.einsum("ijk,k->ij", N, n) < 0, -1.0, 1.0)[..., None]
    N[-1] = n
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(prof, axis=0), axis=1))]
    q.add(name, "worn", P, N, np.stack([np.repeat((a * r * .6)[None], len(prof), 0), np.repeat(s[:, None], m + 1, 1)], -1), faces(*P.shape[:2]))


def low_dishes():
    per = F.round / 12
    for k in range(12):
        l0 = float(F.along(np.array(k * STEP)))
        for x, *_ in low():
            a = float(F.angle(l0 + (x / W + .5) * per))
            p, u, w, nn = spot(a, LOW, .004)
            dish(p, u, w, nn, .135 * float(F.r(F.lip + .3)) / F.ref, 13)


def ridges():
    """The twelve ridges: cast, filed on both sides, rubbed bright on the back."""
    s = np.linspace(0, float(F.S[-1]) - .75, 36)
    y = F.y_of_s(s)
    r = F.r(y)
    for k in range(12):
        a = k * STEP
        c = np.stack([H.at(a, float(F.factor(a)) * x + .015, h) for x, h in zip(r, y)])
        t = a + H.az
        side = np.array([math.cos(t), 0, math.sin(t)])
        rng = np.random.default_rng(k)
        size = np.interp(s, [0, 1.0, 8, s[-1]], [.105, .085, .056, .030]) * (1 + .05 * np.sin(s * (2.3 + .2 * k) + k) * np.exp(-s / 9))
        tube(q, "ridges", "worn", c, size, 10, up=side, flat=.80)
        for e in (-1, 1):
            tube(q, "ridges", "cast", c + side * e * (size * 1.02)[:, None], size * .30, 4, up=side)
        # a turned drop closes the foot of the ridge
        p = c[0] + (np.array([C[0], c[0, 1], C[2]]) - c[0]) / 11 * .045
        turned(q, "drops", "worn", curve([(0, -.155), (.030, -.145), (.044, -.118), (.030, -.092), (.075, -.070), (.122, -.010), (.135, .050), (.118, .105), (.085, .130), (.112, .150), (.112, .178), (.070, .200)], 2), p, 12)


def sprues():
    """Cut gates, where the metal ran in: broad flat stubs that grow out of the wall beside a ridge and are sawn off, each a little differently."""
    rng = np.random.default_rng(9)
    g = np.linspace(0, TAU, 33)
    box = lambda t: np.sign(t) * np.abs(t) ** .5
    for k in range(12):
        for e, v in ((-1, 7.4), (1, 5.5), (1, 1.32) if k % 3 == 1 else (-1, 9.6)):
            v += rng.uniform(-.25, .25)
            low = v < 5
            p, u, w, n = spot(k * STEP + e * STEP * (.034 if low else .036), v)
            size = 1 if low else float(F.r(F.y_of_q(v / F.ref))) / F.ref
            A, B, L = (.034, .10, .030) if low else (rng.uniform(.070, .085) * size, rng.uniform(.24, .34) * size, .055 * size)
            lean = np.array([rng.uniform(-.12, .12), rng.uniform(.03, .09)])
            ring = (box(np.cos(g)) * A)[:, None] * u + (box(np.sin(g)) * B)[:, None] * w
            wave = 1 + .05 * np.sin(3 * g + k)[:, None] + .03 * np.sin(5 * g + 2 * k)[:, None]
            flat = n * (ring @ u * lean[0] + ring @ w * lean[1])[:, None]
            P = np.stack([p + ring * f * (wave if i < 3 else 1) + n * h + flat * (i > 1) for i, (f, h) in enumerate(((1.22, -.020), (1.10, L * .30), (1.03, L * .70), (1.0, L)))])
            N = normals(P)
            N *= np.where(np.einsum("ijk,jk->ij", N, ring) < 0, -1.0, 1.0)[..., None]
            q.add("sprues" if low else "highgates", "cast", P, N, np.stack([np.repeat(np.r_[0, np.cumsum(np.linalg.norm(np.diff(ring, axis=0), axis=1))][None], 4, 0), np.concatenate([np.zeros((1, 33)), np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=2), axis=0)])], -1), faces(4, 33))
            m = unit(n - u * lean[0] - w * lean[1])
            E = np.stack([P[-1], P[-1] * 0 + P[-1, :-1].mean(0)])
            q.add("sprues" if low else "highgates", "cut", E, np.broadcast_to(m, E.shape), np.stack([(E - p) @ u, (E - p) @ w], -1) + 1, faces(2, 33), out=n)


def crown():
    y = F.lip + F.high
    turned(q, "boss", "bright", curve([(.05, y - .92), (.16, y - .88), (.30, y - .74), (.24, y - .60), (.40, y - .52), (.52, y - .40), (.44, y - .30), (.80, y - .22), (1.06, y - .10), (1.14, y + .06)], 5), C, 64)
    H.lip("cast", "bright")
    # what hands reach: the rim, rubbed bright
    r0 = float(F.rin[0])
    O.sweep(q, "liproll", "bright", [(r0 + .035 - .042 * math.cos(g), F.lip - .012 + .042 * math.sin(g)) for g in np.radians(np.linspace(-95, 80, 9))], inward=True)


def ball_and_ring():
    """A turned ball that shows the whole room, and under it two rings with flames."""
    R = .62
    t = np.linspace(.09, math.pi - .09, 40)
    turned(q, "ball", "bright", np.stack([R * np.sin(t), -R * np.cos(t)], 1), (C[0], BALL, C[2]), 72)
    for h, r, w in ((0, R + .004, .020), (.052, R + .001, .009), (-.052, R + .001, .009)):
        torus(q, "ballring", "cast" if h == 0 else "bright", (C[0], BALL + h, C[2]), r, w, 0, 72, 8)
    turned(q, "ballcap", "bright", curve([(.075, BALL - .98), (.03, BALL - .94), (.085, BALL - .86), (.05, BALL - .78), (.13, BALL - .68), (.20, BALL - .575)], 5), C, 32)
    turned(q, "ballcap", "bright", curve([(.20, BALL + .575), (.13, BALL + .66), (.07, BALL + .74), (.10, BALL + .80), (.045, BALL + .87), (.03, BALL + .98)], 5), C, 32)
    a0, b0 = BALL + .96, F.lip + F.high - .90
    turned(q, "rod", "cast", [(.018, a0), (.018, b0)], C, 10)
    for i in range(int((b0 - a0) / .42)):
        ball(q, "rod", "bright", (C[0], a0 + .30 + i * .42, C[2]), .040, 14, 9, )
    for r, y, n in ((1.72, RING, 24), (1.12, RING - .46, 12)):
        turned(q, "hoop", "bright", soft([(r - .030, y - .030), (r + .045, y - .030), (r + .055, y + .010), (r + .030, y + .032), (r - .030, y + .032), (r - .040, y), (r - .030, y - .030)], .008), C, 96)
        for i in range(n):
            a = (i + .5) * TAU / n
            H.flames.append(cup(q, C[0] + r * math.sin(a), y + .030, C[2] - r * math.cos(a), "bright", .9))
    # these cups hang more than seven metres up: a name of their own, for a coarser outline
    q.p[("hoopcups", "bright")], q.m[("hoopcups", "bright")] = q.p.pop(("cups", "bright")), q.m.pop(("cups", "bright"))
    for i in range(6):
        a = i * TAU / 6
        d = lambda r, y: np.array([C[0] + r * math.sin(a), y, C[2] - r * math.cos(a)])
        for p, e in ((d(.10, BALL + .80), d(1.70, RING + .03)), (d(1.70, RING - .02), d(1.12, RING - .43))):
            tube(q, "stays", "cast", np.array([p, (p + e) / 2 + [0, -.02, 0], e]), .0075, 6)
    H.light("down", "SPOT", (C[0], RING - .75, C[2]), 620, (1, .90, .74), size=.12, to=(C[0], 1.3, C[2]), wide=20, blend=.9, dark=True)
<<<<<<< HEAD
    # the soft light of the whole lantern on wall and floor, from four sides, so that the ball above it does not burn out
    for i in range(4):
        a = (i + .5) * TAU / 4
        H.light("lantern", "POINT", (C[0] + 2.5 * math.sin(a), RING - 1.1, C[2] - 2.5 * math.cos(a)), 105, (1, .90, .74), size=.40)
    # the light of the hoop's own flames: small, so that every dish shows it as sparks
    for i in range(6):
        a = (i + .5) * TAU / 6
        H.light("hoop", "POINT", (C[0] + 1.72 * math.sin(a), RING + .13, C[2] - 1.72 * math.cos(a)), 26, (1, .90, .74), size=.05)
=======
    # the light of the hoop's own flames: small, so that every dish shows it as sparks
    for i in range(6):
        a = (i + .5) * TAU / 6
        H.light("hoop", "POINT", (C[0] + 1.72 * math.sin(a), RING + .13, C[2] - 1.72 * math.cos(a)), 17, (1, .90, .74), size=.05)
>>>>>>> origin/main


def floors():
    H.floor("floor", 9)
    below(q, O, F, "cast", "bright")
    # nobody inside sees the underside; the neighbours do
    for k in [k for k in q.p if k[0] == "edge2"]:
        q.m[k] = [{**m, "only": "far"} for m in q.m[k]]
    for r, y0, y1 in ((1.00, 0, .14), (.74, .14, .28)):
        g = lambda a: flower(a) * 1.0
        loft(q, "dais", "stand", soft([(r, y0), (r, y1 - .020), (r - .015, y1)], .006), C, g, H.az, 144, np.radians(CUSP))
        loft(q, "dais", "bright", bead(y1 - .030, r - .004, .014), C, g, H.az, 144, np.radians(CUSP))
        top(q, "dais", "floor", r - .015, y1, C, g, H.az, 144)
    a = np.linspace(0, TAU, 145)
    for r, w in ((2.55, .060), (3.95, .040), (9.35, .040), (9.75, .080)):
        H.strip("lines", "inlay", np.stack([C[0] + r * np.sin(a), C[2] - r * np.cos(a)], 1), w, -.004, .0098)
    for i in range(24):
        t = TAU * i / 24 + H.az
        g = np.linspace(0, 1, 14)
        b = t + .30 * np.sin(g * math.pi) * (1 if i % 2 else .55)
        r = 2.55 + (9.35 - 2.55) * g
        H.strip("lines", "inlay", np.stack([C[0] + r * np.sin(b), C[2] - r * np.cos(b)], 1), .056 if i % 2 == 0 else .032, -.004, .0098)
    for i in range(120):
        if i % 5:
            t = TAU * i / 120 + H.az
<<<<<<< HEAD
            H.strip("lines", "inlay", np.array([[C[0] + r * math.sin(t), C[2] - r * math.cos(t)] for r in (9.40, 9.70)]), .022, -.004, .0098)
=======
            H.strip("lines", "inlay", np.array([[C[0] + r * math.sin(t), C[2] - r * math.cos(t)] for r in (9.40, 9.70)]), .014, -.004, .0098)
>>>>>>> origin/main
    a = np.linspace(0, TAU, 121)
    for r, w, skin in ((10.55, .060, "channel"), (10.505, .026, "inlay"), (10.595, .026, "inlay")):
        H.strip("channel", skin, np.stack([C[0] + r * np.sin(a), C[2] - r * np.cos(a)], 1), w, -.002, .0078)
    path()
<<<<<<< HEAD
    # the evening over the fence: its blue lies on the outer floor
    for k in range(8):
        a = (k + .5) * TAU / 8
        H.light("evening", "AREA", H.at(a, 10.2, 2.1), 26, (.34, .46, 1), size=(3.4, .7), to=H.at(a, 7.6, 0), spread=120)
=======
>>>>>>> origin/main
    n = 24
    for k in range(n):
        a = (k + .5) * TAU / n
        p = H.at(a, 10.55, .014)
        o = unit(p - np.array(C))
<<<<<<< HEAD
        H.light("channel", "AREA", p, 20, (1, .84, .62), size=(2.6, .09), to=p + o * .75 + [0, 3.2, 0], spread=130)


def path():
    """One dark way through the pale floor, from the first door in under the great sphere to the globe."""
=======
        H.light("channel", "AREA", p, 10, (1, .84, .62), size=(2.6, .09), to=p + o * .75 + [0, 3.2, 0], spread=130)


def path():
    """One way of light on the dark floor, from the first door in under the great sphere to the globe."""
>>>>>>> origin/main
    b = math.radians(155.89)
    d, s = np.array([math.sin(b), -math.cos(b)]), np.array([math.cos(b), math.sin(b)])
    for r0, r1, m in ((1.06, 1.90, 5), (2.62, 10.30, 24)):
        line = np.array([[C[0], C[2]] + d * r for r in np.linspace(r1, r0, m)])
        H.strip("path", "path", line, 1.19, .012, 0)
        for e in (-1, 1):
            H.strip("path", "inlay", line + s * e * .61, .060, .002, .0135)
        for v in (line[0], line[-1]):
            H.strip("path", "inlay", np.array([v - s * .61, v, v + s * .61]), .060, .002, .0135)
<<<<<<< HEAD
        for e in (-1, 1):
            H.strip("path", "inlay", line + s * e * .50, .012, .002, .0135)
    # hour lines across the way, closer and closer towards the globe
    r, k = 9.95, 0
    while r > 2.80:
        v = np.array([C[0], C[2]]) + d * r
        H.strip("path", "inlay", np.array([v - s * (.49 if k % 4 == 0 else .30), v, v + s * (.49 if k % 4 == 0 else .30)]), .030 if k % 4 == 0 else .014, .002, .0135)
        r, k = r - .055 - .034 * (r - 2.62), k + 1
    for r, k in zip(np.arange(1.5, 10.6, .85), np.linspace(560, 380, 11)):
=======
    for r, k in zip(np.arange(1.5, 10.6, .85), np.linspace(980, 620, 11)):
>>>>>>> origin/main
        o = H.at(b - H.az, r, 6.6)
        H.light("path", "SPOT", o, k, (1, .91, .76), size=.12, to=o * [1, 0, 1], wide=16, blend=1.0, dark=True)


def heart():
    """The globe in the middle has two lamps of its own, inside the great sphere, so that it is the brightest thing in the room."""
    aim = np.array([C[0], 1.46, C[2]])
<<<<<<< HEAD
    for b, k in ((190, 88), (122, 46), (250, 52)):
=======
    for b, k in ((190, 60), (122, 30), (250, 34)):
>>>>>>> origin/main
        t = math.radians(b) - H.az
        o = H.at(t, 1.90, 2.52)
        H.light("work", "SPOT", o, k * float(np.linalg.norm(o - aim)) ** 2, (1, .94, .85), size=.12, to=aim, wide=23, blend=1.0)
    t = math.radians(156) - H.az
    o, aim = H.at(t, 7.4, 6.6), H.at(t, .6, 3.9)
<<<<<<< HEAD
    H.light("great", "SPOT", o, 62 * float(np.linalg.norm(o - aim)) ** 2, (1, .93, .80), size=.35, to=aim, wide=32, blend=.9)
    t = math.radians(66) - H.az
    o, aim = H.at(t, 7.4, 6.6), H.at(t, .6, 3.9)
    H.light("great", "SPOT", o, 30 * float(np.linalg.norm(o - aim)) ** 2, (1, .93, .80), size=.35, to=aim, wide=32, blend=.9)
=======
    H.light("great", "SPOT", o, 13 * float(np.linalg.norm(o - aim)) ** 2, (1, .93, .80), size=.35, to=aim, wide=32, blend=.9)
    t = math.radians(66) - H.az
    o, aim = H.at(t, 7.4, 6.6), H.at(t, .6, 3.9)
    H.light("great", "SPOT", o, 6 * float(np.linalg.norm(o - aim)) ** 2, (1, .93, .80), size=.35, to=aim, wide=32, blend=.9)
>>>>>>> origin/main


def day():
    """One clear lamp high under the crown falls on the great sphere; two fields of the wall stand in light, the rest of the dome only glimmers."""
    a = math.radians(262) - H.az
    H.light("day", "SPOT", H.at(a, 4.2, 12.6), 1100, (1, .95, .86), size=.35, to=H.at(a, 0, 0), wide=46, blend=.8)
    for i in range(4):
        b = TAU * (i + .5) / 4
<<<<<<< HEAD
        H.light("dome", "AREA", H.at(b, 3.4, 3.6), 92, (1, .92, .78), size=2.2, to=H.at(b, 8.6, 6.2), spread=150)
    for b, k in ((307.5, 22), (217.5, 22)):
=======
        H.light("dome", "AREA", H.at(b, 3.4, 3.6), 66, (1, .92, .78), size=2.2, to=H.at(b, 8.6, 6.2), spread=150)
    for b, k in ((307.5, 15), (217.5, 15)):
>>>>>>> origin/main
        t = math.radians(b) - H.az
        o, aim = H.at(t, 7.6, 1.9), H.at(t, 10.2, 6.0)
        H.light("field", "SPOT", o, k * float(np.linalg.norm(o - aim)) ** 2, (1, .90, .74), size=.10, to=aim, wide=56, blend=1.0)


FORMS = {2: 1, 3: 0, 4: 2, 5: 1, 6: 0, 7: 2, 8: 1, 9: 0, 10: 2, 11: 1}


# how far these three works are lifted above their stands by a holder of their own
LIFT = {2: .070, 3: .11, 4: .10, 7: .075, 8: .09, 9: .11, 10: .060}
WORKS["brass"][3].update(width=.367, height=.185, depth=.082)
# the trumpet lies flat in its file: here it stands upright, its long tubes level, the plate with the eagle to the front
POSE = {10: lying([WORKS["brass"][10][k] for k in ("width", "height", "depth")], LEAN[10]), 3: dict(pose=[[.870356, 0, .492424], [.492424, 0, -.870356], [0, 1, 0]], shift=[.00175, .11916, -.041])}


def holders(tops):
    """Holders for the six works that do not stand by themselves, measured on the scans (metres, front to the middle)."""
    for s in F.stands:
        n = int(s["id"].split("-")[-1])
        if n not in LIFT:
            continue
        o, h = POS[n] * [1, 0, 1] + UP * (tops[n] + LIFT[n]), -LIFT[n]
        d = FACE[n]
        side = np.array([d[2], 0, -d[0]])
        at = lambda x, y, z: o + side * x + d * z + [0, y, 0]
        rod = lambda pts, w, m=10, up=None: tube(q, "holders", "hold", np.array([at(*p) for p in pts]), w, m, up=d if up is None else up)
        foot = lambda x, z, prof, m=22: turned(q, "holders", "hold", curve(prof, 4), at(x, 0, z), m)
        if n == 3:
            # the trumpet lies with its two bends in two hooks; the bell, whose edge is thin, is left free and only rests behind
            foot(-.015, -.040, [(.058, h), (.058, h + .007), (.018, h + .016), (.0080, h + .040), (.0072, -.050), (.0115, -.042), (.0072, -.034), (0, -.026)])
            rod([(-.130, -.030, -.0340), (-.015, -.031, -.040), (.100, -.030, -.0434)], .0038)
            for x, z, low, front in ((-.130, -.0340, .0173, -.0105), (.100, -.0434, .0074, -.0231)):
                rod([(x, -.030, z), (x, low + .012, z)], .0029, 8, side)
                ball(q, "holders", "hold", at(x, low + .012, z), .0031, 12, 8)
                rod([(x, low - .0024, z), (x, low - .0024, front + .0018), (x, low + .0012, front + .0036), (x, low + .0090, front + .0040)], .0021, 8, side)
                ball(q, "holders", "hold", at(x, low + .0090, front + .0040), .0025, 10, 7)
            rod([(.100, .0190, -.0434), (.100, .080, -.0436), (.100, .143, -.0425), (.100, .150, -.0375), (.100, .150, -.0322)], .0026, 8, side)
            ball(q, "holders", "hold", at(.100, .150, -.0322), .0030, 12, 8)
        elif n == 4:
            # the disc stands on two hooks at its lower rim and leans on a rest behind; ring and pointer stay free
            foot(0, -.004, [(.052, h), (.052, h + .007), (.017, h + .016), (.0075, h + .038), (.0068, -.044), (.0110, -.036), (.0068, -.028), (0, -.020)])
            rod([(-.070, -.025, .0012), (0, -.026, -.002), (.070, -.025, .0035)], .0034)
            for x, z, low, front in ((-.070, .0012, .0209, .0102), (.070, .0035, .0204, .0121)):
                rod([(x, -.025, z), (x, low + .010, z)], .0027, 8, side)
                ball(q, "holders", "hold", at(x, low + .010, z), .0029, 12, 8)
                rod([(x, low - .0022, z), (x, low - .0022, front + .0018), (x, low + .0016, front + .0034), (x, low + .0080, front + .0036)], .0019, 8, side)
                ball(q, "holders", "hold", at(x, low + .0080, front + .0036), .0023, 10, 7)
            rod([(0, -.025, -.002), (0, .020, -.0075), (0, .050, -.0075), (0, .055, -.0035), (0, .055, .0032)], .0027, 8, side)
            ball(q, "holders", "hold", at(0, .055, .0033), .0030, 12, 8)
        elif n == 7:
            # the saxophone stands with its bow in two saddles; a tall rod behind holds the bare tube under the neck, its fork stops short of the key posts
            foot(-.012, .005, [(.074, h), (.074, h + .008), (.022, h + .018), (.0095, h + .034), (.0140, h + .044), (.0085, h + .052), (0, -.012)])
            rod([(-.035, -.016, .006), (.010, -.016, .004)], .0045)
            for x, path in ((-.035, ((-.018, .0200), (-.012, .0110), (-.005, .0055), (.006, -.0002), (.014, .0045), (.024, .0110))), (.010, ((-.018, .0170), (-.012, .0106), (-.005, .0055), (.004, .0033), (.012, .0058), (.024, .0145)))):
                path = [(z, y - .0022) for z, y in path]
                rod([(x, y, z) for z, y in path], .0031, 8, side)
                for z, y in (path[0], path[-1]):
                    ball(q, "holders", "hold", at(x, y, z), .0034, 12, 8)
                rod([(x, -.016, .005), (x, path[3][1], .005)], .0036, 8, side)
            rod([(-.012, -.016, .005), (-.004, -.018, -.025), (.010, -.016, -.050), (.019, -.004, -.062), (.020, .030, -.064), (.020, .280, -.064), (.020, .505, -.064), (.020, .524, -.060), (.020, .530, -.050), (.020, .530, -.0155)], .0036, 10, side)
            g = np.radians(np.linspace(-58, 68, 11))
            rod([(.020 + .0172 * math.sin(t), .530, .0040 - .0172 * math.cos(t)) for t in g], .0024, 8, np.array([0, 1.0, 0]))
            for t in (g[0], g[-1]):
                ball(q, "holders", "hold", at(.020 + .0172 * math.sin(t), .530, .0040 - .0172 * math.cos(t)), .0029, 10, 7)
        elif n == 2:
            # the ring hangs with its loop over a small bar; a fork carries the bar on both sides, behind the shield
            hang(o, d, side, 1.0, [(.034, h), (.034, h + .005), (.012, h + .012), (.0055, h + .030), (.0050, -.045), (.0085, -.038), (.0050, -.031), (.0030, -.026), (0, -.022)])
        elif n == 8:
            # each bell stands with its flange on a small pillar, its screw inside
            pillars(o, d, side, 1.0, h)
        elif n == 10:
            # the board stands leaning in two hooks on its lower edge and rests against two rods behind
            w = WORKS["brass"][10]
            M = leaning((w["width"], w["height"], w["depth"]), LEAN[10])
            b = w["depth"] / 2
            foot(0, .012, [(.062, h), (.062, h + .007), (.020, h + .016), (.0085, h + .030), (.0070, -.016), (0, -.010)])
            rod([M(-.070, -.006, 0), M(.070, -.006, 0)], .0042)
            for x in (-.070, .070):
                rod([M(x, .125, -b - .0035), M(x, -.0045, -b - .0035), M(x, -.0045, b + .0035), M(x, .012, b + .0035)], .0030, 6, side)
                for y, z in ((.125, -b - .0035), (.012, b + .0035)):
                    ball(q, "holders", "hold", at(*M(x, y, z)), .0040, 10, 7)
        elif n == 9:
            # two feet under the lower edge, a rest behind; the sheet itself is not pierced or pressed
            foot(-.020, .004, [(.040, h), (.040, h + .006), (.014, h + .014), (.0065, h + .036), (.0060, -.040), (.0095, -.032), (.0060, -.024), (0, -.018)])
            rod([(-.050, -.022, .0108), (-.035, -.023, .007), (-.020, -.024, .004), (-.005, -.023, .006), (.010, -.022, .0085)], .0034)
            for x, z, low, front, back in ((-.050, .0108, .0026, .0237, .0137), (.010, .0085, .0025, .0144, .0287)):
                rod([(x, -.022, z), (x, .020, z), (x, .046, z), (x, .055, max(z, back - .0030))], .0024, 6, side)
                ball(q, "holders", "hold", at(x, .055, max(z, back - .0030)), .0028, 12, 8)
                rod([(x, low - .0018, z), (x, low - .0018, front + .0016), (x, low + .0010, front + .0030), (x, low + .0045, front + .0032)], .0016, 5, side)
                ball(q, "holders", "hold", at(x, low + .0045, front + .0032), .0019, 10, 7)


def pillars(o, d, side, k, h):
    for x, z, y in ((-.0400, -.0017, .0150), (.0379, .0030, .0122)):
        prof = [(.031, h), (.031, h + .006), (.013, h + .015), (.0085, h + .040), (.0085, y - .036), (.0140, y - .026), (.0095, y - .018), (.0165, y - .008), (.0178, y - .003), (.0170, y), (0, y)]
        turned(q, "holders", "hold", curve([(r * k, v * k) for r, v in prof], 3), o + (side * x + d * z) * k, 18)


def hang(o, d, side, k, base, foot="hold"):
    at = lambda x, y, z: o + (side * x + d * z + UP * y) * k
    rod = lambda pts, w, m=10, up=None: tube(q, "holders", "hold", np.array([at(*p) for p in pts]), w * k, m, up=d if up is None else up)
    z = -.0043
    turned(q, "holders", foot, [(r * k, y * k) for r, y in curve(base, 4)], at(0, 0, z), 22)
    u = np.linspace(-math.pi / 2, math.pi / 2, 13)
    rod([(-.0115, .0154, z), (-.0115, .002, z), *[(.0115 * math.sin(a), -.0115 - .0125 * math.cos(a), z) for a in u], (.0115, .002, z), (.0115, .0154, z)], .0020, 8)
    rod([(-.0135, .0154, z), (0, .0154, z), (.0135, .0154, z)], .0035, 12, UP)
    for x in (-.0135, .0135):
        ball(q, "holders", "hold", at(x, .0154, z), .0046 * k, 14, 9)


def peacocks():
    """The two peacocks of the sheet, four times as large, on the disc above it."""
    d, side = FACE[9], SIDE[9]
    o = POS[9] * [1, 0, 1] - d * .142 + UP * (sphere.SHELF + .326)
    a, h = .2288, .2288
    P = np.array([[o - side * a, o + side * a], [o - side * a + UP * h, o + side * a + UP * h]])
    q.add("holders", "peacocks", P, np.broadcast_to(d, P.shape), np.array([[(0, 0), (2 * a, 0)], [(0, h), (2 * a, h)]]), faces(2, 2), out=d)
    ring = P[[0, 0, 1, 1, 0], [0, 1, 1, 0, 0]]
    for i in range(4):
        tube(q, "holders", "bright", ring[i:i + 2], .0055, 8, up=d)
        ball(q, "holders", "bright", ring[i], .0075, 10, 6)


def larger():
    """The enlargements of the smallest works beside or behind the true pieces."""
    out = []
    for n, (k, _, _, up) in MORE.items():
        w = FLOWER if n == 10 else WORKS["brass"][n]
        d, side, o = FACE[n], SIDE[n], BIG[n] * [1, 0, 1] + UP * (sphere.SHELF + up)
        size = [w["width"], w["height"], w["depth"]]
        lay = lying(size, LARGE_LEAN.get(n, 0))
        lay["shift"] = [v * k for v in lay["shift"]]
        if n == 2:
            hang(o, d, side, k, [(.018, -up / k), (.018, -up / k + .0016), (.0085, -up / k + .004), (.0045, -.035), (.0070, -.031), (.0045, -.028), (0, -.022)], "green")
        elif n == 8:
            pillars(o, d, side, k, -up / k)
        elif n == 11:
            sphere.drum(q, BIG[n], .072, sphere.SHELF + up, "green")
        else:
            M = leaning(size, LARGE_LEAN[n], k)
            at = lambda p: o + side * p[0] + UP * p[1] + d * p[2]
            a, b = size[0] / 2 + .0012, size[2] / 2 + .0004
            y0, y1 = -.0012, size[1] + .0012
            ring = np.array([at(M(x, y, 0)) for x, y in ((-a, y0), (a, y0), (a, y1), (-a, y1), (-a, y0))])
            for i in range(4):
                tube(q, "holders", "bright", ring[i:i + 2], .0085, 8, up=d)
                ball(q, "holders", "bright", ring[i], .0105, 12, 8)
            P = np.array([[at(M(-a, y0, -b)), at(M(a, y0, -b))], [at(M(-a, y1, -b)), at(M(a, y1, -b))]])
            for e in (-1, 1):
                f = P - d * .004 * (e < 0)
                q.add("holders", "hold", f, np.broadcast_to(d * e, P.shape), np.array([[(0, 0), (.15, 0)], [(0, .15), (.15, .15)]]), faces(2, 2), out=d * e)
            foot = o - UP * up
            turned(q, "holders", "hold", curve([(.050, 0), (.050, .007), (.018, .016), (.0080, .034), (.0070, up - .010), (0, up - .006)], 4), foot, 20)
        out.append(dict(spot=n, k=k, id=w["id"], at=o, size=[v * k for v in size], **lay))
    return out


def stands():
    tops = {}
    stand(q, C[0], C[2], .47, .67, 0, None, (), H.az, "stand", "bright", "cast", 48, y0=.28)
    tops[1] = .95
    sphere.great(q, C)
    b = math.radians(155.89)
    d = np.array([math.sin(b), 0, -math.cos(b)])
    sphere.disc(q, None, 1, np.array(C, float), d, np.array([d[2], 0, -d[0]]), 1.09, .60, .28)
    for s in SPHERES:
        sphere.globe(q, s)
        sphere.shelf(q, s)
        sphere.legs(q, s)
        for n, p in s.places().items():
            w = WORKS["brass"].get(n)
            d = FACE[n]
            side = np.array([d[2], 0, -d[0]])
            y = sphere.SHELF + {2: .03, 3: .06, 4: .05, 5: .04, 6: .06, 7: .02, 8: .05, 9: .12, 10: .04, 11: .03}[n]
            r = {2: .042, 3: .12, 4: .085, 5: .165, 6: .15, 7: .11, 8: .075, 9: .08, 10: .080, 11: .034}[n]
            if w:
                sphere.disc(q, s, n, p, d, side, sphere.SHELF, .16)
                sphere.drum(q, POS[n], r, y)
                tops[n] = round(y, 4)
                aim = p + UP * (sphere.SHELF + (.34 if n == 8 else .22) if n in MORE else y + LIFT.get(n, 0) + w["height"] * .45)
<<<<<<< HEAD
                for o, k, tint in ((p + d * 1.55 + side * .75 + UP * 2.45, 64, (1, .92, .80)), (p + d * .50 - side * 1.25 + UP * 2.20, 26, (1, .95, .88))):
=======
                for o, k, tint in ((p + d * 1.55 + side * .75 + UP * 2.45, 34, (1, .92, .80)), (p + d * .50 - side * 1.25 + UP * 2.20, 14, (1, .95, .88))):
>>>>>>> origin/main
                    H.light("work", "SPOT", o, k * KEY.get(n, 1) * float(np.linalg.norm(o - aim)) ** 2, tint, size=.03, to=aim, wide=24, blend=1.0)
    return tops


def metres(weld):
    """Triangles whose skin is pulled long or off its size take it from the axis they face, in metres; shape, light and count stay."""
    def mend(parts):
        P, N, T, L, I = weld(parts)
        a, b, u, v = P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]], T[I[:, 1]] - T[I[:, 0]], T[I[:, 2]] - T[I[:, 0]]
        a, b, u, v = (q.astype(np.float64) for q in (a, b, u, v))
        d = u[:, 0] * v[:, 1] - v[:, 0] * u[:, 1]
        flat = np.abs(d) < 1e-12
        d = np.where(flat, 1, d)[:, None]
        x, y = (a * v[:, 1:] - b * u[:, 1:]) / d, (b * u[:, :1] - a * v[:, :1]) / d
        xx, yy, xy = (x * x).sum(1), (y * y).sum(1), (x * y).sum(1)
        q = np.sqrt((xx - yy) ** 2 + 4 * xy ** 2)
        hi, lo = np.sqrt((xx + yy + q) / 2), np.sqrt(np.maximum(1e-12, (xx + yy - q) / 2))
        bad = flat | (hi / lo > 1.95) | (np.sqrt(hi * lo) > 1.55) | (np.sqrt(hi * lo) < .64)
        if not bad.any():
            return P, N, T, L, I
        k = I[bad].reshape(-1)
        n = np.cross(a, b)[bad]
        axis = np.abs(n).argmax(1)
        side = np.sign(n[np.arange(len(n)), axis]) * (1 if np.median(np.sign(d[~bad])) >= 0 else -1)  # never mirrored against the rest of the skin
        along = np.array([[2, 1], [0, 2], [0, 1]])[axis].repeat(3, 0)
        own = np.take_along_axis(P[k], along, 1) * np.stack([(side * np.array([-1, 1, 1])[axis]).repeat(3), np.array([1, -1, 1])[axis].repeat(3)], 1)
        own = (P[k], N[k], own.astype(T.dtype), L[k], np.arange(len(k)).reshape(-1, 3))
        return weld([(P, N, T, L, I[~bad]), own])
    return mend


def main(export=False):
    web.weld = metres(web.weld)
    walls()
    low_dishes()
    ridges()
    sprues()
    crown()
    ball_and_ring()
    floors()
    day()
    heart()
    tops = stands()
    holders(tops)
    bigs = larger()
<<<<<<< HEAD
    peacocks()
=======
>>>>>>> origin/main
    H.toward("globe", (62, 118), 2.75, (C[0], 1.55, C[2]), 12, 8, "bright")
    rail(q, F, O, F.floor_r - .20, "fence", "cast", "worn", 1.30, posts_n=8)
    spots = [{**w, **POSE.get(w["spot"], {})} for w in works(F, tops, {n: math.degrees(math.atan2(-d[0], -d[2])) + 180 for n, d in FACE.items()}, hold=LIFT)]
    for w in spots:
        if w["spot"] in POS:
            w["x"], w["z"] = float(POS[w["spot"]][0]), float(POS[w["spot"]][2])
    for b in bigs:
        w = next(v for v in spots if v["spot"] == b["spot"])
        spots.append({**w, "id": b["id"], "x": float(b["at"][0]), "y": float(b["at"][1]), "z": float(b["at"][2]), "scale": b["k"], "pose": b["pose"], "shift": b["shift"], "size": b["size"], "large": True})
    circle = lambda p, r, n=24: [[round(float(p[0] + r * math.sin(a)), 3), round(float(p[2] - r * math.cos(a)), 3)] for a in np.linspace(0, TAU, n, endpoint=False)]
    blocked = [dict(what="dais", floor=0, high=.36, poly=circle(C, 1.02))]
    blocked += [dict(what="sphere", floor=0, high=2.0, poly=circle(s.c, s.shelf + .20)) for s in SPHERES]
    foot = math.sqrt(sphere.GREAT["R"] ** 2 - sphere.GREAT["high"] ** 2)
    blocked += [dict(what="shoe", floor=0, high=2.0, poly=circle(np.array(C) + foot * e * np.array([math.sin(math.radians(b)), 0, -math.cos(math.radians(b))]), .31, 12)) for b in sphere.GREAT["planes"] for e in (-1, 1)]
<<<<<<< HEAD
    near = [("wall", .016), ("cap", .012), ("edge2", .05), ("drops", .012), ("ridges", .030), ("dishes", .006), ("sprues", .006), ("highgates", .020), ("hoopcups", .006), ("boss", .007), ("ballring", .003), ("ballcap", .003), ("ball", .0045), ("rod", .003), ("hoop", .0045), ("stays", .005), ("floor", .002), ("lines", .009), ("path", .002), ("dais", .002), ("channel", .004), ("cups", .004), ("rail", .022), ("stands", .003), ("arms", .003), ("holders", .0014), ("great", .002), ("horizon", .002), ("turned-", .002), ("meridian", .0015), ("leaning", .0015), ("polar", .002), ("pole", .002), ("shelf", .003), ("legs", .006), ("foot", .003), ("shoes", .002), ("rivets", .002), ("disc", .0016), ("pointers", .001), ("drums", .001), ("brackets", .003), ("lip", .005), ("outer", .02), ("edge", .01)]
=======
    near = [("wall", .010), ("cap", .010), ("edge2", .05), ("drops", .012), ("ridges", .015), ("dishes", .007), ("sprues", .003), ("highgates", .006), ("hoopcups", .006), ("boss", .007), ("ballring", .003), ("ballcap", .003), ("ball", .0045), ("rod", .003), ("hoop", .0045), ("stays", .005), ("floor", .002), ("lines", .009), ("path", .002), ("dais", .002), ("channel", .004), ("cups", .004), ("rail", .016), ("stands", .003), ("arms", .003), ("holders", .0014), ("great", .002), ("horizon", .002), ("turned-", .002), ("meridian", .0015), ("leaning", .0015), ("polar", .002), ("pole", .002), ("shelf", .002), ("legs", .003), ("foot", .003), ("shoes", .002), ("rivets", .002), ("disc", .0016), ("pointers", .001), ("drums", .001), ("brackets", .003), ("lip", .005), ("outer", .02), ("edge", .01)]
>>>>>>> origin/main
    far = [("great", .015), ("horizon", .02), ("meridian", .022), ("leaning", .022), ("shelf", .020), ("legs", .030), ("foot", .012), ("wall", .06), ("cap", .06), ("outer", .03), ("ridges", .05), ("ball", .010), ("hoop", .012), ("rail", .030), ("stands", .010), ("dais", .01), ("lip", .01), ("edge", .03)]
    # from eight metres on one point is about 8 mm; walls, crown and floor stay as they are, so near and middle may stand side by side
    loose = dict(dishes=.008, cups=.008, stands=.008, rail=.009, drops=.010, sprues=.008, highgates=.010, hoopcups=.010, boss=.010, ballring=.008, ballcap=.008, ball=.006, rod=.010, hoop=.008, stays=.010, dais=.008, lip=.008, arms=.008, holders=.003, brackets=.008)
    middle = [(k, loose.get(k, v)) for k, v in near]
    dense = [("floor", 40), ("stands", 40), ("great", 26), ("horizon", 26), ("turned-", 26), ("meridian", 26), ("leaning", 26), ("polar", 24), ("shelf", 30), ("disc", 30), ("dais", 40), ("rail-panel", 18), ("rail", 20), ("lip", 20), ("wall", 21), ("cap", 16), ("ridges", 14), ("drops", 16), ("ball", 16), ("cups", 22), ("hoopcups", 10), ("lines", 12), ("path", 40), ("arms", 24), ("holders", 40), ("brackets", 24), ("dishes", 24), ("outer", 7), ("edge", 10), ("channel", 16)]
<<<<<<< HEAD
    # drawn and baked at exposure 0: every lamp carries the half stop that the picture was judged with
    for l in H.lights:
        l["power"] *= STOP
=======
>>>>>>> origin/main
    H.finish(spots, dict(tops=tops, blocked=blocked, captures=[{"file": "cap-1.npy", "at": [float(C[0]) + 1.75, 2.2, float(C[2]) + 3.9]}]), near, far, dense, skip=("path", "turned-", "rivets", "drums", "pointers", "disc", "polar", "pole", "shoes", "cups", "lines", "arms", "holders", "brackets", "dishes", "drops", "sprues", "highgates", "hoopcups", "boss", "channel", "stays", "rod", "ballring", "ballcap"), export=export, middle=middle)


if __name__ == "__main__":
    main("web" in sys.argv)
