import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import json
import struct
import sys
from pathlib import Path

import numpy as np
from scipy.spatial import cKDTree

from form import BELLS

PAIRS = {}
KIND = {5126: np.float32, 5125: np.uint32, 5123: np.uint16}


def read(path):
    b = Path(path).read_bytes()
    n = struct.unpack_from("<I", b, 12)[0]
    g = json.loads(b[20:20 + n])
    at = 28 + n

    def get(i, w):
        a = g["accessors"][i]
        v = g["bufferViews"][a["bufferView"]]
        return np.frombuffer(b, KIND[a["componentType"]], a["count"] * w, at + v["byteOffset"]).reshape(-1, w)

    out, first = [], 0
    names = []
    for m in g["meshes"]:
        p = m["primitives"][0]
        P, I = get(p["attributes"]["POSITION"], 3).astype(float), get(p["indices"], 1).reshape(-1, 3).astype(np.int64)
        out.append(P[I])
        names += [m["name"]] * len(I)
    return np.concatenate(out), np.array(names)


def rows(T, names, where, limit=8):
    c = {}
    for i in where:
        k = names[i]
        c.setdefault(k, []).append(T[i].mean(0))
    return ", ".join(f"{k} {len(v)} (near {np.round(v[0], 2).tolist()})" for k, v in sorted(c.items(), key=lambda q: -len(q[1]))[:limit])


def open_edges(T):
    key = np.round(T.reshape(-1, 3), 4)
    V, inv = np.unique(key, axis=0, return_inverse=True)
    F = inv.reshape(-1, 3)
    E = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]])
    own = np.tile(np.arange(len(F)), 3)
    S = np.sort(E, 1)
    _, i, n = np.unique(S, axis=0, return_index=True, return_counts=True)
    i = i[(n == 1) & (S[i, 0] != S[i, 1])]
    return V, S[i], own[i]


def corners(T, near=.0006, off=.002):
    V, E, own = open_edges(T)
    used = np.unique(E)
    tree = cKDTree(V[used])
    a, b = V[E[:, 0]], V[E[:, 1]]
    L = np.linalg.norm(b - a, axis=1)
    bad = []
    for i, hits in enumerate(tree.query_ball_point((a + b) / 2, L / 2 + near)):
        if len(hits) < 3:
            continue
        q = V[used[hits]] - a[i]
        d = (b[i] - a[i]) / L[i]
        t = q @ d
        far = np.linalg.norm(q - t[:, None] * d, axis=1)
        if ((t > off) & (t < L[i] - off) & (far < near)).any():
            bad.append(own[i])
    return np.array(bad, int), len(E)


def shape(T):
    e = np.linalg.norm(np.roll(T, -1, 1) - T, axis=2)
    n = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0])
    a = np.linalg.norm(n, axis=1)
    return e.max(1), a / np.maximum(e.max(1), 1e-12), n / np.maximum(a, 1e-15)[:, None], a / 2


def plane(T, names, gap=.0045, step=.10, limit=400000):
    long_, high, N, area = shape(T)
    rng = np.random.default_rng(1)
    k = np.maximum(1, np.ceil(area / step ** 2)).astype(int)
    i = np.repeat(np.arange(len(T)), np.minimum(k, 400))
    if len(i) > limit:
        i = i[rng.permutation(len(i))[:limit]]
    u = rng.random((len(i), 2))
    u = np.where(u.sum(1, keepdims=True) > 1, 1 - u, u)
    X = T[i, 0] + (T[i, 1] - T[i, 0]) * u[:, :1] + (T[i, 2] - T[i, 0]) * u[:, 1:]
    big = np.flatnonzero(long_ > .02)
    R = np.linalg.norm(T - T.mean(1, keepdims=True), axis=2).max(1)
    c = T.mean(1)
    tree = cKDTree(X)
    bad = np.zeros(len(T), bool)
    with_ = {}
    ends = lambda j: {tuple(p) for p in np.round(T[j], 4)}
    for j in big:
        h = np.array(tree.query_ball_point(c[j], R[j] + gap), int)
        if not len(h):
            continue
        h = h[(i[h] != j) & (N[i[h]] @ N[j] > .999)]
        if not len(h):
            continue
        d = np.abs((X[h] - T[j, 0]) @ N[j])
        h = h[d < gap]
        if not len(h):
            continue
        q = X[h] - T[j, 0]
        e1, e2 = T[j, 1] - T[j, 0], T[j, 2] - T[j, 0]
        A = np.array([[e1 @ e1, e1 @ e2], [e1 @ e2, e2 @ e2]])
        if abs(np.linalg.det(A)) < 1e-18:
            continue
        w = np.linalg.solve(A, np.stack([q @ e1, q @ e2])).T
        h = h[(w > .02).all(1) & (w.sum(1) < .98)]
        mine = ends(j)
        for o in np.unique(i[h]):
            if len(mine & ends(o)) < 2:
                bad[j] = True
                k = f"{names[j]} on {names[o]}"
                with_.setdefault(k, []).append(c[j])
                break
    PAIRS.clear()
    PAIRS.update(with_)
    return np.flatnonzero(bad)


def check(T, names, say=""):
    long_, high, _, area = shape(T)
    c, edges = corners(T)
    needle = np.flatnonzero((high < .0015) & (long_ > .05))
    flat = plane(T, names)
    print(f"{say}{len(T)} triangles, {edges} open edges")
    print(f"  corners in the middle of an edge: {len(c)}  {rows(T, names, c)}")
    print(f"  needles: {len(needle)}  {rows(T, names, needle)}")
    print(f"  in one plane, under 4.5 mm: {len(flat)}  {', '.join(f'{k} {len(v)} (near {np.round(v[0], 2).tolist()})' for k, v in sorted(PAIRS.items(), key=lambda q: -len(q[1]))[:8])}")
    print("  longest side under 5, 10, 20, 50 mm:", [int((long_ < k).sum()) for k in (.005, .01, .02, .05)], " under 10 mm:", rows(T, names, np.flatnonzero(long_ < .01)))
    return len(c), len(needle), len(flat)


def broken():
    q = lambda *p: np.array(p, float)
    good = [q((0, 0, 0), (1, 0, 0), (0, 0, 1)), q((1, 0, 0), (1, 0, 1), (0, 0, 1))]
    worse = good + [q((0, 0, 0), (.5, 0, -1), (.5, 0, 0)), q((3, 0, 0), (4, 0, 0), (3.5, 0, .001)), q((.1, .002, .1), (.5, .002, .1), (.1, .002, .5))]
    a = check(np.array(good), np.array(["whole"] * 2), "sound case: ")
    b = check(np.array(worse), np.array(["whole"] * 2 + ["corner", "needle", "plane"]), "broken case: ")
    if any(a) or not all(b):
        sys.exit("the counter itself is wrong")


if __name__ == "__main__":
    broken()
    for f in ("room",):
        print()
        check(*read(BELLS / "shapes" / sys.argv[1] / "next" / f"{f}.glb"), f"{f}.glb: ")
