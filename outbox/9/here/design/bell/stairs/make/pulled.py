import sys
from pathlib import Path

import numpy as np

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
import stairs

for a in sys.argv[1:]:
    ring, _, side = a.partition("-")
    f = stairs.Flight(ring, side).build()
    say = {}
    for (n, s), q in f.parts.p.items():
        for x in q:
            P, T, F = x[0].astype(float), x[2].astype(float), x[3]
            e1, e2 = P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]
            a1, a2 = T[F[:, 1]] - T[F[:, 0]], T[F[:, 2]] - T[F[:, 0]]
            size = np.linalg.norm(np.cross(e1, e2), axis=1) / 2
            d = a1[:, 0] * a2[:, 1] - a2[:, 0] * a1[:, 1]
            d = np.where(np.abs(d) < 1e-12, 1e-12, d)[:, None]
            px, py = (e1 * a2[:, 1:] - e2 * a1[:, 1:]) / d, (e2 * a1[:, :1] - e1 * a2[:, :1]) / d
            g, h = (px * px + py * py).sum(1), np.sqrt(((px * px - py * py).sum(1)) ** 2 + 4 * (px * py).sum(1) ** 2)
            long_ = np.sqrt((g + h) / np.maximum(g - h, 1e-12)) > 2
            t = say.setdefault(s, {}).setdefault(n.split("|")[1], [0.0, 0.0])
            t[0] += size.sum()
            t[1] += size[long_].sum()
    print(a)
    for s, parts in sorted(say.items()):
        all_ = sum(v[0] for v in parts.values())
        if sum(v[1] for v in parts.values()) > .02 * all_:
            print(f"  {s}: {all_:.2f} m2, " + ", ".join(f"{k} {100 * v[1] / all_:.1f} % (of its own {100 * v[1] / v[0]:.0f} %)" for k, v in sorted(parts.items(), key=lambda q: -q[1][1]) if v[1] > 0))
