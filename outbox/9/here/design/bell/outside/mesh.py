import json
import math
import struct
from pathlib import Path

import numpy as np

unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)


def split_normals(P, F, ang=38):
    key = np.round(P, 4)
    _, back = np.unique(key, axis=0, return_inverse=True)
    G = back.ravel()[F]
    a, b, c = P[F[:, 0]], P[F[:, 1]], P[F[:, 2]]
    n = np.cross(b - a, c - a)
    area = np.linalg.norm(n, axis=1)
    U = n / np.maximum(area, 1e-14)[:, None]
    e = [unit(b - a), unit(c - b), unit(a - c)]
    w = np.stack([np.arccos(np.clip(-(e[2] * e[0]).sum(1), -1, 1)), np.arccos(np.clip(-(e[0] * e[1]).sum(1), -1, 1)), np.arccos(np.clip(-(e[1] * e[2]).sum(1), -1, 1))], 1)
    g, f, w = G.ravel(), np.repeat(np.arange(len(F)), 3), w.ravel()
    o = np.argsort(g, kind="stable")
    g, f, w = g[o], f[o], w[o]
    first = np.r_[0, np.nonzero(np.diff(g))[0] + 1]
    size = np.diff(np.r_[first, len(g)])
    N = np.zeros((len(g), 3))
    lim = math.cos(math.radians(ang))
    for s in np.unique(size):
        i = first[size == s][:, None] + np.arange(s)
        V = U[f[i]]
        near = np.einsum("nik,njk->nij", V, V) >= lim
        N[i] = np.einsum("nij,njk->nik", near * w[i][:, None, :], V)
    out = np.empty_like(N)
    out[o] = unit(N)
    return out.reshape(-1, 3, 3), area / 2


class Room:
    def __init__(self):
        self.rows, self.charts = {}, {}

    def add(self, cell, skin, P, F, T, chart=None, L=None, dense=6.0, N=None, ang=38, M=None, flip=False):
        P, F, T = np.asarray(P, float), np.asarray(F, np.int64), np.asarray(T, float)
        if T.ndim == 2:
            T = T[F]
        L = T if L is None else np.asarray(L, float)
        if L.ndim == 2:
            L = L[F]
        if flip:
            F, T, L = F[:, ::-1], T[:, ::-1], L[:, ::-1]
        q = P[F]
        big = np.linalg.norm(np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]), axis=1) > 2e-9
        F, T, L = F[big], T[big], L[big]
        if not len(F):
            return
        if N is None:
            N, _ = split_normals(P, F, ang)
        else:
            N = np.asarray(N, float)[F]
        for i, m in enumerate([None] if M is None else np.asarray(M, float).reshape(-1, 3, 4)):
            X, Y, t, l = P[F], N, T, L
            if m is not None:
                k = np.linalg.norm(m[:, :3], axis=0)
                X = X @ m[:, :3].T + m[:, 3]
                Y = unit(Y @ (m[:, :3] / k ** 2).T)
                s = float(np.cbrt(np.prod(k)))
                t, l = T * s, L * s
            name = None
            if chart is not None:
                name = f"{chart}/{i}"
                lo, hi = l.reshape(-1, 2).min(0), l.reshape(-1, 2).max(0)
                if name in self.charts:
                    a = self.charts[name]
                    lo, hi = np.minimum(lo, a[0]), np.maximum(hi, a[1])
                self.charts[name] = (lo, hi, dense)
            self.rows.setdefault(cell, {}).setdefault(skin, []).append((X.astype(np.float32), Y.astype(np.float32), t.astype(np.float32), l.astype(np.float32), name))

    def grid(self, cell, skin, P, T, chart=None, L=None, dense=6.0, flip=False, N=None, ang=38, M=None, wrap=False, take=None):
        P, T = np.asarray(P, float), np.asarray(T, float)
        nr, nc = P.shape[:2]
        cols = nc if wrap else nc - 1
        i, j = np.meshgrid(np.arange(nr - 1), np.arange(cols), indexing="ij")
        a, b = i * nc + j, i * nc + (j + 1) % nc
        d, e = a + nc, b + nc
        F = np.stack([a, b, e, a, e, d], -1).reshape(-1, 3)
        nt = cols + 1
        a, b = i * nt + j, i * nt + j + 1
        d, e = a + nt, b + nt
        C = np.stack([a, b, e, a, e, d], -1).reshape(-1, 3)
        T = np.broadcast_to(T, (nr, nt, 2)).reshape(-1, 2)[C]
        if L is not None:
            L = np.broadcast_to(np.asarray(L, float), (nr, nt, 2)).reshape(-1, 2)[C]
        if take is not None:
            k = np.repeat(np.asarray(take(i, j)).ravel(), 2)
            F, T, L = F[k], T[k], None if L is None else L[k]
        self.add(cell, skin, P.reshape(-1, 3), F, T, chart, L, dense, None if N is None else np.asarray(N, float).reshape(-1, 3), ang, M, flip)


def shelves(charts, k, size, pad):
    names = list(charts)
    d = np.array([(hi - lo) for lo, hi, _ in charts.values()])
    q = np.array([v for _, _, v in charts.values()]) * k
    s = np.maximum(np.ceil(d * q[:, None]), 2).astype(int) + 2 * pad
    s = np.minimum(s, size)
    turn = s[:, 1] > s[:, 0]
    w, h = s.max(1), s.min(1)
    at, x, y, tall = {}, 0, 0, 0
    for i in np.lexsort((-w, -h)):
        if x + w[i] > size:
            y, x, tall = y + tall, 0, 0
        if not x:
            tall = h[i]
        if y + tall > size:
            return None
        at[names[i]] = (x, y, int(w[i]), int(h[i]), bool(turn[i]))
        x += int(w[i])
    return at


def pack(charts, size, pad=2):
    lo, hi = .02, 4.0
    for _ in range(16):
        m = math.sqrt(lo * hi)
        if shelves(charts, m, size, pad) is None:
            hi = m
        else:
            lo = m
    return shelves(charts, lo, size, pad), lo


def lit(L, chart, box, size, pad=2):
    lo, hi, _ = chart
    x, y, w, h, turn = box
    t = (L - lo) / np.maximum(hi - lo, 1e-9)
    if turn:
        t = t[..., ::-1]
    inner = np.maximum(np.array([w, h]) - 2 * pad - 1, 0)
    return ((np.array([x, y]) + pad + .5 + t * inner) / size).astype(np.float32)


def weld(X, Y, T, L):
    A = np.concatenate([np.round(X, 4), np.round(Y, 2), np.round(T, 3), np.round(L, 6)], -1).reshape(-1, 10).astype(np.float32) + 0.0
    V = np.ascontiguousarray(A).view(np.dtype((np.void, 40))).ravel()
    _, first, back = np.unique(V, return_index=True, return_inverse=True)
    I = back.reshape(-1, 3)
    keep = (I[:, 0] != I[:, 1]) & (I[:, 1] != I[:, 2]) & (I[:, 0] != I[:, 2])
    I = I[keep]
    used, seen = np.unique(I, return_index=True)
    rank = np.empty(len(first), np.int64)
    order = used[np.argsort(seen)]
    rank[order] = np.arange(len(order))
    f = first[order]
    return X.reshape(-1, 3)[f], Y.reshape(-1, 3)[f], T.reshape(-1, 2)[f], L.reshape(-1, 2)[f], rank[I]


def glb(path, nodes):
    blob, views, access, meshes, tree, mats = bytearray(), [], [], [], [], []

    def put(a, target, kind, box=False):
        while len(blob) % 4:
            blob.append(0)
        views.append({"buffer": 0, "byteOffset": len(blob), "byteLength": a.nbytes, "target": target})
        blob.extend(a.tobytes())
        q = {"bufferView": len(views) - 1, "componentType": {"float32": 5126, "uint32": 5125, "uint16": 5123}[str(a.dtype)], "count": len(a), "type": kind}
        if box:
            q["min"], q["max"] = a.min(0).tolist(), a.max(0).tolist()
        access.append(q)
        return len(access) - 1
    for name, prims in nodes.items():
        out = []
        for skin, (P, N, T, L, I) in prims.items():
            if skin not in mats:
                mats.append(skin)
            I = I.reshape(-1)
            I = I.astype(np.uint16) if len(P) < 65535 else I.astype(np.uint32)
            out.append({"attributes": {"POSITION": put(P.astype(np.float32), 34962, "VEC3", True), "NORMAL": put(unit(N).astype(np.float32), 34962, "VEC3"), "TEXCOORD_0": put(T.astype(np.float32), 34962, "VEC2"), "TEXCOORD_1": put(L.astype(np.float32), 34962, "VEC2")}, "indices": put(I, 34963, "SCALAR"), "material": mats.index(skin)})
        meshes.append({"name": name, "primitives": out})
        tree.append({"name": name, "mesh": len(meshes) - 1})
    g = {"asset": {"version": "2.0"}, "scene": 0, "scenes": [{"nodes": list(range(len(tree)))}], "nodes": tree, "meshes": meshes, "materials": [{"name": s, "pbrMetallicRoughness": {}} for s in mats], "buffers": [{"byteLength": len(blob)}], "bufferViews": views, "accessors": access}
    head = json.dumps(g, separators=(",", ":")).encode()
    head += b" " * (-len(head) % 4)
    blob += b"\0" * (-len(blob) % 4)
    Path(path).write_bytes(struct.pack("<4sII", b"glTF", 2, 28 + len(head) + len(blob)) + struct.pack("<I4s", len(head), b"JSON") + head + struct.pack("<I4s", len(blob), b"BIN\0") + bytes(blob))
