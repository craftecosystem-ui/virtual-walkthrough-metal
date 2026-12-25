import numpy as np
from scipy.spatial import cKDTree


def weld(P, eps=1.5e-4):
    pairs = cKDTree(P).query_pairs(eps, output_type="ndarray")
    root = np.arange(len(P))
    while len(pairs):
        a, b = root[pairs[:, 0]], root[pairs[:, 1]]
        lo, hi = np.minimum(a, b), np.maximum(a, b)
        k = lo != hi
        if not k.any():
            break
        np.minimum.at(root, hi[k], lo[k])
        root = root[root]
    while (root != root[root]).any():
        root = root[root]
    return root


def corners(rows, tol):
    at = np.cumsum([0] + [len(p) for p, _ in rows])
    P = np.concatenate([p for p, _ in rows])
    I = np.concatenate([i + a for (_, i), a in zip(rows, at)])
    w = weld(P)
    V = w[I]
    E = np.concatenate([V[:, [0, 1]], V[:, [1, 2]], V[:, [2, 0]]])
    own = np.tile(np.arange(len(I)), 3)
    side = np.repeat(np.arange(3), len(I))
    k = E[:, 0] != E[:, 1]
    E, own, side = E[k], own[k], side[k]
    _, inv, n = np.unique(np.sort(E, 1), axis=0, return_inverse=True, return_counts=True)
    k = n[inv.reshape(-1)] == 1
    E, own, side = E[k], own[k], side[k]
    used = np.unique(E)
    Q = P[used]
    a, b = P[E[:, 0]], P[E[:, 1]]
    L = np.linalg.norm(b - a, axis=1)
    got = {}
    for e, near in enumerate(cKDTree(Q).query_ball_point((a + b) / 2, L / 2)):
        near = np.array([j for j in near if used[j] not in (E[e, 0], E[e, 1])], int)
        if not len(near):
            continue
        d = (b[e] - a[e]) / L[e]
        r = Q[near] - a[e]
        t = r @ d
        far = np.linalg.norm(r - t[:, None] * d, axis=1)
        k = (far < tol) & (t > .002) & (t < L[e] - .002)
        if k.any():
            t, near = t[k], near[k]
            s = np.argsort(t)
            t, near = t[s], near[s]
            keep = np.r_[True, np.diff(t) > .0015]
            got.setdefault(int(own[e]), {})[int(side[e])] = [(float(x / L[e]), Q[j]) for x, j in zip(t[keep], near[keep])]
    return got, at


def knit(rows, tol=.001, rounds=4):
    rows = [list(r) for r in rows]
    total = 0
    for _ in range(rounds):
        got, _ = corners([(r[0], r[-1]) for r in rows], tol)
        if not got:
            break
        first = np.cumsum([0] + [len(r[-1]) for r in rows])
        by = {}
        for t, s in got.items():
            j = int(np.searchsorted(first, t, "right") - 1)
            by.setdefault(j, {})[t - first[j]] = s
        for j, tris in by.items():
            r = rows[j]
            more, gone = [], []
            new = [[] for _ in r[:-1]]
            n = len(r[0])
            for t, s in tris.items():
                side = max(s, key=lambda q: len(s[q]))
                v = np.roll(r[-1][t], -side)
                ids = [v[0]]
                for x, p in s[side]:
                    new[0].append(p)
                    for q in range(1, len(new)):
                        c = r[q][v[0]] * (1 - x) + r[q][v[1]] * x
                        new[q].append(c / max(np.linalg.norm(c), 1e-9) if q == 1 else c)
                    ids.append(n)
                    n += 1
                    total += 1
                ids.append(v[1])
                more += [(p, q, v[2]) for p, q in zip(ids[:-1], ids[1:])]
                gone.append(t)
            for q in range(len(new)):
                r[q] = np.concatenate([r[q], np.array(new[q]).reshape(-1, r[q].shape[1])])
            r[-1] = np.concatenate([np.delete(r[-1], gone, 0), np.array(more, r[-1].dtype)])
    return rows, total
