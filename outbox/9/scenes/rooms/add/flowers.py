"""The cast flowers on the hangers of the swings, and the rods beside them, rounder in the near form of a finished room; the light stays as it is.

    python flowers.py <folder of the room> <mesh:corners[:rods]> [...] [--form middle] [--try]      house-cast@swing:48:rods house-cast@w6:40 house-cast@e0:32

A flower was drawn with 16 or 24 corners: from half a metre it is a lump. Each of its two sides is found again by its shape (a disc about a knob, as wide as it is high) and drawn with so many corners on
round petals, with a groove about the knob that covers the eye of the chain within; their number, the size and the place stay, so that nothing jumps where the coarser form takes over. The light is read at the same place of the old side; the skin lies flat on the new one.
With "rods" every other piece of the mesh above the seat is rounded too: each triangle becomes four, on the curve that its normals describe; an edge that two pieces share stays one edge."""
import argparse
import hashlib
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "tools"))
import facets  # noqa: E402
from fine import pieces  # noqa: E402

unit = facets.unit
AT, HIGH = np.array([0, .24, .36, .74, 1.0]), np.array([.044, .034, .013, .030, .004])
RINGS = np.array([.13, .25, .36, .55, .76, .92, 1.0])


def smooth(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def height(r):
    """Through the five heights of the old flower, level at the knob, in the groove and on the crest."""
    i = np.clip(np.searchsorted(AT, r, side="right") - 1, 0, 3)
    slope = np.array([0, -.16, 0, 0, -.16])
    h, t = AT[i + 1] - AT[i], (r - AT[i]) / (AT[i + 1] - AT[i])
    return HIGH[i] * (1 + 2 * t) * (1 - t) ** 2 + slope[i] * h * t * (1 - t) ** 2 + HIGH[i + 1] * t * t * (3 - 2 * t) + slope[i + 1] * h * t * t * (t - 1)


def shape(r, a, R, leaves, k):
    """Place in the flower's own plane and above it."""
    lobe = np.abs(np.cos(leaves * a))
    out = R * r * (1 - .20 * (1 - np.sqrt(lobe + 1e-6)) * smooth(r, .36, .74))
    up = height(r) * k * (1 - .45 * (1 - lobe) * smooth(r, .36, .74) * (1 - smooth(r, .80, 1.0)))
    return np.stack([out * np.cos(a), out * np.sin(a), up], -1)


def disc(R, leaves, n, k):
    """One side: points, normals, triangles that turn left as seen from above."""
    count = [n // 4, n // 2, n // 2, n, n, n, n]
    rows, r_, a_ = [np.array([0])], [0.0], [0.0]
    for r, c in zip(RINGS, count):
        rows.append(np.arange(c) + len(r_))
        r_ += [r] * c
        a_ += list(np.arange(c) * 2 * np.pi / c)
    r_, a_ = np.array(r_), np.array(a_)
    P = shape(r_, a_, R, leaves, k)
    e = 1e-3                                                          # in the notch between two petals the slope is taken from both sides
    lo, hi = np.maximum(r_ - e, 1e-4), np.minimum(r_ + e, 1)
    N = np.cross(shape(hi, a_, R, leaves, k) - shape(lo, a_, R, leaves, k), shape(np.maximum(r_, 1e-3), a_ + .05, R, leaves, k) - shape(np.maximum(r_, 1e-3), a_ - .05, R, leaves, k))
    N[0] = 0, 0, 1
    F = []
    for x, y in zip(rows[:-1], rows[1:]):
        p, q = len(x), len(y)
        if p == 1:
            F += [(x[0], y[i], y[(i + 1) % q]) for i in range(q)]
        elif p == q:
            F += [t for i in range(q) for t in ((x[i], y[i], y[(i + 1) % q]), (x[i], y[(i + 1) % q], x[(i + 1) % p]))]
        else:
            F += [t for i in range(p) for t in ((x[i], y[2 * i], y[2 * i + 1]), (x[i], y[2 * i + 1], x[(i + 1) % p]), (x[(i + 1) % p], y[2 * i + 1], y[(2 * i + 2) % q]))]
    return P, unit(N), np.array(F)


def read(Q, old, J, V):
    """The values V of the old side at the places Q in its plane; beyond its outline those of the nearest place on it."""
    a, b, c = (old[J[:, i]] for i in range(3))
    best, out = np.full(len(Q), np.inf), np.zeros((len(Q), 3))
    of = np.zeros(len(Q), int)
    for t in range(len(J)):
        e, f = b[t] - a[t], c[t] - a[t]
        area = e[0] * f[1] - e[1] * f[0]
        if abs(area) < 1e-10:
            continue
        d = Q - a[t]
        w = np.stack([(d[:, 0] * f[1] - d[:, 1] * f[0]) / area, (e[0] * d[:, 1] - e[1] * d[:, 0]) / area], 1)
        w = np.c_[1 - w.sum(1), w]
        near = np.where((w >= -1e-9).all(1), 0, np.inf)
        for i, j in ((0, 1), (1, 2), (2, 0)):                          # else the nearest place on an edge
            p, q = (a, b, c)[i][t], (a, b, c)[j][t]
            s = np.clip(((Q - p) @ (q - p)) / max((q - p) @ (q - p), 1e-18), 0, 1)
            g = np.linalg.norm(Q - p - s[:, None] * (q - p), axis=1)
            m = g < near
            w[m] = 0
            w[m, i], w[m, j], near[m] = 1 - s[m], s[m], g[m]
        m = near < best
        best[m], out[m], of[m] = near[m], w[m], t
    return (V[J[of]] * out[:, :, None]).sum(1), best


def cross2(Q, J):
    a, b = Q[J[:, 1]] - Q[J[:, 0]], Q[J[:, 2]] - Q[J[:, 0]]
    return a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0]


def flower(A, J):
    """Centre, axes, radius and number of petals, if this piece is one side of a flower."""
    v = np.unique(J)
    P, N = A["POSITION"][v].astype(float), A["NORMAL"][v].astype(float)
    if not 40 <= len(J) <= 200:
        return None
    m = (P.min(0) + P.max(0)) / 2
    s, W = np.linalg.svd(P - P.mean(0), full_matrices=False)[1:]
    up = W[2] * np.sign((N @ W[2]).sum())
    r = np.linalg.norm((P - m) - ((P - m) @ up)[:, None] * up, axis=1)
    if s[1] < .8 * s[0] or np.ptp(P @ up) > .05 or not .085 < r.max() < .13:
        return None
    knob = P[np.argmax(P @ up)]                                        # the knob is the highest place, in the middle
    g = P - knob
    g -= (g @ up)[:, None] * up
    r = np.linalg.norm(g, axis=1)
    x = unit(g[np.argmax(r)])
    y = np.cross(up, x)
    R = r.max()
    a = np.arctan2(g @ y, g @ x)
    rim = r > .75 * R
    score = {k: np.abs(r[rim] / R - (.8 + .2 * np.sqrt(np.abs(np.cos(k * a[rim]))))).mean() for k in (2, 3, 4)}
    k = min(score, key=score.get)
    return knob, x, y, up, R, k, score[k], v


def rounder(A, I):
    """Every triangle becomes four; the new corner of an edge lies on the curve that the normals of its ends describe. A long body (a rod) is only rounded about its axis: along it the edges are
    so long that the slope of a knot would draw the rod beside it thin."""
    P, N = A["POSITION"].astype(float), unit(A["NORMAL"].astype(float))
    axis, long = np.zeros_like(P), 0
    for q in pieces(P, I):
        v = np.unique(I[q])
        s, W = np.linalg.svd(P[v] - P[v].mean(0), full_matrices=False)[1:]
        if s[0] > 3 * s[1]:
            axis[v], long = W[0], long + 1
    w = facets.weld(P)
    E = np.sort(np.concatenate([I[:, [0, 1]], I[:, [1, 2]], I[:, [2, 0]]]), 1)
    U, of = np.unique(E, axis=0, return_inverse=True)
    of = of.reshape(-1)
    a, b = U.T
    d, G = P[b] - P[a], unit(N - (N * axis).sum(1)[:, None] * axis)
    d -= (d * axis[a]).sum(1)[:, None] * axis[a]
    # a cubic edge: its middle is the mean of its ends, moved by an eighth of what each end's tangent plane lacks
    M = (P[a] + P[b]) / 2 - ((d * G[a]).sum(1)[:, None] * G[a] - (d * G[b]).sum(1)[:, None] * G[b]) / 8
    key = np.unique(np.sort(w[U], 1), axis=0, return_inverse=True)[1].reshape(-1)
    M = np.stack([np.bincount(key, M[:, i]) / np.bincount(key) for i in range(3)], 1)[key]
    B = {k: np.concatenate([V, ((V[a].astype(float) + V[b]) / 2).astype(V.dtype)]) for k, V in A.items()}
    B["POSITION"][len(P):], B["NORMAL"][len(P):] = M, unit(N[a] + N[b])
    print(f"{long} long bodies rounded about their axis; a corner moves at most {np.linalg.norm(M - (P[a] + P[b]) / 2, axis=1).max() * 1000:.1f} mm from the old edge")
    n = len(I)
    x, y, z = (of[i * n:(i + 1) * n] + len(P) for i in range(3))
    return B, np.concatenate([np.stack(t, 1) for t in ((I[:, 0], x, z), (x, I[:, 1], y), (z, y, I[:, 2]), (x, y, z))])


def main():
    p = argparse.ArgumentParser()
    p.add_argument("folder"), p.add_argument("mesh", nargs="+"), p.add_argument("--try", dest="only", action="store_true"), p.add_argument("--out"), p.add_argument("--form", default="room")
    o = p.parse_args()
    f = Path(o.folder) / f"{o.form}.glb"
    g, meshes = facets.read(f.read_bytes())
    want = {q.split(":")[0]: (int(q.split(":")[1]), q.endswith(":rods")) for q in o.mesh}
    was = sum(len(m[2]) for m in meshes)
    if set(want) - {m[0] for m in meshes}:
        raise SystemExit(f"flowers.py: not in this room: {sorted(set(want) - {m[0] for m in meshes})}")
    for k, (name, A, I) in enumerate(meshes):
        if name not in want:
            continue
        n, rods = want[name]
        P, new, base, gone, found, worst = A["POSITION"].astype(float), [], 0, np.zeros(len(I), bool), [], 0.
        for q in pieces(P, I):
            s = flower(A, I[q])
            if not s:
                continue
            c, x, y, up, R, leaves, miss, v = s
            old, J = np.stack([(P[v] - c) @ x, (P[v] - c) @ y], 1), np.searchsorted(v, I[q])
            h = ((P[v] - c) @ up).max() - ((P[v] - c) @ up).min()      # knob over rim, as it was
            L, M, F = disc(R, leaves, n, h / .040)
            L[:, 2] -= L[0, 2]
            X = {"POSITION": c + L[:, :1] * x + L[:, 1:2] * y + L[:, 2:] * up, "NORMAL": M[:, :1] * x + M[:, 1:2] * y + M[:, 2:] * up}
            uv, solid = A["TEXCOORD_0"][v].astype(float), np.c_[old, (P[v] - c) @ up]
            wide = np.sqrt(np.median(np.abs(cross2(uv, J)) / np.linalg.norm(np.cross(solid[J[:, 1]] - solid[J[:, 0]], solid[J[:, 2]] - solid[J[:, 0]]), axis=1)))
            X["TEXCOORD_0"] = uv.mean(0) + L[:, :2] * wide             # the skin of the old side breaks at every ring: on the new one it lies flat, as fine as it was
            for u in A:
                if u not in X:
                    X[u], far = read(L[:, :2], old, J, A[u][v].astype(float))
                    worst = max(worst, far.max())
            for w in range(2):                                         # a value from elsewhere would draw the light of the whole room over one flower
                lo, hi = A["TEXCOORD_1"][v][:, w].min(), A["TEXCOORD_1"][v][:, w].max()
                if X["TEXCOORD_1"][:, w].min() < lo - 1e-6 or X["TEXCOORD_1"][:, w].max() > hi + 1e-6:
                    raise SystemExit(f"flowers.py: {name}: the light of a flower leaves its place in the picture")
            new.append(({u: X[u].astype(A[u].dtype) for u in A}, F))
            gone[q] = True
            found.append((leaves, R, miss))
        if not found or len(found) % 2:
            raise SystemExit(f"flowers.py: {name}: {len(found)} sides of flowers, an even number was expected")
        rest = I[~gone]
        more = 0
        if rods:
            mid = P[rest].mean(1)[:, 1]
            on = mid > P[:, 1].min() + .62                             # above the seat and its cushion
            B, K = rounder(A, rest[on])
            more = 3 * on.sum()
            new.append((B, K))
            rest = rest[~on]
        B, J, base = {u: [] for u in A}, [], 0
        for X, F in [(A, rest), *new]:
            v = np.unique(F)
            [B[u].append(X[u][v]) for u in A], J.append(np.searchsorted(v, F) + base)
            base += len(v)
        meshes[k] = (name, {u: np.concatenate(v) for u, v in B.items()}, np.concatenate(J))
        print(f"{name}: {len(found) // 2} flowers of {sorted({2 * q[0] for q in found})} petals, {sorted({round(q[1] * 2000) for q in found})} mm wide, {n} corners; the outline goes at most {worst * 1000:.1f} mm beyond the old one; fit {max(q[2] for q in found):.3f}; "
              f"rods {more:+}; {len(I):,} triangles, now {len(meshes[k][2]):,}")
    now = sum(len(m[2]) for m in meshes)
    print(f"the room {was:,} triangles, now {now:,}")
    if not o.only:
        raw = facets.write(g, meshes)
        (Path(o.out) if o.out else f).write_bytes(raw)
        print(f"{o.form}.glb", hashlib.sha256(raw).hexdigest())


if __name__ == "__main__":
    main()
