import json
import math
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy.interpolate import PchipInterpolator
from scipy.ndimage import distance_transform_edt, gaussian_filter, map_coordinates

HERE = Path(__file__).resolve().parent
PLAN = json.loads((HERE.parent / "plan.json").read_text(encoding="utf-8"))
TAU = 2 * math.pi


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def dome(d, w, h):
    t = np.clip(d / w, 0, 1)
    return h * np.sqrt(np.maximum(0, 1 - (1 - t) ** 2))


def roll(d, w, h):
    t = np.clip(d / w, 0, 1)
    return h * np.sqrt(np.maximum(0, 1 - (2 * t - 1) ** 2))


class Sheet:
    def __init__(self, w, h, px, fine=None, x0=None, y0=0.0, ring=False):
        self.w, self.h, self.ring = w, h, ring
        self.nx, self.ny = int(round(w / px)) + 1, int(round(h / px)) + 1
        self.px = (w / (self.nx - 1) + h / (self.ny - 1)) / 2
        self.s = fine or max(2, int(round(px / .002)))
        self.x0, self.y0 = (-w / 2 if x0 is None else x0), y0
        self.X, self.Y = np.meshgrid(self.x0 + np.linspace(0, w, self.nx), y0 + np.linspace(0, h, self.ny))
        self.H = np.zeros_like(self.X)
        self.K = np.zeros_like(self.X)
        self.m, self.n = (self.nx - 1) * self.s, (self.ny - 1) * self.s
        self.fp = self.px / self.s

    def fine(self):
        return np.meshgrid(self.x0 + (np.arange(self.m) + .5) / self.m * self.w, self.y0 + (np.arange(self.n) + .5) / self.n * self.h)

    def polys(self, shapes, off=(), at=None):
        im = Image.new("L", (self.m, self.n), 0)
        d = ImageDraw.Draw(im)
        for v, qs in ((1, shapes), (0, off)):
            for q in qs:
                for k in ((0, -1, 1) if self.ring else (0,)):
                    d.polygon([((x - self.x0) / self.w * self.m + k * self.m, (y - self.y0) / self.h * self.n) for x, y in q], fill=v)
        return np.asarray(im, bool)

    def lines(self, paths, wide):
        im = Image.new("L", (self.m, self.n), 0)
        d = ImageDraw.Draw(im)
        turn = 0
        for k, q in ((k, q) for k, q in enumerate(paths) for _ in range(3 if self.ring else 1)):
            turn = (turn + 1) % 3 if self.ring else 0
            w = wide[k] if hasattr(wide, "__len__") else wide
            p = [((x - self.x0) / self.w * self.m + (turn - 1 if self.ring else 0) * self.m, (y - self.y0) / self.h * self.n) for x, y in q]
            if hasattr(w, "__len__"):
                for a, b, c in zip(p[:-1], p[1:], w):
                    r = c / 2 / self.fp
                    d.line([a, b], fill=1, width=max(1, int(round(2 * r))))
                    d.ellipse([b[0] - r, b[1] - r, b[0] + r, b[1] + r], fill=1)
            else:
                r = w / 2 / self.fp
                d.line(p, fill=1, width=max(1, int(round(2 * r))), joint="curve")
                for a in (p[0], p[-1]):
                    d.ellipse([a[0] - r, a[1] - r, a[0] + r, a[1] + r], fill=1)
        return np.asarray(im, bool)

    def discs(self, c, r):
        im = Image.new("L", (self.m, self.n), 0)
        d = ImageDraw.Draw(im)
        for x, y in c:
            a, b, k = (x - self.x0) / self.w * self.m, (y - self.y0) / self.h * self.n, r / self.fp
            for o in ((0, -self.m, self.m) if self.ring else (0,)):
                d.ellipse([a - k + o, b - k, a + k + o, b + k], fill=1)
        return np.asarray(im, bool)

    def sd(self, mask):
        q = mask
        pad = 0
        if self.ring:
            pad = min(self.m, int(.4 / self.fp))
            q = np.concatenate([mask[:, -pad:], mask, mask[:, :pad]], 1)
        if q.all():
            d = np.full(q.shape, 9.0)
        elif not q.any():
            d = np.full(q.shape, -9.0)
        else:
            d = np.where(q, distance_transform_edt(q) - .5, .5 - distance_transform_edt(~q)) * self.fp
        gy, gx = np.meshgrid(np.arange(self.ny) * self.s - .5, np.arange(self.nx) * self.s - .5 + pad, indexing="ij")
        return map_coordinates(d, [gy, gx], order=1, mode="nearest")

    def balls(self, c, r, high=None, base=None):
        for x, y in ((x + k * self.w, y) for x, y in c for k in ((0, -1, 1) if self.ring else (0,))):
            if x + r < self.x0 or x - r > self.x0 + self.w:
                continue
            j0, j1 = np.searchsorted(self.X[0], [x - r, x + r])
            i0, i1 = np.searchsorted(self.Y[:, 0], [y - r, y + r])
            s = np.s_[max(i0 - 1, 0):i1 + 1, max(j0 - 1, 0):j1 + 1]
            d2 = (self.X[s] - x) ** 2 + (self.Y[s] - y) ** 2
            b = self.H[s].min() if base is None else base
            self.H[s] = np.maximum(self.H[s], np.where(d2 < r * r, b + (high or r) * np.sqrt(np.maximum(0, 1 - d2 / (r * r))), -9))

    def wear(self, fine=.010, wide=.05, k1=90, k2=26):
        a = self.H - gaussian_filter(self.H, fine / self.px, mode="wrap" if self.ring else "nearest")
        b = self.H - gaussian_filter(self.H, wide / self.px, mode="wrap" if self.ring else "nearest")
        return np.clip(.5 + k1 * a + k2 * b, 0, 1)

    def mesh(self, sd=None, thick=.05, back=False, close=(), edge=.008, E=None):
        X, Y, H = self.X.copy(), self.Y.copy(), self.H.copy()
        E = self.wear() if E is None else E
        nx, ny, px = self.nx, self.ny, self.px
        if sd is None:
            K = np.ones((ny - 1, nx - 1), bool)
        else:
            ins = sd > -.5 * px
            K = ins[:-1, :-1] & ins[1:, :-1] & ins[:-1, 1:] & ins[1:, 1:]
            q = np.pad(K, 1, constant_values=True)
            al = q[:-1, :-1] & q[1:, :-1] & q[:-1, 1:] & q[1:, 1:]
            q = np.pad(K, 1, constant_values=False)
            an = q[:-1, :-1] | q[1:, :-1] | q[:-1, 1:] | q[1:, 1:]
            rim = an & ~al
            gy, gx = np.gradient(sd, px)
            g = np.maximum(np.hypot(gx, gy), .3)
            mv = np.where(rim, np.clip(sd, -.95 * px, .95 * px), 0) / g ** 2
            X -= mv * gx
            Y -= mv * gy
            X[:, 0], X[:, -1], Y[0], Y[-1] = self.X[:, 0], self.X[:, -1], self.Y[0], self.Y[-1]
            d = np.where(rim, 0, np.maximum(sd, 0))
            H -= edge * (1 - np.sqrt(np.maximum(0, 1 - (1 - np.clip(d / edge, 0, 1)) ** 2)))
            E = np.where(d < edge * 1.6, np.maximum(E, .66), E)
        E = np.clip(E, 0, 1) + 2 * self.K
        ids = np.arange(nx * ny).reshape(ny, nx)
        i, j = np.nonzero(K)
        F = np.stack([ids[i, j], ids[i, j + 1], ids[i + 1, j + 1], ids[i + 1, j]], 1)
        V = np.stack([X, Y, H], -1).reshape(-1, 3)
        T = np.stack([X, Y], -1).reshape(-1, 2)
        W = E.reshape(-1)
        out = [(V, T, W, F)]
        ed = []
        up, dn = K[1:] & ~K[:-1], ~K[1:] & K[:-1]
        i, j = np.nonzero(up); ed.append(np.stack([ids[i + 1, j + 1], ids[i + 1, j]], 1))
        i, j = np.nonzero(dn); ed.append(np.stack([ids[i + 1, j], ids[i + 1, j + 1]], 1))
        rt, lf = K[:, 1:] & ~K[:, :-1], ~K[:, 1:] & K[:, :-1]
        i, j = np.nonzero(rt); ed.append(np.stack([ids[i, j + 1], ids[i + 1, j + 1]], 1))
        i, j = np.nonzero(lf); ed.append(np.stack([ids[i + 1, j + 1], ids[i, j + 1]], 1))
        if "b" in close:
            j = np.nonzero(K[0])[0]; ed.append(np.stack([ids[0, j + 1], ids[0, j]], 1))
        if "t" in close:
            j = np.nonzero(K[-1])[0]; ed.append(np.stack([ids[-1, j], ids[-1, j + 1]], 1))
        if "l" in close:
            i = np.nonzero(K[:, 0])[0]; ed.append(np.stack([ids[i, 0], ids[i + 1, 0]], 1))
        if "r" in close:
            i = np.nonzero(K[:, -1])[0]; ed.append(np.stack([ids[i + 1, -1], ids[i, -1]], 1))
        ed = np.concatenate(ed) if ed else np.zeros((0, 2), int)
        if len(ed):
            u, inv = np.unique(ed, return_inverse=True)
            inv = inv.reshape(-1, 2)
            A = V[u]
            B = A.copy()
            B[:, 2] = -thick
            k = len(u)
            T2 = np.concatenate([np.stack([A[:, 0] + A[:, 1], A[:, 2]], 1), np.stack([A[:, 0] + A[:, 1], B[:, 2]], 1)])
            out.append((np.concatenate([A, B]), T2, np.r_[np.full(k, .5), np.full(k, .25)], np.stack([inv[:, 0], inv[:, 1], inv[:, 1] + k, inv[:, 0] + k], 1)))
        if back:
            B = V.copy()
            B[:, 2] = -thick
            out.append((B, T, np.full(len(B), .45), F[:, ::-1]))
        return join(out)


class tone:
    def __init__(self, s, k):
        self.s, self.k = s, k

    def __enter__(self):
        self.h = self.s.H.copy()

    def __exit__(self, *_):
        self.s.K = np.where(np.abs(self.s.H - self.h) > 2e-4, self.k, self.s.K)


def tidy(V, T, W, F, N=None):
    u, inv = np.unique(F, return_inverse=True)
    return V[u].astype(np.float32), T[u].astype(np.float32), W[u].astype(np.float32), inv.reshape(F.shape).astype(np.int32), None if N is None else N[u].astype(np.float32)


def join(parts):
    at, v, t, w, f, n = 0, [], [], [], [], []
    withN = all(len(p) > 4 and p[4] is not None for p in parts)
    for p in parts:
        q = tidy(*p)
        v.append(q[0]); t.append(q[1]); w.append(q[2]); f.append(q[3] + at)
        if withN:
            n.append(q[4])
        at += len(q[0])
    return np.concatenate(v), np.concatenate(t), np.concatenate(w), np.concatenate(f), np.concatenate(n) if withN else None


def bend(M, fn, fnN=None):
    return (fn(M[0]).astype(np.float32),) + tuple(M[1:])


def inward(R):
    def f(P):
        a, r = P[:, 0] / R, R - P[:, 2]
        return np.stack([r * np.sin(a), P[:, 1], -r * np.cos(a)], 1)
    return f


def outward(R):
    def f(P):
        a, r = -P[:, 0] / R, R + P[:, 2]
        return np.stack([r * np.sin(a), P[:, 1], -r * np.cos(a)], 1)
    return f


def above(R):
    def f(P):
        a = P[:, 0] / R
        return np.stack([P[:, 1] * np.sin(a), P[:, 2], -P[:, 1] * np.cos(a)], 1)
    return f


def below(R):
    def f(P):
        a = -P[:, 0] / R
        return np.stack([P[:, 1] * np.sin(a), -P[:, 2], -P[:, 1] * np.cos(a)], 1)
    return f


def along(prof, R):
    prof = np.asarray(prof, float)
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(prof, axis=0).T))]
    d = np.diff(prof, axis=0) / np.diff(s)[:, None]
    nn = np.stack([d[:, 1], -d[:, 0]], 1)

    def f(P):
        v = np.clip(P[:, 1], 0, s[-1])
        k = np.clip(np.searchsorted(s, v, side="right") - 1, 0, len(d) - 1)
        q = prof[k] + d[k] * (v - s[k])[:, None] + nn[k] * P[:, 2:3]
        a = -P[:, 0] / R
        return np.stack([q[:, 0] * np.sin(a), q[:, 1], -q[:, 0] * np.cos(a)], 1)
    return f, s


def bevelled(points, b, k=5):
    p = [np.array(q[:2], float) for q in points]
    out = []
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
    q = np.array(out)
    return q[np.r_[True, np.linalg.norm(np.diff(q, axis=0), axis=1) > 1e-7]]


def curve(points, k=8):
    p = np.asarray(points, float)
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]
    q = np.concatenate([np.linspace(a, b, k, endpoint=False) for a, b in zip(s[:-1], s[1:])] + [[s[-1]]])
    return np.stack([np.maximum(PchipInterpolator(s, p[:, 0])(q), 0), PchipInterpolator(s, p[:, 1])(q)], 1)


def lathe(q, n=96, a0=0.0, a1=TAU, at=(0, 0, 0), wear=.5, lobes=0, deep=0.0):
    q = np.asarray(q, float)
    d = np.diff(q, axis=0)
    L = np.linalg.norm(d, axis=1)
    nn = np.stack([d[:, 1], -d[:, 0]], 1) / L[:, None]
    N = np.empty_like(q)
    N[0], N[-1] = nn[0], nn[-1]
    N[1:-1] = nn[:-1] / L[:-1, None] + nn[1:] / L[1:, None]
    N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
    s = np.r_[0, np.cumsum(L)]
    a = np.linspace(a0, a1, n + 1)
    sa, ca = np.sin(a), np.cos(a)
    r = q[:, :1] * (1 + deep * np.cos(lobes * a)[None]) if lobes else np.repeat(q[:, :1], n + 1, 1)
    P = np.stack([r * sa + at[0], np.repeat(q[:, 1:], n + 1, 1) + at[1], -r * ca + at[2]], -1)
    M = np.stack([N[:, :1] * sa, np.repeat(N[:, 1:], n + 1, 1), -N[:, :1] * ca], -1)
    T = np.stack([np.repeat((-a * max(q[:, 0].max(), .02))[None], len(q), 0), np.repeat(s[:, None], n + 1, 1)], -1)
    ids = np.arange(len(q) * (n + 1)).reshape(len(q), n + 1)
    F = np.stack([ids[:-1, 1:], ids[:-1, :-1], ids[1:, :-1], ids[1:, 1:]], -1).reshape(-1, 4)
    return P.reshape(-1, 3), T.reshape(-1, 2), np.full(P.shape[0] * P.shape[1], wear), F, M.reshape(-1, 3)


def tube(path, r, n=10, wear=.6, closed=False, up=(0, 1, 0)):
    c = np.asarray(path, float)
    t = np.gradient(c, axis=0) if not closed else np.roll(c, -1, 0) - np.roll(c, 1, 0)
    t /= np.linalg.norm(t, axis=1, keepdims=True)
    u = np.cross(t, np.broadcast_to(up, t.shape))
    bad = np.linalg.norm(u, axis=1) < 1e-3
    u[bad] = np.cross(t[bad], (1, 0, 0))
    u /= np.linalg.norm(u, axis=1, keepdims=True)
    v = np.cross(u, t)
    g = np.linspace(0, TAU, n + 1)
    rr = np.broadcast_to(np.asarray(r, float), (len(c),))
    M = np.cos(g)[None, :, None] * u[:, None] + np.sin(g)[None, :, None] * v[:, None]
    P = c[:, None] + rr[:, None, None] * M
    if closed:
        P, M = np.concatenate([P, P[:1]]), np.concatenate([M, M[:1]])
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P[:, 0], axis=0), axis=1))]
    T = np.stack([np.repeat((g * rr.max())[None], len(P), 0), np.repeat(s[:, None], n + 1, 1)], -1)
    ids = np.arange(P.shape[0] * (n + 1)).reshape(P.shape[0], n + 1)
    F = np.stack([ids[:-1, 1:], ids[:-1, :-1], ids[1:, :-1], ids[1:, 1:]], -1).reshape(-1, 4)
    A = P.reshape(-1, 3)
    g = np.cross(A[F[:, 1]] - A[F[:, 0]], A[F[:, 2]] - A[F[:, 0]])
    if (np.einsum("ij,ij->i", g, M.reshape(-1, 3)[F[:, 0]]) < 0).mean() > .5:
        F = F[:, ::-1]
    return A, T.reshape(-1, 2), np.full(len(A), wear), F, M.reshape(-1, 3)


def shift(M, at=(0, 0, 0), turn=0.0, scale=1.0):
    ca, sa = math.cos(turn), math.sin(turn)
    R = np.array([[ca, 0, -sa], [0, 1, 0], [sa, 0, ca]])
    return (M[0] * scale @ R.T + np.array(at), M[1], M[2], M[3], None if M[4] is None else M[4] @ R.T)


def box(w, h, d, at=(0, 0, 0), wear=.5, bev=.004):
    x, y, z = w / 2, h / 2, d / 2
    out = []
    for ax, s in ((0, 1), (0, -1), (1, 1), (1, -1), (2, 1), (2, -1)):
        u, v = [(1, 2), (2, 0), (0, 1)][ax]
        e = np.array([x, y, z])
        c = np.zeros((4, 3))
        for k, (a, b) in enumerate(((-1, -1), (1, -1), (1, 1), (-1, 1))):
            c[k, ax], c[k, u], c[k, v] = s * e[ax], a * e[u], b * e[v]
        n = np.zeros((4, 3)); n[:, ax] = s
        f = np.array([[0, 1, 2, 3]]) if s > 0 else np.array([[3, 2, 1, 0]])
        out.append((c + np.array(at), c[:, [u, v]], np.full(4, wear), f, n))
    return join(out)


PETAL = PchipInterpolator([0, .15, .35, .55, .72, .85, .94, 1], [.62, .84, .98, 1, .86, .58, .26, 0])
FLAME = PchipInterpolator([0, .06, .16, .30, .46, .62, .78, .90, 1], [0, .46, .84, 1, .86, .58, .30, .12, 0])


def leaf(f, w, h, at=(0, 0), turn=0.0, sway=0.0, n=40, up=1):
    t = np.linspace(0, 1, n)
    x = f(t) * w / 2
    c = sway * np.sin(np.pi * t) * t
    q = np.concatenate([np.stack([x + c, t * h * up], 1), np.stack([-x + c, t * h * up], 1)[::-1]])
    ca, sa = math.cos(turn), math.sin(turn)
    return q @ np.array([[ca, sa], [-sa, ca]]) + np.array(at)


def ogee(w, spring, apex, tip=.32, n=120):
    f = np.linspace(0, np.pi / 2, n)
    h = apex - spring
    return np.stack([w / 2 * np.cos(f), spring + h * (1 - tip) * np.sin(f) + h * tip * (f / (np.pi / 2)) ** 5], 1)


def arch(w, sill, spring, apex, lobes=4, sag=.42, tip=.32, cx=0.0, plain=False):
    b = ogee(w, spring, apex, tip)
    if not plain:
        s = np.r_[0, np.cumsum(np.hypot(*np.diff(b, axis=0).T))]
        k = np.linspace(0, s[-1], lobes + 1)
        c = np.stack([np.interp(k, s, b[:, 0]), np.interp(k, s, b[:, 1])], 1)
        o = []
        for p, q in zip(c[:-1], c[1:]):
            t = np.linspace(0, 1, 14, endpoint=False)[:, None]
            e = q - p
            nrm = np.array([e[1], -e[0]])
            nrm = nrm / np.linalg.norm(nrm) * np.linalg.norm(e) / 2 * sag
            o.append(p + e * t + nrm * 4 * t * (1 - t))
        b = np.concatenate(o + [c[-1:]])
    r = np.concatenate([[[w / 2, sill]], b])
    l = r[::-1] * [-1, 1]
    return np.concatenate([r, l[1:]]) + [cx, 0]


def offset(q, d):
    q = np.asarray(q, float)
    t = np.roll(q, -1, 0) - np.roll(q, 1, 0)
    t /= np.maximum(np.linalg.norm(t, axis=1, keepdims=True), 1e-9)
    n = np.stack([t[:, 1], -t[:, 0]], 1)
    return q + n * d


def steps(q, gap, closed=False):
    q = np.asarray(q, float)
    if closed:
        q = np.concatenate([q, q[:1]])
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]
    n = max(1, int(round(s[-1] / gap)))
    k = np.linspace(0, s[-1], n + 1)
    if closed:
        k = k[:-1]
    return np.stack([np.interp(k, s, q[:, 0]), np.interp(k, s, q[:, 1])], 1)


def shade(H, px, path, wide=1400, E=None, sd=None):
    gy, gx = np.gradient(H, px)
    n = np.stack([-gx, -gy, np.ones_like(H)], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    out = np.zeros(H.shape + (3,))
    for l, c in (((-.5, .6, .62), (1, .82, .55)), ((.7, .1, .5), (.35, .42, .6))):
        l = np.array(l) / np.linalg.norm(l)
        d = np.maximum((n * l).sum(-1), 0)
        h = l + np.array([0, 0, 1]); h /= np.linalg.norm(h)
        s = np.maximum((n * h).sum(-1), 0) ** 40
        out += (d[..., None] * .55 + s[..., None] * .6) * np.array(c)
    if E is not None:
        out *= (.35 + .9 * E)[..., None]
    if sd is not None:
        out = np.where(sd[..., None] > 0, out, np.array([1, .75, .42]) * .95)
    im = Image.fromarray((np.clip(out[::-1], 0, 1) ** .6 * 255).astype(np.uint8))
    k = min(1, wide / max(im.size))
    im = im.resize((max(1, int(im.size[0] * k)), max(1, int(im.size[1] * k))), Image.LANCZOS)
    im.save(path)
