import math

import numpy as np

from base import C, FAR, GROUPS, SPOTS, H, drop, q
from parts import TAU, faces, normals, spun, torus, tube, turned, unit, way

PI = math.pi
UP = np.array([0, 1.0, 0])
WIDE, TALL, LOW = .41, 1.14, 1.05
SHELF = 1.34
LARGE = {4: 20, 5: 10, 6: 1.8, 7: 2.0, 8: 7, 9: 3.5, 11: 8}
THREE = [(.52, -.84, 2.50), (1.10, -.62, 2.46), (1.60, 0, 2.43), (1.65, .60, 2.41), (1.45, 1.35, 1.80), (.98, 1.95, .78), (.48, 2.23, .26), (0, 2.30, .15)]
FOUR = [(.50, -1.14, 2.50), (1.07, -.96, 2.46), (1.92, -.45, 2.45), (2.46, .30, 2.43), (2.50, 1.0, 2.41), (2.18, 1.80, 1.80), (1.48, 2.50, .78), (.74, 2.85, .26), (0, 2.93, .15)]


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
    r = np.array([.060, .105, .060, .058, .125, .158, .145, .080, 0]) * size
    l = np.array([-.05, 0, .05, .08, .12, .20, .28, .41, .48]) * size
    deep = np.array([0, 0, 0, 0, .10, .16, .18, .16, 0])
    a = np.linspace(0, TAU, 25)
    k = 1 - deep[:, None] * (1 - np.abs(np.sin(3 * a))[None] ** .7)
    P = at + (r[:, None] * k)[..., None] * (np.cos(a)[:, None] * x + np.sin(a)[:, None] * y)[None] + l[:, None, None] * z
    N = normals(P)
    N = N * np.where(np.einsum("ijk,ijk->ij", N, P - (at + l[:, None, None] * z)) < 0, -1.0, 1.0)[..., None]
    N[-1] = z
    q.add("collar", "gold", P, N, np.stack([np.repeat(a[None] * .11, len(l), 0), np.repeat(l[:, None], 25, 1)], -1), faces(len(l), 25))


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
    n = int(s[-1] / .140)
    g = np.linspace(0, s[-1], n)
    L = np.stack([np.interp(g, s, L[:, i]) for i in range(3)], 1)
    k = .74 + .36 * np.sin(g / s[-1] * PI)
    T, A, B = carried(L)
    q.only = "far"
    m = np.unique(np.r_[np.arange(0, n, 5), n - 1])
    tube(q, "collar", "gold", L[m], .105 * k[m], 4, up=A[m])
    q.only = "near"
    for j in range(3):
        f = g / .86 * TAU + j * TAU / 3
        tube(q, "collar", "grains" if j == 0 else "gold", L + (.056 * k)[:, None] * (np.cos(f)[:, None] * A + np.sin(f)[:, None] * B), .060 * k, 5, up=A)
    for i in (int(n * .30), n - 1 - int(n * .30)):
        spun(q, "collar", "scroll", [(.10, -.085), (.138, -.070), (.138, .070), (.10, .085)], L[i], T[i], 14)
        for e in (-1, 1):
            spun(q, "collar", "gold", [(.135, -.014), (.152, 0), (.135, .014)], L[i] + e * .072 * T[i], T[i], 14)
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


def sheet(o, side, out, k, rise, off, swell, skin, face):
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
    q.add("shrine", skin, Q, M, np.stack([X + .45, Y + .03], -1), faces(11, 5))


def pendant(n, w, hook, to):
    out = np.array([math.sin(to), 0, -math.cos(to)])
    side = np.cross(out, UP)
    x, z = SPOTS[n]
    c = np.array([x, 0, z])
    size = np.array([w["width"], w["height"], w["depth"]]) if w else np.array([.03, .02, .02])
    k = LARGE.get(n) if w else None
    big = size * k if k else size * 0
    deep = max(.05, size[2] + .03) + (big[2] + .02 if k else 0)
    front, back = -deep / 2, deep / 2
    r = max(.085, deep / 2 + .02, .5 * size[0] + .025, .40 * big[0])
    y = SHELF
    plane = c + out * (back + .035)
    o = plane + UP * LOW
    g = np.linspace(0, TAU, 27)
    a, v = drop(np.minimum(g, TAU - g), .0, TALL, WIDE)
    P = o + side * (np.where(g > PI, -1, 1) * a)[:, None] + UP * v[:, None]
    tube(q, "shrine", "rope", P, .030, 5, up=out, closed=True)
    sheet(o, side, out, 1, 0, -.004, .045, "velvet", -1)
    sheet(o, side, out, 1, 0, .004, .045, "lac", 1)
    sheet(o, side, out, .985, .004, .026, .050, "openwork", 1)
    top = o + UP * (TALL + .03)
    turned(q, "shrine", "gold", [(0, -.03), (.030, -.015), (.038, .01), (.018, .035), (0, .045)], top, 10)
    link(top + UP * .035, hook, out)
    turned(q, "holder", "gold", [(0, -.17), (.018, -.155), (.012, -.13), (r * .35, -.075), (r * .90, -.030), (r, -.018), (r, -.004)], c + UP * y, 18)
    turned(q, "holder", "felt", [(r, -.004), (r - .008, 0), (0, 0)], c + UP * y, 18)
    small = c + out * (front + max(.05, size[2] + .03) / 2) + UP * y
    large = None
    if k:
        m = c + out * (back - .01 - big[2] / 2)
        high = size[1] + .030
        f = max(.030, min(.42 * big[0], .10))
        turned(q, "holder", "gold", [(f * .7, 0), (f * .5, high * .5), (f, high - .008), (f, high)], m + UP * y, 14)
        turned(q, "holder", "felt", [(f, high), (0, high + .0005)], m + UP * y, 14)
        large = m + UP * (y + high)
    lamp = plane - out * (deep + .16) + UP * (LOW + TALL - .02)
    tube(q, "shrine", "gold", np.array([top, top - out * (deep + .16) * .55 + UP * .035, lamp + UP * .03]), .009, 5, up=side)
    turned(q, "shrine", "gold", [(.012, .045), (.030, .030), (.040, 0)], lamp, 12)
    turned(q, "shrine", "lampglow", [(.035, .003), (0, .006)], lamp, 12)
    aim = (small + large) / 2 + UP * .05 if k else small + UP * .06
    tall = float(np.linalg.norm(lamp - aim))
    H.light("work", "SPOT", lamp, 1.15 * tall * tall / .12, (1, .92, .80), size=.02, to=aim, wide=36, blend=.95)
    return small, large


def all_of(works):
    placed, blocked = {}, []
    for b, spots in GROUPS.items():
        hooks, poly = collar(b, spots)
        blocked.append({"what": "collar", "floor": 0, "high": 2.0, "poly": poly})
        for n in spots:
            x, z = SPOTS[n]
            placed[n] = pendant(n, works.get(n), hooks[n], math.atan2(x - C[0], -(z - C[2])))
    return placed, blocked
