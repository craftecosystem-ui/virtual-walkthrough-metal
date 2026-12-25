import json
import math
import sys
from pathlib import Path

import numpy as np
from scipy.integrate import cumulative_trapezoid
from scipy.interpolate import CubicSpline, PchipInterpolator
from scipy.ndimage import gaussian_filter1d
from scipy.optimize import brentq

HERE = Path(__file__).resolve().parents[1]
WALL = PchipInterpolator([-2.6, -1.7, 0, 3, 7, 11, 14.5, 17.6, 20.0, 21.6, 22.5], [12.35, 12.05, 12.2, 12.05, 11.6, 11.0, 10.2, 8.9, 7.0, 4.9, 2.6])
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
_y = np.linspace(-2.6, 22.5, 2511)
SIDE = CubicSpline(_y, gaussian_filter1d(WALL(np.clip(_y, 0, 22.5)), 90, mode="nearest"))
SKINS = ["brass", "copper", "iron", "verdigris", "silver", "lattice", "gold", "bidri"]
BACKS = ["black", "iron", "argent", "copper", "gilt", "iron", "verdigris", "argent"]
TURN = np.pi / 8
DOOR = {"half": .70, "high": 2.40, "clear": math.radians(5.0)}
KERB = {"r0": 10.22, "r1": 10.55, "lamp": 10.385, "high": .13, "n": 144}
RIMS = {"brass": "rim-brass", "copper": "rim-copper", "iron": "rim-iron", "verdigris": "rim-bronze", "silver": "rim-silver", "lattice": "rim-brass", "gold": "rim-gold", "bidri": "rim-silver", "gilt": "rim-gold", "argent": "rim-silver", "black": "rim-black"}
ROLL, PLAIN = .1388, .300
TILE = {k: v["tile"] for k, v in json.loads((HERE / "skins/tiles/tiles.json").read_text(encoding="utf-8")).items()}
MIDDLE = {"gold": 4.3, "bidri": 4.3, "silver": 4.1, "gilt": 3.5, "argent": 3.5}
GRAIN = {"floor": .010, "tray": .012, "lotus": .010, "kerb": .011, "dais": .007, "drum": .007, "collar": .007, "way": .010, "stand": .011, "petal": .020, "rim": .020, "behind": .028, "brim": .028, "door": .014, "wall": .060, "shade": .30, "cover": .040, "clapper": .012, "shelf": .012, "lantern": .010, "rod": .040, "frames": .035, "panes": .20, "crown": .060, "bowls": .012, "sill": .020, "porch": .035, "lip": .012, "bar": .02, "post": .10}
RHO = .030
STRAP = .185
FINE = 2


def grid_faces(nr, nc, wrap=False):
    r, c = np.meshgrid(np.arange(nr - 1), np.arange(nc if wrap else nc - 1), indexing="ij")
    a, b = r * nc + c, r * nc + (c + 1) % nc
    d, e = a + nc, b + nc
    return np.stack([a, b, e, a, e, d], -1).reshape(-1, 3)


def unit(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)


def grid_normals(P, wrap=False):
    if wrap:
        Q = np.concatenate([P[:, -1:], P, P[:, :1]], 1)
        du = Q[:, 2:] - Q[:, :-2]
    else:
        du = np.gradient(P, axis=1)
    return unit(np.cross(du, np.gradient(P, axis=0)))


def chart(P, N, T):
    if P.ndim == 3:
        step = lambda ax: np.linalg.norm(np.diff(P, axis=ax), axis=2)
        u = np.r_[0, np.cumsum(step(1).mean(0))]
        v = np.r_[0, np.cumsum(step(0).mean(1))]
        return np.stack(np.meshgrid(u, v), -1).reshape(-1, 2).astype(np.float32)
    P, n = P.reshape(-1, 3), np.abs(N.reshape(-1, 3)).sum(0)
    a = np.argsort(-n, kind="stable")[0]
    side = np.array([-N.reshape(-1, 3)[0][2], 0, N.reshape(-1, 3)[0][0]])
    q = np.stack([P[:, 0], P[:, 2]], 1) if a == 1 else np.stack([P @ side, P[:, 1]], 1)
    return (q - q.min(0)).astype(np.float32)


def atlas(parts, size=4096, pad=4):
    all_ = [(key, i, np.maximum(x[5].max(0), 1e-4), GRAIN[next(k for k in sorted(GRAIN, key=len, reverse=True) if key[0].startswith(k))]) for key, q in parts.p.items() for i, x in enumerate(q)]

    def lay(k):
        box = []
        for key, i, s, g in all_:
            w, h = (int(np.clip(np.ceil(v * k / g), 2, None)) + 1 for v in s)
            box.append((h, w, True) if h > w else (w, h, False))
        order = sorted(range(len(box)), key=lambda j: (-box[j][1], -box[j][0]))
        at, x, y, row = [None] * len(box), pad, pad, 0
        shelves = []
        for j in order:
            w, h, _ = box[j]
            if w + 2 * pad > size:
                return None
            for s in shelves:
                if s[2] >= h and s[0] + w + pad <= size:
                    at[j] = (s[0], s[1])
                    s[0] += w + pad
                    break
            else:
                if y + h + pad > size:
                    return None
                at[j] = (pad, y)
                shelves.append([pad + w + pad, y, h])
                y += h + pad
        return box, at

    lo, hi = .05, 6.0
    for _ in range(24):
        mid = (lo * hi) ** .5
        lo, hi = (mid, hi) if lay(mid) else (lo, mid)
    box, at = lay(lo)
    used = 0
    for (key, i, s, _), (w, h, turned_), (x, y) in zip(all_, box, at):
        q = list(parts.p[key][i])
        uv = q[5] / s
        uv = uv[:, ::-1] if turned_ else uv
        q[5] = ((np.array([x, y]) + .5 + uv * np.array([w - 1, h - 1])) / size).astype(np.float32)
        parts.p[key][i] = tuple(q)
        used += w * h
    print("light map: fineness", round(lo, 3), "filled", round(used / size ** 2, 3), "islands", len(all_))


def wrap(skin, length):
    w = TILE.get("rim" if skin.startswith("rim-") else skin, [0])[0]
    return length if not w or length < w * .5 else max(1, round(length / w)) * w


class Parts:
    size = 4096

    def __init__(self):
        self.p = {}

    def add(self, name, skin, P, N, T, I, E=None):
        L = chart(np.asarray(P, float), np.asarray(N, float), T)
        P, N, T = (np.asarray(v, np.float32).reshape(-1, d) for v, d in ((P, 3), (N, 3), (T, 2)))
        I = np.asarray(I)
        tri = P[I].astype(np.float64)
        g = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0])
        keep = np.linalg.norm(g, axis=1) > 1e-12
        I, g = I[keep], g[keep]
        if len(I) and (np.einsum("ij,ij->i", g, N[I].mean(1)) < 0).mean() > .5:
            I = I[:, ::-1]
        full = lambda v, d: np.full(len(P), d, np.float32) if v is None else np.broadcast_to(np.asarray(v, np.float32).reshape(-1) if np.ndim(v) else np.float32(v), (len(P),)).copy()
        self.p.setdefault((name, skin), []).append((P, N, T, I.astype(np.int64), full(E, 0), L))

    def save(self, out):
        atlas(self, self.size)
        out.mkdir(parents=True, exist_ok=True)
        for f in out.glob("*.npz"):
            f.unlink()
        total, say = 0, []
        for (name, skin), q in self.p.items():
            at = np.cumsum([0] + [len(x[0]) for x in q[:-1]])
            c = lambda i: np.concatenate([x[i] for x in q])
            many = sum(k[0] == name for k in self.p) > 1
            np.savez(out / f"{name}{"~" + skin if many else ""}.npz", P=c(0), N=c(1), T=c(2), I=np.concatenate([x[3] + a for x, a in zip(q, at)]).astype(np.int32), E=c(4), L=c(5), skin=skin)
            n = sum(len(x[3]) for x in q)
            total += n
            say.append(f"{name} {n}")
        print(out.name, "all", total, "|", ", ".join(say))


def bevelled(points, b, k=5):
    out, p = [], [np.array(q[:2], float) for q in points]
    for i, q in enumerate(points):
        bb = q[2] if len(q) > 2 else b
        if i in (0, len(p) - 1) or bb == 0:
            out.append(p[i])
            continue
        u, v = p[i - 1] - p[i], p[i + 1] - p[i]
        lu, lv = np.linalg.norm(u), np.linalg.norm(v)
        bb = min(bb, lu * .48, lv * .48)
        A, B = p[i] + u / lu * bb, p[i] + v / lv * bb
        for t in np.linspace(0, 1, k):
            out.append((1 - t) ** 2 * A + 2 * t * (1 - t) * p[i] + t * t * B)
    return np.array(out)


def section(points, bevel, k):
    q = bevelled(points, bevel, k)
    q = q[np.r_[True, np.linalg.norm(np.diff(q, axis=0), axis=1) > 1e-7]]
    d = np.diff(q, axis=0)
    L = np.linalg.norm(d, axis=1)
    nn = np.stack([d[:, 1], -d[:, 0]], 1) / L[:, None]
    m = np.concatenate([nn[:1], nn[:-1] / L[:-1, None] + nn[1:] / L[1:, None], nn[-1:]])
    return q, unit(m), np.r_[0, np.cumsum(L)]


def turned(parts, name, skin, points, n=96, bevel=.006, at=(0, 0, 0), k=None, a0=0.0, a1=None, mark=None):
    rows, nor, arc = section(points, bevel, k or (2 if FINE < 2 else 5))
    n = max(12, int(round(n * (.42 if FINE < 2 else 1)))) if a1 is None else max(1, int(round(n)))
    a = np.linspace(a0, a0 + 2 * np.pi if a1 is None else a1, n + 1)
    r = rows[:, 0]
    P = np.stack([r[:, None] * np.sin(a)[None] + at[0], np.repeat(rows[:, 1:2], n + 1, 1) + at[1], -r[:, None] * np.cos(a)[None] + at[2]], -1)
    N = np.stack([nor[:, :1] * np.sin(a)[None], np.repeat(nor[:, 1:2], n + 1, 1), -nor[:, :1] * np.cos(a)[None]], -1)
    T = np.stack([np.repeat((a - a0)[None] * wrap(skin, r.max() * (a[-1] - a0)) / (a[-1] - a0), len(r), 0), np.repeat(arc[:, None], n + 1, 1)], -1)
    E = None if mark is None else np.repeat(np.array([mark(*q) for q in rows], float)[:, None], n + 1, 1)
    parts.add(name, skin, P, N, T, grid_faces(len(r), n + 1), E)
    if a1 is not None:
        for t, s in ((a0, -1), (a1, 1)):
            c = rows.mean(0) * [1, 0] + [0, rows[:, 1].min()]
            q = np.vstack([rows, [rows[-1, 0], rows[:, 1].min()], [rows[0, 0], rows[:, 1].min()]])
            V = np.stack([q[:, 0] * np.sin(t) + at[0], q[:, 1] + at[1], -q[:, 0] * np.cos(t) + at[2]], -1)
            M = np.array([c[0] * np.sin(t) + at[0], c[1] + at[1], -c[0] * np.cos(t) + at[2]])
            m = s * np.array([np.cos(t), 0, np.sin(t)])
            parts.add(name, skin, np.vstack([V, M]), np.repeat([m], len(V) + 1, 0), np.vstack([q, c]), [[i, i + 1, len(V)] for i in range(len(V) - 1)])


def lathe(parts, name, skin, prof, n=96, at=(0, 0, 0), fine=6, lobes=0, depth=0.0, least=16):
    prof = np.array(prof, float)
    fine = max(min(fine, 2), int(round(fine * (1 if FINE > 1 else .5))))
    n = max(least, int(round(n * (1 if FINE > 1 else .42))))
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(prof, axis=0), axis=1))]
    fr, fy = PchipInterpolator(s, prof[:, 0]), PchipInterpolator(s, prof[:, 1])
    q = np.r_[np.concatenate([np.linspace(s[i], s[i + 1], fine, endpoint=False) for i in range(len(s) - 1)]), s[-1]]
    r, y = np.maximum(fr(q), 0), fy(q)
    a = np.linspace(0, 2 * np.pi, n + 1)
    R = r[:, None] * (1 + depth * np.cos(lobes * a)[None]) if lobes else np.repeat(r[:, None], n + 1, 1)
    P = np.stack([R * np.sin(a)[None] + at[0], np.repeat(y[:, None], n + 1, 1) + at[1], -R * np.cos(a)[None] + at[2]], -1)
    dr, dy = np.gradient(r, q), np.gradient(y, q)
    N = np.stack([dy[:, None] * np.sin(a)[None], np.repeat(-dr[:, None], n + 1, 1), -dy[:, None] * np.cos(a)[None]], -1)
    if lobes:
        N = grid_normals(P)
        if np.einsum("ijk,ijk->ij", N, np.stack([np.sin(a)[None] + 0 * R, 0 * R, -np.cos(a)[None] + 0 * R], -1)).mean() < 0:
            N = -N
    N, i = unit(N), 0
    while i < len(r) - 1:
        j = i + 1
        while j < len(r) - 1 and max(r[i:j + 2]) < 1.7 * max(min(r[i:j + 2]), .02):
            j += 1
        T = np.stack([np.repeat(a[None] * wrap(skin, max(r[i:j + 1].max(), .01) * 2 * np.pi) / (2 * np.pi), j - i + 1, 0), np.repeat(q[i:j + 1, None], n + 1, 1)], -1)
        parts.add(name, skin, P[i:j + 1], N[i:j + 1], T, grid_faces(j - i + 1, n + 1))
        i = j


def melon(parts, name, skin, prof, lobes, depth, v0=0.0, fine=5):
    prof = np.array(prof, float)
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(prof, axis=0), axis=1))]
    q = np.linspace(0, s[-1], (len(prof) - 1) * (2 if FINE < 2 else fine) + 1)
    r, y = PchipInterpolator(s, prof[:, 0])(q), PchipInterpolator(s, prof[:, 1])(q)
    m = 5 if FINE < 2 else 14
    u = np.linspace(-1, 1, m + 1)
    u = np.sign(u) * np.abs(u) ** .85
    a = np.r_[((np.arange(lobes)[:, None] + .5 + u[None, :-1] / 2) / lobes).ravel(), 1] * 2 * np.pi
    w = np.r_[np.tile(1 - np.sqrt(np.maximum(1 - (.96 * u[:-1]) ** 2, 0)), lobes), 1 - (1 - .96 ** 2) ** .5]
    k = depth * np.sin(np.pi * np.clip(q / s[-1], 0, 1)) ** .55
    R = r[:, None] * (1 - k[:, None] * w[None])
    P = np.stack([R * np.sin(a)[None], np.repeat(y[:, None], len(a), 1), -R * np.cos(a)[None]], -1)
    N = grid_normals(P[:, :-1], wrap=True)
    N = np.concatenate([N, N[:, :1]], 1)
    if np.einsum("ijk,ijk->ij", N, np.stack([np.sin(a)[None] + 0 * R, 0 * R, -np.cos(a)[None] + 0 * R], -1)).mean() < 0:
        N = -N
    parts.add(name, skin, P, N, np.stack([np.repeat(a[None] * wrap(skin, r.max() * 2 * np.pi) / (2 * np.pi), len(q), 0), v0 + np.repeat(q[:, None], len(a), 1)], -1), grid_faces(len(q), len(a)))


def slab(parts, name, skin, wide, z0, z1, top, bevel, low=-.045):
    x = np.array([-wide / 2, -wide / 2, -wide / 2 + bevel, wide / 2 - bevel, wide / 2, wide / 2])
    y = np.array([low, top - bevel, top, top, top - bevel, low])
    nx = np.array([-1, -.924, 0, 0, .924, 1])
    ny = np.sqrt(1 - nx ** 2)
    z = np.array([z0, z1])
    P = np.stack([np.repeat(x[None], 2, 0), np.repeat(y[None], 2, 0), np.repeat(z[:, None], 6, 1)], -1)
    N = np.stack([np.repeat(nx[None], 2, 0), np.repeat(ny[None], 2, 0), np.zeros((2, 6))], -1)
    parts.add(name, skin, P, N, P[..., [0, 2]], grid_faces(2, 6))


def plane(parts, name, skin, P, n, T=None, E=None):
    P = np.array(P, float)
    parts.add(name, skin, P, np.repeat([n], len(P), 0), P[:, [0, 2]] if T is None else T, [[0, 1, 2], [0, 2, 3]], E)


F = PchipInterpolator([0, .15, .32, .46, .58, .70, .79, .86, .915, .955, .982, 1], [.76, .90, .985, 1, .975, .885, .745, .565, .36, .185, .07, 0])
_t = np.linspace(-.3, 1.3, 6401)
_f = np.where(_t <= 1, F(np.clip(_t, 0, 1)), -F(np.clip(2 - _t, 0, 1)))
OUTLINE = CubicSpline(_t, gaussian_filter1d(_f, 70))


def profile(k0, s0, a, b, foot, tip, high):
    Y = np.linspace(-.6, high + .3, 1600)

    def go(k1):
        s = cumulative_trapezoid(k0 + (k1 - k0) * smooth(a, b, Y), Y, initial=0)
        s = s - np.interp(0, Y, s) + s0
        r = cumulative_trapezoid(s, Y, initial=0)
        return r - np.interp(0, Y, r) + foot

    k1 = brentq(lambda q: np.interp(high, Y, go(q)) - tip, -3, 1)
    return CubicSpline(Y, go(k1))


class Leaf:
    def __init__(self, a0, half, y0, high, mid, bulge, lip=.08):
        self.a0, self.half, self.y0, self.high, self.mid, self.bulge, self.lip = a0, half, y0, high, mid, bulge, lip
        self.top = brentq(lambda y: float(self.w(y)) - .010, y0 + high * .9, y0 + high * 1.02)
        yy = np.linspace(0, self.top, 3000)
        r = mid(yy)
        self.V = CubicSpline(yy, np.r_[0, np.cumsum(np.hypot(np.diff(yy), np.diff(r)))])
        w = self.w(yy)
        self.S = CubicSpline(yy, np.r_[0, np.cumsum(np.hypot(np.diff(yy), np.diff(w)))])

    def w(self, y):
        return self.half * OUTLINE((np.asarray(y) - self.y0) / self.high)

    def pos(self, X, y):
        w = np.maximum(self.w(y), .004)
        s = np.minimum(np.abs(X) / w, 1.1)
        b = self.bulge(y)
        r = self.mid(y) + b * s ** 2.3 - self.lip * np.minimum(1, w / 1.2) * s ** 8
        A = self.a0 + X / SIDE(np.clip(y, 0, 22))
        return np.stack([r * np.sin(A), y + 0 * A, -r * np.cos(A)], -1)

    def frame(self, X, y, h=.0015):
        X, y = np.broadcast_arrays(np.asarray(X, float), np.asarray(y, float))
        dX, dy = self.pos(X + h, y) - self.pos(X - h, y), self.pos(X, y + h) - self.pos(X, y - h)
        n = unit(np.cross(dX, dy))
        inward = -np.stack([np.sin(self.a0 + X / 12), 0 * X, -np.cos(self.a0 + X / 12)], -1)
        n = np.where((n * inward).sum(-1, keepdims=True) < 0, -n, n)
        return dX / (2 * h), dy / (2 * h), n

    def rows(self, y0, n, at=()):
        s = np.linspace(0, 1, 4001) * (self.S(self.top) - self.S(y0)) + self.S(y0)
        yy = np.interp(s, self.S(np.linspace(0, self.top, 4001)), np.linspace(0, self.top, 4001))
        w = self.w(yy)
        dens = 1 + 2.2 * smooth(1.5, .1, w)
        c = np.r_[0, np.cumsum((dens[1:] + dens[:-1]) / 2)]
        y = np.interp(np.linspace(0, c[-1], n), c, yy)
        for v in at:
            y[np.argmin(np.abs(y - v))] = v
        return np.unique(y)

    def edge(self, y, h=1e-3):
        d = (self.w(y + h) - self.w(y - h)) / (2 * h)
        c = 1 / np.sqrt(1 + d * d)
        return d, c, np.minimum(1, self.w(y) * c / .60)

    def strip(self, parts, name, skin, y, side, cut, at):
        cut = np.array(cut, float)
        d, c, q = self.edge(y)
        E, h, nE, nh = cut.T
        X = side * np.maximum(self.w(y)[:, None] - E[None] * (q / c)[:, None], 0)
        yy = np.repeat(y[:, None], len(cut), 1)
        PX, PY, n0 = self.frame(X, yy)
        inn = unit(PX * (-side * c)[:, None, None] + PY * (d * c)[:, None, None])
        P = self.pos(X, yy) + n0 * (h[None] * q[:, None])[..., None]
        N = unit(inn * nE[None, :, None] + n0 * nh[None, :, None])
        S = self.S(y)[:, None] - E[None] * (q * d * c)[:, None]
        parts.add(name, skin, P, N, np.stack([S, np.repeat(np.asarray(at, float)[None], len(y), 0)], -1), grid_faces(len(y), len(cut)))

    def build(self, parts, name, skin, y0=.30, rows=64, cols=11, door=False):
        rows, cols = (int(rows * .64), max(5, int(cols * .72))) if FINE < 2 else (int(rows * 1.5), int(cols * 2))
        y = self.rows(y0, rows, (DOOR["high"],) if door else ())
        rim = name.replace("petal", "rim").replace("behind", "brim")
        th = np.radians(np.linspace(-15, 250, 6 if FINE < 2 else 19))
        roll = [(RHO + RHO * np.cos(t), .4 * RHO + RHO * np.sin(t), np.cos(t), np.sin(t)) for t in th]
        for side in (-1, 1):
            self.strip(parts, rim, RIMS[skin], y, side, roll, ROLL * (250 - np.degrees(th)) / 265)
            self.strip(parts, rim, RIMS[skin], y, side, *(([(1.94 * RHO, .007, 0, 1), (STRAP, .007, 0, 1), (STRAP + .007, 0, .6, .8)], [ROLL, ROLL + .1268, ROLL + .1348]) if FINE < 2 else ([(1.94 * RHO, .007, 0, 1), (STRAP, .007, 0, 1), (STRAP + .004, .0045, .75, .66), (STRAP + .007, 0, .5, .87)], [ROLL, ROLL + .1268, ROLL + .1310, ROLL + .1348])))
        d, c, q = self.edge(y)
        w = np.maximum(self.w(y) - (STRAP + .007) * q / c, 0)
        if door:
            jd = 2 if FINE < 2 else 8
            near = np.linspace(0, 1, jd + 1)[None] * (DOOR["half"] * np.minimum(1, w / 2.2))[:, None]
            u = np.linspace(0, 1, cols - jd + 1)[1:] ** .85
            x = np.concatenate([near, near[:, -1:] + (w[:, None] - near[:, -1:]) * u[None]], 1)
        else:
            u = 1 - (1 - np.linspace(0, 1, cols + 1)) ** 1.3
            x = w[:, None] * u[None]
        X = np.concatenate([-x[:, ::-1], x[:, 1:]], 1)
        yy = np.repeat(y[:, None], X.shape[1], 1)
        _, _, N = self.frame(X, yy)
        E = (self.w(y)[:, None] - np.abs(X)) * c[:, None]
        I = grid_faces(*X.shape)
        if door:
            mid = np.abs(X.reshape(-1)[I]).max(1) <= DOOR["half"] + 1e-6
            low = yy.reshape(-1)[I].max(1) <= DOOR["high"] + 1e-6
            I = I[~(mid & low)]
        parts.add(name, skin, self.pos(X, yy), N, np.stack([(-X if name == "behind7" else X) + MIDDLE.get(skin, 0), np.repeat(self.V(y)[:, None], X.shape[1], 1)], -1), I, np.maximum(E, STRAP + .006))
        self.bud(parts, rim, RIMS[skin], name)
        return y

    def bud(self, parts, name, skin, leaf):
        p = self.pos(np.zeros(1), np.array([self.top - .02]))[0]
        _, up, n = (v[0] for v in self.frame(np.zeros(1), np.array([self.top - .03])))
        up = unit(up)
        side = np.cross(up, n)
        q = np.array([(0, -.045), (.020, -.040), (.034, -.020), (.043, .008), (.044, .035), (.036, .068), (.022, .100), (.010, .130), (0, .150)])
        s = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]
        t = np.linspace(0, s[-1], 7 if FINE < 2 else 18)
        r, h = np.maximum(PchipInterpolator(s, q[:, 0])(t), 0), PchipInterpolator(s, q[:, 1])(t)
        a = np.linspace(0, 2 * np.pi, 9 if FINE < 2 else 25)
        dr, dh = np.gradient(r, t), np.gradient(h, t)
        ring = np.cos(a)[:, None] * side[None] + np.sin(a)[:, None] * n[None]
        P = p + r[:, None, None] * ring[None] + h[:, None, None] * up
        N = unit(dh[:, None, None] * ring[None] - dr[:, None, None] * up)
        parts.add(name, skin, P, N, np.stack([np.repeat(a[None] * .0366, len(t), 0), PLAIN + np.repeat(t[:, None], len(a), 1)], -1), grid_faces(len(t), len(a)))
        if leaf.startswith("petal"):
            TIPS[leaf] = (p + n * .085 + up * .03).tolist()

    def opening(self, parts, name, skin):
        a, H = DOOR["half"], DOOR["high"]
        cuts = [[(0, -.055, -1, 0), (0, .014, -1, 0)], [(0, .014, -.7, .7), (.005, .019, 0, 1), (.044, .019, 0, 1), (.049, .014, .7, .7), (.050, .008, 1, .1)]]
        t = np.radians(np.linspace(165, -10, 4 if FINE < 2 else 9))
        cuts.append([(.066 + .016 * np.cos(q), .004 + .016 * np.sin(q), np.cos(q), np.sin(q)) for q in t])
        up = np.linspace(0, 1, 4 if FINE < 2 else 11)
        across = np.linspace(-1, 1, 4 if FINE < 2 else 13)
        for cut in cuts:
            d, h, nd, nh = np.array(cut, float).T
            for kind in ("left", "top", "right"):
                if kind == "top":
                    X = across[:, None] * (a + d)[None]
                    y = np.repeat((H + d)[None], len(across), 0)
                    out = (0, 1)
                else:
                    s = -1 if kind == "left" else 1
                    X = np.repeat(s * (a + d)[None], len(up), 0)
                    y = up[:, None] * (H + d)[None]
                    out = (s, 0)
                PX, PY, n0 = self.frame(X, y)
                lat = unit(PX * out[0] + PY * out[1])
                parts.add(name, skin, self.pos(X, y) + n0 * h[None, :, None], unit(lat * nd[None, :, None] + n0 * nh[None, :, None]), np.stack([X if kind == "top" else y, PLAIN + np.repeat(np.r_[0, np.cumsum(np.hypot(np.diff(d), np.diff(h)))][None], len(X), 0)], -1), grid_faces(*X.shape))

    def wing(self, parts, name, skin, side):
        a, H, g = DOOR["half"], DOOR["high"], .002
        x0, x1, y0, y1 = g, a - .003, .006, H - .004
        c = np.r_[x0, x0 + .004, np.linspace(x0, x1, 3 if FINE < 2 else 10)[1:-1], x1 - .004, x1]
        r = np.r_[y0, y0 + .004, np.linspace(y0, y1, 5 if FINE < 2 else 16)[1:-1], y1 - .004, y1]
        X, y = np.meshgrid(side * c, r)
        PX, PY, n = self.frame(X, y)
        N = n.copy()
        for i, d in ((0, -1), (-1, 1)):
            N[:, i] = unit(n[:, i] + d * side * unit(PX[:, i]))
            N[i] = unit(N[i] + d * unit(PY[i]))
        h = np.zeros_like(X)
        h[:, [0, -1]] = -.004
        h[[0, -1]] = -.004
        face = "door" if skin == "gilt" else skin
        parts.add(name, face, self.pos(X, y) + n * h[..., None], N, np.stack([X + .70, y], -1), grid_faces(*X.shape), 9.0)
        loop = [(X[0], y[0], (0, -1)), (X[-1], y[-1], (0, 1)), (X[:, 0], y[:, 0], (-side, 0)), (X[:, -1], y[:, -1], (side, 0))]
        for u, v, o in loop:
            px, py, nn = self.frame(u, v)
            m = unit(px * o[0] + py * o[1])
            P = np.stack([self.pos(u, v) - nn * .004, self.pos(u, v) - nn * .040], 1)
            parts.add(name, "plinth", P, np.stack([m, m], 1), np.stack([np.stack([u + v, u * 0 + .036 * i], -1) for i in (0, 1)], 1), grid_faces(len(u), 2))
        self.pull(parts, name, "kerb", side)

    def back(self, parts, name, side):
        a, H = DOOR["half"], DOOR["high"]
        X, y = np.meshgrid(side * np.linspace(.002, a - .003, 4), np.linspace(.006, H - .004, 7))
        n = self.frame(X, y)[2]
        parts.add(name, "door", self.pos(X, y) - n * .040, -n, np.stack([X + .70, y], -1), grid_faces(*X.shape))
        self.pull(parts, name, "kerb", side, True)
        if side > 0:
            q = np.array([(-.016, .040, -1, 0), (-.016, .045, -.8, .6), (-.012, .047, 0, 1), (.012, .047, 0, 1), (.016, .045, .8, .6), (.016, .040, 1, 0)])
            y = np.linspace(.006, H - .004, 7)
            X, y = np.broadcast_arrays(q[None, :, 0], y[:, None])
            px, _, n = self.frame(X, y)
            parts.add(name, "kerb", self.pos(X, y) - n * q[None, :, 1:2], unit(unit(px) * q[None, :, 2:3] - n * q[None, :, 3:]), np.stack([y, X + .02], -1), grid_faces(*X.shape))

    def pull(self, parts, name, skin, side, flip=False):
        X, y = np.array([side * .115]), np.array([1.12])
        px, _, n = (v[0] for v in self.frame(X, y))
        px, p = unit(px), self.pos(X, y)[0]
        if flip:
            p, n = p - n * .040, -n
        up = np.cross(n, px)
        up = up if up[1] > 0 else -up
        q = np.array([(.058, 0), (.056, .006), (.038, .010), (.020, .026), (0, .032)] if FINE < 2 else [(.058, 0), (.058, .004), (.050, .009), (.040, .009), (.034, .014), (.020, .026), (.008, .031), (0, .032)])
        a = np.linspace(0, 2 * np.pi, 11 if FINE < 2 else 25)
        ring = np.cos(a)[:, None] * px + np.sin(a)[:, None] * up
        P = p + q[:, :1, None] * ring[None] + q[:, 1:, None] * n
        dq = np.gradient(q, axis=0)
        N = unit(dq[:, 1][:, None, None] * ring[None] - dq[:, 0][:, None, None] * n)
        parts.add(name, skin, P, N, np.stack([np.repeat(a[None] * .0366, len(q), 0), np.repeat(np.linspace(0, .08, len(q))[:, None], len(a), 1)], -1), grid_faces(len(q), len(a)))
        b = np.linspace(0, 2 * np.pi, 5 if FINE < 2 else 13)
        c = p + n * .030 - up * .062 + .060 * ring
        N = np.cos(b)[None, :, None] * ring[:, None] + np.sin(b)[None, :, None] * n
        parts.add(name, skin, c[:, None] + .0068 * N, N, np.stack([np.repeat(a[:, None] * .060, len(b), 1), np.repeat(b[None] * .0068, len(a), 0)], -1), grid_faces(len(a), len(b)))


def main_leaf(k):
    mid = profile(.022, -.105, 3.8, 6.4, 11.06, 9.98, 8.5)
    return Leaf(k * np.pi / 4 + TURN, 3.95, -1.2, 9.7, mid, lambda y: .03 + .55 * (1 - smooth(4.0, 8.9, y)))


def back_leaf(j):
    mid = lambda y: SIDE(np.clip(y, -1, 22)) - .36 - .72 * smooth(5.6, 11.2, y) ** 1.6
    return Leaf(j * np.pi / 4, 3.3, -1.2, 11.1, mid, lambda y: .03 + .20 * (1 - smooth(5.0, 10.0, y)), .05)


def wall(parts):
    y = np.r_[np.linspace(.2, 17, 8 if FINE < 2 else 56, endpoint=False), np.linspace(17, 22.5, 9 if FINE < 2 else 30), DOOR["high"] + .10, 4.0]
    beads = ((10.2, .06, .10), (10.55, .035, .05), (9.85, .035, .05), (16.6, .06, .10), (16.95, .035, .05), (16.25, .035, .05), (20.45, .06, .10))
    for yy, _, wid in beads:
        y = np.r_[y[np.abs(y - yy) > wid], np.linspace(yy - wid, yy + wid, (5 if wid > .06 else 3) if FINE < 2 else 9)]
    y = np.unique(y)
    a = np.linspace(0, 2 * np.pi, 97 if FINE < 2 else 193)
    r = WALL(y)
    for yy, amp, wid in beads:
        r = r - amp * np.where(np.abs(y - yy) < wid, np.maximum(np.cos(np.pi / 2 * (y - yy) / wid), 0) ** 1.2, 0)
    P = np.stack([r[:, None] * np.sin(a)[None], np.repeat(y[:, None], len(a), 1), -r[:, None] * np.cos(a)[None]], -1)
    N = grid_normals(P[:, :-1], wrap=True)
    N = np.concatenate([N, N[:, :1]], 1)
    if (N[..., 0] * np.sin(a)[None] - N[..., 2] * np.cos(a)[None]).mean() > 0:
        N = -N
    s = np.r_[0, np.cumsum(np.hypot(np.diff(r), np.diff(y)))]
    T = np.stack([np.repeat((a * 72 / 2 / np.pi)[None], len(y), 0), np.repeat(s[:, None], len(a), 1)], -1)
    m = int(np.argmin(np.abs(y - 4.0))) + 1
    top = int(np.argmin(np.abs(y - 20.45)))
    parts.add("wall", "vault", P[m - 1:top + 1], N[m - 1:top + 1], T[m - 1:top + 1], grid_faces(top - m + 2, len(a)))
    parts.add("wall", "vault", P[top:], N[top:], T[top:] * [1 / 3, 1], grid_faces(len(y) - top, len(a)))
    P, N, T, y = P[:m], N[:m], T[:m], y[:m]
    I = grid_faces(len(y), len(a))
    az, up = np.repeat(a[None], len(y), 0).reshape(-1)[I], np.repeat(y[:, None], len(a), 1).reshape(-1)[I].max(1)
    off = np.minimum(np.abs((az + np.pi) % (2 * np.pi) - np.pi), np.abs(az - np.pi)).max(1)
    parts.add("shade", "vault", P, N, T, I[~((off < math.radians(3.76)) & (up < DOOR["high"] + .11))], np.repeat(y[:, None], len(a), 1))


def windows(parts, n=24, y0=17.15, high=2.75, half=.30):
    f = PchipInterpolator([0, .06, .22, .45, .68, .84, .93, 1], [.0, .42, .84, 1, .84, .50, .20, 0])
    t, s = np.linspace(0, 1, 9 if FINE < 2 else 41), np.linspace(-1, 1, 3 if FINE < 2 else 17)
    prof = np.linspace(y0, y0 + high * 1.6, 400)
    arc = np.r_[0, np.cumsum(np.hypot(np.diff(WALL(prof)), np.diff(prof)))]
    y = np.interp(t * high, arc, prof)
    m, e = (16, 3) if FINE < 2 else (80, 10)
    for k in range(n):
        a0 = (k + .5) / n * 2 * np.pi
        X = half * f(t)[:, None] * s[None]
        r = (WALL(y) - .03)[:, None]
        A = a0 + X / WALL(y)[:, None]
        P = np.stack([r * np.sin(A), np.repeat(y[:, None], len(s), 1), -r * np.cos(A)], -1)
        N = grid_normals(P)
        N[0], N[-1] = N[1], N[-2]
        if (N[..., 0] * np.sin(A) - N[..., 2] * np.cos(A)).mean() > 0:
            N = -N
        parts.add("panes", "sky", P, N, np.stack([X, np.repeat((t * high)[:, None], len(s), 1)], -1), grid_faces(len(t), len(s)))
        q = np.linspace(0, 2, m + 1)
        tt, side = np.where(q <= 1, q, 2 - q), np.where(q <= 1, 1, -1)
        yy = np.interp(tt * high, arc, prof)
        xx = side * half * f(tt)
        az = a0 + xx / WALL(yy)
        c = np.stack([(WALL(yy) - .05) * np.sin(az), yy, -(WALL(yy) - .05) * np.cos(az)], -1)
        t1 = unit(np.gradient(c, axis=0))
        inn = -np.stack([np.sin(az), 0 * yy, -np.cos(az)], -1)
        B = unit(np.cross(t1, inn))
        inn = np.cross(B, t1)
        g = np.linspace(0, 2 * np.pi, e + 1)
        N = np.cos(g)[None, :, None] * B[:, None] + np.sin(g)[None, :, None] * inn[:, None]
        parts.add("frames", "kerb", c[:, None] + .045 * N, N, np.stack([np.repeat(q[:, None] * high, e + 1, 1), np.repeat(g[None] * .045, m + 1, 0)], -1), grid_faces(m + 1, e + 1))


def disc(parts, name, skin, r0, r1, y, n=192, rings=2, a0=0, a1=2 * np.pi, map_=lambda r, a, P: P[..., [0, 2]]):
    n = int(n * (.5 if FINE < 2 else 1))
    r, a = np.linspace(r0, r1, rings), np.linspace(a0, a1, n + 1)
    P = np.stack([r[:, None] * np.sin(a)[None], np.full((rings, n + 1), y), -r[:, None] * np.cos(a)[None]], -1)
    N = np.zeros_like(P)
    N[..., 1] = 1
    parts.add(name, skin, P, N, map_(r[:, None], a[None], P), grid_faces(rings, n + 1))


LOTUS = {"r": 10.625, "high": .43}


def lotus(parts):
    step = 2 * np.pi / KERB["n"]
    g = PchipInterpolator([0, .20, .38, .55, .70, .82, .91, .97, 1], [.82, .95, 1.0, .93, .755, .515, .285, .105, 0])
    rc = CubicSpline([0, .3, .62, .85, 1], [10.650, 10.618, 10.660, 10.690, 10.655], bc_type="natural")
    nu, nv = (4, 6) if FINE < 2 else (14, 24)
    u = np.linspace(-1, 1, nu + 1)
    v = 1 - (1 - np.linspace(0, 1, nv + 1)) ** 1.25
    for front in (True, False):
        vv = v if front else np.linspace(.30, 1, 4 if FINE < 2 else 16)
        U, Q = np.meshgrid(u, vv)
        half = np.maximum(.5 * step * LOTUS["r"] * g(Q), 1e-4)
        X = U * half
        lean = .036 * np.abs(U) ** 2.6 * np.minimum(1, half / .10) + (0 if front else .058)
        y = .012 + LOTUS["high"] * Q * (1 if front else 1.02) - .008 * U ** 2 * (Q > .02)
        r = rc(Q) + lean
        for i in range(KERB["n"]):
            c = (i + (.5 if front else 0)) * step
            off = min(abs((c + np.pi) % (2 * np.pi) - np.pi), abs(c % (2 * np.pi) - np.pi))
            if off < DOOR["clear"] + (step * .45 if not front else 0) - 1e-6:
                continue
            A = c + X / LOTUS["r"]
            P = np.stack([r * np.sin(A), y, -r * np.cos(A)], -1)
            N = grid_normals(P)
            inn = -np.stack([np.sin(A), 0 * A, -np.cos(A)], -1)
            if (N * inn).sum(-1).mean() < 0:
                N = -N
            N[-1] = N[-2]
            parts.add("lotus", "lotus", P, N, np.stack([X + (i + .5) * step * LOTUS["r"], y], -1), grid_faces(*X.shape))
            if front and FINE > 1:
                k = [j for j in range(len(vv)) if vv[j] >= .45]
                for s in (0, -1):
                    e = P[k, s]
                    back = e - inn[k, s] * .016 - [0, .003, 0]
                    o = np.sign(U[0, s])
                    m = unit(np.stack([o * np.cos(A[k, s]) * .6, 0 * y[k, s] + .8, o * np.sin(A[k, s]) * .6], -1))
                    parts.add("lotus", "lotus", np.stack([e, back], 1), np.stack([m, m], 1), np.stack([np.stack([X[k, s] + c * LOTUS["r"], .452 + 0 * y[k, s] + .006 * q], -1) for q in (0, 1)], 1), grid_faces(len(k), 2))


def arcs(parts, name, skin, points, bevel):
    c, n = DOOR["clear"], round((np.pi - 2 * DOOR["clear"]) / (2 * np.pi / KERB["n"])) * (.70 if FINE < 2 else 2)
    for a in (0, np.pi):
        turned(parts, name, skin, points, n, bevel, a0=a + c, a1=a + np.pi - c)


def doorways(parts):
    c = DOOR["clear"]
    for j in (0, 4):
        a = j * np.pi / 4
        t = np.linspace(-c, c, 5)
        r = np.array([KERB["r0"], 11.2, 11.88])
        P = np.stack([r[:, None] * np.sin(a + t)[None], np.full((3, 5), .001), -r[:, None] * np.cos(a + t)[None]], -1)
        parts.add("sill", "stone", P, np.repeat([[0, 1, 0]], 15, 0), P[..., [0, 2]], grid_faces(3, 5))
        M = np.array([[np.cos(a), 0, -np.sin(a)], [0, 1, 0], [np.sin(a), 0, np.cos(a)]])
        turn = lambda v: np.array(v, float) @ M.T
        plane(parts, "bar", "kerb", turn([(-.76, .004, -11.79), (.76, .004, -11.79), (.76, .004, -11.90), (-.76, .004, -11.90)]), (0, 1, 0))
        for s in (-1, 1):
            q = np.array([(10.55, 0), (10.55, .30), (10.62, .345), (12.05, .345), (12.05, 0)])
            for e, m in ((0, -s), (.004, s)):
                t = a + s * (c + e)
                P = np.stack([q[:, 0] * np.sin(t), q[:, 1], -q[:, 0] * np.cos(t)], -1)
                parts.add("cover", "plinth", P, np.repeat([[m * np.cos(t), 0, m * np.sin(t)]], 5, 0), np.stack([q[:, 0], .425 + q[:, 1] * .09], 1), [[0, 1, 2], [0, 2, 3], [0, 3, 4]])


def pedestal(parts, w):
    R, H = w["r"], w["y"]
    few = FINE < 2
    f, s = max(R + .022, .165), max(R - .05, R * .74)
    pts = [(f, 0), (f, .022), (f - .016, .040)] if few else [(f, 0), (f, .018), (f - .004, .030), (f - .016, .040)]
    pts += [(s + .012 + (f - .024 - s - .012) * (1 - np.sin(q)), .044 + .075 * (1 - np.cos(q))) for q in np.linspace(0, np.pi / 2, 4 if few else 10)]
    bead = lambda y, r, b: [(r + b * np.cos(q), y + b * np.sin(q)) for q in np.radians(np.linspace(-80, 80, 3 if few else 9))]
    pts += bead(.133, s + .004, .012)
    y = np.linspace(.150, H - .150, 4 if few else 16)
    waist = .030 * min(1, R / .22)
    pts += [(s - waist * np.sin(np.pi * (v - .15) / (H - .30)) ** .8 if 0 < i < len(y) - 1 else s, v) for i, v in enumerate(y)]
    pts += bead(H - .133, s + .004, .012)
    pts += [(s + .010 + (R - .014 - s - .010) * (1 - np.cos(q)), H - .116 + .066 * np.sin(q)) for q in np.linspace(0, np.pi / 2, 3 if few else 10)]
    pts += [(R - .010, H - .046), (R, H - .034), (R, H - .010), (R - .011, H), (0, H)] if few else [(R - .010, H - .046), (R - .002, H - .040), (R, H - .032), (R, H - .012), (R - .003, H - .004), (R - .011, H), (0, H)]
    pts = np.array(pts)
    pts = pts[np.r_[True, np.linalg.norm(np.diff(pts, axis=0), axis=1) > 1e-5]]
    bright = lambda v: v < .043 or abs(v - .133) < .0135 or abs(v - H + .133) < .0135 or H - .049 < v < H - .0005
    d = np.diff(pts, axis=0)
    L = np.linalg.norm(d, axis=1)
    nn = np.stack([d[:, 1], -d[:, 0]], 1) / L[:, None]
    n = int(np.clip(round(16 + 34 * R), 18, 30)) if few else 96
    a = np.linspace(0, 2 * np.pi, n + 1)
    soft = np.concatenate([nn[:1], unit(nn[:-1] / L[:-1, None] + nn[1:] / L[1:, None]), nn[-1:]])
    arc = np.r_[0, np.cumsum(L)]
    P = np.stack([pts[:, :1] * np.sin(a)[None] + w["x"], np.repeat(pts[:, 1:], n + 1, 1), -pts[:, :1] * np.cos(a)[None] + w["z"]], -1)
    N = np.stack([soft[:, :1] * np.sin(a)[None], np.repeat(soft[:, 1:], n + 1, 1), -soft[:, :1] * np.cos(a)[None]], -1)
    kind = [bright((pts[i, 1] + pts[i + 1, 1]) / 2) for i in range(len(pts) - 2)]
    i = 0
    while i < len(kind):
        j = i
        while j < len(kind) and kind[j] == kind[i]:
            j += 1
        skin = "kerb" if kind[i] else "plinth"
        T = np.stack([np.repeat(a[None] * wrap(skin, R * 2 * np.pi) / (2 * np.pi), j - i + 1, 0), np.repeat(arc[i:j + 1, None], n + 1, 1)], -1)
        parts.add(f"stand-{w['key']}", skin, P[i:j + 1], N[i:j + 1], T, grid_faces(j - i + 1, n + 1))
        i = j
    top = np.concatenate([P[-2], P[-1][:1]])
    parts.add(f"stand-{w['key']}", "plinth", top, np.repeat([[0, 1, 0]], len(top), 0), top[:, [0, 2]] - [w["x"], w["z"]], [[i, i + 1, n + 1] for i in range(n)])


def bowls(parts, lamps):
    a = np.linspace(0, 2 * np.pi, 9)
    for x, y, z, turn, k, _, _ in lamps:
        for q, m in (([(.024, 0), (.044, .020)], (.72, -.70)), ([(.044, .020), (.002, .007)], (-.30, .95))):
            q = np.array(q) * k
            P = np.stack([q[:, :1] * np.sin(a)[None] + x, np.repeat(q[:, 1:], 9, 1) + y, -q[:, :1] * np.cos(a)[None] + z], -1)
            N = np.repeat(np.stack([m[0] * np.sin(a), 0 * a + m[1], -m[0] * np.cos(a)], -1)[None], 2, 0)
            parts.add("bowls", "clapper", P, unit(N), np.stack([np.repeat(a[None] * .04, 2, 0), np.repeat([[0], [.04]], 9, 1)], -1), grid_faces(2, 9))


def tongue(q):
    ball = lambda lo, hi, n: [(.275 * np.cos(t), 4.545 + .265 * np.sin(t)) for t in np.radians(np.linspace(lo, hi, n))]
    lathe(q, "clapper", "clapper", [(0, 4.085), (.022, 4.094), (.044, 4.124), (.042, 4.160), (.022, 4.196), (.034, 4.214), (.074, 4.228), (.090, 4.252), (.080, 4.280)], 32, fine=4)
    melon(q, "clapper", "clapper", ball(-73, -9, 6), 16, .16)
    lathe(q, "clapper", "kerb", [(.2716, 4.503), (.284, 4.506), (.294, 4.522), (.297, 4.545), (.294, 4.568), (.284, 4.584), (.2716, 4.587)], 96, fine=3)
    lathe(q, "clapper", "clapper", ball(9, 62, 5) + [(.120, 4.786)], 96, fine=4)
    lathe(q, "clapper", "kerb", [(.120, 4.786), (.150, 4.790), (.162, 4.808), (.150, 4.826), (.112, 4.834)], 64, fine=3)
    lathe(q, "clapper", "clapper", [(.112, 4.834), (.092, 4.870), (.092, 4.910), (.118, 4.952)], 48, fine=4)
    lathe(q, "clapper", "kerb", [(.118, 4.952), (.158, 4.958), (.172, 4.978), (.158, 4.998), (.150, 5.002)], 64, fine=3)
    melon(q, "shelf", "clapper", [(.150, 5.002), (.330, 5.036), (.560, 5.120), (.760, 5.250), (.890, 5.400), (.935, 5.500)], 16, .115)
    turned(q, "shelf", "kerb", [(.930, 5.500), (.985, 5.503, .008), (1.045, 5.522, .010), (1.075, 5.530, .006), (1.075, 5.556, .006), (1.052, 5.565, .004), (.902, 5.565, 0), (.902, 5.600, .008), (.872, 5.622, .008), (.868, 5.655, .008), (.890, 5.664, .008), (.890, 5.694, .008), (.836, 5.703)], 128, .006)
    turned(q, "lantern", "lantern", [(.842, 5.700), (.842, 6.200)], 96, 0)
    turned(q, "shelf", "kerb", [(.836, 6.197), (.892, 6.206, .008), (.892, 6.240, .008), (.868, 6.252, .006), (.872, 6.284, .008), (.915, 6.296, .008), (.915, 6.326, .008), (.850, 6.340)], 128, .006)
    melon(q, "lantern", "lantern", [(.862, 6.336), (.866, 6.440), (.836, 6.600), (.750, 6.770), (.620, 6.915), (.455, 7.030)], 16, .085, .52)
    lathe(q, "rod", "kerb", [(.455, 7.030), (.462, 7.046), (.440, 7.062)], 64, fine=2)
    lathe(q, "rod", "clapper", [(.440, 7.062), (.330, 7.105), (.225, 7.170), (.155, 7.260), (.128, 7.350)], 64, fine=3)
    lathe(q, "rod", "kerb", [(.128, 7.350), (.190, 7.362), (.212, 7.386), (.190, 7.410), (.110, 7.424)], 48, fine=3)
    lathe(q, "rod", "clapper", [(.110, 7.424), (.098, 7.490), (.142, 7.560), (.160, 7.620), (.134, 7.690), (.070, 7.745), (.052, 7.760)], 40, fine=4)
    for i in range(6):
        y = 7.76 + i * 2.1
        lathe(q, "rod", "clapper", [(.052, y), (.052, y + 2.0)], 24, fine=2)
        lathe(q, "rod", "kerb", [(.052, y + 2.0), (.074, y + 2.012), (.084, y + 2.05), (.074, y + 2.088), (.052, y + 2.1)], 24, fine=3)
    lathe(q, "rod", "clapper", [(.052, 20.36), (.11, 20.44), (.17, 20.6), (.2, 20.8), (.16, 21.0), (.12, 21.4), (.12, 22.5)], 32, fine=4)


TIPS = {}


def build(out, fine):
    global FINE
    FINE = fine
    TIPS.clear()
    q = Parts()
    wall(q)
    for k, s in enumerate(SKINS):
        main_leaf(k).build(q, f"petal{k}", s)
    for j, s in enumerate(BACKS):
        door = j in (0, 4)
        L = back_leaf(j)
        L.build(q, f"behind{j}", s, y0=0.0 if door else .30, rows=44, cols=9 if door else 6, door=door)
        if door:
            L.opening(q, f"brim{j}", RIMS[s])
            for side, n in ((-1, "l"), (1, "r")):
                L.wing(q, f"door{j}{n}", s, side)
    for k in range(4):
        disc(q, "floor", "floor", 4.55, 10.24, 0, 48, 7, k * np.pi / 2, (k + 1) * np.pi / 2, lambda r, a, P: np.stack(np.broadcast_arrays(a * 32 / np.pi, r - 4.55), -1))
    arcs(q, "kerb", "kerb", [(10.55, 0), (10.55, .09, .02), (10.47, .13, .025), (10.30, .13, .02), (10.22, .10, .02), (10.22, -.02)], .01)
    lotus(q)
    arcs(q, "cover", "plinth", [(12.15, .345), (10.765, .335, .01), (10.765, .003, .004), (10.53, .003)], .004)
    doorways(q)
    turned(q, "lip", "kerb", [(4.56, -.02), (4.56, .0045, .003), (4.45, .0045, .003), (4.45, -.95)], 192, .003)
    turned(q, "trayrim", "kerb", [(4.436, -.06), (4.436, .010, .005), (4.385, .010, .005), (4.385, -.05)], 192, .005)
    turned(q, "trayrim2", "kerb", [(1.65, -.05), (1.65, .010, .005), (1.602, .010, .005), (1.602, -.06)], 160, .005)
    disc(q, "tray", "sand", 1.64, 4.395, -.03, n=192, map_=lambda r, a, P: np.stack([P[..., 0] + 4.42, 4.42 - P[..., 2]], -1))
    slab(q, "way", "stone", 1.5, 1.50, 4.53, .024, .010, -.03)
    slab(q, "wayrim", "kerb", 1.58, 1.52, 4.52, .012, .004, -.14)
    turned(q, "dais", "stone", [(1.590, -.05), (1.590, .010, .006), (1.55, .016, .004), (1.55, .15), (1.15, .15, 0), (1.15, .30), (.43, .30)], 224, .012)
    turned(q, "drum", "stone", [(.44, .30), (.44, 1.24), (.0, 1.24)], 128, .012)
    turned(q, "collar", "kerb", [(.44, .30), (.485, .30, .004), (.485, .345, .012), (.455, .37, .008), (.44, .40)], 112, .006)
    turned(q, "collar2", "kerb", [(.44, 1.12), (.452, 1.135, .006), (.468, 1.165, .012), (.468, 1.215, .012), (.44, 1.243, .004), (.40, 1.243)], 112, .006)
    turned(q, "post", "vault", [(1.5, -16), (1.5, -.05)], 96)
    tongue(q)
    windows(q)
    lathe(q, "crown", "clapper", [(.12, 22.0), (.35, 22.05), (.6, 22.2), (1.0, 22.32), (1.5, 22.30), (2.0, 22.25), (2.35, 22.30), (2.62, 22.48)], 160, fine=4, lobes=16, depth=.03)
    for w in json.loads((HERE / "make/stands.json").read_text(encoding="utf-8"))["works"]:
        if "stand" in w:
            pedestal(q, w)
    lamps = []
    for r, y, n, half, size, power, kind in ((1.36, .15, 48, .5, .92, .50, 0), (.97, .30, 36, 0, .92, .40, 1)):
        for i in range(n):
            a = (i + half) / n * 2 * np.pi
            lamps.append((r * np.sin(a), y, -r * np.cos(a), a, size, power, kind))
    for i in range(24):
        a = (i + .5) / 24 * 2 * np.pi
        lamps.append((.985 * np.sin(a), 5.565, -.985 * np.cos(a), a, 1.7, .6, 2))
    for i in range(KERB["n"]):
        a = (i + .5) / KERB["n"] * 2 * np.pi
        if min(abs((a + np.pi) % (2 * np.pi) - np.pi), abs(a - np.pi)) > DOOR["clear"]:
            lamps.append((KERB["lamp"] * np.sin(a), KERB["high"], -KERB["lamp"] * np.cos(a), a, 1.0, 1.15, 3))
    if FINE < 2:
        bowls(q, lamps)
    q.save(out)
    np.save(out / "lamps.npy", np.array(lamps))
    (out / "tips.json").write_text(json.dumps(TIPS), encoding="utf-8")
    print({k: np.round(v, 2).tolist() for k, v in TIPS.items()}, len(lamps), "lamps")


if __name__ == "__main__":
    if "web" in sys.argv or len(sys.argv) < 2:
        build(HERE / "shapes/web", 1)
    if "fine" in sys.argv or len(sys.argv) < 2:
        build(HERE / "shapes", 2)
