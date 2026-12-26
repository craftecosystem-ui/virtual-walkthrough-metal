import math
from pathlib import Path

import numpy as np
from scipy.interpolate import PchipInterpolator


def faces(nr, nc):
    r, c = np.meshgrid(np.arange(nr - 1), np.arange(nc - 1), indexing="ij")
    a, b = r * nc + c, r * nc + c + 1
    d, e = a + nc, b + nc
    return np.stack([a, b, e, a, e, d], -1).reshape(-1, 3)


def normals(P):
    du, dv = np.gradient(P, axis=1), np.gradient(P, axis=0)
    n = np.cross(du, dv)
    L = np.linalg.norm(n, axis=2, keepdims=True)
    bad = L[..., 0] < 1e-12
    n = n / np.maximum(L, 1e-12)
    if bad.any():
        for i, j in zip(*np.nonzero(bad)):
            k = min(max(i, 1), P.shape[0] - 2)
            n[i, j] = n[k + (1 if i == 0 else -1 if i == P.shape[0] - 1 else 0), j]
    return n


def close(P, N):
    """Where a round part ends on its own beginning, both sides of the seam look the same way. A real edge there, over 40 degrees, stays."""
    for k in (0, 1):
        p, n = np.moveaxis(P, k, 0), np.moveaxis(N, k, 0)
        if len(p) < 4 or np.abs(p[0] - p[-1]).max() > 2e-5 or np.abs(p[0] - p[len(p) // 2]).max() < 1e-4:
            continue
        m = n[0] + n[-1]
        L = np.linalg.norm(m, axis=1, keepdims=True)
        same = ((n[0] * n[-1]).sum(1) > .766 * np.linalg.norm(n[0], axis=1) * np.linalg.norm(n[-1], axis=1))[:, None] & (L > 1e-6)
        m = m / np.maximum(L, 1e-9)
        n[0], n[-1] = np.where(same, m, n[0]), np.where(same, m, n[-1])
    return N


class Parts:
    only = None

    def __init__(self):
        self.p, self.m = {}, {}

    def add(self, name, skin, P, N, T, I, out=None, L=None, chart=None, only=None):
        grid = np.shape(P)[:2] if np.ndim(P) == 3 else None
        if L is not None:
            L = np.asarray(L, np.float32).reshape(-1, 2)
        P, N, T, I = np.asarray(P, np.float32).reshape(-1, 3), np.asarray(N, np.float32).reshape(-1, 3), np.asarray(T, np.float32).reshape(-1, 2), np.asarray(I)
        if out is not None:
            s = np.einsum("ij,ij->i", N, np.asarray(out, np.float32).reshape(-1, 3) if np.ndim(out) > 1 else np.broadcast_to(np.asarray(out, np.float32), P.shape))
            if s.mean() < 0:
                N = -N
        if grid is not None:
            N = close(P.reshape(*grid, 3), N.reshape(*grid, 3).copy()).reshape(-1, 3)
        q = P[I]
        g = np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0])
        keep = np.linalg.norm(g, axis=1) > 1e-12
        I, g = I[keep], g[keep]
        flip = np.einsum("ij,ij->i", g, N[I].mean(1)) < 0
        I = np.where(flip[:, None], I[:, ::-1], I)
        self.p.setdefault((name, skin), []).append((P, N, T, I.astype(np.int64)))
        self.m.setdefault((name, skin), []).append(dict(grid=grid, L=L, chart=chart, only=only or self.only))

    def merge(self, other, name=None):
        for (n, s), q in other.p.items():
            self.p.setdefault((name or n, s), []).extend(q)
            self.m.setdefault((name or n, s), []).extend(other.m[(n, s)])

    def save(self, folder):
        folder = Path(folder)
        folder.mkdir(parents=True, exist_ok=True)
        for f in folder.glob("*.npz"):
            f.unlink()
        total = 0
        for (name, skin), q in self.p.items():
            q = [x for x, m in zip(q, self.m[(name, skin)]) if m["only"] in (None, "fine")]
            if not q:
                continue
            at = np.cumsum([0] + [len(x[0]) for x in q[:-1]])
            np.savez(folder / f"{name}--{skin}.npz", P=np.concatenate([x[0] for x in q]), N=np.concatenate([x[1] for x in q]), T=np.concatenate([x[2] for x in q]), I=np.concatenate([x[3] + a for x, a in zip(q, at)]).astype(np.int32), skin=skin)
            n = sum(len(x[3]) for x in q)
            total += n
            print(f"{name:16s} {skin:12s} {n:8d}")
        print("triangles", total, flush=True)


def soft(points, bevel=.006, k=4):
    out, p = [], [np.array(q[:2], float) for q in points]
    for i, q in enumerate(points):
        b = q[2] if len(q) > 2 else bevel
        if i in (0, len(p) - 1) or b == 0:
            out.append(p[i])
            continue
        u, v = p[i - 1] - p[i], p[i + 1] - p[i]
        lu, lv = np.linalg.norm(u), np.linalg.norm(v)
        if lu < 1e-9 or lv < 1e-9:
            continue
        b = min(b, lu * .45, lv * .45)
        A, B = p[i] + u / lu * b, p[i] + v / lv * b
        for t in np.linspace(0, 1, k):
            out.append((1 - t) ** 2 * A + 2 * t * (1 - t) * p[i] + t * t * B)
    out = np.array(out)
    return out[np.r_[True, np.linalg.norm(np.diff(out, axis=0), axis=1) > 1e-7]]


def curve(points, fine=6):
    q = np.array(points, float)
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]
    t = np.concatenate([np.linspace(s[i], s[i + 1], fine, endpoint=False) for i in range(len(q) - 1)] + [[s[-1]]])
    return np.stack([np.maximum(PchipInterpolator(s, q[:, 0])(t), 0), PchipInterpolator(s, q[:, 1])(t)], 1)


def turned(parts, name, skin, prof, at=(0, 0, 0), n=48, lobes=0, depth=0.0, scale=None, a0=0.0, outward=True, share=1.0):
    q = np.asarray(prof, float)
    d = np.diff(q, axis=0)
    L = np.maximum(np.linalg.norm(d, axis=1), 1e-9)
    s = np.r_[0, np.cumsum(L)]
    nn = np.stack([d[:, 1], -d[:, 0]], 1) / L[:, None]
    net = d[:, 1].sum()
    if net < -1e-6:
        nn = -nn
    m = np.concatenate([nn[:1], nn[:-1] / L[:-1, None] + nn[1:] / L[1:, None], nn[-1:]])
    m /= np.maximum(np.linalg.norm(m, axis=1, keepdims=True), 1e-9)
    a = np.linspace(0, 2 * np.pi * share, n + 1) + a0
    r = q[:, 0]
    R = r[:, None] * (1 + depth * np.abs(np.cos(lobes * a / 2))[None] - depth) if lobes else np.repeat(r[:, None], n + 1, 1)
    P = np.stack([R * np.sin(a)[None] + at[0], np.repeat(q[:, 1:2], n + 1, 1) + at[1], -R * np.cos(a)[None] + at[2]], -1)
    N = np.stack([m[:, :1] * np.sin(a)[None], np.repeat(m[:, 1:2], n + 1, 1), -m[:, :1] * np.cos(a)[None]], -1)
    if lobes:
        G = normals(P)
        G *= np.sign(np.einsum("ijk,ijk->ij", G, N))[..., None] + 1e-9
        N = G / np.maximum(np.linalg.norm(G, axis=2, keepdims=True), 1e-9)
    if not outward:
        N = -N
    scale = scale or max(.4 * r.max(), float((.5 * (r[1:] + r[:-1]) ** 2 * L).sum() / max(1e-9, ((r[1:] + r[:-1]) * L).sum())), .01)
    T = np.stack([np.repeat(((a - a0) * scale)[None], len(q), 0), np.repeat(s[:, None], n + 1, 1)], -1)
    parts.add(name, skin, P, N, T, faces(len(q), n + 1))


def ball(parts, name, skin, c, r, n=10, m=7, squash=(1, 1, 1)):
    t = np.linspace(0, np.pi, m)
    turned(parts, name, skin, np.stack([r * np.sin(t), r * np.cos(t)], 1), c, n)


def tube(parts, name, skin, C, r, n=8, up=None, closed=False, twist=0.0, flat=1.0):
    C = np.asarray(C, float)
    T = np.gradient(C, axis=0)
    if closed:
        T[0] = T[-1] = C[1] - C[-2]
    T /= np.maximum(np.linalg.norm(T, axis=1, keepdims=True), 1e-9)
    if up is None:
        A = np.zeros_like(T)
        v = np.array([0, 1, 0]) if abs(T[0, 1]) < .9 else np.array([1, 0, 0])
        for i in range(len(T)):
            v = v - T[i] * (v @ T[i])
            v = v / np.linalg.norm(v)
            A[i] = v
    else:
        A = np.asarray(up, float) - T * np.einsum("ij,ij->i", np.broadcast_to(np.asarray(up, float), T.shape), T)[:, None]
        A /= np.maximum(np.linalg.norm(A, axis=1, keepdims=True), 1e-9)
    B = np.cross(T, A)
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]
    r = np.broadcast_to(np.asarray(r, float), (len(C),))
    g = np.linspace(0, 2 * np.pi, n + 1)[None] + (twist * s)[:, None]
    N = np.cos(g)[..., None] * A[:, None] * flat + np.sin(g)[..., None] * B[:, None]
    P = C[:, None] + r[:, None, None] * N
    M = np.cos(g)[..., None] * A[:, None] / max(flat, 1e-6) + np.sin(g)[..., None] * B[:, None]
    M /= np.linalg.norm(M, axis=2, keepdims=True)
    parts.add(name, skin, P, M, np.stack([np.repeat(s[:, None], n + 1, 1), np.repeat(np.linspace(0, 2 * np.pi, n + 1)[None], len(C), 0) * r[:, None]], -1), faces(len(C), n + 1))


def box(parts, name, skin, a, b, wide, high, y=0.0, bevel=.004):
    a, b = np.asarray(a, float), np.asarray(b, float)
    d = b - a
    L = np.linalg.norm(d)
    d = d / L
    n = np.array([-d[1], d[0]])
    w, h = wide / 2, high
    q = soft([(-w, 0, 0), (-w, h, bevel), (w, h, bevel), (w, 0, 0)], bevel, 3)
    e = np.gradient(q, axis=0)
    m = np.stack([-e[:, 1], e[:, 0]], 1)
    m /= np.maximum(np.linalg.norm(m, axis=1, keepdims=True), 1e-9)
    if m[len(m) // 2, 1] < 0:
        m = -m
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]
    P, N, T = [], [], []
    for x in (0, L):
        c = a + d * x
        P.append(np.stack([c[0] + n[0] * q[:, 0], y + q[:, 1], c[1] + n[1] * q[:, 0]], 1))
        N.append(np.stack([n[0] * m[:, 0], m[:, 1], n[1] * m[:, 0]], 1))
        T.append(np.stack([np.full(len(q), x), s], 1))
    parts.add(name, skin, np.array(P), np.array(N), np.array(T), faces(2, len(q)))


class Outline:
    def __init__(self, form, cuts=(), n=180):
        self.F = form
        cuts = sorted(q % 360 for q in cuts)
        if cuts:
            self.sides = []
            for i, a in enumerate(cuts):
                b = cuts[(i + 1) % len(cuts)]
                b += 360 if b <= a else 0
                self.sides.append(np.radians(np.linspace(a, b, max(3, int(round(n * (b - a) / 360)) + 1))))
        else:
            self.sides = [np.radians(np.linspace(0, 360, n + 1))]

    def rim(self, r, a, y, grow=0.0):
        F = self.F
        R = F.factor(a) * r + grow
        t = a + math.radians(F.az)
        return np.stack([F.c[0] + R * np.sin(t), np.broadcast_to(np.asarray(y, float), R.shape), F.c[1] - R * np.cos(t)], -1)

    def sweep(self, parts, name, skin, prof, inward=False, arc=True, each=False, move=0.0):
        q = np.asarray(prof, float)
        s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]
        for i, a in enumerate(self.sides):
            P = np.stack([self.rim(r, a, y) for r, y in q])
            N = normals(P)
            mid = P[:, P.shape[1] // 2]
            ref = P[int(np.argmax(q[:, 0]))]
            per = np.r_[0, np.cumsum(np.linalg.norm(np.diff(ref, axis=0), axis=1))]
            per = per - per[-1] / 2
            T = np.stack([np.repeat(per[None], len(q), 0) * (q[:, :1] / q[:, 0].max() if arc else 1), np.repeat(s[:, None], len(a), 1)], -1)
            d = np.diff(q, axis=0)
            c = np.array([self.F.c[0], 0, self.F.c[1]])
            rad = mid - c
            rad[:, 1] = 0
            rad /= np.maximum(np.linalg.norm(rad, axis=1, keepdims=True), 1e-9)
            e = np.gradient(q, axis=0)
            want = rad * e[:, 1:2] + np.array([0, 1, 0]) * -e[:, :1]
            net = q[-1, 1] - q[0, 1]
            if net < -1e-6:
                want = -want
            if inward:
                want = -want
            if np.einsum("ij,ij->i", N[:, N.shape[1] // 2], want).sum() < 0:
                N = -N
            parts.add(f"{name}{i}" if each else name, f"{skin}{i}" if each else skin, P, N, T + [move * i, 0], faces(*P.shape[:2]))

    def plate(self, parts, name, skin, r, y, up=1, rings=6, inner=0.0):
        for a in self.sides:
            q = np.linspace(inner, r, rings)
            P = np.stack([self.rim(k, a, y) for k in q])
            N = np.zeros_like(P)
            N[..., 1] = up
            T = np.stack([P[..., 0] - self.F.c[0], -(P[..., 2] - self.F.c[1])], -1)
            parts.add(name, skin, P, N, T, faces(*P.shape[:2]))

    def line(self, r, y=0.0):
        return np.concatenate([self.rim(r, a, y)[:-1] for a in self.sides])


def around(O, r, step, y=0.0):
    P = O.line(r, y)
    P = np.concatenate([P, P[:1]])
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
    n = int(round(s[-1] / step))
    t = np.arange(n) * s[-1] / n
    return np.stack([np.interp(t, s, P[:, i]) for i in range(3)], 1)
