import numpy as np

import shapes

shapes.H.finish = lambda *a, **k: None
shapes.main()
rows, total = [], {}
for (name, skin), group in shapes.q.p.items():
    for (P, _n, T, I), m in zip(group, shapes.q.m[(name, skin)]):
        if m["only"] == "far":
            continue
        a, b, c = (P[I[:, i]].astype(float) for i in range(3))
        x, y, z = (T[I[:, i]].astype(float) for i in range(3))
        e, f, u, v = b - a, c - a, y - x, z - x
        d = u[:, 0] * v[:, 1] - v[:, 0] * u[:, 1]
        d = np.where(abs(d) < 1e-14, 1e-14, d)
        X, Y = (e * v[:, 1:] - f * u[:, 1:]) / d[:, None], (f * u[:, :1] - e * v[:, :1]) / d[:, None]
        A = np.linalg.norm(np.cross(e, f), axis=1) / 2
        g, h, m = (X * X).sum(1), (Y * Y).sum(1), (X * Y).sum(1)
        r = np.sqrt((g - h) ** 2 + 4 * m * m)
        hi, lo = np.sqrt((g + h + r) / 2), np.sqrt(np.maximum(g + h - r, 1e-12) / 2)
        s = np.sqrt(hi * lo)
        k = total.setdefault((skin, name), np.zeros(3))
        k += [A.sum(), A[hi / lo > 2].sum(), A[(s > 1.6) | (s < .62)].sum()]
for (skin, name), (a, l, w) in sorted(total.items()):
    if l + w > .02 * a or skin == "gold":
        print(f"{skin:9s} {name:11s} {a:8.2f} m2  long {l / a:5.1%}  size {w / a:5.1%}")
