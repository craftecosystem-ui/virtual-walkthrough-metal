"""Three great things, one after the other as they are made: a clay core with the wax threads half laid, the mould broken open, the finished net of threads."""
import math

import numpy as np

from base import C, CORE, H, MOULD, NET, UP, at, frame, q
from parts import TAU, ball, curve, faces, soft, top, torus, tube, turned, unit, way
from solid import normals

BODY = {
    MOULD: np.array([(.50, .42), (.80, .55), (1.14, .95), (1.30, 1.45), (1.33, 1.95), (1.20, 2.50), (.92, 2.98), (.60, 3.30), (.44, 3.48)]),
    CORE: np.array([(.62, .34), (.90, .48), (1.16, .85), (1.25, 1.32), (1.16, 1.86), (.92, 2.28), (.70, 2.52), (.66, 2.66)]),
    NET: np.array([(.44, .30), (.82, .46), (1.12, .86), (1.24, 1.36), (1.17, 1.88), (.92, 2.34), (.55, 2.66), (.26, 2.80)]),
}
# windows: half width as an angle, lowest and highest point
WINDOW = {MOULD: (.80, .98, 2.52), CORE: (.90, .90, 2.04), NET: (.86, .86, 2.08)}
CLAY = (1.18, .62, 3.12)                                  # the opening broken into the mould


def arc(p):
    return np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]


def hole(y, w, rough=0.0, seed=1):
    """Half the angle of an opening at each height; with `rough` its edge is broken."""
    a, lo, hi = w
    t = np.clip((np.asarray(y) - (lo + hi) / 2) / ((hi - lo) / 2), -1, 1)
    k = a * np.sqrt(1 - np.abs(t) ** 2.3)
    if rough:
        r = np.random.default_rng(seed)
        j = [sum(k_ * np.interp(t, np.linspace(-1.05, 1.05, m), r.uniform(-1, 1, m)) for m, k_ in ((7, .9), (19, .55), (61, .22))) for _ in range(2)]
        return k * (1 + rough * j[0]), k * (1 + rough * j[1])
    return k, k


def heights(p, w, n, fine=0.0):
    y = np.linspace(p[0, 1], p[-1, 1], n)
    if w:
        m, h = (w[1] + w[2]) / 2, (w[2] - w[1]) / 2
        y = np.sort(np.r_[y, m + h * np.array([-1, -.997, -.985, -.95, .95, .985, .997, 1])])
    return y


def skin(b, name, look, out, w=None, n=40, m=64, rough=0.0, seed=1, inside=False, thread=0.0, rows=None, y=None, part=None, scale=1.0, span=None):
    """A turned wall round the axis of a great thing, `out` metres outside its body, open at the window. `thread` lays round coils of this pitch on it."""
    c, front, _ = frame(b)
    p = curve([tuple(v) for v in BODY[b]], 8)
    y = heights(p, w, n) if y is None else y
    r = np.interp(y, p[:, 1], p[:, 0])
    g = np.stack([r, y], 1)
    e = unit(np.gradient(g, axis=0))
    nn = np.stack([e[:, 1], -e[:, 0]], 1)
    s = arc(g)
    lift = np.zeros(len(y))
    if thread:
        x = s / thread
        lift = thread * .5 * np.sqrt(np.maximum(1 - (2 * (x - np.floor(x)) - 1) ** 2, 0)) - thread * .25
    g = g + nn * (out + lift)[:, None]
    lo, hi = hole(y, w, rough, seed) if w else (0 * y, 0 * y)
    face = math.atan2(front[0], -front[2])
    t = np.linspace(0, 1, m + 1)[None]
    if span:                                              # only so far round as it can be seen through the opening
        ways = [lo[:, None] + (span - lo)[:, None] * t, TAU - span + (span - hi)[:, None] * t]
    else:
        ways = [lo[:, None] + (TAU - lo - hi)[:, None] * t]
    ends = []
    for a in ways:
        P = np.stack([c[0] + g[:, :1] * np.sin(a + face), np.repeat(g[:, 1:], m + 1, 1), c[2] - g[:, :1] * np.cos(a + face)], -1)
        ref = np.stack([nn[:, :1] * np.sin(a + face), np.repeat(nn[:, 1:], m + 1, 1), -nn[:, :1] * np.cos(a + face)], -1)
        N = normals(P) if thread else ref
        N = np.where(np.isfinite(N), N, ref)
        N = N * np.where(np.einsum("ijk,ijk->ij", N, ref) < 0, -1.0, 1.0)[..., None] * (-1 if inside else 1)
        q.add(part or name, look, P, N, np.stack([a * scale, np.repeat(s[:, None], m + 1, 1)], -1), faces(*P.shape[:2]))
        ends.append(P)
    return np.concatenate([ends[0][:, :1], ends[-1][:, -1:]], 1)


def edge(P, Q, name, look):
    """The broken face between an outer and an inner wall, down one side of the window and up the other."""
    A, B = (np.concatenate([X[:, 0], X[::-1, -1]]) for X in (P, Q))
    k = np.linalg.norm(A[1:] - A[:-1], axis=1)
    G = np.stack([A, (A + B) / 2 + 0, B])
    N = normals(G)
    s = np.r_[0, np.cumsum(k)]
    d = np.linalg.norm(A - B, axis=1)
    m = A.mean(0) - A                                     # looks to the middle of the opening
    N = N * np.where(np.einsum("ijk,jk->ij", N, m) < 0, -1.0, 1.0)[..., None]
    q.add(name, look, G, N, np.stack([np.stack([s] * 3), np.stack([0 * d, d / 2, d])], -1), faces(3, len(A)))


def rim(b, w, out, r, name, look, n=72, grow=0.0):
    """A round thread laid along the edge of a window."""
    c, front, _ = frame(b)
    p = curve([tuple(v) for v in BODY[b]], 8)
    t = np.linspace(0, TAU, n + 1)
    a, lo, hi = w
    y = (lo + hi) / 2 + ((hi - lo) / 2 + grow) * np.sign(np.cos(t)) * np.abs(np.cos(t)) ** (2 / 2.3)
    f = (a + grow / 1.2) * np.sin(t)
    R = np.interp(y, p[:, 1], p[:, 0]) + out
    face = math.atan2(front[0], -front[2])
    L = np.stack([c[0] + R * np.sin(f + face), y, c[2] - R * np.cos(f + face)], -1)
    tube(q, name, look, L, r, 8, up=front, closed=True)


def coils(b, pitch, y0, y1, per=6):
    """Heights that follow each coil of thread closely."""
    p = curve([tuple(v) for v in BODY[b]], 8)
    s = arc(p)
    a, z = np.interp([y0, y1], p[:, 1], s)
    n0, n1 = math.ceil(a / pitch), math.floor(z / pitch)
    s0 = s[0]
    x = np.concatenate([[k + v for v in (0, .06, .22, .5, .78, .94)] for k in range(n0, n1)] + [[n1]]) * pitch
    return np.interp(x, s, p[:, 1])


def seat(b, r, h, look="sooty"):
    """The clay foot a great thing stands on."""
    c, _, _ = frame(b)
    turned(q, "seat", look, soft([(r + .10, 0), (r + .08, .10), (r - .02, h * .7), (r - .10, h + .08)], .03), c, 48)


def mould():
    b, w = MOULD, WINDOW[MOULD]
    seat(b, .86, .40, "clay")
    P = skin(b, "clay", "clay", .30, CLAY, 84, 84, .13, 3)
    Q = skin(b, "clay", "clay", .17, CLAY, 84, 9, .13, 3, inside=True, part="under", span=1.62)
    edge(P, Q, "clayedge", "clayin")
    G = (CLAY[0] - .10, CLAY[1] + .10, CLAY[2] - .12)     # the first fine coat, green from leaves, breaks nearer to the metal
    P = skin(b, "coat", "coat", .165, G, 84, 12, .10, 7, span=1.62)
    Q = skin(b, "coat", "coat", .07, G, 84, 9, .10, 7, inside=True, part="under", span=1.62)
    edge(P, Q, "clayedge", "coat")
    pitch = .062
    y = coils(b, pitch, CLAY[1] - .12, CLAY[2] + .12)
    skin(b, "threads", "bronze", .03, w, m=20, thread=pitch, y=np.sort(np.r_[y, w[1], w[2]]), span=1.45)
    rim(b, w, .045, .046, "rims", "bronze")
    rim(b, w, .030, .030, "rims", "bronze", grow=.080)
    skin(b, "hollow", "soot", -.03, w, 30, 48, inside=True)
    c, front, _ = frame(b)
    neck = [(.62, 3.36), (.50, 3.62), (.46, 3.74), (.62, 3.98), (.80, 4.18), (.84, 4.30), (.76, 4.31), (.55, 4.10), (0, 3.98)]
    turned(q, "clay", "clay", curve(neck, 4), c, 48)
    top(q, "pool", "melt", .66, 4.20, c, n=40)


def core():
    b, w = CORE, WINDOW[CORE]
    seat(b, .82, .34, "sooty")
    skin(b, "core", "sooty", 0, w, 40, 64)
    pitch = .075
    y = coils(b, pitch, .40, 1.72)
    skin(b, "wax", "wax", .03, w, m=72, thread=pitch, y=np.sort(np.r_[y, w[1]]))
    rim(b, w, .03, .045, "rims", "wax")
    skin(b, "hollow", "soot", -.05, w, 30, 48, inside=True)
    c, front, side = frame(b)
    top(q, "core", "sooty", .66, 2.655, c, n=48)
    # the loose end of the thread: once more round, then up over the shoulder and down to its ball on the floor
    t = np.linspace(0, 1, 40)
    ang = math.atan2(front[0], -front[2]) + 1.3 + t * 3.0
    p = curve([tuple(v) for v in BODY[b]], 8)
    y = 1.74 + .55 * t ** 2
    R = np.interp(y, p[:, 1], p[:, 0]) + .035
    L = np.stack([c[0] + R * np.sin(ang), y, c[2] - R * np.cos(ang)], -1)
    B = at(b, 1.75, -.10, .42)
    L = np.concatenate([L, way([L[-1], L[-1] * .5 + B * .5 + UP * .9, B + UP * .5], 10)[1:]])
    tube(q, "wax", "wax", L, .036, 8)
    for i in range(9):                                    # the ball of wax thread
        v = unit(np.array([math.sin(i * 2.1), math.cos(i * 1.3) * .9 + .2, math.cos(i * 2.7)]))
        u = unit(np.cross(v, [.3, 1, .2]))
        k = np.cross(v, u)
        for j in (-1, 0, 1):
            g = np.linspace(0, TAU, 33)
            r = math.sqrt(.40 ** 2 - (j * .07) ** 2)
            tube(q, "ball", "wax", B + v * j * .07 + r * (np.cos(g)[:, None] * u + np.sin(g)[:, None] * k), .036, 6, up=v, closed=True)


def net():
    b, w = NET, WINDOW[NET]
    c, front, side = frame(b)
    seat(b, .60, .28, "sooty")
    p = curve([tuple(v) for v in BODY[b]], 8)
    s = arc(p)
    face = math.atan2(front[0], -front[2])
    n = 18
    for d in (-1, 1):
        for i in range(n):
            t = np.linspace(0, 1, 60)
            y = np.interp(t * s[-1], s, p[:, 1])
            R = np.interp(y, p[:, 1], p[:, 0]) + (.012 if d > 0 else -.012)
            a = TAU * i / n + d * t * 2.1
            f = (a + math.pi) % TAU - math.pi
            keep = np.abs(f) > hole(y, w)[0] + .01
            L = np.stack([c[0] + R * np.sin(a + face), y, c[2] - R * np.cos(a + face)], -1)
            i0 = 0
            for j in range(1, 61):
                if j == 60 or keep[j] != keep[i0]:
                    if keep[i0] and j - i0 > 2:
                        tube(q, "net", "bronze", L[i0:j], .024, 6)
                    i0 = j
    rim(b, w, 0, .050, "rims", "bronze")
    rim(b, w, .01, .030, "rims", "bronze", grow=.085)
    for r, y in ((.46, .32), (.30, 2.79), (.20, 2.86)):
        torus(q, "rims", "bronze", c, r, .045, y, 48, 8)
    # the core is not yet scraped out behind: a dark hollow for the works
    k = BODY[NET] * [1, 1]
    skin(b, "hollow", "soot", -.16, (1.35, .55, 2.55), 30, 40, inside=True)
    skin(b, "hollow", "sooty", -.11, (1.35, .55, 2.55), 30, 40, part="back")
