"""Which parts stretch their picture, per skin: python stretch.py market"""
import sys

import numpy as np

import lib
import rooms

me, A = sys.argv[1], {}


def add(self, skin, M, name, dens=1.0, chart=None, L=None):
    for m in M if isinstance(M, list) else [M]:
        P, N, T, I = rooms.right(*m)
        p, t = P[I], T[I]
        e, f, u, v = p[:, 1] - p[:, 0], p[:, 2] - p[:, 0], t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]
        a = np.linalg.norm(np.cross(e, f), axis=1)
        x = e / np.maximum(np.linalg.norm(e, axis=1, keepdims=True), 1e-9)
        n = np.cross(e, f) / np.maximum(a, 1e-12)[:, None]
        y = np.cross(n, x)
        E = np.stack([np.stack([(e * x).sum(1), (f * x).sum(1)], -1), np.stack([(e * y).sum(1), (f * y).sum(1)], -1)], 1)
        ok = np.abs(np.linalg.det(E)) > 1e-12
        J = np.stack([u, v], -1)[ok] @ np.linalg.inv(E[ok])
        s = np.linalg.svd(J, compute_uv=False)
        bad = (s[:, 0] / np.maximum(s[:, 1], 1e-9)) > 2
        k = A.setdefault((skin, name), [0, 0])
        k[0] += a[ok].sum() / 2
        k[1] += a[ok][bad].sum() / 2


lib.Ring.add = add
lib.Ring.finish = lambda self, *a, **k: None
__import__(me).build()
for s in sorted({k[0] for k in A}):
    all_ = sum(v[0] for k, v in A.items() if k[0] == s)
    bad = sorted(((v[1], k[1]) for k, v in A.items() if k[0] == s and v[1] > .002 * all_), reverse=True)
    if bad:
        print(f"{s}: {100 * sum(b[0] for b in bad) / all_:.1f} %  " + ", ".join(f"{n} {100 * b / all_:.1f}" for b, n in bad[:5]))
