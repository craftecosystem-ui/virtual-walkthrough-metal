import json
import struct
import sys
from collections import Counter
from pathlib import Path

import numpy as np
from scipy.spatial import cKDTree

HERE = Path(__file__).resolve().parent


def read(path):
    b = Path(path).read_bytes()
    n = struct.unpack("<I", b[12:16])[0]
    g, base = json.loads(b[20:20 + n]), 28 + n

    def get(i):
        a = g["accessors"][i]
        t = {5126: "<f4", 5125: "<u4", 5123: "<u2"}[a["componentType"]]
        k = {"SCALAR": 1, "VEC2": 2, "VEC3": 3}[a["type"]]
        return np.frombuffer(b, t, a["count"] * k, base + g["bufferViews"][a["bufferView"]]["byteOffset"]).reshape(-1, k)
    out = []
    for node in g["nodes"]:
        for p in g["meshes"][node["mesh"]]["primitives"]:
            out.append((node["name"], get(p["attributes"]["POSITION"]).astype(np.float64), get(p["indices"]).reshape(-1, 3).astype(np.int64)))
    return out


MAP = "west@gate-west"


def pairs(P, F, near):
    key, back = np.unique(np.round(P, 4), axis=0, return_inverse=True)
    F = back.ravel()[F]
    E = np.sort(np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), 1)
    E, n = np.unique(E, axis=0, return_counts=True)
    E = E[(n == 1) & (E[:, 0] != E[:, 1])]
    if not len(E):
        return np.zeros((0, 3, 3)), np.zeros(0)
    rim = np.unique(E)
    a, b = key[E[:, 0]], key[E[:, 1]]
    l = np.linalg.norm(b - a, axis=1)
    tree, found, far = cKDTree(key[rim]), [], []
    for s in range(0, len(E), 4000):
        hits = tree.query_ball_point((a[s:s + 4000] + b[s:s + 4000]) / 2, l[s:s + 4000] / 2 + 1e-6)
        k = np.repeat(np.arange(s, s + len(hits)), [len(h) for h in hits])
        v = key[rim[np.fromiter((x for h in hits for x in h), np.int64, len(k))]]
        d = (b[k] - a[k]) / l[k][:, None]
        t = ((v - a[k]) * d).sum(1)
        off = np.linalg.norm(v - a[k] - t[:, None] * d, axis=1)
        ok = (t > .002) & (t < l[k] - .002) & (off < near)
        found.append(np.stack([v[ok], a[k[ok]], b[k[ok]]], 1)); far.append(off[ok])
    return np.concatenate(found), np.concatenate(far)


def tees(P, F, near=.0004):
    return np.unique(pairs(P, F, near)[0][:, 0], axis=0)


def coast(P, F):
    from gate import SHAPES
    from web import discs
    M = discs()[0]
    home = lambda q: (q - M[:, 3]) @ M[:, :3]
    S = np.concatenate([np.stack([r, np.roll(r, -1, 0)], 1) for _, r in SHAPES])
    a, d = S[:, 0], S[:, 1] - S[:, 0]
    l = np.maximum((d ** 2).sum(1), 1e-18)

    def on(q):
        q = home(q)
        out = []
        for p in q[:, :2]:
            t = np.clip(((p - a) * d).sum(1) / l, 0, 1)
            out.append(np.hypot(*(a + t[:, None] * d - p).T).min())
        return (np.array(out) < .0002) & (np.abs(q[:, 2] + .003) < .0002)
    Q, off = pairs(P, F, .003)
    if not len(Q):
        return np.zeros((0, 3)), np.zeros((0, 3)), 0, 0
    both = on(Q[:, 0]) & on(Q[:, 1]) & on(Q[:, 2]) & on((Q[:, 1] + Q[:, 2]) / 2)
    named = np.unique(Q[both & (off <= .0005), 0], axis=0)
    t = home(P)[F]
    t = t[np.abs(t[..., 2]).max(1) < .0001]
    u, v = t[:, 1, :2] - t[:, 0, :2], t[:, 2, :2] - t[:, 0, :2]
    D = u[:, 0] * v[:, 1] - u[:, 1] * v[:, 0]
    bare = 0
    for p in home(named)[:, :2]:
        w = p - t[:, 0, :2]
        s, k = (w[:, 0] * v[:, 1] - w[:, 1] * v[:, 0]) / D, (u[:, 0] * w[:, 1] - u[:, 1] * w[:, 0]) / D
        bare += not ((s >= -1e-6) & (k >= -1e-6) & (s + k <= 1 + 1e-6)).any()
    return np.unique(Q[~both, 0], axis=0), named, bare, len(np.unique(Q[both & (off > .0005), 0], axis=0))


def split(P, F, by=.002):
    key, back = np.unique(np.round(P, 4), axis=0, return_inverse=True)
    G = back.ravel()[F]
    E = np.concatenate([G[:, [0, 1]], G[:, [1, 2]], G[:, [2, 0]]])
    _, i, n = np.unique(np.sort(E, 1), axis=0, return_inverse=True, return_counts=True)
    own = np.tile(np.arange(len(F)), 3)
    long = np.linalg.norm(key[E[:, 1]] - key[E[:, 0]], axis=1) * (n[i.ravel()] == 2)
    e = int(np.argmax(long))
    (a, b), f = E[e], own[e]
    c = G[f].sum() - a - b
    inward = key[c] - key[a]
    d = (key[b] - key[a]) / long[e]
    inward = inward - (inward @ d) * d
    p = (key[a] + key[b]) / 2 + by * inward / np.linalg.norm(inward)
    k = len(P)
    X = np.concatenate([P, [key[a], key[b], key[c], p]])
    return X, np.concatenate([np.delete(F, f, 0), [[k, k + 3, k + 2], [k + 3, k + 1, k + 2]]])


def shapes(P, F):
    a, b, c = P[F[:, 0]], P[F[:, 1]], P[F[:, 2]]
    e = np.stack([np.linalg.norm(b - a, axis=1), np.linalg.norm(c - b, axis=1), np.linalg.norm(a - c, axis=1)], 1)
    n = np.cross(b - a, c - a)
    area = np.linalg.norm(n, axis=1) / 2
    return e.max(1), 2 * area / np.maximum(e.max(1), 1e-12), n / np.maximum(2 * area, 1e-14)[:, None], area


def planes(parts, gap=.004, least=.02):
    C, N, A, W, D, Q = [], [], [], [], [], []
    for i, (name, P, F) in enumerate(parts):
        l, h, n, area = shapes(P, F)
        k = area > least
        q = P[F[k]]
        C.append(q.mean(1)); N.append(n[k]); W.append(np.full(k.sum(), i)); Q.append(q); D.append((q.mean(1) * n[k]).sum(1))
    C, N, W, Q, D = map(np.concatenate, (C, N, W, Q, D))
    cell = 1.5
    grid, found = {}, Counter()
    spots = {}
    rng = np.random.default_rng(3)
    pts, own = [], []
    for u, v in ((1 / 3, 1 / 3), (.15, .15), (.7, .15), (.15, .7)):
        pts.append(Q[:, 0] * (1 - u - v) + Q[:, 1] * u + Q[:, 2] * v); own.append(np.arange(len(Q)))
    pts, own = np.concatenate(pts), np.concatenate(own)
    big = np.linalg.norm(Q - C[:, None], axis=2).max(1)
    tree = cKDTree(C)
    for r in (.5, 1.5, 5, 40):
        lo = {.5: 0, 1.5: .5, 5: 1.5, 40: 5}[r]
        t = np.nonzero((big > lo) & (big <= r))[0]
        if not len(t):
            continue
        sub = cKDTree(pts)
        for s in range(0, len(t), 500):
            hit = sub.query_ball_point(C[t[s:s + 500]], big[t[s:s + 500]])
            k = np.repeat(t[s:s + 500], [len(h) for h in hit])
            p = np.fromiter((x for h in hit for x in h), np.int64, len(k))
            o = own[p]
            ok = (o != k) & (np.abs(((pts[p] - C[k]) * N[k]).sum(1)) < gap)
            k, p, o = k[ok], p[ok], o[ok]
            ok = np.abs((N[k] * N[o]).sum(1)) > .9995
            ok &= (N[k] * N[o]).sum(1) > 0
            k, p, o = k[ok], p[ok], o[ok]
            if not len(k):
                continue
            a, b, c = Q[k, 0], Q[k, 1], Q[k, 2]
            v0, v1, v2 = b - a, c - a, pts[p] - a
            d00, d01, d11 = (v0 * v0).sum(1), (v0 * v1).sum(1), (v1 * v1).sum(1)
            d20, d21 = (v2 * v0).sum(1), (v2 * v1).sum(1)
            den = np.maximum(d00 * d11 - d01 * d01, 1e-18)
            v, w = (d11 * d20 - d01 * d21) / den, (d00 * d21 - d01 * d20) / den
            ok = (v > .02) & (w > .02) & (v + w < .98)
            for i, j, q in zip(W[k[ok]], W[o[ok]], pts[p[ok]]):
                key = tuple(sorted((parts[i][0], parts[j][0])))
                found[key] += 1
                spots[key] = np.round(q, 2).tolist()
    return found, spots


def broken():
    quad = np.array([[0, 0, 0], [2, 0, 0], [2, 2, 0], [0, 2, 0], [0, 4, 0], [2, 4, 0], [1, 2, 0]], float)
    whole = np.array([[0, 1, 2], [0, 2, 3], [3, 2, 5], [3, 5, 4]])
    tee = np.array([[0, 1, 2], [0, 2, 3], [3, 6, 4], [6, 5, 4], [6, 2, 5]])
    assert len(tees(quad, whole)) == 0 and len(tees(quad, tee)) == 1, "corner in an edge"
    l, h, _, _ = shapes(np.array([[0, 0, 0], [1, 0, 0], [.5, .001, 0], [.5, 1, 0]], float), np.array([[0, 1, 2], [0, 1, 3]]))
    assert ((l / h > 200) == [True, False]).all(), "needle"
    lift = lambda z: [("a", quad, whole), ("b", quad * .5 + [.5, .5, z], whole)]
    assert planes(lift(.001))[0] and not planes(lift(.01))[0], "one plane"
    print("each test finds its broken case and passes its whole one")


if __name__ == "__main__":
    broken()
    limit, fault = dict(room=(12, 60, 0), near=(12, 60, 0), far=(0, 60, 0)), []
    for f in sys.argv[1:] or ["room"]:
        parts = read(HERE.parents[2] / f"web/rooms/outside/{f}.glb")
        n, spots, bad, worst = 0, [], 0, Counter()
        for name, P, F in parts:
            if name == MAP:
                t, named, bare, wide = coast(P, F)
                print(f, name, "coast close to coast, at most 0.5 mm:", len(named), "places, 100 allowed; without the enamel sheet behind them:", bare, "; wider inlets up to 3 mm, no joints:", wide)
                if len(named) > 100 or bare:
                    fault.append(f"{f} {name}")
                if len(coast(*split(P, F))[0]) <= len(t):
                    sys.exit("the test does not notice a corner 2 mm off in the map")
            else:
                t = tees(P, F)
            if len(t):
                n += len(t); spots.append((len(t), name, np.round(t[0], 2).tolist()))
            l, h, _, area = shapes(P, F)
            k = (l / np.maximum(h, 1e-9) > 200) & (l > .02)
            if k.sum():
                worst[name] += int(k.sum()); bad += int(k.sum())
        print(f, "corners in the middle of an edge:", n, sorted(spots, reverse=True)[:8])
        print(f, "needles (longer than 200 times their height):", bad, worst.most_common(8))
        p, at = planes(parts)
        print(f, "places where two faces lie in one plane:", sum(p.values()), [(a, c, at[a]) for a, c in p.most_common(12)])
        if (n, bad, sum(p.values())) != tuple(min(a, b) for a, b in zip((n, bad, sum(p.values())), limit[f])):
            fault.append(f)
    if fault:
        sys.exit("over the limit: " + ", ".join(fault))
