import math

import numpy as np

from base import C, FAR, GROUPS, SPOTS, H, drop, q
from form import WORKS
from parts import TAU, faces, normals, spun, torus, tube, turned, unit, way

PI = math.pi
UP = np.array([0, 1.0, 0])
ONE = WORKS["gold"][110]
WORKS["gold"][7].update(width=.0655, height=.0329, depth=.0495)
WIDE, TALL, LOW = .41, 1.14, 1.05
SHELF = 1.34
LARGE = {5: 13, 6: 3, 7: 3, 8: 4, 9: 5, 10: 12, 11: 6}
LEAN = {2: 17, 5: 20, 8: 12, 9: 12, 10: 12}
LEAN_LARGE = {5: 12, 6: -25, 7: -25, 8: 12, 9: 12, 10: 12}
LIFT = {10: .003}
FORM = {4: (.70, 1.50, .52, .84)}
LAMP = {2: .50, 3: 2.6, 4: 1.7, 5: .90, 8: 3.0, 9: .36, 10: .95}
SINK = {6: .00538, 7: .0015}
THREE = [(.52, -.84, 2.50), (1.10, -.62, 2.46), (1.60, 0, 2.43), (1.65, .60, 2.41), (1.45, 1.35, 1.80), (.98, 1.95, .78), (.48, 2.23, .26), (0, 2.30, .16)]
FOUR = [(.50, -1.14, 2.50), (1.07, -.96, 2.46), (1.92, -.45, 2.45), (2.46, .30, 2.43), (2.50, 1.0, 2.41), (2.18, 1.80, 1.80), (1.48, 2.50, .78), (.74, 2.85, .26), (0, 2.93, .16)]


def frame(b):
    a = math.radians(b)
    out, side = np.array([math.sin(a), 0, -math.cos(a)]), np.array([math.cos(a), 0, math.sin(a)])
    return lambda u, w, y: np.array([C[0], 0, C[2]]) + (FAR + w) * out + u * side + y * UP


def carried(L):
    T = np.gradient(L, axis=0)
    T /= np.linalg.norm(T, axis=1, keepdims=True)
    A, v = np.zeros_like(L), UP
    for i in range(len(T)):
        v = unit(v - T[i] * (v @ T[i]))
        A[i] = v
    return T, A, np.cross(T, A)


def bud(at, axis, size=1.0):
    z = unit(axis)
    x = unit(np.cross(UP, z))
    y = np.cross(z, x)
    spun(q, "collar", "gold", np.array([(.045, -.05), (.082, -.015), (.082, .010), (.045, .045)]) * size, at, z, 14)
    spun(q, "collar", "grains", np.array([(.045, .045), (.100, .13), (.118, .21), (.090, .33), (.030, .43), (0, .455)]) * size, at, z, 14)
    v, u = np.linspace(0, 1, 6), np.linspace(-1, 1, 5)
    r = np.interp(v, [0, .2, .45, .7, 1], [.052, .118, .150, .145, .185]) * size
    l = np.interp(v, [0, .2, .45, .7, 1], [.040, .10, .19, .28, .365]) * size
    w = TAU / 12 * 1.12 * np.array([.9, 1, 1, .80, .45, 0])
    for i in range(6):
        a = TAU * i / 6 + w[:, None] * u[None]
        R = (r[:, None] * (1 - .10 * u[None] ** 2))[..., None]
        d = np.cos(a)[..., None] * x + np.sin(a)[..., None] * y
        P = at + R * d + l[:, None, None] * z
        N = normals(P)
        N = N * np.where(np.einsum("ijk,ijk->ij", N, d) < 0, -1.0, 1.0)[..., None]
        N[-1] = N[-2]
        q.add("collar", "wire", P, N, np.stack([R[..., 0] * a, np.repeat(l[:, None], 5, 1)], -1), faces(6, 5))


def link(a, b, up):
    a, b = np.asarray(a, float), np.asarray(b, float)
    m, h, s = (a + b) / 2, np.linalg.norm(b - a) / 2 + .012, unit(np.cross(b - a, up))
    g = np.linspace(0, TAU, 11)
    tube(q, "collar", "gold", m + np.cos(g)[:, None] * unit(b - a) * h + np.sin(g)[:, None] * s * .030, .010, 4, up=up, closed=True)


def collar(b, spots):
    at = frame(b)
    half = FOUR if len(spots) == 4 else THREE
    P = np.array([at(*p) for p in half] + [at(-u, w, y) for u, w, y in half[-2::-1]])
    L = way(P, 9)
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(L, axis=0), axis=1))]
    size = lambda g: .60 + .62 * np.sin(np.clip(g / s[-1], 0, 1) * PI) ** 1.3
    e = np.linspace(0, s[-1], 2000)
    c = np.r_[0, np.cumsum(.5 * (1 / size(e[1:]) + 1 / size(e[:-1])) * np.diff(e))]
    n = int(c[-1] / .106)
    turn = np.linspace(0, c[-1], n)
    g = np.interp(turn, c, e)
    L = np.stack([np.interp(g, s, L[:, i]) for i in range(3)], 1)
    k = size(g)
    T, A, B = carried(L)
    q.only = "far"
    m = np.unique(np.r_[np.arange(0, n, 7), n - 1])
    tube(q, "collar", "gold", L[m], .105 * k[m], 4, up=A[m])
    q.only = "near"
    for j in range(3):
        f = turn / .90 * TAU + j * TAU / 3
        tube(q, "collar", "grains" if j == 0 else "wire", L + (.056 * k)[:, None] * (np.cos(f)[:, None] * A + np.sin(f)[:, None] * B), .060 * k, 5, up=A)
    for i in (int(np.argmin(abs(g / s[-1] - .33))), int(np.argmin(abs(g / s[-1] - .67)))):
        spun(q, "collar", "scroll", np.array([(.10, -.085), (.130, -.070), (.130, .070), (.10, .085)]) * [k[i], 1], L[i], T[i], 14)
        for e in (-1, 1):
            spun(q, "collar", "gold", np.array([(.128, -.014), (.144, 0), (.128, .014)]) * [k[i], 1], L[i] + e * .072 * T[i], T[i], 14)
    q.only = None
    for e, t in ((0, -T[0]), (-1, T[-1])):
        bud(L[e], t + .45 * UP)
    for e in (-1, 1):
        p = at(e * .50, half[-2][1] + .02, 0)
        turned(q, "collar", "gold", [(.20, 0), (.20, .025), (.13, .05), (.16, .10), (.10, .14)], p, 16)
    low = L[L[:, 1] < 2.0]
    d = unit(np.gradient(low, axis=0) * [1, 0, 1])
    o = np.stack([-d[:, 2], 0 * d[:, 0], d[:, 0]], 1) * .16
    ring = np.concatenate([(low + o)[::3], (low - o)[::-1][::3]])[:, [0, 2]]
    middle = [n_ for n_, (u, _w) in spots.items() if u == 0]
    hooks = {}
    for n_, (u, w) in spots.items():
        x, z = SPOTS[n_]
        if n_ in middle:
            e = np.linspace(-1, 1, 13)
            Q = np.array([at(v * .50, half[0][1] + (w - half[0][1]) * (1 - v * v), 2.34 + .15 * v * v) for v in e])
            tube(q, "collar", "rope", Q, .017, 5)
            hooks[n_] = np.array([x, 2.335, z])
        else:
            i = int(np.argmin(np.hypot(L[:, 0] - x, L[:, 2] - z)))
            a = np.linspace(0, TAU, 15)
            tube(q, "collar", "gold", L[i] + .125 * k[i] * (np.cos(a)[:, None] * A[i] + np.sin(a)[:, None] * B[i]), .013, 5, up=T[i], closed=True)
            hooks[n_] = np.array([x, L[i, 1] - .125 * k[i], z])
    return hooks, [[round(float(v), 3) for v in p] for p in ring]


def lying(size, lean, sink=0):
    w, h, d = size
    a = math.radians(lean)
    pose = [[1, 0, 0], [0, math.cos(a), math.sin(a)], [0, -math.sin(a), math.cos(a)]]
    return dict(pose=pose, shift=[0, d / 2 * abs(math.sin(a)) - sink, h / 2 * math.sin(a)]), (w, h * math.cos(a) + d * abs(math.sin(a)), d * math.cos(a) + h * abs(math.sin(a)))


def easel(at, out, side, size, lean, thick, lip=.14, high=.55, sink=0):
    w, h, d = size
    a = math.radians(lean)
    s, c = math.sin(a), math.cos(a)
    m = h / 2 * s
    Q = [(d / 2 * c + m + thick, d * s + lip * h), (d / 2 * c + m + thick, thick), (-d / 2 * c + m - thick, thick * .6), (-d / 2 * c + m - thick - high * h * s, high * h * c)]
    if a < 0:
        f, b = d / 2 * c + m, -d / 2 * c + m
        Q = [(f + thick - lip * h * s, lip * h * c + thick), (f + thick, 0), (b, -d * s - sink - thick), (b - thick, 0)]
    for e in (-1, 1):
        tube(q, "holder", "wire", np.array([at - out * z + UP * y + side * e * .27 * w for z, y in Q]), thick, 4, up=side)


def screw(at, out, side, size, lean, k):
    a = lying(size, lean)[0]
    x, y, z = np.array(a["pose"]) @ np.array([0, .0305, -.0066]) * k + a["shift"]
    b = z - .005 * k
    tube(q, "holder", "wire", np.array([at - out * v + UP * u for v, u in ((b, 0), (b, y - .002 * k), (b + .0012 * k, y), (z, y))]), .0016 * k, 6, up=side)


class Oval:
    def __init__(self, q, at, out, flat):
        self.q, self.at, self.out, self.flat = q, at, out, flat

    def add(self, name, skin, P, N, T, F):
        o, k = self.out, self.flat
        P = P - ((P - self.at) @ o)[..., None] * o * (1 - k)
        N = N + (N @ o)[..., None] * o * (1 / k - 1)
        self.q.add(name, skin, P, N / np.maximum(np.linalg.norm(N, axis=-1, keepdims=True), 1e-9), T, F)


def rail_of(at, out, side, size, lean):
    w, h, d = size
    a = math.radians(lean)
    s, c = math.sin(a), math.cos(a)
    f, t = h / 2 * s, .0011
    for z, y in ((d / 2 * c + f + t, d * s + .0022), (d / 2 * c + f - .0016, -.0011), (-d / 2 * c + f - .42 * h * s - t, .42 * h * c)):
        tube(q, "holder", "wire", np.array([at - out * z + UP * y + side * e * .54 * w for e in (-1, 1)]), t, 5, up=UP)
    for e in (-1, 1):
        tube(q, "holder", "wire", np.array([at - out * z + UP * y + side * e * .54 * w for z, y in ((d / 2 * c + f + t, d * s + .0022), (d / 2 * c + f + t, -.002), (-d / 2 * c + f - .42 * h * s - t, -.002), (-d / 2 * c + f - .42 * h * s - t, .42 * h * c))]), t, 4, up=side)


def cradle(at, out, side, k):
    z = np.linspace(-.0095, .0065, 6)
    for e in (-1, 1):
        tube(q, "holder", "wire", np.array([at - out * v * k + UP * k * (.0133 - math.sqrt(.0133 ** 2 - (v + .0015) ** 2) - .0003) + side * e * .0036 * k for v in z]), .0008 * k, 4, up=side)


def sheet(o, side, out, k, rise, off, swell, skin, face, TALL, WIDE):
    t = np.linspace(PI, 0, 11)
    w, v = drop(t, .0, TALL, WIDE)
    w[0] = w[-1] = 0
    x = np.linspace(-1, 1, 5)
    s = ((1 - x[None] ** 2) * np.sin(np.linspace(0, PI, 11))[:, None] ** .5)[..., None]
    X, Y = k * w[:, None] * x, np.repeat(k * v[:, None] + rise, 5, 1)
    Q = o + side * X[..., None] + UP * Y[..., None] + out * (swell * s + off)
    M = normals(Q)
    M = M * np.where(np.einsum("ijk,k->ij", M, out * face) < 0, -1.0, 1.0)[..., None]
    M[np.linalg.norm(M, axis=-1) < .5] = out * face
    q.add("shrine", skin, Q, M, np.stack([X * .41 / WIDE + .45, Y * 1.14 / TALL + .03] if skin == "openwork" else [X + .45, Y + .03], -1), faces(11, 5))


def pendant(n, w, hook, to):
    out = np.array([math.sin(to), 0, -math.cos(to)])
    side = np.cross(out, UP)
    x, z = SPOTS[n]
    c = np.array([x, 0, z])
    LOW, TALL, WIDE, SHELF = FORM.get(n, (globals()["LOW"], globals()["TALL"], globals()["WIDE"], globals()["SHELF"]))
    size = np.array([w["width"], w["height"], w["depth"]])
    lay, box = lying(size, LEAN.get(n, 0))
    k = LARGE.get(n)
    big = np.array([ONE["width"], ONE["height"], ONE["depth"]] if n == 10 else size) * (k or 0)
    lay2, big_box = lying(big, LEAN_LARGE.get(n, 0), SINK.get(n, 0) * (k or 0))
    first = max(.045, box[2] + .024)
    deep = first + (big_box[2] + .02 if k else .02)
    front, back = -deep / 2, deep / 2
    r = max(.085, deep / 2 + .015, .5 * box[0] + .02, .36 * big_box[0])
    y = SHELF
    plane = c + out * (back + .035)
    o = plane + UP * LOW
    g = np.linspace(0, TAU, 27)
    a, v = drop(np.minimum(g, TAU - g), .0, TALL, WIDE)
    P = o + side * (np.where(g > PI, -1, 1) * a)[:, None] + UP * v[:, None]
    tube(q, "shrine", "rope", P, .030, 5, up=out, closed=True)
    sheet(o, side, out, 1, 0, -.004, .045, "velvet", -1, TALL, WIDE)
    sheet(o, side, out, 1, 0, .004, .045, "lac", 1, TALL, WIDE)
    sheet(o, side, out, .985, .004, .026, .050, "openwork", 1, TALL, WIDE)
    top = o + UP * (TALL + .03)
    turned(q, "shrine", "gold", [(0, -.03), (.030, -.015), (.038, .01), (.018, .035), (0, .045)], top, 10)
    link(top + UP * .035, hook, out)
    g = .72 if n == 4 else 1
    turned(q, "holder", "gold", [(0, -.17 * g), (.018, -.155 * g), (.012, -.13 * g), (r * .35, -.075), (r * .90, -.030), (r, -.018), (r, -.004)], c + UP * y, 18)
    turned(q, "holder", "felt", [(r, -.004), (r - .008, 0), (0, 0)], c + UP * y, 18)
    small = c + out * (front + first / 2) + UP * (y + LIFT.get(n, 0))
    large = None
    if n == 8:
        screw(small, out, side, size, LEAN[n], 1)
    if n in (2, 5, 9):
        easel(small, out, side, size, LEAN[n], max(.0009, .02 * size[1]))
    if n == 10:
        rail_of(small, out, side, size, LEAN[n])
    if n == 11:
        cradle(small, out, side, 1)
    if n == 4:
        turned(q, "holder", "wire", [(.052, 0), (.052, .020), (.047, .024), (.044, .020)], small, 20)
        m = small + UP * .553
        torus(q, "holder", "wire", m, .0215, .0045, 0, 18, 5)
        tube(q, "holder", "wire", np.array([m + out * .022, plane + UP * (y + .553) + out * .045]), .006, 5, up=UP)
    if k:
        m = c + out * (back - .01 - big_box[2] / 2)
        high = box[1] + LIFT.get(n, 0) + .030
        f = max(.030, min(.42 * big_box[0], .11))
        away = float((m - small) @ out) - box[2] / 2 - .010
        foot = Oval(q, m, out, min(1, away / (f + .004)))
        turned(foot, "holder", "felt", [(min(f * .9, r - .004), 0), (f * .8, high * .5), (f, high - .010)], m + UP * y, 14)
        turned(foot, "holder", "gold", [(f, high - .010), (f + .004, high - .005), (f, high)], m + UP * y, 14)
        turned(foot, "holder", "felt", [(f, high), (0, high + .0005)], m + UP * y, 14)
        large = m + UP * (y + high)
        print("enlargement", n, "clear of the work by", round(away - (f + .004) * foot.flat + .010, 4), "foot", round(f, 3), "x", round(f * foot.flat, 3), "cup", round(r, 3))
        if n == 11:
            cradle(large, out, side, k)
        elif n == 8:
            screw(large, out, side, big, LEAN_LARGE[n], k)
        else:
            easel(large, out, side, big, LEAN_LARGE[n], .0045, sink=SINK.get(n, 0) * k)
    lean_out = deep + (.30 if n == 4 else .16)
    lamp = plane - out * lean_out + UP * (LOW + TALL - .02)
    tube(q, "shrine", "gold", np.array([top, top - out * lean_out * .55 + UP * .035, lamp + UP * .03]), .009, 5, up=side)
    turned(q, "shrine", "gold", [(.012, .045), (.030, .030), (.040, 0)], lamp, 12)
    turned(q, "shrine", "lampglow", [(.035, .003), (0, .006)], lamp, 12)
    aim = large * .75 + small * .25 + UP * big_box[1] * .4 if k else small + UP * (.55 * box[1])
    tall = float(np.linalg.norm(lamp - aim))
    H.light("work", "SPOT", lamp, LAMP.get(n, 1.4) * tall * tall / .12, (1, .92, .80), size=.02, to=aim, wide=70 if n == 4 else 34, blend=.9)
    return small, large, lay, lay2


def all_of(works):
    placed, blocked = {}, []
    for b, spots in GROUPS.items():
        hooks, poly = collar(b, spots)
        blocked.append({"what": "collar", "floor": 0, "high": 2.0, "poly": poly})
        for n in spots:
            x, z = SPOTS[n]
            placed[n] = pendant(n, works.get(n), hooks[n], math.atan2(x - C[0], -(z - C[2])))
    return placed, blocked
