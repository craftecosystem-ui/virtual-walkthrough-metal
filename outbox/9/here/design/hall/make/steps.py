import json
import shutil
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import beams
import mend
import shapes as G
from scipy.interpolate import PchipInterpolator

HERE, UP = G.HERE, 64.82
NEXT = "next" in sys.argv
SHAPES = HERE / ("shapes/steps-next" if NEXT else "shapes/steps")
OUT = HERE.parents[1] / ("temp/next/rooms/last-steps" if NEXT else "web/rooms/last-steps")
LOW, RISE, COUNT = -8.82, .18, 49
HALF, SPRING, ARC, SIDE = 1.4, 1.55, 1.504, .104
RIB, DEEP, ROUND = .060, .070, 24
EDGE = [(-1, 0), (-.90, .56), (-.44, .97), (.44, .97), (.90, .56), (1, 0)]
METALS = ["iron", "verdigris", "copper", "blued", "trellis", "bidri", "silver", "gold"]
smooth = lambda x: (lambda t: t * t * (3 - 2 * t))(np.clip(x, 0, 1))
POWER = {"iron": 1.9, "blued": 1.7, "trellis": 1.35, "bidri": 1.6}
radius = lambda t: 25.4 - 10.6 * smooth((np.asarray(t, float) - .42) / .56)
RISERS = np.linspace(.0429, .95, COUNT)
FLOOR = LOW + RISE * np.arange(COUNT + 1)
_t = np.linspace(0, 1.1, 8001)
_r = radius(_t)
_s = np.r_[0, np.cumsum(np.hypot(np.diff(_t) * np.pi * (_r[1:] + _r[:-1]) / 2, np.diff(_r)))]
along = lambda t: np.interp(t, _t, _s)
back = lambda s: np.interp(s, _s, _t)


def place(t, x, y):
    t, x, y = np.broadcast_arrays(np.asarray(t, float), np.asarray(x, float), np.asarray(y, float))
    r, a = radius(t) + x, np.pi * t
    return np.stack([r * np.sin(a), y, -r * np.cos(a)], -1)


def inward(P, t, h):
    N = G.grid_normals(P)
    to = place(np.broadcast_to(t, P.shape[:2]), 0, np.broadcast_to(h, P.shape[:2])) - P
    return np.where((N * to).sum(-1).mean() < 0, -N, N)


def arch(cut=0.0, n=ROUND):
    a = np.linspace(0, np.arccos(SIDE / ARC), n + 1)
    x, h = np.r_[HALF - cut, HALF - cut, (ARC - cut) * np.cos(a[1:]) - SIDE], np.r_[0, SPRING, SPRING + (ARC - cut) * np.sin(a[1:])]
    x[-1] = 0
    g = np.r_[0, np.cumsum(np.hypot(np.diff(x), np.diff(h)))]
    return np.r_[x, -x[-2::-1]], np.r_[h, h[-2::-1]], np.r_[g, g[-2::-1]]


def flat_arch(n=ROUND // 2 + 1):
    R, c = 2.902, .078
    a = np.linspace(np.arcsin(HALF / R), 0, n)
    x, h = np.r_[HALF, HALF, R * np.sin(a[1:])], np.r_[0, 2.62, c + R * np.cos(a[1:])]
    g = np.r_[0, np.cumsum(np.hypot(np.diff(x), np.diff(h)))]
    return np.r_[x, -x[-2::-1]], np.r_[h, h[-2::-1]], np.r_[g, g[-2::-1]]


third = lambda t: "abc"[min(2, int(t * 3.02))]


metal_of = lambda k: METALS[min(7, max(0, (k - 1) // 6))]


def panel(parts, k):
    metal = metal_of(k)
    x, h, g = arch()
    t = np.array([RISERS[k - 1] if k else .03, RISERS[k] if k < COUNT else .95])
    P = place(t[:, None], x[None], FLOOR[k] + h[None])
    N = inward(P, t[:, None], FLOOR[k] + 1.5)
    s = along(t)
    m = len(x) // 2
    for side, cut in ((1, slice(0, m + 1)), (-1, slice(m, None))):
        u = s[:, None] * side
        if metal == "silver":
            u = (s - s[0])[:, None] * side + (2.62 if (k + (side > 0)) % 2 else 6.98 if side < 0 else 5.62)
            u = u - (0 if side > 0 else 0)
        T = np.stack(np.broadcast_arrays(u, g[None, cut] + (1.92 if metal == "silver" else .37 * ((k * 5) % 7) if metal in ("bidri", "gold") else 0)), -1)
        parts.add(f"{third(t[0])}wall", metal, P[:, cut], N[:, cut], T, G.grid_faces(2, P[:, cut].shape[1]))


def rib(parts, t, lo, hi, last=False):
    d = RIB / (np.pi * float(radius(t)))
    g = arch(DEEP)[2]
    P = np.stack([place(t + q * d, *(lambda x, h, _: (x, (hi if q == 1 else lo) + h))(*arch(DEEP * e))) for q, e in EDGE])
    N = inward(P, t, lo + 1.5)
    step = np.diff(P, axis=0)
    way = G.unit(np.gradient(P[2], axis=0))
    slide = (step * way[None]).sum(-1)
    away = np.linalg.norm(step - slide[..., None] * way[None], axis=2)
    run = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P[2], axis=0), axis=1))]
    u = run[None] + np.concatenate([np.zeros((1, len(g))), np.cumsum(slide, 0)])
    v = np.concatenate([np.zeros((1, len(g))), np.cumsum(away, 0)])
    parts.add(f"{third(t)}rib", "kerb", P, N, np.stack([u + t * 40, v], -1), G.grid_faces(len(EDGE), len(g)))
    if last:
        x0, h0, _ = arch(.030)
        d += .008 / (np.pi * float(radius(t)))
        x2, h2, _ = flat_arch(ROUND + 1)
        Q = np.stack([place(t + d, x0, hi + np.minimum(h0, .058 + np.sqrt(2.902 ** 2 - x0 ** 2))), place(t + d, x2, hi + h2)])
        n = place(t + 1e-4, 0, 0) - place(t - 1e-4, 0, 0)
        parts.add("ctympan", "plinth", Q, np.broadcast_to(n / np.linalg.norm(n), Q.shape), np.stack([np.stack([x0, h0], -1), np.stack([x2, h2], -1)]), G.grid_faces(2, len(x0)))


def tread(parts, k):
    x = np.linspace(-HALF, HALF, 5)
    t0, t1 = RISERS[k - 1] if k else .03, RISERS[k] if k < COUNT else .95
    y, near = FLOOR[k], third(t0)
    if k < COUNT:
        P = place(np.array([t0, t1])[:, None], x[None], y)
        parts.add(f"{near}tread", "tread", P, np.broadcast_to([0, 1.0, 0], P.shape), np.stack([np.repeat(x[None] + HALF, 2, 0), np.repeat(along(np.array([t0, t1]))[:, None], 5, 1)], -1), G.grid_faces(2, 5))
    if not k:
        return
    d = 1 / (np.pi * float(radius(t0)))
    fwd = place(t0 + 1e-4, x, 0) - place(t0 - 1e-4, x, 0)
    fwd /= np.linalg.norm(fwd, axis=1, keepdims=True)
    lip = [(.001, -.042, -.3, -.95), (-.012, -.036, -.95, -.3), (-.012, -.009, -.95, .3), (-.003, .0065, -.3, .95), (.050, -.002, 0, 1)]
    P = np.stack([place(t0 + q * d, x, y + h) for q, h, _, _ in lip])
    N = np.stack([fwd * a + np.array([0, b, 0]) for _, _, a, b in lip])
    parts.add(f"{near}nose", "kerb", P, G.unit(N), np.stack([np.repeat(x[None] + k * .37, 5, 0), np.repeat(np.array([0, .014, .041, .055, .108])[:, None], 5, 1)], -1), G.grid_faces(5, 5))
    P = np.stack([place(t0, x, FLOOR[k - 1]), place(t0, x, y - .036)])
    parts.add(f"{near}riser", "browned", P, np.stack([-fwd, -fwd]), np.stack([np.repeat(x[None] + k * .37, 2, 0), np.repeat([[0], [.144]], 5, 1)], -1), G.grid_faces(2, 5))

    w = np.linspace(-HALF + .13, HALF - .13, 5)
    bar = [(-.0015, -.040, .91, -.42), (-.0040, -.0472, .3, -.95), (-.0120, -.0438, -.7, -.7), (-.0098, -.036, -.91, .42)]
    P = np.stack([place(t0 + q * d, w, y + h) for q, h, _, _ in bar])
    parts.add(f"{near}strip", "ember", P, G.unit(np.stack([fwd * a + np.array([0, b, 0]) for _, _, a, b in bar])), np.stack([np.repeat(w[None], 4, 0), np.repeat(np.array([0, .008, .017, .025])[:, None], 5, 1)], -1), G.grid_faces(4, 5))
    for s in (0, -1):
        n = np.cross(fwd[s], [0, 1.0, 0]) * (1 if s else -1)
        n = n * np.sign(n @ (P[0, s] - P[0, 2]))
        parts.add(f"{near}strip", "ember", P[:, s], np.repeat([n], 4, 0), np.array([(0, 0), (.003, .008), (.011, .008), (.008, 0)]), [[0, 1, 2], [0, 2, 3]])


def lamp(parts, lamps, t, x, y, power=1.0, size=1.0):
    foot(parts, lamps, place(t, x, y), third(t), power, size)


def foot(parts, lamps, p, near, power=1.0, size=1.0):
    a = np.linspace(0, 2 * np.pi, 9)
    q = np.array([(.044, 0), (.036, .014), (.019, .042), (.018, .116), (.030, .142)])
    P = np.stack([q[:, :1] * np.sin(a)[None] + p[0], np.repeat(q[:, 1:], 9, 1) + p[1], -q[:, :1] * np.cos(a)[None] + p[2]], -1)
    d = np.gradient(q, axis=0)
    N = np.stack([d[:, 1:] * np.sin(a)[None], np.repeat(-d[:, :1], 9, 1), -d[:, 1:] * np.cos(a)[None]], -1)
    parts.add(f"{near}foot", "clapper", P, G.unit(N), np.stack([np.repeat(a[None] * .025, 5, 0), np.repeat(q[:, 1:] * 1.1, 9, 1)], -1), G.grid_faces(5, 9))
    bowl(parts, lamps, [p[0], p[1] + .140, p[2]], near, power, size)


def bowl(parts, lamps, p, near, power=1.0, size=1.0):
    row = (p[0], p[1], p[2], 0.0, size, power, 0)
    lamps.append(row)
    mine = G.Parts()
    G.bowls(mine, [row])
    for (_, skin), v in mine.p.items():
        parts.p.setdefault((f"{near}bowl", skin), []).extend(v)


def landing(parts, lamps):
    y = FLOOR[COUNT]
    t = np.linspace(.95, 1.05, 9)
    x, h, g = flat_arch()
    P = place(t[:, None], np.linspace(-HALF, HALF, 5)[None], y)
    parts.add("cfloor", "tread", P, np.broadcast_to([0, 1.0, 0], P.shape), np.stack([np.repeat(np.linspace(0, 2 * HALF, 5)[None], 9, 0), np.repeat(along(t)[:, None], 5, 1)], -1), G.grid_faces(9, 5))
    m = len(x) // 2
    s = along(t)[:, None]
    for side, cut in ((1, slice(0, m + 1)), (-1, slice(m, None))):
        cut = slice(cut.start, len(x) if cut.stop is None else cut.stop)
        j = [i for i in range(cut.start, cut.stop) if side > 0 or h[i] >= 2.6]
        P = place(t[:, None], x[None, j], y + h[None, j])
        N = inward(P, t[:, None], y + 1.5)
        parts.add("cwall", "blued", P, N, np.stack(np.broadcast_arrays(s * side, g[None, j]), -1), G.grid_faces(9, len(j)))
    gap = np.arcsin(.775 / 13.4) / np.pi
    high = G.DOOR["high"] + .09
    for a, b, lo in ((.95, 1 - gap, 0), (1 - gap, 1 + gap, high), (1 + gap, 1.05, 0)):
        q = np.linspace(a, b, 4)
        P = place(q[:, None], -HALF, y + np.array([lo, 2.62])[None])
        N = inward(P, q[:, None], y + 1.5)
        parts.add("cwall", "blued", P, N, np.stack(np.broadcast_arrays(-along(q)[:, None], np.array([lo, 2.62])[None]), -1), G.grid_faces(4, 2))
    frame(parts, y, high)
    porch(parts, high)
    wall = np.array([1.05])
    X, H = np.meshgrid(np.linspace(-HALF, HALF, 2 * (ROUND // 2 + 1) + 1), np.linspace(0, 1, 6))
    lid = .078 + np.sqrt(2.902 ** 2 - X ** 2)
    P = place(wall, X, y + H * lid)
    n = place(1.05 - 1e-4, 0, 0) - place(1.05 + 1e-4, 0, 0)
    parts.add("cend", "silver", P, np.broadcast_to(n / np.linalg.norm(n), P.shape), np.stack([4.1 - X, 4.17 + H * lid - 1.50], -1), G.grid_faces(*X.shape))
    for q in np.linspace(-1.05, 1.05, 5):
        lamp(parts, lamps, 1.05 - .16 / (np.pi * 14.8), q, y, 1.0, 1.2)
    for q in np.linspace(.956, 1.036, 9):
        lamp(parts, lamps, q, HALF - .12, y, .8)
    for q, f in ((.957, .5), (1.041, .8)):
        lamp(parts, lamps, q, -HALF + .12, y, f)
    porch_lamps(parts, lamps)
    window(parts)


def frame(parts, y, high):
    r = 13.4
    w = .775
    cut = [(-.006, -.02, -1, 0), (0, .035, -.8, .6), (.012, .050, 0, 1), (.100, .050, 0, 1), (.112, .035, .8, .6), (.112, 0, 1, 0)]
    d, e, nd, ne = np.array(cut, float).T
    for kind in ("left", "top", "right"):
        if kind == "top":
            u = np.linspace(-1, 1, 5)[:, None]
            X, H = u * (w + d)[None], np.repeat((high + d)[None], 5, 0)
            out = (0, 1)
        else:
            s = -1 if kind == "left" else 1
            v = np.array([0, .5, 1])[:, None]
            X, H = np.repeat(s * (w + d)[None], 3, 0), v * (high + d)[None]
            out = (s, 0)
        a = np.pi + X / r
        E = r + np.repeat(e[None], len(X), 0)
        P = np.stack([E * np.sin(a), y + H, -E * np.cos(a)], -1)
        side, face = np.stack([np.cos(a), 0 * a, np.sin(a)], -1), np.stack([np.sin(a), 0 * a, -np.cos(a)], -1)
        N = side * (out[0] * nd)[None, :, None] + np.array([0, 1.0, 0]) * (out[1] * nd)[None, :, None] + face * ne[None, :, None]
        q = np.r_[0, np.cumsum(np.hypot(np.diff(d), np.diff(e)))]
        parts.add("cframe", "kerb", P, G.unit(N), np.stack([X if kind == "top" else H, np.repeat(q[None], len(X), 0)], -1), G.grid_faces(*X.shape))


def tube(parts, name, skin, line, r, n=10):
    line = np.asarray(line, float)
    way = G.unit(np.gradient(line, axis=0))
    side = np.cross(way, [0, 0, 1.0])
    side = np.where(np.linalg.norm(side, axis=1, keepdims=True) < .2, np.cross(way, [1.0, 0, 0]), side)
    side = G.unit(side)
    a = np.linspace(0, 2 * np.pi, n + 1)
    N = np.cos(a)[None, :, None] * side[:, None] + np.sin(a)[None, :, None] * np.cross(way, side)[:, None]
    run = np.r_[0, np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))]
    parts.add(name, skin, line[:, None] + N * np.broadcast_to(r, len(line))[:, None, None], N, np.stack(np.broadcast_arrays(run[:, None], a[None] * np.max(r)), -1), G.grid_faces(len(line), n + 1))


BAR = {"y": 2.300, "z": 12.72, "r": .020, "half": .60}


def porch_lamps(parts, lamps):
    y, z, r, half = (BAR[k] for k in ("y", "z", "r", "half"))
    x = np.array([-half - .045, -half - .030, -half - .012, -half, 0, half, half + .012, half + .030, half + .045])
    tube(parts, "cbeam", "kerb", np.stack([x, 0 * x + y, 0 * x + z], -1), np.array([.002, .020, .028, r, r, r, .028, .020, .002]), 12)
    for s in (-.42, .42):
        h = np.array([y + .015, y + .030, y + .045, 2.468, 2.478, 2.490])
        tube(parts, "cbeam", "clapper", np.stack([0 * h + s, h, 0 * h + z], -1), np.array([.016, .012, .006, .006, .022, .026]), 10)
    for q in (-.56, -.28, 0, .28, .56):
        bowl(parts, lamps, [q, y + r - .002, z], "c", .21, 1.1)
    for s in (-1, 1):
        for q in (12.78, 13.20):
            foot(parts, lamps, np.array([s * .695, 0, q]), "c", .22)
        x, z = s * 1.38, 13.92
        top = .078 + np.sqrt(2.902 ** 2 - (np.hypot(x, z) - 14.8) ** 2)
        h = np.array([2.235, 2.250, 2.262, top - .020, top - .010, top + .002])
        tube(parts, "cbeam", "clapper", np.stack([0 * h + x, h, 0 * h + z], -1), np.array([.020, .010, .005, .005, .020, .024]), 10)
        bowl(parts, lamps, [x + .042, 2.235, z], "c", .45 if s > 0 else .75, 1.1)
        bowl(parts, lamps, [x - .042, 2.235, z], "c", .45 if s > 0 else .75, 1.1)


def porch_beams():
    y, z = BAR["y"] - BAR["r"] - .004, BAR["z"]
    out = [{**beams.spot([s * .33, 1.05, 11.87], [s * .30, y, z - .01], 6.0, 1.30, (1, .82, .58), .02, "beam"), "blend": .9} for s in (-1, 1)]
    out += [{**beams.spot([s * .34, .30, 11.87], [s * .56, y, z - .01], 5.8, .80, (1, .82, .58), .02, "beam"), "blend": .9} for s in (-1, 1)]
    return out


WINDOW = {"low": .86, "high": 1.62, "half": .36}


def window(parts):
    f = PchipInterpolator([0, .06, .22, .45, .68, .84, .93, 1], [.0, .42, .84, 1, .84, .50, .20, 0])
    w = WINDOW
    on = lambda x, h, d: place(1 + np.asarray(x, float) / (np.pi * 16.2), HALF - d, w["low"] + np.asarray(h, float))
    t, s = np.linspace(0, 1, 13), np.linspace(-1, 1, 5)
    X, Y = w["half"] * f(t)[:, None] * s[None], np.repeat(t[:, None] * w["high"], 5, 1)
    P = on(X, Y, .010)
    parts.add("cpane", "sky", P, G.unit(-P * [1, 0, 1]), np.stack([X, Y], -1), G.grid_faces(13, 5))
    q = np.linspace(0, 2, 49)
    k, side = np.where(q <= 1, q, 2 - q), np.where(q <= 1, 1, -1)
    tube(parts, "cwindow", "kerb", on(side * w["half"] * f(k), k * w["high"], .018), .030)
    h = np.linspace(.015, .985, 5)
    tube(parts, "cwindow", "kerb", on(0 * h, h * w["high"], .026), .010, 8)
    for v in (.24, .45, .66):
        x = np.linspace(-1, 1, 5) * w["half"] * f(v)
        tube(parts, "cwindow", "kerb", on(x, 0 * x + v * w["high"], .026), .010, 8)


def porch(parts, high):
    w, z0, z1 = .775, 11.80, 13.40
    leaf = G.back_leaf(4)
    P = lambda *v: np.array(v, float)
    for q, n, s in ((P((-w, .001, z0), (w, .001, z0), (w, -.006, z1), (-w, -.006, z1)), (0, 1, 0), "stone"), (P((-w, high, z0), (w, high, z0), (w, high, z1), (-w, high, z1)), (0, -1, 0), "vault"), (P((-w, 0, z0), (-w, high, z0), (-w, high, z1), (-w, 0, z1)), (1, 0, 0), "vault"), (P((w, 0, z0), (w, high, z0), (w, high, z1), (w, 0, z1)), (-1, 0, 0), "vault")):
        G.plane(parts, "cporch", s, q, n, q[:, [0, 2]] if n[1] else q[:, [2, 1]])
    cw, ch = .655, high - .135
    d, z, nd, nz = np.array([(.135, .003, 0, -1), (.006, .003, -.4, -.9), (0, .009, -.9, -.4), (0, 11.979, -.9, .4), (.006, 11.985, -.4, .9), (.135, 11.985, 0, 1)]).T
    run = np.r_[0, np.cumsum(np.hypot(np.diff(d), [0, .006, .12, .006, 0]))]
    for kind in (-1, 0, 1):
        u = np.linspace(-1, 1, 7)[:, None] if not kind else np.linspace(0, 1, 11)[:, None]
        X = kind * (cw + d)[None] + 0 * u if kind else u * (cw + d)[None]
        H = u * (ch + d)[None] if kind else (ch + d)[None] + 0 * u
        on = leaf.pos(X, H) - leaf.frame(X, H)[2] * .040
        Q = np.stack([X, H, np.where(z[None] < 1, on[..., 2] + z[None], z[None])], -1)
        N = np.stack([kind * nd[None] + 0 * X, (0 if kind else 1) * nd[None] + 0 * X, nz[None] + 0 * X], -1)
        parts.add("cstop", "kerb", Q, G.unit(N), np.stack([H if kind else X, run[None] + 0 * X], -1), G.grid_faces(*X.shape))
    for side, name in ((-1, "l"), (1, "r")):
        leaf.back(parts, f"door4{name}", side)


def build():
    G.FINE = 1
    G.GRAIN = {**G.GRAIN, **{f"{q}{k}": v for q in "abc" for k, v in (("wall", .020), ("rib", .016), ("tread", .012), ("nose", .012), ("riser", .016), ("strip", .05), ("foot", .012), ("bowl", .012), ("tympan", .03), ("floor", .012), ("end", .014), ("frame", .014), ("porch", .014), ("stop", .012), ("beam", .010), ("pane", .05), ("window", .014))}}
    parts, lamps = G.Parts(), []
    parts.size = 4096
    for k in range(COUNT):
        panel(parts, k)
        tread(parts, k)
    tread(parts, COUNT)
    rib(parts, .03 + RIB / (np.pi * 25.4), FLOOR[0], FLOOR[0])
    for k in range(1, COUNT + 1):
        rib(parts, RISERS[k - 1], FLOOR[k - 1], FLOOR[k], k == COUNT)
    for k in range(1, COUNT):
        t = back(along(RISERS[k - 1]) + .30)
        for s in (-1, 1):
            lamp(parts, lamps, t, s * (HALF - .10), FLOOR[k], POWER.get(metal_of(k), 1.1))
    for s in (-1, 1):
        lamp(parts, lamps, .0365, s * (HALF - .10), FLOOR[0], POWER["iron"])
    landing(parts, lamps)
    out = SHAPES
    parts.save(out)
    np.save(out / "lamps.npy", np.array(lamps))
    (out / "tips.json").write_text("{}", encoding="utf-8")
    (out / "beams.json").write_text(json.dumps(porch_beams(), indent=1), encoding="utf-8")
    eye = place(.5, 0, 0)
    k = int(np.searchsorted(RISERS, .5))
    print("lamps", len(lamps), "length", round(float(along(1) - along(.03)), 1), "m, tread", round(float(along(RISERS[9]) - along(RISERS[8])), 2), "to", round(float(along(RISERS[47]) - along(RISERS[46])), 2), "eye in the middle", [round(float(eye[0]), 3), round(float(FLOOR[k] + 1.62), 3), round(float(eye[2]), 3)])


def export():
    import room as R
    OUT.mkdir(parents=True, exist_ok=True)
    nodes = {}
    for f in sorted(SHAPES.glob("*.npz")):
        z = np.load(f)
        skin = str(z["skin"])
        nodes.setdefault(R.home(f.stem) or skin + {"a": "", "b": ".1", "c": ".2"}[f.stem[0]], {}).setdefault(skin, []).append([z[k] for k in "PNTLI"])
    skins = R.glb(mend.seams({n: {s: R.join(v) for s, v in q.items()} for n, q in sorted(nodes.items())}, [n for n in sorted(nodes) if n[:4] != "door"]), OUT / "room.glb")
    lamps = np.load(SHAPES / "lamps.npy")
    eye = place(.5, 0, 0)
    eye[1] = FLOOR[int(np.searchsorted(RISERS, .5))] + 1.62 + UP
    room = {
        "id": "last-steps", "covers": ["lamp-up-east", "lamp-up-east-high", "crown-south"],
        "turned": [{"covers": ["lamp-up-west", "lamp-up-west-high", "crown-north"], "az": 180, "centre": [0, 0]}],
        "skins": {s: {} for s in sorted(skins)},
        "captures": [{"file": "cap-1.npy", "at": [round(float(v), 3) for v in eye], "turns": [0, 0]}],
        "hull": {"axis": [0, 0], "profile": [[26.8, 56.0], [26.8, 59.0]]},
        "lamps": [{"at": [round(float(x), 3), round(float(y + UP + .036 * k), 3), round(float(z), 3)], "size": round(float(.040 * k), 3), "power": round(float(f), 2)} for x, y, z, _, k, f, _ in lamps],
        "flames": R.fires(lamps, OUT),
        "beams": beams.plain(porch_beams(), UP),
        "moves": {k: {**v, "waits": "crown"} for k, v in R.hinges().items() if "south" in k},
        "known": ["The capture turns with the place, so the hull is only a name.", "The looks into the open go through the door into the crown and down the stair to the ring of lamps, which are other rooms.", "The small feet of the lamps carry their skin a little pulled.", "The check leaves out moving parts, so it looks out where the door stands. With the door in place no look goes into the open.", "Two looks go through the door of the crown, under its floor, and meet the stair from outside."],
    }
    (OUT / "room.json").write_text(json.dumps(room, indent=1), encoding="utf-8")
    print("skins", sorted(skins), "capture at", room["captures"][0]["at"], round((OUT / "room.glb").stat().st_size / 1e6, 2), "MB")


if __name__ == "__main__":
    if "export" not in sys.argv:
        build()
    else:
        export()
