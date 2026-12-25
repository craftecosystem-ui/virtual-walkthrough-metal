import numpy as np
from scipy.spatial import cKDTree


def weld(P, eps=1e-4):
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


def tall(P, I):
    v = P[I].astype(np.float64)
    e = np.linalg.norm(np.roll(v, -1, 1) - v, axis=2)
    n = np.cross(v[:, 1] - v[:, 0], v[:, 2] - v[:, 0])
    a = np.linalg.norm(n, axis=1)
    return e, a / np.maximum(e.max(1), 1e-12), n / np.maximum(a, 1e-15)[:, None]


def draw_in(P, I, short=.0025):
    P, shut = P.copy(), 0
    for _ in range(8):
        e, h, _ = tall(P, I)
        bad = np.flatnonzero((h < .0015) & (e.max(1) > .05) & (e.min(1) < short) & (e.min(1) > 0))
        if not len(bad):
            break
        root = weld(P)
        used = set()
        to = {}
        for f in bad[np.argsort(e[bad].min(1))]:
            k = int(e[f].argmin())
            a, b = int(root[I[f, k]]), int(root[I[f, (k + 1) % 3]])
            if a == b or a in used or b in used:
                continue
            used |= {a, b}
            to[a] = b
        if not to:
            break
        for a, b in to.items():
            P[root == a] = P[b]
        shut += len(to)
        r = weld(P)[I]
        I = I[(r[:, 0] != r[:, 1]) & (r[:, 1] != r[:, 2]) & (r[:, 2] != r[:, 0])]
    return P, I, shut


def stitch(V, I, near=.002, off=.002):
    P, rest = V[0], list(V[1:])
    split = 0
    for _ in range(8):
        root = weld(P)
        E = np.concatenate([I[:, [0, 1]], I[:, [1, 2]], I[:, [2, 0]]])
        S = np.sort(root[E], 1)
        _, first, many = np.unique(S, axis=0, return_index=True, return_counts=True)
        first = first[(many == 1) & (S[first, 0] != S[first, 1])]
        rim = np.unique(S[first])
        a, b = P[E[first, 0]].astype(float), P[E[first, 1]].astype(float)
        size = np.linalg.norm(b - a, axis=1)
        cut, extra, more, n = set(), [], [], len(P)
        for i, hits in enumerate(cKDTree(P[rim]).query_ball_point((a + b) / 2, size / 2 + near)):
            f = int(first[i] % len(I))
            if len(hits) < 3 or f in cut or size[i] < 2.5 * off:
                continue
            q = P[rim[hits]].astype(float)
            d = (b[i] - a[i]) / size[i]
            t = (q - a[i]) @ d
            ok = (t > off) & (t < size[i] - off) & (np.linalg.norm(q - a[i] - t[:, None] * d, axis=1) < near)
            if not ok.any():
                continue
            k = np.argsort(t[ok])
            q, t = q[ok][k], t[ok][k] / size[i]
            keep = np.r_[True, np.diff(t) * size[i] > 1e-3]
            q, t = q[keep], t[keep]
            u, v = E[first[i]]
            w = next(c for c in I[f] if c != u and c != v)
            extra.append([q] + [x[u] + (x[v] - x[u]) * t[:, None] for x in rest])
            chain = np.r_[u, n + np.arange(len(q)), v]
            n += len(q)
            more += [(chain[j], chain[j + 1], w) for j in range(len(chain) - 1)]
            cut.add(f)
        if not cut:
            break
        split += len(cut)
        P = np.concatenate([P] + [e[0].astype(P.dtype) for e in extra])
        rest = [np.concatenate([x] + [e[j + 1].astype(x.dtype) for e in extra]) for j, x in enumerate(rest)]
        I = np.concatenate([np.delete(I, sorted(cut), 0), np.array(more, I.dtype)])
    return [P, *rest], I, split


def swap(P, N, own, I, low=.003, long_=.03):
    I, turned = I.copy(), 0
    for _ in range(16):
        e, h, _ = tall(P, I)
        bad = np.flatnonzero((h < low) & (e.max(1) > long_))
        if not len(bad):
            break
        at = {}
        for f in np.flatnonzero(np.isin(I, np.unique(I[bad])).sum(1) >= 2):
            for k in range(3):
                a, b = int(I[f, k]), int(I[f, (k + 1) % 3])
                at.setdefault((min(a, b), max(a, b)), []).append(int(f))
        used, done = set(), 0
        for f in bad[np.argsort(h[bad])]:
            f, best = int(f), None
            if f in used:
                continue
            for k in range(3):
                a, b, c = (int(I[f, (k + j) % 3]) for j in range(3))
                both = at.get((min(a, b), max(a, b)), [])
                if len(both) != 2:
                    continue
                g = both[0] if both[1] == f else both[1]
                d = [int(x) for x in I[g] if x not in (a, b)]
                if g in used or g == f or len(d) != 1 or d[0] == c or (min(c, d[0]), max(c, d[0])) in at:
                    continue
                d = d[0]
                new = np.array([[a, d, c], [d, b, c]], I.dtype)
                _, h0, n0 = tall(P, I[[f, g]])
                _, h1, n1 = tall(P, new)
                was = n0[h0.argmax()]
                if h1.min() < 1.15 * h0.min() or (n1 @ was).min() < .90 or (n1 * N[new].mean(1)).sum(1).min() <= 0:
                    continue
                if best is None or h1.min() > best[0]:
                    best = h1.min(), g, new
            if best:
                I[f], I[best[1]] = best[2]
                used |= {f, best[1]}
                done += 1
        turned += done
        if not done:
            break
    return I, turned


def seam(mesh):
    names = list(mesh)
    base = np.cumsum([0] + [len(mesh[s][0]) for s in names])
    V = [np.concatenate([mesh[s][i] for s in names]) for i in range(4)]
    I = np.concatenate([mesh[s][4].reshape(-1, 3).astype(np.int64) + b for s, b in zip(names, base)])
    tag = np.repeat(np.arange(len(names)), np.diff(base))
    V.append(tag[:, None].astype(np.float32))
    V[0], I, shut = draw_in(V[0], I)
    V, I, split = stitch(V, I)
    skin = np.rint(V[4][:, 0]).astype(int)
    I, turned = swap(V[0], V[1], skin, I)
    V[0], I, more = draw_in(V[0], I)
    r = weld(V[0])[I]
    I = I[(r[:, 0] != r[:, 1]) & (r[:, 1] != r[:, 2]) & (r[:, 2] != r[:, 0])]
    out = {}
    for k, s in enumerate(names):
        used, inv = np.unique(I[skin[I[:, 0]] == k], return_inverse=True)
        out[s] = tuple(x[used].astype(np.float32) for x in V[:4]) + (inv.reshape(-1, 3).astype(np.uint32),)
    return out, (split, shut + more, turned)


def seams(nodes, one=()):
    total = np.zeros(3, int)
    if one:
        whole, c = seam({(n, s): v for n in one for s, v in nodes[n].items()})
        total += c
        for (n, s), v in whole.items():
            nodes[n][s] = v
    for n in nodes:
        if n not in one:
            nodes[n], c = seam(nodes[n])
            total += c
    print("joints divided", total[0], "needles closed", total[1], "faces turned", total[2])
    return nodes
