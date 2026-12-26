import json
import math
import shutil
import sys
from pathlib import Path

import numpy as np
from scipy.interpolate import PchipInterpolator

sys.path.insert(0, str(Path(__file__).resolve().parent))
import beams
import shapes as G

HERE = Path(__file__).resolve().parents[1]
METAL, WARM = HERE.parents[1], (1, .80, .56)
PLAN = json.loads((METAL / "design/bell/plan.json").read_text(encoding="utf-8"))
VOID = {v["id"]: v for v in PLAN["voids"]}
BELLS = {b["id"]: b for b in PLAN["bells"]}
ORDER = ["iron", "bidri", "silver", "gold", "copper", "bronze", "brass", "thread"]
R, PIT, SILL = 21.5, 10.80, (10.16, 11.12)
WAY, LINE = 1.20, .04
WALL_TOP = 5.15
SEAL = {"y": 1.52, "r": 1.0, "plate": .90, "cell": 2.04}
POINTS = {"copper": 64, "bronze": 64, "brass": 96, "thread": 72, "iron": 72, "bidri": 48, "silver": 72, "gold": 144}
STEP = [(1.0, .004), (1.0, .038), (.980, .052), (.80, .058), (.770, .076), (.50, .084), (.465, .102), (.175, .110), (.135, .132), (0, .136)]
RAY = np.array([(11.04, .15), (13.12, .43), (21.52, .055)])
CELL = {"long": 1.34, "wide": .92, "edge": .015}
CEIL = np.array([(21.5, 5.15), (21.28, 5.72), (20.5, 6.34), (19.0, 6.92), (17.0, 7.33), (15.0, 7.58), (13.0, 7.70), (11.9, 7.69), (11.35, 7.62)])
PETALS, MEAN = 24, 16.2
HALF, SPRING, ARC, SIDE = 1.4, 1.55, 1.504, .104
GRAIN = {"walk": .010, "scale": .012, "fillet": .02, "plate": .012, "pit": .06, "ceiling": .022, "lip": .012, "wall": .022, "cornice": .02, "ribs": .02, "ray": .010, "rayline": .02, "stem": .012, "seal": .009, "sealfloor": .010, "sealring": .012, "arm": .012, "wallbell": .010, "rail": .016, "hand": .016, "gatepost": .012, "belllamp": .012, "rodlamp": .05, "deck": .014, "edge": .05, "landing": .018, "door": .014, "stand": .012, "foot": .010, "bowl": .012, "slot": .05}
rad = math.radians
unit = G.unit


def curve_of(points, step=.02):
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(points, axis=0), axis=1))]
    t = np.linspace(0, s[-1], 4000)
    q = np.stack([PchipInterpolator(s, points[:, 0])(t), PchipInterpolator(s, points[:, 1])(t)], 1)
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]
    return d, q


_cs, _cq = curve_of(CEIL)
LONG = float(_cs[-1])
roof = lambda s: np.stack([np.interp(s, _cs, _cq[:, 0]), np.interp(s, _cs, _cq[:, 1])], -1)
S_TIP, S_TIP2, S_BASE = 1.55, .92, LONG - .16
WIDE = PchipInterpolator([0, .30, .52, .66, .77, .86, .93, .975, 1], [.985, .985, .975, .915, .79, .60, .36, .15, 0])


def petal_at(theta, s, layer):
    r = np.interp(s, _cs, _cq[:, 0])
    step = 2 * np.pi / PETALS
    c = (np.round(theta / step - .5) + .5) * step if layer == 0 else np.round(theta / step) * step
    tip = S_TIP if layer == 0 else S_TIP2
    q = np.clip((S_BASE - s) / (S_BASE - tip), 0, 1)
    half = .5 * step * r * np.where((s >= tip) & (s <= S_BASE + 1), WIDE(q), 0)
    d = (theta - c) * r
    return d, half, q


def bulge(theta, s):
    d, half, q = petal_at(theta, s, 0)
    return np.where(half > 1e-3, .060 * np.cos(np.pi / 2 * np.clip(np.abs(d) / np.maximum(half, 1e-3), 0, 1)) ** 2 * np.minimum(1, (1 - q) / .12) * np.minimum(1, q / .10 + .25), 0)


def polar(r, a, y=0.0):
    r, a, y = np.broadcast_arrays(np.asarray(r, float), np.asarray(a, float), np.asarray(y, float))
    return np.stack([r * np.sin(a), y, -r * np.cos(a)], -1)


def put(q, name, skin, P, T, face, N=None):
    P = np.asarray(P, float)
    if N is None:
        N = G.grid_normals(P)
        bad = ~np.isfinite(N).all(-1) | (np.linalg.norm(N, axis=-1) < .5)
        f = np.broadcast_to(np.asarray(face(P) if callable(face) else face, float), P.shape)
        N = np.where(bad[..., None], unit(f), N)
        N = np.where((N * f).sum(-1).mean() < 0, -N, N)
    q.add(name, skin, P, np.broadcast_to(N, P.shape), T, G.grid_faces(*P.shape[:2]))


UPWARD, inward = (0, 1.0, 0), lambda P: -np.stack([P[..., 0], 0 * P[..., 0], P[..., 2]], -1)


def half_ray(r):
    return np.interp(r, RAY[:, 0], RAY[:, 1])


SPOKES = sorted([(0.0, lambda r: 0 * r + WAY + LINE), (np.pi, lambda r: 0 * r + WAY + LINE)] + [(rad(22.5 + 45 * k), half_ray) for k in range(8)], key=lambda v: v[0])
BANDS = [("walkin", "walk", PIT + .24, 13.10, 2.0), ("fillet", "kerb", 13.10, 13.14, 0), ("scale", "scale", 13.14, 17.96, 0), ("fillet", "kerb", 17.96, 18.00, 0), ("walkout", "walk", 18.00, 20.00, 2.0), ("fillet", "kerb", 20.00, 20.04, 0), ("scale", "scale", 20.04, R + .03, 0)]


def swept(q, name, skin, points, n, pieces, a0=0.0, a1=2 * np.pi, bevel=0.0, k=2):
    rows, nor, arc = G.section(points, bevel, k)
    a = np.linspace(a0, a1, n + 1)[None]
    r, y = rows[:, :1], rows[:, 1:]
    P = polar(r, a, y)
    N = np.stack(np.broadcast_arrays(nor[:, :1] * np.sin(a), nor[:, 1:], -nor[:, :1] * np.cos(a)), -1)
    T = np.stack(np.broadcast_arrays((a - a0) / (a1 - a0) * G.wrap(skin, float(r.max()) * (a1 - a0)), arc[:, None]), -1)
    cut = np.linspace(0, n, pieces + 1).round().astype(int)
    for i, j in zip(cut[:-1], cut[1:]):
        put(q, name, skin, P[:, i:j + 1], T[:, i:j + 1], None, N[:, i:j + 1])


def floor(q):
    under = .012
    for i, (a, wa) in enumerate(SPOKES):
        b, wb = SPOKES[(i + 1) % len(SPOKES)]
        b = b + (2 * np.pi if i == len(SPOKES) - 1 else 0)
        t = np.linspace(0, 1, int(round((b - a) / rad(2.5))) + 1)[None]
        for name, skin, r0, r1, across in BANDS:
            r = np.unique(np.r_[r0, r1, [v for v in RAY[:, 0] if r0 < v < r1]])[:, None]
            lo, hi = a + np.arcsin(np.maximum(wa(r) - under, 0) / r), b - np.arcsin(np.maximum(wb(r) - under, 0) / r)
            g = lo * (1 - t) + hi * t
            length = G.wrap(skin, 2 * np.pi * (r0 + r1) / 2)
            put(q, name, skin, polar(r, g), np.stack(np.broadcast_arrays(g / (2 * np.pi) * length, (r - r0) / (r1 - r0) * (across or r1 - r0)), -1), UPWARD, UPWARD)
    up = .0015
    for s in (-1, 1):
        x = np.linspace(-WAY, WAY, 7)
        z0, z1 = np.sqrt(SILL[1] ** 2 - x ** 2), np.sqrt((R + .03) ** 2 - x ** 2)
        t = np.linspace(0, 1, 7)[:, None]
        z = z0[None] * (1 - t) + z1[None] * t
        P = np.stack([np.repeat(x[None], 7, 0), 0 * z + up, s * z], -1)
        put(q, "walkway", "walk", P, np.stack([z, (np.repeat(x[None], 7, 0) + WAY) / (2 * WAY) * 2.0], -1), UPWARD, UPWARD)
        for e in (-1, 1):
            x = e * np.array([WAY, WAY + LINE])
            z0, z1 = np.sqrt(SILL[1] ** 2 - x ** 2), np.sqrt((R + .03) ** 2 - x ** 2)
            z = z0[None] * (1 - t) + z1[None] * t
            P = np.stack([np.repeat(x[None], 7, 0), 0 * z + up, s * z], -1)
            put(q, "fillet", "kerb", P, np.stack([z, np.repeat(np.abs(x[None]), 7, 0)], -1), UPWARD, UPWARD)
    for k in range(8):
        ray(q, k, rad(22.5 + 45 * k), up)


def cell_of(k, u, v):
    e = CELL["edge"]
    return np.stack(np.broadcast_arrays((k % 2) * CELL["long"] + e + u * (CELL["long"] - 2 * e), (k // 2) * CELL["wide"] + e + v * (CELL["wide"] - 2 * e)), -1)


def ray(q, k, c, up):
    line, n = .022, 8
    cut = np.linspace(RAY[0, 0], RAY[-1, 0], n + 1)
    at = lambda r, x, y=up: polar(r, c + np.arcsin(x / r), y)
    for i in range(n):
        r = np.unique(np.r_[cut[i], cut[i + 1], [v for v in RAY[:, 0] if cut[i] < v < cut[i + 1]]])[:, None]
        w = half_ray(r) - line
        x = np.array([[-1, 0, 1]]) * w
        put(q, "ray", "rays", at(r, x), cell_of(k, (r - cut[i]) / (cut[i + 1] - cut[i]), .5 + x / (CELL["wide"] - 2 * CELL["edge"])), UPWARD, UPWARD)
        for e in (-1, 1):
            x = e * np.concatenate([w, w + line], 1)
            put(q, "rayline", "kerb", at(r, x), np.stack(np.broadcast_arrays(r, np.array([[0, line]])), -1), UPWARD, UPWARD)
    w = RAY[-1, 1]
    y = np.array([0, .30, .425])[:, None]
    x = np.array([[-w, -w + .014, w - .014, w]])
    P = polar(R - np.array([[0, .012, .012, 0]]), c + x / R, y)
    put(q, "stem", "rays", P[:, 1:3], cell_of(k, y / 1.31, .5 + x[:, 1:3] / .89), inward)
    for j in ((0, 1), (2, 3)):
        put(q, "stem", "kerb", P[:, list(j)], np.stack(np.broadcast_arrays(y, np.array([[0, .02]])), -1), inward)


def sills(q):
    a = rad(8.5)
    for c in (0, np.pi):
        for r0, r1, lo, hi in ((SILL[0], 10.74, -a, a), (10.86, SILL[1], -a, a), (10.74, 10.86, -a, None), (10.74, 10.86, None, a)):
            r = np.array([r0, r1])[:, None]
            edge = np.arcsin(WAY / r)
            x0 = np.full_like(r, lo) if lo is not None else edge
            x1 = np.full_like(r, hi) if hi is not None else -edge
            n = 8 if lo is not None and hi is not None else 2
            t = np.linspace(0, 1, n + 1)[None]
            b = x0 + (x1 - x0) * t
            P = polar(r, b + c, .004)
            put(q, "platesill", "kerb", P, np.stack(np.broadcast_arrays(b * 10.6, r - SILL[0]), -1), UPWARD, UPWARD)
        b = np.linspace(-a, a, 13)[None]
        y = np.array([-.05, .004])[:, None]
        put(q, "platesill", "kerb", polar(SILL[0], b + c, y), np.stack(np.broadcast_arrays(b * 10.2, y), -1), inward)
        put(q, "platesill", "kerb", polar(SILL[1], b + c, np.array([0, .004])[:, None]), np.stack(np.broadcast_arrays(b * 11.1, y), -1), lambda P: -inward(P))
        y = np.array([-1.40, .004])[:, None]
        w = np.linspace(-1, 1, 7)[None] * math.asin(WAY / 10.8)
        put(q, "slot", "plinth", polar(10.86, w + c, y), np.stack(np.broadcast_arrays(w * 10.8, y * .1), -1), inward)
        put(q, "slot", "plinth", polar(10.74, w + c, y), np.stack(np.broadcast_arrays(w * 10.8, y * .1), -1), lambda P: -inward(P))
        for e in (-1, 1):
            r = np.array([10.74, 10.86])[None]
            t = e * np.arcsin(WAY / r)
            put(q, "slot", "plinth", polar(r, t + c, y), np.stack(np.broadcast_arrays(r, y * .1), -1), lambda P, e=e, c=c: np.broadcast_to(-e * np.array([math.cos(c), 0, math.sin(c)]), P.shape))


def parapet(q, lamps):
    end = math.asin(1.32 / PIT)
    n = 72
    prof = [(PIT, -.02), (PIT, .080, .014), (PIT + .055, .125, .016), (PIT + .165, .125, .016), (PIT + .24, .040, .014), (PIT + .24, 0)]
    for side in (0, np.pi):
        swept(q, "railfoot", "kerb", prof[::-1], n, 4, side + end, side + np.pi - end)
        for e in (side + end, side + np.pi - end):
            s = np.array([(PIT, 0), (PIT, .100), (PIT + .055, .125), (PIT + .165, .125), (PIT + .24, 0)])
            way = np.array([math.cos(e), 0, math.sin(e)]) * (-1 if e < side + 1 else 1)
            q.add("railfoot", "kerb", polar(s[:, 0], e, s[:, 1]), np.repeat([way], 5, 0), s - [PIT, 0], [[0, 1, 2], [0, 2, 3], [0, 3, 4]])
        a = np.linspace(end, np.pi - end, n + 1)[None] + side
        y = np.array([.120, 1.045])[:, None]
        mid = PIT + .11
        length = max(1, round(mid * (np.pi - 2 * end) / RAIL[0])) * RAIL[0]
        u = (a - side - end) / (np.pi - 2 * end) * length
        for e in (-1, 1):
            put(q, "rail", "rail", polar(mid + e * .006, a, y), np.stack(np.broadcast_arrays(u, y - .120), -1), (lambda P: inward(P)) if e < 0 else (lambda P: -inward(P)))
        t = np.linspace(0, 2 * np.pi, 9)[:, None]
        rr, yy = mid + .040 * np.cos(t), 1.080 + .026 * np.sin(t) + .004 * np.cos(2 * t)
        P = polar(rr, a, yy)
        N = polar(np.cos(t) / .040, a, np.sin(t) / .026) * 1.0
        put(q, "hand", "kerb", P, np.stack(np.broadcast_arrays(u, t * .033), -1), None, unit(N))
        for b in np.linspace(end, np.pi - end, 14)[1:-1]:
            x, _, z = polar(mid, b + side)
            G.lathe(q, "railpost", "kerb", [(.036, .120), (.038, .150), (.023, .185), (.021, .46), (.031, .565), (.021, .67), (.024, .98), (.036, 1.02), (.028, 1.060)], 22, at=(x, 0, z), fine=1, least=10)
    for c in (0, np.pi):
        for e in (-1, 1):
            x, _, z = polar(PIT + .11, c + e * math.asin(1.385 / PIT))
            G.lathe(q, "gatepost", "plinth", [(.105, 0), (.105, .055), (.088, .085), (.062, .150), (.074, .178), (.074, .205), (.054, .225), (.049, .55), (.054, .98)], 32, at=(x, 0, z), fine=1, least=14)
            G.lathe(q, "gatepost", "kerb", [(.054, .98), (.075, .998), (.075, 1.022), (.048, 1.052), (.068, 1.118), (.098, 1.150), (.104, 1.166), (.030, 1.166), (0, 1.166)], 32, at=(x, 0, z), fine=1, least=14)
            light(q, lamps, x, 1.166, z, 0, 1.25)


def light(q, lamps, x, y, z, turn=0.0, size=1.0, power=1.0):
    row = (x, y, z, turn, size, power, 0)
    lamps.append(row)
    mine = G.Parts()
    G.bowls(mine, [row])
    for (_, skin), v in mine.p.items():
        q.p.setdefault(("bowl", skin), []).extend(v)


def pit(q):
    a = np.linspace(0, 2 * np.pi, 97)[None]
    y = np.array([-1.30, -.02])[:, None]
    for i in range(0, 96, 16):
        put(q, "pit", "scale", polar(PIT, a[:, i:i + 17], y), np.stack(np.broadcast_arrays(a[:, i:i + 17] * G.wrap("scale", 2 * np.pi * PIT) / (2 * np.pi), y + 1.3), -1), inward)


def ceiling(q):
    s = np.r_[0, .30, .60, np.linspace(S_TIP2, S_TIP, 3), np.linspace(S_TIP, S_BASE, 25)[1:], LONG]
    u = np.array([-1, -.84, -.48, 0, .48, .84])
    step = 2 * np.pi / PETALS
    a = np.r_[((np.arange(PETALS)[:, None] + .5 + u[None] / 2) * step).ravel(), PETALS * step]
    A, S = np.meshgrid(a, s)
    c = roof(S)
    e = 1e-3
    d = (roof(np.clip(S + e, 0, LONG)) - roof(np.clip(S - e, 0, LONG)))
    d /= np.linalg.norm(d, axis=-1, keepdims=True)
    nr, ny = d[..., 1], -d[..., 0]
    flip = np.where(ny > 0, -1, 1)
    nr, ny = nr * flip, ny * flip
    h = bulge(A, S)
    P = polar(c[..., 0] + nr * h, A, c[..., 1] + ny * h)
    N = G.grid_normals(P[:, :-1], wrap=True)
    N = np.concatenate([N, N[:, :1]], 1)
    N = np.where((N[..., 1:2]).mean() > 0, -N, N)
    T = np.stack([A * MEAN, S], -1)
    m = len(u)
    for i in range(0, PETALS * len(u), m):
        q.add("ceiling", "lotusvault", P[:, i:i + m + 1], N[:, i:i + m + 1], T[:, i:i + m + 1], G.grid_faces(len(s), m + 1))
    r0, y0 = c[-1, 0]
    prof = [(r0, y0), (11.12, 7.545, .05), (10.86, 7.500, .06), (10.66, 7.560, .07), (10.585, 7.76, .06), (10.560, 8.06, .03), (10.53, 8.20, .02), (10.50, 8.405)]
    swept(q, "lip", "kerb", prof, 144, 8, k=2)


def door_half(y, half, spring, high):
    big = (half ** 2 + (high - spring) ** 2) / (2 * half)
    side = big - half
    k = np.clip(y - spring, 0, high - spring)
    x = np.where(y <= spring, half, np.sqrt(np.maximum(big ** 2 - k ** 2, 0)) - side)
    return np.where(y < high, np.maximum(x, 0), 0)


DOOR = {"half": 1.50, "spring": 1.72, "high": 3.12}
OUT = {"half": 1.20, "spring": 1.72, "high": 2.92}


def wall(q):
    grow = .075
    y = np.unique(np.round(np.r_[0, .40, .44, DOOR["spring"], np.linspace(DOOR["spring"], DOOR["high"] + grow, 11), 4.92], 4))
    zone = lambda i: 0 if y[i + 1] <= .4001 else 1 if y[i + 1] <= .4401 else 2
    m = 72
    for side in (0, np.pi):
        x0 = door_half(y, DOOR["half"] + grow, DOOR["spring"], DOOR["high"] + grow)[:, None] / R
        t = np.linspace(0, 1, m + 1)[None]
        a = side + x0 + (np.pi - 2 * x0) * t
        P = polar(R, a, y[:, None])
        N = -np.stack([np.sin(a), 0 * a, -np.cos(a)], -1)
        for skin, i, j in (("plinth", 0, 1), ("kerb", 1, 2), ("black", 2, len(y) - 1)):
            T = np.stack(np.broadcast_arrays(a * G.wrap(skin, 2 * np.pi * R) / (2 * np.pi), y[:, None]), -1)
            keep = [i] + [k for k in range(i + 1, j) if skin == "black"] + [j]
            for lo, hi in ((0, 12), (12, 60), (60, m)):
                rows = keep if (lo, hi) != (12, 60) else [keep[0], keep[-1]]
                put(q, "wall", skin, P[rows, lo:hi + 1], T[rows, lo:hi + 1], inward, N[rows, lo:hi + 1])
    prof = [(R, 4.92), (R - .045, 4.94, .012), (R - .060, 4.985, .012), (R - .030, 5.010, .008), (R - .030, 5.050, .008), (R - .085, 5.075, .014), (R - .095, 5.120, .014), (R - .040, 5.150, .010), (R, 5.150)]
    swept(q, "cornice", "kerb", [v[:2] for v in prof[::-1]], 144, 8)
    f = np.linspace(0, np.pi, 6)
    for k in range(PETALS):
        c = k * 2 * np.pi / PETALS
        lo = DOOR["high"] + grow + .05 if k in (0, PETALS // 2) else .44
        h = np.array([lo, 4.92])[:, None]
        P = polar(R - .046 * np.sin(f)[None], c - .042 * np.cos(f)[None] / R, h)
        put(q, "ribs", "plinth", P, np.stack(np.broadcast_arrays(h, (f * .046)[None]), -1), inward)


def frame(q, name, skin, path, place, prof, scale=1.0):
    d = np.gradient(path, axis=0)
    n = unit(np.stack([d[:, 1], -d[:, 0]], 1))
    n[0], n[-1] = (np.sign(path[0, 0]) or 1, 0), (np.sign(path[-1, 0]) or -1, 0)
    prof = np.array(prof, float)
    P = np.stack([place(path[:, 0] + n[:, 0] * e, np.maximum(path[:, 1] + n[:, 1] * e, 0), g) for e, g in prof])
    run = np.r_[0, np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))]
    arc = np.r_[0, np.cumsum(np.linalg.norm(np.diff(prof, axis=0), axis=1))]
    centre = place(np.array([0.0]), np.array([path[:, 1].max() * .45]), np.array([-1.0]))[0]
    N = G.grid_normals(P)
    f = centre - P
    N = np.where((N * f).sum(-1).mean() < 0, -N, N)
    q.add(name, skin, P, N, np.stack(np.broadcast_arrays(run[None], arc[:, None]), -1), G.grid_faces(len(prof), len(path)))


def shape_of(id_, n):
    p = np.array(BELLS[id_]["wall"], float) - np.array(BELLS[id_]["centre"], float)
    a, r = np.arctan2(p[:, 0], -p[:, 1]) - rad(BELLS[id_]["az"]), np.hypot(*p.T)
    a = np.mod(a, 2 * np.pi)
    o = np.argsort(a)
    g = np.linspace(0, 2 * np.pi, n + 1)
    return g, np.interp(g, a[o], r[o], period=2 * np.pi) / r.max()


def seals(q, lamps):
    out = []
    for k, id_ in enumerate(ORDER):
        c = rad(22.5 + 45 * k)
        place = lambda X, Y, h, c=c: polar(R - h, c + X / R, SEAL["y"] + Y)
        g, shape = shape_of(id_, POINTS[id_] * (1 if G.FINE < 2 else 3))
        rho, h = np.array(STEP).T
        soft = np.clip((rho - .20) / .35, 0, 1)[:, None]
        Q = rho[:, None] * SEAL["plate"] * (shape[None] * soft + (1 - soft))
        X, Y = Q * np.sin(g)[None], Q * np.cos(g)[None]
        P = place(X, Y, np.broadcast_to(h[:, None], X.shape))
        run = np.zeros_like(Q)
        flat = np.stack([X, Y, np.broadcast_to(h[:, None], X.shape)], -1)
        for i in range(len(rho) - 2, -1, -1):
            run[i] = run[i + 1] + np.linalg.norm(flat[i] - flat[i + 1], axis=-1)
        run *= (SEAL["plate"] * 1.045 / run[0].max())
        cx, cy = (k % 3 + .5) * SEAL["cell"], (k // 3 + .5) * SEAL["cell"]
        T = np.stack([cx + run * np.sin(g)[None], cy + run * np.cos(g)[None]], -1)
        crease = [0, 1, 3, 4, 5, 6, 7, 8, len(rho) - 1]
        for i, j in ((0, 1), (1, 3), (3, 4), (4, 5), (5, 6), (6, 7), (7, 8), (8, 9)):
            put(q, "seal", "seals", P[i:j + 1], T[i:j + 1], inward)
        b = np.linspace(0, 2 * np.pi, 53 if G.FINE < 2 else 145)[None]
        ring = np.array([(1.120, .002), (1.120, .034), (1.098, .056), (1.060, .070), (1.022, .056), (1.004, .026), (1.0, .008)])
        n = np.gradient(ring, axis=0)
        n = unit(np.stack([-n[:, 1], n[:, 0]], 1))
        n = n if n[3, 1] > 0 else -n
        P = place(ring[:, :1] * np.sin(b), ring[:, :1] * np.cos(b), np.repeat(ring[:, 1:], b.shape[1], 1))
        side = lambda X, Y: np.stack([X * math.cos(c), Y, X * math.sin(c)], -1)
        N = side(n[:, :1] * np.sin(b), n[:, :1] * np.cos(b)) + n[:, 1:, None] * -np.array([math.sin(c), 0, -math.cos(c)])
        arc = np.r_[0, np.cumsum(np.linalg.norm(np.diff(ring, axis=0), axis=1))]
        put(q, "sealring", "kerb", P, np.stack(np.broadcast_arrays(b * G.wrap("kerb", 2 * np.pi * 1.06) / (2 * np.pi), arc[:, None]), -1), None, unit(N))
        g2, shape2 = shape_of(id_, POINTS[id_] // 2)
        r0 = np.minimum(shape2 * SEAL["plate"] - .01, .90)
        w = np.stack([r0, 0 * r0 + 1.005])
        X, Y = w * np.sin(g2)[None], w * np.cos(g2)[None]
        put(q, "seal", "seals", place(X, Y, 0 * X + .008), np.stack([cx + X * .995, cy + Y * .995], -1), inward)
        out.append(wall_lamp(q, c))
    return out


def wall_lamp(q, c):
    out = np.array([math.sin(c), 0, -math.cos(c)])
    side = np.array([math.cos(c), 0, math.sin(c)])
    way = np.array([(0, 3.34), (.10, 3.345), (.26, 3.43), (.43, 3.62), (.58, 3.66), (.675, 3.58), (.70, 3.46)])
    s = np.linspace(0, 1, 13)
    k = np.r_[0, np.cumsum(np.linalg.norm(np.diff(way, axis=0), axis=1))]
    w = np.stack([PchipInterpolator(k / k[-1], way[:, 0])(s), PchipInterpolator(k / k[-1], way[:, 1])(s)], 1)
    d = unit(np.gradient(w, axis=0))
    f = np.linspace(0, 2 * np.pi, 7)[None]
    r = (.017 - .006 * s)[:, None]
    n = -out[None, None] * (d[:, 1:] * np.cos(f))[..., None] + np.array([0, 1.0, 0]) * (-d[:, :1] * np.cos(f))[..., None] + side * np.repeat(np.sin(f), 13, 0)[..., None]
    P = (R - w[:, :1, None]) * out[None, None] + np.array([0, 1.0, 0]) * w[:, 1:, None] + n * r[..., None]
    run = np.r_[0, np.cumsum(np.linalg.norm(np.diff(w, axis=0), axis=1))]
    put(q, "arm", "kerb", P, np.stack(np.broadcast_arrays(run[:, None], f * .016), -1), None, unit(n))
    m = out * (R - .70)
    small = .56
    size = lambda prof: [(a * small, b * small) for a, b in prof]
    at = (m[0], 3.17, m[2])
    G.lathe(q, "wallbell", "kerb", size(BELL_OUT[::-1]), 22, at=at, fine=1, least=22)
    G.lathe(q, "wallbell", "gildin", size(BELL_IN), 22, at=at, fine=1, least=22)
    G.lathe(q, "wallbell", "lampball", [(0, -.030), (.026, -.018), (.030, .004), (.018, .030), (.008, .040), (.007, .16)], 12, at=at, fine=1, least=12)
    b = np.linspace(0, 2 * np.pi, 21)[None]
    ros = np.array([(.075, .002), (.075, .014), (.050, .026), (.020, .030)])
    P = polar(R - ros[:, 1:], c + ros[:, :1] * np.sin(b) / R, 3.34 + ros[:, :1] * np.cos(b))
    put(q, "arm", "kerb", P, np.stack([ros[:, :1] * np.sin(b), ros[:, :1] * np.cos(b)], -1), inward)
    return [float(m[0]), 3.17, float(m[2])]


def doors(q, lamps):
    for c, name in ((0.0, "north"), (np.pi, "south")):
        passage(q, c, R, 22.5, DOOR, "walk")
        passage(q, c, 25.3, 26.45, OUT, "walk")
        for d, r, s, w in ((DOOR, R, 1, .075), (DOOR, 22.5, -1, .05), (OUT, 25.3, 1, .05), (OUT, 26.45, -1, .075)):
            y = np.r_[0, d["spring"], np.linspace(d["spring"], d["high"], 12)[1:]]
            x = door_half(np.minimum(y, d["high"] - 1e-9), d["half"], d["spring"], d["high"])
            x[-1] = 0
            half = np.stack([x, y], 1)
            path = np.concatenate([half * [-1, 1], half[-2::-1]])[::-1]
            k = w / .075
            prof = [(.075 * k, 0), (.072 * k, .030 * k), (.040 * k, .058 * k), (.002, .052 * k), (-.016 * k, .010), (-.012, -.03), (0, -.05)]
            frame(q, "doorframe", "kerb", path, lambda X, h, g, r=r, s=s: polar(r - s * g, c + X / r, h), prof)
        landing(q, c, lamps)


def passage(q, c, r0, r1, d, skin):
    y = np.r_[0, d["spring"], np.linspace(d["spring"], d["high"], 10)[1:]]
    x = door_half(np.minimum(y, d["high"] - 1e-9), d["half"], d["spring"], d["high"])
    x[-1] = 0
    half = np.stack([x, y], 1)
    path = np.concatenate([half * [-1, 1], half[-2::-1]])
    run = np.r_[0, np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))]
    r = np.linspace(r0, r1, 3)[:, None]
    P = polar(r, c + path[None, :, 0] / r, path[None, :, 1])
    centre = polar((r0 + r1) / 2, c, d["spring"] * .8)
    put(q, "doorway", "black", P, np.stack(np.broadcast_arrays(run[None], r - r0), -1), lambda P_: centre - P_)
    x = np.linspace(-d["half"], d["half"], 5)[None]
    P = polar(r, c + x / r, 0.0)
    put(q, "doorfloor", skin, P, np.stack(np.broadcast_arrays(r, (x / d["half"] + 1) * 1.0), -1), UPWARD, UPWARD)


def section(n=9, half=HALF):
    a = np.linspace(0, np.arccos(SIDE / ARC), n)
    x, h = np.r_[half, half, (ARC * np.cos(a[1:]) - SIDE) * half / HALF], np.r_[0, SPRING, SPRING + ARC * np.sin(a[1:])]
    x[-1] = 0
    return np.r_[x, -x[-2::-1]], np.r_[h, h[-2::-1]]


def landing(q, c, lamps):
    lo, hi, mid = 22.5, 25.3, 23.9
    x, h = section()
    g = np.r_[0, np.cumsum(np.hypot(np.diff(x), np.diff(h)))]
    ends = rad(6.75)
    keep = x.size // 2
    for s0, s1 in ((-ends, ends),):
        a = np.linspace(s0, s1, 9)[:, None]
        for side in (1, -1):
            d, r = (OUT, hi) if side > 0 else (DOOR, lo)
            y = np.unique(np.round(np.r_[0, .40, .44, d["spring"], np.linspace(d["spring"], d["high"] + .05, 9), SPRING], 4))
            y = y[y <= SPRING + 1e-9]
            hole = door_half(y, d["half"] + .05, d["spring"], d["high"] + .05)
            for e in (-1, 1):
                w = np.linspace(0, 1, 4)[None]
                X = hole[:, None] * (1 - w) + ends * r * w
                P = polar(r, c + e * X / r, y[:, None])
                for i, j, skin in ((0, 1, "plinth"), (1, 2, "kerb"), (2, len(y) - 1, "black")):
                    put(q, "landing", skin, P[i:j + 1], np.stack([X, np.repeat(y[:, None], 4, 1)], -1)[i:j + 1], inward if side > 0 else (lambda P_: -inward(P_)))
        up = [i for i in range(len(x)) if h[i] >= SPRING - 1e-9]
        a = np.linspace(-ends, ends, 13)
        for part in (up[:len(up) // 2 + 1], up[len(up) // 2:]):
            xx, hh = x[part], h[part]
            P = polar(mid + xx[:, None], c + a[None], hh[:, None])
            lim = np.where(xx > 0, 1, -1)
            T = np.stack(np.broadcast_arrays(a[None] * mid, g[part][:, None]), -1)
            put(q, "landing", "black", P, T, lambda P_: polar(mid, c, 1.2) - P_)
    for e in (-1, 1):
        for r in (lo + .16, hi - .16):
            x, _, z = polar(r, c + e * rad(5.6))
            light(q, lamps, float(x), .036, float(z), 0, 1.35, 1.2)
    r = np.linspace(lo, hi, 4)[:, None]
    a = np.linspace(-ends, ends, 9)[None]
    P = polar(r, c + a, 0.0)
    put(q, "landing", "walk", P, np.stack(np.broadcast_arrays(a * mid, (r - lo) / (hi - lo) * 2.0), -1), UPWARD, UPWARD)


def inside(poly, x, z):
    p = np.asarray(poly, float)
    a, b = p, np.roll(p, 1, 0)
    hit = (a[:, 1] > z) != (b[:, 1] > z)
    with np.errstate(divide="ignore", invalid="ignore"):
        xx = (b[:, 0] - a[:, 0]) * (z - a[:, 1]) / (b[:, 1] - a[:, 1]) + a[:, 0]
    return (hit & (x < xx)).sum() % 2 == 1


def reach(id_, c, u, n, off):
    poly = VOID[id_]["poly"]
    for s in np.arange(1.0, 9, .005):
        p = c + n * off + u * s
        if inside(poly, *p):
            return s
    return 4.0


def crosses(q, lamps):
    rr = 2.3
    for k in range(8):
        az = rad(45 * k)
        c = np.array([28.75 * math.sin(az), -28.75 * math.cos(az)])
        arms = [(d["b"], np.array(BELLS[d["b"]]["centre"]) - c) for d in PLAN["doors"] if d["level"] == "mouth" and d["a"] == f"cross-{k}" and d["b"] in BELLS]
        gaps = []
        for id_, u in arms:
            u = u / np.linalg.norm(u)
            n = np.array([-u[1], u[0]])
            gaps.append((math.atan2(u[0], -u[1]), 1.0))
            arm(q, id_, c, u, n)
            for e in (-1, 1):
                far = reach(id_, c, u, n, e * 1.0)
                a_ = c + n * e * 1.0 + u * math.sqrt(rr ** 2 - 1.0)
                b_ = c + n * e * 1.0 + u * (far - .02)
                rail_line(q, a_, b_, -n * e)
        side = np.array([math.cos(az), math.sin(az)])
        out = np.array([math.sin(az), -math.cos(az)])
        for way in ((1,) if k == 0 else (1, 2) if k == 4 else ()):
            half = 1.2 if way == 1 else 1.55
            gaps.append((az + (np.pi if way == 1 else 0), half))
            x = np.linspace(-half, half, 5)[None]
            t = np.linspace(0, 1, 4)[:, None]
            hub = np.sqrt(1.42 ** 2 - (x * .85) ** 2)
            r = np.sqrt(26.45 ** 2 - x ** 2) * (1 - t) + (28.75 - hub) * t if way == 1 else (28.75 + hub) * (1 - t) + 31.62 * t
            P = np.stack([out[0] * r + side[0] * x, 0 * r, out[1] * r + side[1] * x], -1)
            put(q, "deck", "walk", P, np.stack(np.broadcast_arrays(r, x / half + 1), -1), UPWARD, UPWARD)
        disc(q, c, k, gaps, rr, lamps)


def arm(q, id_, c, u, n):
    k = ORDER.index(id_)
    at = lambda s, w, y=0.0: np.stack(np.broadcast_arrays(c[0] + u[0] * s + n[0] * w, y, c[1] + u[1] * s + n[1] * w), -1)
    far = lambda w: np.array([reach(id_, c, u, n, v) for v in w]) + .015
    near = lambda w: np.sqrt(np.maximum(1.42 ** 2 - (w * .9) ** 2, 0))
    long = float(far(np.array([0.0]))[0] - 1.42)
    m = max(1, round(long / 1.31))
    for a, b in ((-.955, -.012), (.012, .955)):
        w = np.linspace(a, b, 5)
        s0, s1 = near(w)[None], far(w)[None]
        for i in range(m):
            t = np.linspace(i / m, (i + 1) / m, 2)[:, None]
            s = s0 * (1 - t) + s1 * t
            put(q, "arms", "rays", at(s, w[None]), cell_of(k, np.repeat(np.array([[0.0], [1.0]]), 5, 1), (w - a)[None] / (b - a)), UPWARD, UPWARD)
    for a, b in ((-1.0, -.955), (-.012, .012), (.955, 1.0)):
        w = np.array([a, b])
        t = np.linspace(0, 1, 3)[:, None]
        s = near(w)[None] * (1 - t) + far(w)[None] * t
        put(q, "fillet", "kerb", at(s, w[None]), np.stack(np.broadcast_arrays(s, (w - a)[None]), -1), UPWARD, UPWARD)


def disc(q, c, k, gaps, rr, lamps):
    at = lambda r, a, y=0.0: np.stack(np.broadcast_arrays(c[0] + r * np.sin(a), y, c[1] - r * np.cos(a)), -1)
    a = np.linspace(0, 2 * np.pi, 49)
    cell, rho = 2.5 * SEAL["cell"], np.array([0, .31, .62])[:, None]
    put(q, "sealfloor", "seals", at(rho, a[None], 0.0), np.stack(np.broadcast_arrays(cell + rho * 1.6 * np.sin(a)[None], cell + rho * 1.6 * np.cos(a)[None]), -1), UPWARD, UPWARD)
    r = np.linspace(.62, 1.42, 2)[:, None]
    put(q, "deck", "scale", at(r, a[None]), np.stack(np.broadcast_arrays(a[None] * 1.02, r), -1), UPWARD, UPWARD)
    spans = []
    order = sorted([(g % (2 * np.pi), w) for g, w in gaps])
    for i, (g, w) in enumerate(order):
        h, w2 = order[(i + 1) % len(order)]
        h = h + (2 * np.pi if i == len(order) - 1 else 0)
        spans.append((g, w, h, w2))
    for g, w, h, w2 in spans:
        r = np.array([1.40, 1.75, 2.02, 2.26, rr])[:, None]
        lo, hi = g + np.arcsin(np.minimum(w / r, .985)), h - np.arcsin(np.minimum(w2 / r, .985))
        bad = hi < lo
        mid = (lo + hi) / 2
        lo, hi = np.where(bad, mid, lo), np.where(bad, mid, hi)
        n = max(3, int(round(float(hi[-1, 0] - lo[-1, 0]) * 7)))
        t = np.linspace(0, 1, n + 1)[None]
        b = lo * (1 - t) + hi * t
        P = at(r, b)
        put(q, "deck", "scale", P[:4], np.stack(np.broadcast_arrays(b * 1.85, r), -1)[:4], UPWARD, UPWARD)
        put(q, "fillet", "kerb", P[3:], np.stack(np.broadcast_arrays(b * 2.28, r), -1)[3:], UPWARD, UPWARD)
        y = np.array([-.34, -.04, 0.0])[:, None]
        put(q, "edge", "plinth", at(rr + np.array([-.10, 0, 0])[:, None], b[-1:], y), np.stack(np.broadcast_arrays(b[-1:] * rr, y * .3 + .1), -1), lambda P_: P_ - at(0, 0))
        rail_arc(q, c, rr - .07, float(lo[-1, 0]), float(hi[-1, 0]))
        m = (float(lo[-1, 0]) + float(hi[-1, 0])) / 2
        x, _, z = at(rr - .07, m)
        post(q, x, z)
        light(q, lamps, x, 1.166, z, 0, 1.25)


def post(q, x, z):
    G.lathe(q, "gatepost", "plinth", [(.080, 0), (.080, .05), (.050, .115), (.038, .17), (.036, .55), (.042, .98)], 24, at=(x, 0, z), fine=1, least=12)
    G.lathe(q, "gatepost", "kerb", [(.042, .98), (.062, 1.000), (.042, 1.034), (.060, 1.116), (.090, 1.150), (.096, 1.166), (.030, 1.166), (0, 1.166)], 24, at=(x, 0, z), fine=1, least=12)


def rail_line(q, a, b, face):
    L = float(np.linalg.norm(b - a))
    if L < .15:
        return
    t = np.linspace(0, 1, 2)[None]
    xz = a[None, None] * (1 - t[..., None]) + b[None, None] * t[..., None]
    y = np.array([.03, .955])[:, None]
    f3 = np.array([face[0], 0, face[1]])
    for e in (-1, 1):
        P = np.stack(np.broadcast_arrays(xz[..., 0] + face[0] * e * .006, y, xz[..., 1] + face[1] * e * .006), -1)
        put(q, "rail", "rail", P, np.stack(np.broadcast_arrays(t * L, y - .03), -1), f3 * e, f3 * e)
    s = np.linspace(0, 2 * np.pi, 8)[:, None]
    o = .036 * np.cos(s)
    P = np.stack(np.broadcast_arrays(xz[..., 0] + face[0] * o, .990 + .026 * np.sin(s), xz[..., 1] + face[1] * o), -1)
    N = np.stack(np.broadcast_arrays(face[0] * np.cos(s) / .036 + 0 * t, np.sin(s) / .026 + 0 * t, face[1] * np.cos(s) / .036 + 0 * t), -1)
    put(q, "hand", "kerb", P, np.stack(np.broadcast_arrays(t * L, s * .03), -1), None, unit(N))
    y = np.array([-.34, 0.0])[:, None]
    P = np.stack(np.broadcast_arrays(xz[..., 0] - face[0] * 0, y, xz[..., 1]), -1)
    put(q, "edge", "plinth", P, np.stack(np.broadcast_arrays(t * L, y * .3 + .1), -1), -f3, -f3)


def rail_arc(q, c, r, lo, hi):
    n = max(4, int(round((hi - lo) * 9)))
    a = np.linspace(lo, hi, n + 1)[None]
    y = np.array([.03, .955])[:, None]
    at = lambda rr, a_, y_: np.stack(np.broadcast_arrays(c[0] + rr * np.sin(a_), y_, c[1] - rr * np.cos(a_)), -1)
    out = np.stack([np.sin(a), 0 * a, -np.cos(a)], -1)
    for e in (-1, 1):
        put(q, "rail", "rail", at(r + e * .006, a, y), np.stack(np.broadcast_arrays((a - lo) * r, y - .03), -1), None, np.repeat(out * e, 2, 0))
    s = np.linspace(0, 2 * np.pi, 8)[:, None]
    P = at(r + .036 * np.cos(s), a, .990 + .026 * np.sin(s))
    N = np.stack(np.broadcast_arrays(np.sin(a) * np.cos(s) / .036, np.sin(s) / .026, -np.cos(a) * np.cos(s) / .036), -1)
    put(q, "hand", "kerb", P, np.stack(np.broadcast_arrays((a - lo) * r, s * .03), -1), None, unit(N))


BELL_OUT = [(0, .515), (.050, .512), (.098, .490), (.122, .445), (.134, .36), (.150, .25), (.180, .145), (.224, .062), (.266, .018), (.284, .0)]
BELL_IN = [(.284, 0), (.272, .003), (.216, .062), (.168, .150), (.138, .26), (.118, .38), (.090, .450), (0, .470)]
HANG = 3.62


def belllamps(q):
    out = []
    for s in PLAN["stands"]:
        if s.get("room") != "round" or s.get("waiting"):
            continue
        x, z = s["x"], s["z"]
        top = float(np.interp(math.hypot(x, z), _cq[::-1, 0], _cq[::-1, 1])) - HANG
        at = (x, HANG, z)
        G.lathe(q, "belllamp", "kerb", BELL_OUT[::-1], 68, at=at, fine=1, least=28)
        G.lathe(q, "belllamp", "gildin", BELL_IN, 68, at=at, fine=1, least=28)
        G.lathe(q, "belllamp", "clapper", [(0, .515), (.030, .520), (.038, .545), (.018, .580), (.030, .625), (.012, .655), (.009, .70)], 26, at=at, fine=1, least=12)
        G.lathe(q, "rodlamp", "clapper", [(.009, .70), (.009, top - .10)], 14, at=at, fine=1, least=8)
        G.lathe(q, "belllamp", "kerb", [(.009, top - .10), (.030, top - .085), (.060, top - .045), (.095, top - .015), (.10, top + .03)], 40, at=at, fine=1, least=20)
        G.lathe(q, "belllamp", "lampball", [(0, -.050), (.030, -.040), (.046, -.012), (.046, .014), (.030, .042), (.012, .055), (.010, .30)], 24, at=at, fine=1, least=14)
        out.append([float(x), HANG, float(z)])
    return out


def stands(q):
    for s in PLAN["stands"]:
        if s.get("room") == "round" and not s.get("waiting"):
            G.pedestal(q, {"x": s["x"], "y": STAND["y"], "z": s["z"], "r": STAND["r"], "key": s["id"]})


STAND = {"y": .90, "r": .60}
RAIL = (.852, .925)
SKIN_TILE = {"walk": (6.4, 2.0), "scale": (3.2, 3.2), "lotusvault": (2 * np.pi / PETALS * 2 * MEAN, LONG), "seals": (3 * SEAL["cell"], 3 * SEAL["cell"]), "rail": RAIL, "rays": (2 * CELL["long"], 4 * CELL["wide"]), "gildin": (1.0, 1.0), "lampball": (1.0, 1.0)}
TILE = lambda skin: G.TILE.get(skin) or SKIN_TILE[skin]


def build(fine):
    G.FINE = fine
    G.GRAIN.update(GRAIN)
    for k, v in SKIN_TILE.items():
        G.TILE.setdefault(k, list(v))
    q, lamps = G.Parts(), []
    floor(q)
    sills(q)
    parapet(q, lamps)
    pit(q)
    ceiling(q)
    wall(q)
    walls = seals(q, lamps)
    doors(q, lamps)
    crosses(q, lamps)
    hung = belllamps(q)
    stands(q)
    out = HERE / ("shapes/rund" if fine < 2 else "shapes/rundfine")
    q.save(out)
    np.save(out / "lamps.npy", np.array(lamps, float))
    lit = []
    for x, y, z in walls:
        c = math.atan2(x, -z)
        lit.append({**beams.spot([(R - .05) * math.sin(c), 1.36, -(R - .05) * math.cos(c)], [x, y - .03, z], 5.0, 1.45, WARM, .03, "beam"), "blend": .8})
    for x, y, z in hung:
        lit.append({**beams.spot([x, 1.15, z], [x, y - .05, z], 6.0, 1.15, WARM, .045, "beam"), "blend": .7})
    lit.append({"at": [0, -8.9, 0], "to": [0, 0, 0], "power": [2340, 1120, 410], "size": [15, 15], "spread": 140, "name": "beam"})
    (out / "beams.json").write_text(json.dumps(lit, indent=1), encoding="utf-8")
    (out / "tips.json").write_text("{}", encoding="utf-8")
    print("lamps", len(lamps), "ceiling long", round(LONG, 3), {k: tuple(round(float(x), 3) for x in v) for k, v in SKIN_TILE.items()})


if __name__ == "__main__":
    build(2 if "fine" in sys.argv else 1)
