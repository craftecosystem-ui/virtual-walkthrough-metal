import json
import sys

import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree

from tiles import HERE

PLAN = json.loads((HERE.parent / "plan.json").read_text(encoding="utf-8"))
FREE, WIDE, STANDS = 2.2, 1.0, .25


def inside(q, P):
    hit = np.zeros(len(P), bool)
    for a, b in zip(q, np.roll(q, -1, 0)):
        if a[1] != b[1]:
            hit ^= ((a[1] > P[:, 1]) != (b[1] > P[:, 1])) & (P[:, 0] < a[0] + (P[:, 1] - a[1]) * (b[0] - a[0]) / (b[1] - a[1]))
    return hit


class Floor:
    def __init__(self, b):
        self.name, self.q, self.c = b["id"], np.array(b["floor"], float), np.array(b["centre"], float)
        t = np.linspace(0, 1, 12, endpoint=False)[:, None, None]
        self.edge = cKDTree((self.q * (1 - t) + np.roll(self.q, -1, 0) * t).reshape(-1, 2))
        self.far = np.linalg.norm(self.q - self.c, axis=1).max() + WIDE

    def near(self, P):
        ok = np.linalg.norm(P - self.c, axis=1) < self.far
        if ok.any():
            v = P[ok]
            ok[ok] = inside(self.q, v) | (self.edge.query(v)[0] < WIDE)
        return ok


def pieces(P, Q):
    _, one = np.unique(P.round(4), axis=0, return_inverse=True)
    e = one.ravel()[Q]
    n = one.max() + 1
    g = coo_matrix((np.ones(e.size), (e.ravel(), np.roll(e, 1, 1).ravel())), (n, n))
    return connected_components(g, directed=False)[1][one.ravel()]


def low(name, P, Q, M, floors):
    label, out = pieces(P, Q), []
    count = label.max() + 1
    for m in [None] if M is None else M:
        X = P if m is None else P @ m[:, :3].T + m[:, 3]
        if X[:, 1].min() > FREE or X[:, 1].max() < STANDS:
            continue
        foot = np.full(count, 1e9)
        np.minimum.at(foot, label, X[:, 1])
        if M is not None:
            foot[:] = foot.min()
        for f in floors:
            hit = (X[:, 1] < FREE - .005) & (X[:, 1] > 0) & (foot[label] > STANDS)
            if hit.any():
                hit[hit] = f.near(X[hit][:, [0, 2]])
            if hit.any():
                out.append((name, f.name, len(np.unique(label[hit])), round(float(X[hit, 1].min()), 2)))
    return out


if __name__ == "__main__":
    floors = [Floor(b) for b in PLAN["bells"]]
    bad, drops = [], None
    with np.load(HERE / "parts/posts.npz") as z:
        posts = cKDTree(z["M"][:, [0, 2], 3].astype(float))
    for q in json.loads((HERE / "parts/index.json").read_text(encoding="utf-8"))["parts"]:
        with np.load(HERE / f"parts/{q['name']}.npz") as z:
            P, Q, M = z["P"].astype(float), z["Q"], z["M"].astype(float) if "M" in z else None
        if q["name"] == "drops":
            drops = P, Q, M
            y = (P @ M[0, :, :3].T + M[0, :, 3])[:, 1]
            print("drops:", len(M), "pieces from", round(float(y.max()), 2), "down to", round(float(y.min()), 2), "m")
        if q["name"] in ("globes", "globe-cups"):
            M = M[posts.query(M[:, [0, 2], 3])[0] > .10]
        if len(P) and (M is None or len(M)) and not q["name"].startswith("folk"):
            bad += low(q["name"], P, Q, M, floors)
    if drops is None:
        sys.exit("no drops on the Gold Bell")
    P, Q, M = drops
    c, old = floors[[f.name for f in floors].index("gold")].c, M.copy()
    d = old[:, [0, 2], 3] - c
    old[:, [0, 2], 3] = c + d / np.linalg.norm(d, axis=1)[:, None] * 11.7
    old[:, 1, 3] = 2.15
    n = len(low("old drops", P, Q, old, floors))
    if n != len(M):
        sys.exit(f"the test finds only {n} of the {len(M)} old drops")
    print("the test finds all", n, "old drops")
    lot = {}
    for a, b, k, y in bad:
        v = lot.setdefault((a, b), [0, 9])
        lot[a, b] = [v[0] + k, min(v[1], y)]
    for (a, b), (k, y) in lot.items():
        print(a, "at the bell", b, "hangs down to", y, "m,", k, "pieces")
    if lot:
        sys.exit(f"something hangs lower than {FREE} m within {WIDE:g} m of a railing or walkway of the bells")
    print(f"nothing hangs lower than {FREE} m within {WIDE:g} m of a railing or walkway of the eight bells")
