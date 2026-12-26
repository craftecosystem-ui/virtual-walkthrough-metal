"""The stored light of small parts, cleaner. The shared denoiser sees the whole picture at once and lets neighbouring pieces run into each other;
here every piece is smoothed only with itself: first single wild points, then a small filter that leaves the edges of shadows alone."""
import numpy as np
from scipy.ndimage import distance_transform_edt
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components

NEAR = [(i, j) for i in range(-2, 3) for j in range(-2, 3)]
KEEP = 1e-4


def pieces(z, n):
    """Which piece each point of the light picture belongs to (-1: none), and for each piece its mesh."""
    ids, of, k = np.full((n, n), -1, np.int32), [], 0
    for m, name in enumerate(z["names"]):
        L, I = z[f"{name}/L"].astype(float) * n, z[f"{name}/I"]
        c, lab = connected_components(coo_matrix((np.ones(len(I) * 2), (I[:, [0, 1]].ravel(), I[:, [1, 2]].ravel())), shape=(len(L), len(L))), directed=False)
        T, t = L[I], lab[I[:, 0]] + k
        long_ = np.linalg.norm(T - np.roll(T, 1, 1), axis=2).max(1)
        for steps in (2, 4, 8, 16, 32, 64, 128, 256, 512):
            q = (long_ * 2 <= steps) & (long_ * 2 > (steps / 2 if steps > 2 else -1))
            if not q.any():
                continue
            a = np.arange(steps + 1) / steps
            u, v = np.meshgrid(a, a)
            w = np.stack([u, v, 1 - u - v], -1)[u + v <= 1 + 1e-9]
            for part in np.array_split(np.flatnonzero(q), max(1, q.sum() * len(w) // 3_000_000 + 1)):
                p = np.floor(np.einsum("kj,tjc->tkc", w, T[part])).astype(int).clip(0, n - 1)
                ids[p[..., 1], p[..., 0]] = t[part][:, None]
        of += [m] * c
        k += c
    return ids, np.array(of)


def around(a, i, j, fill):
    b = np.full_like(a, fill)
    h, w = a.shape[:2]
    b[max(0, -i):h - max(0, i), max(0, -j):w - max(0, j)] = a[max(0, i):h - max(0, -i), max(0, j):w - max(0, -j)]
    return b


def middle(r):
    """The middle value of each column, empty ones left out."""
    k, r = np.isfinite(r).sum(0), np.sort(r, 0)  # nan goes last
    at = np.arange(r.shape[1])
    m = np.maximum(k, 1)
    return np.where(k > 0, (r[(m - 1) // 2, at] + r[m // 2, at]) / 2, np.nan)


def rough(a, ids, small):
    """Share of neighbouring points of one small piece that differ by over 30 %."""
    y = a @ [.2126, .7152, .0722]
    n = d = 0
    for i, j in ((0, 1), (1, 0)):
        q = (around(ids, i, j, -2) == ids) & small
        p, r = y[q], around(y, i, j, 0)[q]
        n, d = n + (np.abs(p - r) > .3 * np.maximum((p + r) / 2, KEEP)).sum(), d + q.sum()
    return n / max(d, 1)


WIDE = {"floor", "wall", "shade", "vault", "petals", "wave", "felt", "pale", "linen", "mirror", "lit", "glow", "throat", "gong", "disc"}  # calm by themselves, or no small metal


def calm(light, z, skins=None, narrow=64, edge=.35, passes=2):
    """light: (n, n, 3). skins: the skins to work on. Pieces wider than `narrow` points both ways are left alone."""
    if skins is None:
        skins = {str(v).split(".")[0] for v in z["names"]}
        skins = {v for v in skins if v[2:] not in WIDE}
    a = np.asarray(light, np.float32)
    n = len(a)
    ids, of = pieces(z, n)
    y, x = np.nonzero(ids >= 0)
    g, size = ids[y, x], len(of)
    wide = []
    for v in (y, x):
        lo, hi = np.full(size, n), np.full(size, -1)
        np.minimum.at(lo, g, v)
        np.maximum.at(hi, g, v)
        wide.append(hi - lo + 1)
    good = np.isin(np.array([str(v).split(".")[0] for v in z["names"]])[of], list(skins)) & (np.minimum(*wide) <= narrow)
    small = (ids >= 0) & good[ids]
    before = rough(a, ids, small)
    log = np.log(np.maximum(a, KEEP))
    lum = log @ np.array([.2126, .7152, .0722], np.float32)
    # one wild point: brighter or darker than every one of its own neighbours, and clearly so
    ring = np.stack([np.where(around(ids, i, j, -2) == ids, around(lum, i, j, 0), np.nan)[small] for i, j in NEAR if max(abs(i), abs(j)) == 1])
    k = np.isfinite(ring).sum(0)
    wild = (k >= 3) & ((lum[small] > np.where(np.isfinite(ring), ring, -99).max(0) + .20) | (lum[small] < np.where(np.isfinite(ring), ring, 99).min(0) - .20))
    at = np.argwhere(small)[wild]
    for c in range(3):
        r = np.stack([np.where(around(ids, i, j, -2) == ids, around(log[..., c], i, j, 0), np.nan)[tuple(at.T)] for i, j in NEAR if max(abs(i), abs(j)) == 1])
        log[at[:, 0], at[:, 1], c] = middle(r)
    for _ in range(passes):
        lum = log @ np.array([.2126, .7152, .0722], np.float32)
        s, w = np.zeros((small.sum(), 3), np.float32), np.zeros(small.sum(), np.float32)
        for i, j in NEAR:
            q = np.where((around(ids, i, j, -2) == ids)[small], np.exp(-(i * i + j * j) / 2.4 - ((around(lum, i, j, 0)[small] - lum[small]) / edge) ** 2 / 2), 0).astype(np.float32)
            s, w = s + around(log, i, j, 0)[small] * q[:, None], w + q
        log[small] = s / w[:, None]
    out = a.copy()
    out[small] = np.exp(log[small])
    # the rim round each piece takes the new light of its nearest point
    far, near = distance_transform_edt(ids < 0, return_indices=True)
    rim = (ids < 0) & (far <= 3)
    k = near[:, rim]
    q = small[k[0], k[1]]
    r = np.argwhere(rim)[q]
    out[r[:, 0], r[:, 1]] = out[k[0][q], k[1][q]]
    print(f"light of small parts: {small.sum():,} points of {good.sum():,} pieces, {wild.sum():,} wild ones; neighbours over 30 % apart: {before:.1%} before, {rough(out, ids, small):.1%} now; mean {a[small].mean():.4f}, {out[small].mean():.4f}")
    return out.astype(np.float16)
