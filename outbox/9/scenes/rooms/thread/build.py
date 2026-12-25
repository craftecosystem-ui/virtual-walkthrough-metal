import math
import sys

import numpy as np

import greats
from base import C, CORE, F, H, MOULD, NET, O, PLACE, SPOTS, UP, XYZ, at, frame, q, ray
from form import WORKS
from parts import TAU, curve, faces, rail, soft, top, tube, turned, unit, way, works
from skins import paint

WARM = (1, .95, .88)


def walls():
    s = np.linspace(0, float(F.S[-1]), 64)
    y = F.y_of_s(s)
    y[0] = F.lip
    for k in range(4):
        a = np.linspace(TAU / 4 * k, TAU / 4 * (k + 1), 49)
        A, Y, P = F.grid(a, y)
        N = H.inward(P)
        N[-1] = [0, -1, 0]
        q.add("wall", "wall", P, N, np.stack([(A - a[0]) * 9, np.repeat(s[:, None], 49, 1)], -1), faces(*P.shape[:2]), chart=f"wall{k}")


def one_thread():
    """One thread: inlaid in the floor from door to door, up the wall in one long coil, out from under the crown and down into the mould."""
    turns, y0, y1 = 4.6, F.lip + .10, F.lip + F.high - 1.1
    t = np.linspace(0, 1, 900)
    s = F.s(y0) + (F.s(y1) - F.s(y0)) * t
    y = F.y_of_s(s)
    a = math.radians(330) - H.az + TAU * turns * t
    P = np.stack([H.at(x, float(F.factor(x)) * float(F.r(h)) - .05, h) for x, h in zip(a, y)])
    tube(q, "thread", "bronze", P, .055, 8, up=UP)
    c = frame(MOULD)[0]
    e = P[-1] - c                                         # inwards under the crown in the same turn, then straight down
    k = np.linspace(0, 1, 60)[1:]
    r, f, h = math.hypot(e[0], e[2]) * (1 - k) ** 1.3, math.atan2(e[0], -e[2]) + TAU * .7 * k, y1 + .25 * np.sin(k * math.pi) - .3 * k ** 6
    L = np.concatenate([P[-1:], np.stack([c[0] + r * np.sin(f), h, c[2] - r * np.cos(f)], -1)])
    tube(q, "thread", "bronze", L, .055, 8, up=UP)
    v = np.linspace(L[-1][1], 4.2, 12)
    tube(q, "stream", "hot", np.stack([0 * v + c[0], v, 0 * v + c[2]], -1), np.linspace(.050, .022, 12), 8)
    # on the floor: from the wall round past both doors to the mould
    w = np.linspace(0, 1, 260)
    r = 9.4 - 7.2 * w ** 1.6
    b = np.radians(330 - 40) - H.az - TAU * 1.25 * w
    H.strip("inlay", "bronze", np.stack([H.at(x, k)[[0, 2]] for x, k in zip(b, r)]), .075, 0, lift=.003)


def floors():
    for a in O.sides:
        r = np.linspace(0, F.floor_r, 10)
        P = np.stack([O.rim(x, a, 0.0) for x in r])
        N = np.zeros_like(P)
        N[..., 1] = 1
        q.add("floor", "floor", P, N, np.stack([P[..., 0] - C[0], C[2] - P[..., 2]], -1), faces(*P.shape[:2]), chart="floor")


def saucers():
    for n, (b, u, w, y) in SPOTS.items():
        p = XYZ[n]
        k = WORKS["thread"].get(n)
        r = max(.11, .5 * math.hypot(k["width"], k["depth"]) + .05)
        turned(q, "holder", "body", curve([(.026, -.05), (r * .6, -.040), (r, .004), (r + .010, .014), (r, .022), (r - .024, .003)], 3), p, 40)
        top(q, "felt", "felt", r - .02, 0, p, n=40)
        tube(q, "holder", "body", way([p - UP * .045, p - UP * .30 - frame(b)[1] * .06, at(b, u * .7, w - .45, y - .55)], 6), .024, 8)
        aim = p + UP * k["height"] * .5
        lamp = at(b, u * .8 + (.30 if u <= 0 else -.30), *{MOULD: (.98, 2.42), CORE: (.88, 1.92), NET: (.88, 1.96)}[b])   # hidden behind the upper edge of the window
        d = float(np.linalg.norm(aim - lamp))
        H.light("work", "SPOT", lamp, 150 * d * d, WARM, size=.03, to=aim, wide=26, blend=.9)


def light():
    H.channel(10.3, "trough")
    n = 72
    for i in range(n):
        a = (i + .5) * TAU / n
        H.light("foot", "AREA", H.at(a, 10.3, .02), 1.0, (1, .66, .38), size=(TAU * 10.3 / n, .12), to=H.at(a, 11.2, 3.4), spread=140)
    rail(q, F, O, F.floor_r - .16, "wall", "body", "body", 1.6, posts_n=10)
    c = frame(MOULD)[0]
    H.light("melt", "POINT", c + UP * 4.45, 160, (1, .52, .20), size=.25)
    for b, k, h in ((MOULD, 900, 5.6), (CORE, 420, 4.6), (NET, 420, 4.6)):
        for e in (-1, 1):                                 # from the front, high and to either side: for the threads
            H.light("great", "SPOT", at(b, e * 2.6, 3.4, h), k * (1 if e > 0 else .45), WARM, size=.10, to=at(b, 0, .3, 1.7), wide=44, blend=.8)
        H.light("inside", "POINT", at(b, 0, .1, {MOULD: 2.6, CORE: 2.05, NET: 2.2}[b]), 2, WARM, size=.1)
    H.light("back", "SPOT", at(NET, 0, -.95, .55), 60, (1, .80, .55), size=.1, to=at(NET, 0, -.2, 1.9), wide=120, blend=.8)
    for i in range(24):                                   # what makes the one thread shine: narrow light along the wall
        a = TAU * (i + .5) / 24
        H.light("coil", "AREA", H.at(a, 7.2, 2.6), 9, (1, .80, .55), size=(1.6, .20), to=H.at(a, 9.5, 9.0), spread=110)


if __name__ == "__main__":
    if "shapes" not in sys.argv:
        paint()
    walls()
    H.band = .06
    floors()
    H.lip("body", "bronze")
    one_thread()
    greats.mould()
    greats.core()
    greats.net()
    saucers()
    light()
    tops = {n: float(p[1]) for n, p in XYZ.items()}
    shown = works(F, tops)
    face = {n: 180 - PLACE[SPOTS[n][0]][2] for n in SPOTS}
    for w in shown:
        w["turn"] = face[w["spot"]]
    near = [("wall", .006), ("thread", .003), ("threads", .002), ("wax", .002), ("net", .002)]
    far = [("wall", .05), ("thread", .02), ("threads", .02), ("wax", .02), ("net", .02), ("clay", .02), ("ball", .02)]
    dense = [("wall", 12), ("floor", 34), ("thread", 8), ("clay", 30), ("hollow", 24), ("felt", 200)]
    H.finish(shown, dict(tops=tops), near, far, dense, export=True)
