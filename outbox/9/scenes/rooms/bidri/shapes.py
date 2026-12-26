"""Shapes of the Bidri Bell. `python shapes.py web` also writes room.glb and far.glb."""
import math
import sys

import numpy as np
from scipy.interpolate import PchipInterpolator

import rounds
from form import WORKS
from hall import Hall, faces
from parts import TAU, ball, bead, below, curve, rail, soft, top, tube, turned, unit, works
from ribbon import ALONG, DOOR, HIGH, PANEL, Ribbon, build, spot

CUSP = [k * 45 for k in range(8)]
H = Hall("bidri", cap=6.5, cusps=CUSP, cuts=CUSP, n=96)
F, O, q, C = H.F, H.O, H.q, H.C
R = Ribbon(C)
STOP = 2 ** .5
UP = np.array([0, 1.0, 0])
LAMP, WARM, COOL, CLEAR, SILVER = (1, .80, .56), (1, .90, .77), (.80, .89, 1), (.95, .97, 1), (.60, .78, 1)
SHELF = 1.05
BASE = {2: (.105, .035), 5: (.115, .030), 7: (.060, .170), 3: (.075, .150), 8: (.070, .160)}
# five works stand on columns, each before a black slab: bearing, metres from the middle, column, height. The portrait (10) stands highest and has its place to itself
# number 10 stands outside the beams of the low lamps for the flourish's edge, or its column mirrors one of them as a white streak
ALONE = {9: (334, 5.9, .165, 1.20), 6: (315, 3.5, .21, 1.05), 4: (35, 4.8, .22, 1.08), 10: (215, 4.05, .165, 1.42), 11: (146, 3.4, .165, 1.08)}
LEAF = {10: (.38, 2.75), 11: (.36, 2.40)}  # slabs that differ from the common one: half width, height
KEY = {2: 3.6, 5: 1.25, 7: 1.1, 3: 1.6, 8: .92}  # lamps set so that every work is about 1.2 to 1.6 times as bright as in its own file
ON = {9: 84, 6: 92, 4: 54, 10: 60, 11: 46}
POOL = 7.7  # metres from the middle to where the polished floor ends and the matt border begins
LIFT = {8: -.0203, 9: .055, 11: .040}  # the lowest two centimetres of 8 are a modern pin, that belongs in the stand
MORE = {1: 4, 11: 3.5}
GUARD = (.075, -.075, .205)  # the sword guard itself stands in front, the enlargement behind it and above: metres before the middle of the column, behind it, and the lower edge of the enlargement
TRUE = 1.10
FRONT = spot(0, 1.0)
SIDE = np.array([-FRONT[2], 0, FRONT[0]])
if SIDE @ spot(90, 1.0) < 0:
    SIDE = -SIDE
PLACE, FACE, WAY = {1: np.array(C) + FRONT * .62 + SIDE * .30}, {1: FRONT}, {1: SIDE}
for n, b in ALONG.items():
    i = R.at(b)
    PLACE[n], FACE[n], WAY[n] = R.M[i] - R.N[i] * .035, -R.N[i], R.T[i]
for n, (b, r, _, _) in ALONE.items():
    PLACE[n] = spot(b, r, 0, C)
    d = spot(0, 9.5, 0, C) - PLACE[n]
    FACE[n] = d / np.linalg.norm(d)
    WAY[n] = np.array([-FACE[n][2], 0, FACE[n][0]])
LARGE = np.array(C) - FRONT * .10
OVER = {1: LARGE + np.array([0, 1.02, 0]), 11: PLACE[11] + FACE[11] * GUARD[1] + np.array([0, ALONE[11][3] + GUARD[2], 0])}


def lamp(name, at, aim, k, colour, size=.04, wide=24, blend=1.0, **more):
    at, aim = np.asarray(at, float), np.asarray(aim, float)
    H.light(name, "SPOT", at, k * float(np.linalg.norm(at - aim)) ** 2, colour, size=size, to=aim, wide=wide, blend=blend, **more)


def walls():
    for k in range(8):
        a, b = k * TAU / 8, (k + 1) * TAU / 8
        H.wall("wall", f"dome{k % 4}", a, b, F.lip, F.y1, 8, 44, chart=f"wall{k}")
        H.cap("cap", "cap", a, b, F.y1, 8, 26, chart="cap", at=(7.05, 7.05))
        s = np.linspace(0, float(F.S[-1]) - .5, 40)
        y = F.y_of_s(s)
        c = np.stack([H.at(a, float(F.factor(a)) * r - .004, h) for r, h in zip(F.r(y), y)])
        t = a + H.az
        tube(q, "ribs", "satin", c, np.interp(s, [0, 8, s[-1]], [.050, .036, .020]), 10, up=np.array([math.cos(t), 0, math.sin(t)]), flat=.7)
    H.lip("satin", "ring")


def way():
    """One line of silver from the first door; at the middle it leaves the floor and is the stroke."""
    # polished like still water in the middle, matt along the fence: there the floor would mirror nothing but the evening
    for skin, r in (("floor", np.linspace(0, POOL, 8)), ("satin", np.linspace(POOL, F.floor_r, 4))):
        for a in O.sides:
            P = np.stack([O.rim(k, a, 0) for k in r])
            q.add("floor", skin, P, np.broadcast_to(UP, P.shape), np.stack([P[..., 0] - C[0], C[2] - P[..., 2]], -1), faces(*P.shape[:2]), chart="floor")
    below(q, O, F, "satin", "ring")
    for k in [k for k in q.p if k[0] == "edge2"]:
        q.m[k] = [{**m, "only": "far"} for m in q.m[k]]
    a, e = spot(0, 10.7, 0, C), R.M[0]
    t = R.T[0]
    m = spot(0, 4.2, 0, C)
    g = np.linspace(0, 1, 40)[:, None]
    bow = (1 - g) ** 3 * m + 3 * (1 - g) ** 2 * g * (m - FRONT * 1.0) + 3 * (1 - g) * g * g * (e - t * .75) + g ** 3 * (e + t * .02)
    line = np.concatenate([np.linspace(a, m, 14)[:-1], bow])[:, [0, 2]]
    H.strip("line", "ring", line, .046, .0055, .0035)
    d = np.gradient(line, axis=0)
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    s = np.stack([-d[:, 1], d[:, 0]], 1)
    for o in (-.085, .085):
        n = len(line) - 12
        H.strip("line", "ring", line[:n] + s[:n] * o * np.linspace(1, .62, n)[:, None], np.linspace(.012, .005, n), .0055, .0030)
    a = np.array(CUSP + [0]) * math.pi / 180
    for r, w in ((11.30, .030), (11.20, .010)):
        for k in range(8):
            H.strip("rim", "ring", np.array([H.at(x, float(F.factor(x)) * r)[[0, 2]] for x in (k * TAU / 8, (k + 1) * TAU / 8)]), w, .0055, .0030)
    stars()
    for r, k in zip(np.arange(3.2, 10.6, 1.05), np.linspace(520, 190, 8)):
        o = spot(0, r, 6.4, C)
        H.light("path", "SPOT", o, k, CLEAR, size=.12, to=o * [1, 0, 1], wide=13, blend=1.0, dark=True)


def stars():
    """The same pen once more: from the way a thin line swings out to the fence, follows it and dissolves into stars."""
    rng = np.random.default_rng(12)
    g = np.linspace(0, 1, 90)
    L = np.array([spot(x, y, 0, C)[[0, 2]] for x, y in zip(168 * g ** 1.45, 3.6 + 6.05 * np.sin(g * math.pi / 2) ** 1.05 + .22 * np.sin(g * 11) * g)])
    n = 66
    H.strip("line", "ring", L[:n], np.interp(g[:n], [0, .12, .73], [.014, .036, .005]), .0055, .0030)
    for _ in range(420):
        h = .16 + .84 * rng.random() ** .85
        p = np.array([np.interp(h, g, L[:, 0]), np.interp(h, g, L[:, 1])]) + rng.normal(0, .06 + .55 * h ** 1.5, 2)
        d = p - np.array(C)[[0, 2]]
        if np.linalg.norm(d) / float(F.factor(math.atan2(d[0], -d[1]) - H.az)) < 10.6:
            star(p, float(np.clip(np.exp(rng.normal(math.log(.030), .45)), .013, .075)), rng.uniform(0, TAU))


def star(p, r, turn):
    """Five petals of silver in the floor."""
    k = 5 if r > .024 else 3
    a = np.linspace(0, TAU, 5 * 2 * (k // 2) + 1) + turn
    e = r * (.62 + .38 * np.cos(5 * (a - turn)))
    P = np.stack([np.repeat([[p[0], .0074, p[1]]], len(a), 0), np.stack([p[0] + e * np.sin(a), np.full(len(a), .0066), p[1] - e * np.cos(a)], -1)])
    q.add("line", "ring", P, np.broadcast_to(UP, P.shape), np.stack([np.stack([.3 + 0 * a, .3 + 0 * a], -1), np.stack([.3 + e * np.sin(a), .3 + e * np.cos(a)], -1)]), faces(2, len(a)), out=UP)


def column(at, r, y, skin="satin"):
    """A round column with a silver edge."""
    turned(q, "stands", skin, soft([(r + .022, 0), (r + .022, .030), (r - .012, .10), (r - .020, y * .55), (r - .006, y - .055), (r + .006, y - .022)], .012), at, 72)
    turned(q, "stands", "edge", soft([(r + .006, y - .022), (r + .012, y - .015), (r + .012, y - .005), (r + .004, y)], .003), at, 72)
    turned(q, "stands", "edge", bead(.045, r + .012, .008), at, 72)
    top(q, "stands", skin, r + .004, y, at, n=72)


def middle():
    column(tuple(LARGE), .34, 1.02)
    column(tuple(PLACE[1]), .115, TRUE)
    true = PLACE[1] + UP * (TRUE + .05)
    # the scan of the pandan is warmer and paler than the box itself (photograph: clevelandart.org/art/2020.206): cool, low light from both sides leaves its silver grey and its lines dark
    lamp("work", true + FRONT * 1.2 + SIDE * 1.7 + UP * .95, true, 17, SILVER, wide=16)
    aim = LARGE + UP * (1.02 + .22)
    for e in (-1, 1):
        lamp("work", aim + FRONT * 1.15 + SIDE * e * 2.1 + UP * .95, aim, 21, SILVER, wide=30)
    lamp("edge", aim - FRONT * 1.15 - SIDE * 1.05 + UP * 1.25, aim, 24, SILVER, wide=30)
    return {1: TRUE}


def base(p, r, h):
    turned(q, "bases", "satin", soft([(r + .012, 0), (r + .012, .010), (r, h - .006), (r - .004, h - .002)], .004), p, 40)
    turned(q, "bases", "ring", soft([(r - .004, h - .002), (r - .007, h), (r - .012, h)], .001), p, 40)
    top(q, "bases", "satin", r - .012, h, p, n=40)


def shelf():
    tops = {}
    for n in ALONG:
        w = WORKS["bidri"][n]
        r, h = BASE[n]
        p = PLACE[n] + UP * SHELF
        base(p, r, h)
        tops[n] = round(SHELF + h, 4)
        aim = PLACE[n] + UP * (tops[n] + LIFT.get(n, 0) + w["height"] * .5)
        lamp("work", aim + FACE[n] * 1.25 + WAY[n] * .62 + UP * 1.75, aim, 42 * KEY[n], WARM, wide=21)
        # from behind and from the other side, over the edge of the back: it draws the outline of the work and wakes the silver on the black
        lamp("edge", aim - FACE[n] * .10 - WAY[n] * .95 + UP * 1.25, aim, 21, COOL, wide=30)
    return tops


def alone():
    tops = {}
    for n, (_, _, r, y) in ALONE.items():
        p, d, s = PLACE[n], FACE[n], WAY[n]
        column(tuple(p), r, y)
        slab(p - d * (r + .10), d, s, *LEAF.get(n, ()))
        tops[n] = y
        aim = p + UP * (y + LIFT.get(n, 0) + WORKS["bidri"][n]["height"] * .5)
        if n == 11:
            aim = p + UP * (y + .19)
        lamp("work", aim + d * 1.15 + s * .55 + UP * 1.75, aim, ON[n], LAMP if n != 10 else WARM, wide=16)
        lamp("edge", aim - d * .05 - s * .95 + UP * 1.25, aim, 24, COOL, wide=26)
        # low and from both sides: the line round the strip mirrors them to whoever stands at the door
        for e in (-1, 1):
            lamp("strip", p + s * e * 2.0 + d * .7 + UP * 1.45, p - d * (r + .10) + UP * 1.35, 4 if n == 10 else 13, CLEAR, wide=44, size=.10)
    return tops


def slab(p, d, s, w=.36, h=2.25, t=.020):
    """A short stroke of the same pen: a black strip behind the work with a thin foot, widest at the work, that ends in a point, bent forward and aside and has a line of silver round it."""
    g = np.linspace(0, 1, 34)
    y = h * (g - .10 * np.clip((g - .62) / .38, 0, 1) ** 2.2)
    z = .30 * np.clip((g - .52) / .48, 0, 1) ** 2.2 - .05 * np.sin(g * math.pi)
    v = w * PchipInterpolator([0, .25, .56, .80, .93, 1], [.30, .55, 1, .62, .24, .03])(g)
    M = p + d * z[:, None] + UP * y[:, None] + s * (.20 * np.clip((g - .55) / .45, 0, 1) ** 2)[:, None]
    T = np.gradient(M, axis=0)
    T /= np.linalg.norm(T, axis=1, keepdims=True)
    N = np.cross(s, T)
    N *= np.sign((N @ d).sum())
    u = np.linspace(-1, 1, 5)
    for k, o in ((0, 1), (-t, -1)):
        P = M[:, None] + s * (v[:, None] * u)[..., None] + N[:, None] * k
        q.add("stands", "satin", P, np.broadcast_to(N[:, None] * o, P.shape), np.stack([v[:, None] * u + w, np.broadcast_to(h * g[:, None], P.shape[:2])], -1), faces(len(g), len(u)), out=o * d)
    m = M - N * t / 2
    tube(q, "stands", "edge", np.concatenate([m - s * v[:, None], (m[-1] + s * (v[-1] * np.linspace(-1, 1, 7)[1:-1])[:, None]), (m + s * v[:, None])[::-1]]), t * .50, 8, up=d)


def holder():
    """The applique leans in two hooks against a rest."""
    n = 9
    d, s = FACE[n], WAY[n]
    o = PLACE[n] + UP * ALONE[n][3]
    at = lambda x, y, z: o + s * x + UP * y + d * z
    rod = lambda pts, w: tube(q, "holders", "satin", np.array([at(*p) for p in pts]), w, 8, up=s)
    for x in (-.055, .055):
        rod([(x, 0, -.030), (x, .040, -.030), (x, LIFT[n] + .130, -.046)], .0032)
        rod([(x, LIFT[n] - .004, -.034), (x, LIFT[n] - .004, .030), (x, LIFT[n] + .012, .034)], .0026)
        ball(q, "holders", "satin", at(x, LIFT[n] + .012, .034), .0034, 10, 7)


def guard():
    """The sword guard and its enlargement stand upright on their edge, each in two thin forks of black metal."""
    n = 11
    w = WORKS["bidri"][n]
    d, s = FACE[n], WAY[n]
    o = PLACE[n] + UP * ALONE[n][3]
    for k, z, y, t in ((1, GUARD[0], LIFT[n], .0017), (MORE[n], GUARD[1], GUARD[2], .0040)):
        a, b = w["width"] * k * .26, w["depth"] * k / 2 + t
        e = w["height"] * k * EDGE
        for x in (-a, a):
            at = lambda q, v: o + s * x + UP * v + d * (z + q)
            tube(q, "holders", "satin", np.array([at(-b, 0), at(-b, y * .6), at(-b, y + e), at(-b, y + w["height"] * k * .42)]), t, 8, up=s)
            tube(q, "holders", "satin", np.array([at(-b, y + e - t), at(0, y + e - t * 1.2), at(b, y + e - t), at(b, y + e + w["height"] * k * .055)]), t, 8, up=s)
            ball(q, "holders", "satin", at(b, y + e + w["height"] * k * .055), t * 1.25, 10, 7)


EDGE = .012  # the lower edge curves: at the forks it is this part of the height above the lowest point


def lights():
    at = lambda b, r, y: spot(b, r, y, C)
    # the making: from inside over the middle, and from the door side along the raw metal
    lamp("make", at(30, .95, 2.9), at(44, 2.62, .40), 26, CLEAR, wide=66, size=.2)
    lamp("make", at(88, .95, 2.9), at(92, 3.35, .60), 30, CLEAR, wide=60, size=.2)
    lamp("make", at(20, 7.6, 3.4), at(62, 2.8, .45), 20, CLEAR, wide=26, size=.3)
    # low over the middle, so that the silver on the back throws the light to whoever stands at the door or in the middle
    for b, k in ((140, 19), (170, 17), (200, 10), (230, 19), (262, 20)):
        lamp("wash", at(b, .9, 3.0), at(b, 6.9, 1.45), k, CLEAR, wide=40, size=.6)
    # the flourish: its face from the middle, its edges from the door side
    lamp("flourish", at(270, 1.6, 3.4), at(300, 5.9, 1.7), 11, CLEAR, wide=50, size=.25)
    lamp("flourish", at(345, 8.4, 4.2), at(306, 5.7, 2.6), 20, CLEAR, wide=40, size=.3)
    # these four stand where the edge of the flourish mirrors them to whoever stands at the door: one line of light
    for b, r, y, k, to, w in ((270, 9.0, 4.0, 10, (299, 5.9, 2.8), 30), (195, 5.0, .5, 45, (320, 4.85, 3.6), 26), (225, 7.8, .5, 60, (304, 5.75, 1.7), 20), (300, 9.0, 5.2, 38, (316, 5.4, 3.35), 34)):
        lamp("rimlight", at(b, r, y), at(*to), k, CLEAR, wide=w, size=.12)
    # one lamp over the far side of the middle: the line on the floor carries its light to the door
    lamp("line", at(180, 1.9, 3.9), at(0, 4.6, 0), 1.6, CLEAR, wide=40, size=.3)
    # two sides of the dome, lit from behind the stroke; the rest only glimmers
    for b, k in ((155.9, 9), (245.9, 7)):
        lamp("field", at(b, 7.75, .9), at(b, 9.3, 7.4), k, (.90, .95, 1), size=.7, wide=54)
    # the black shows by its sheen: eight broad sheets turned to the dome, and one over the middle that lights but is not mirrored, or the lid of the pandan would show it
    for k in range(8):
        b = 22.5 + k * 45
        # the two beside the flourish stand only two metres from its silver: they light, but do not mirror in it
        H.light("dome", "AREA", at(b, 3.4, 3.3), 232, (.86, .92, 1), size=3.0, to=at(b, 7.4, 9.4), spread=135, **(dict(dark=True) if 270 < b < 350 else {}))
    H.light("floor", "AREA", at(0, 0, 6.6), 275, (.90, .94, 1), size=5.0, to=at(0, 0, 0), spread=175, dark=True)


def blocked():
    out = []
    end = int(np.argmax(R.low > 2.05))
    k = np.linspace(R.at(17), end, 13).astype(int)
    for a, b in zip(k[:-1], k[1:]):
        i = np.unique(np.linspace(a, b, 6).astype(int))
        w = (R.d[i] / 2 + np.array([R.flare(j) for j in i]) + .10)[:, None]
        P = np.concatenate([R.M[i] - R.N[i] * w, (R.M[i] + R.N[i] * (R.d[i, None] / 2 + .16))[::-1]])
        out.append(dict(what="stroke", floor=0, high=2.0, poly=[[round(float(x), 3), round(float(z), 3)] for x, _, z in P]))
    for n, (_, _, r, _) in ALONE.items():
        P = [PLACE[n] + WAY[n] * x + FACE[n] * z for x, z in ((-.39, -r - .19), (.39, -r - .19), (.39, -r - .08), (r + .03, 0), (r * .6, r + .03), (-r * .6, r + .03), (-r - .03, 0), (-.39, -r - .08))]
        out.append(dict(what=f"stand {n}", floor=0, high=2.3, poly=[[round(float(v[0]), 3), round(float(v[2]), 3)] for v in P]))
    p = [np.array(C) + FRONT * f + SIDE * e for f, e in ((-.52, -.26), (-.28, -.46), (.10, -.46), (.62, -.02), (.82, .14), (.82, .46), (.62, .50), (.10, .50), (-.28, .46), (-.52, .26))]
    return out + [dict(what="columns", floor=0, high=1.7, poly=[[round(float(v[0]), 3), round(float(v[2]), 3)] for v in p])]


def behind(p):
    """The way from the visitor to the wall: behind a work's stand away from the side it shows, elsewhere outwards."""
    n = min(PLACE, key=lambda k: np.hypot(*(PLACE[k] - p)[[0, 2]]))
    return -FACE[n] if np.hypot(*(PLACE[n] - p)[[0, 2]]) < 1.0 else (p - np.array(C)) * [1, 0, 1]


def main(export=False):
    walls()
    way()
    build(q, R)
    tops = middle() | shelf() | alone()
    holder()
    guard()
    lights()
    rail(q, F, O, F.floor_r - .20, "jali", "ring", "satin", 1.30, posts_n=8)
    F.stands = [{**s, "x": float(PLACE[n][0]), "z": float(PLACE[n][2])} for s in F.stands for n in [int(s["id"].split("-")[-1])] if n in PLACE]
    spots = works(F, tops, {n: math.degrees(math.atan2(-d[0], -d[2])) + 180 for n, d in FACE.items()}, hold=LIFT)
    for n, k in MORE.items():
        w = next(v for v in spots if v["spot"] == n)
        if n == 11:
            w["x"], w["z"] = (float(v) for v in (PLACE[n] + FACE[n] * GUARD[0])[[0, 2]])
        spots.append({**w, **dict(zip("xyz", map(float, OVER[n]))), "scale": k, "size": [v * k for v in w["size"]], "large": True})
    near = [("wall", .012), ("cap", .012), ("edge2", .05), ("ribs", .006), ("ribbon-edge", .0008), ("ribbon", .0006), ("line", .003), ("rim", .003), ("floor", .002), ("rail", .016), ("stands", .0012), ("bases", .0006), ("holders", .0008), ("lip", .005), ("outer", .02), ("edge", .01), ("lid", .002), ("boss", .006)]
    far = [("wall", .06), ("cap", .06), ("outer", .03), ("ribs", .03), ("ribbon", .010), ("rail", .030), ("stands", .010), ("lip", .01), ("edge", .03), ("line", .01)]
    dense = [("floor", 40), ("ribbon", 40), ("stands", 36), ("bases", 40), ("holders", 30), ("rail-panel", 18), ("rail", 20), ("lip", 18), ("wall", 20), ("cap", 14), ("ribs", 12), ("line", 24), ("rim", 14), ("outer", 7), ("edge", 10)]
    level = dict(dense)
    rounds.calm(q, behind, ("stands", "bases", "holders"), level)
    rounds.calm(q, behind, ("ribs",), level, points=24)
    # drawn and baked at exposure 0: every lamp carries the half stop that the picture was judged with
    for l in H.lights:
        l["power"] *= STOP
    H.finish(spots, dict(tops=tops, blocked=blocked(), captures=[{"file": "cap-1.npy", "at": [float(v) for v in spot(200, 2.2, 1.9, C)]}]), near, far, dense, skip=("bases", "holders", "rim", "boss"), export=export, turn=9)
    print("live lamps", sum(l["name"] in LIVE for l in H.lights), "of", len(H.lights))


LIVE = ("work", "edge", "strip", "make", "wash", "flourish", "rimlight", "line", "field", "dome", "floor")


if __name__ == "__main__":
    main("web" in sys.argv)
