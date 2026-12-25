import json
import sys
from pathlib import Path

import numpy as np
from scipy.interpolate import LinearNDInterpolator

sys.path.insert(0, str(Path(__file__).resolve().parent))
import gate
from gate import OUT, SHAPES, inside, land


def area(r):
    a, b = np.asarray(r, float), np.roll(r, -1, 0)
    d, ys = b - a, [a[:, 1]]
    for i in range(len(a)):
        w = a - a[i]
        n = d[i, 0] * d[:, 1] - d[i, 1] * d[:, 0]
        with np.errstate(divide="ignore", invalid="ignore"):
            t, u = (w[:, 0] * d[:, 1] - w[:, 1] * d[:, 0]) / n, (w[:, 0] * d[i, 1] - w[:, 1] * d[i, 0]) / n
        k = (t > 0) & (t < 1) & (u > 0) & (u < 1)
        ys.append(a[i, 1] + t[k] * d[i, 1])
    y, full = np.unique(np.concatenate(ys)), 0.0
    for lo, hi in zip(y[:-1], y[1:]):
        m = (lo + hi) / 2
        k = (a[:, 1] > m) != (b[:, 1] > m)
        x = np.sort(a[k, 0] + (m - a[k, 1]) * d[k, 0] / d[k, 1])
        full += float((x[1::2] - x[::2]).sum()) * (hi - lo)
    return full


def check(P, T, name):
    edge = np.concatenate([r for _, r in SHAPES])
    have = set(map(tuple, np.round(P[P[:, 2] == 0, :2].astype(np.float64) * 1e5).astype(int).tolist()))
    near = lambda x, y: any((x + i, y + j) in have for i in (-1, 0, 1) for j in (-1, 0, 1))
    lost = sum(not near(*q) for q in np.round(edge * 1e5).astype(int).tolist())
    q = P[T][..., :2].astype(np.float64)
    size = ((q[:, 1, 0] - q[:, 0, 0]) * (q[:, 2, 1] - q[:, 0, 1]) - (q[:, 1, 1] - q[:, 0, 1]) * (q[:, 2, 0] - q[:, 0, 0])) / 2
    mid, short = q.mean(1), 0.0
    holes = [r for h, r in SHAPES if h]
    for h, r in SHAPES:
        k = np.nonzero(((mid >= r.min(0)) & (mid <= r.max(0))).all(1))[0]
        k = k[inside(mid[k], [(False, r)])]
        true = 0 if h else area(r) - sum(area(p) for p in holes if inside(p.mean(0)[None], [(False, r)])[0])
        short = max(short, abs(float(size[k].sum()) - true))
    top, flat = P[P[:, 2] > 0], []
    for i, (h, r) in enumerate(SHAPES):
        if not h:
            k = ((top[:, :2] >= r.min(0)) & (top[:, :2] <= r.max(0))).all(1)
            if not k.any() or not inside(top[k, :2], [(False, r)]).any():
                flat.append(i)
    return lost, short, flat


if __name__ == "__main__":
    P, T = land(first=.016)
    M, U = land(first=.048, fill=.024)
    a, b = check(P, T, "near"), check(M, U, "middle")
    print("near: points of the outline missing", a[0], "worst ring off by, square metres", f"{a[1]:.1e}", "islands without height", len(a[2]), "triangles", len(T))
    print("middle: points of the outline missing", b[0], "worst ring off by, square metres", f"{b[1]:.1e}", "islands without height", len(b[2]), "triangles", len(U))
    own = lambda i: not set(map(tuple, np.round(SHAPES[i][1] * 1e5).astype(int).tolist())) & set(map(tuple, np.round(np.concatenate([r for j, (_, r) in enumerate(SHAPES) if j != i]) * 1e5).astype(int).tolist()))
    alone = next(i for i in range(len(SHAPES) - 1, -1, -1) if not SHAPES[i][0] and own(i))
    cut = SHAPES[:alone] + SHAPES[alone + 1:]
    was, gate.SHAPES[:] = list(SHAPES), cut
    broken = land(first=.128)
    gate.SHAPES[:] = was
    if check(*broken, "broken")[0] == 0:
        sys.exit("the test does not notice a missing ring")
    if b[0] or b[1] > 1e-7 or b[2]:
        sys.exit("the middle step lost something of the outline")
    if a[0] or a[1] > 1e-7 or a[2]:
        sys.exit("the near step does not fill the outline")
    np.savez(OUT / "land-web.npz", P=P.astype(np.float32), T=T.astype(np.int32))
    np.savez(OUT / "land-mid.npz", P=M.astype(np.float32), T=U.astype(np.int32))
    f = OUT / "places.json"
    q = json.loads(f.read_text(encoding="utf-8"))
    top = LinearNDInterpolator(P[:, :2], P[:, 2], 0.0)
    for p in q["places"]:
        p["top"] = round(float(top(*p["xy"])), 4)
    f.write_text(json.dumps(q, ensure_ascii=False, indent=1), encoding="utf-8")
