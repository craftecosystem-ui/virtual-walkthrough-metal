import math
import sys

import numpy as np

import forms
import shaft_web as S
from weigh import peak

F = forms.F
PX = 2 * math.tan(math.radians(74) / 2) / 1920


def stands(id_):
    out = []
    lo, hi = F["fire"] + 1.2, F["lamp"] + 9.0
    y0, y1 = (F["mouth"], F["house"]) if id_ == "mouth" else S.LEVELS[id_]
    ys = np.arange(max(lo, y0 - 14), min(hi, y1 + 14) + .1, .7)
    for r, n in ((4.55, 24), (7.0, 32), (9.6, 48)):
        a = np.arange(n) / n * 2 * math.pi
        for y in ys:
            out.append(np.stack([r * np.sin(a), 0 * a + y, -r * np.cos(a)], 1))
    for r in (10.4, 11.0, 12.5, 16, 22.6, 25):
        for c in (0, math.pi):
            a = c + np.linspace(-1, 1, 7) * (.11 if r < 12 else 1.2 if id_ in ("lamp", "mouth") else .2)
            for e in (1.2, 1.62, 1.85):
                out.append(np.stack([r * np.sin(a), 0 * a + y0 + e, -r * np.cos(a)], 1))
    return np.concatenate(out)


for id_ in sys.argv[1:]:
    s = S.make(id_)
    E = stands(id_)
    tot = {}
    for r in s.rows:
        P, I, name = r[3], r[7], r[9]
        A, B, C = P[I[:, 0]], P[I[:, 1]], P[I[:, 2]]
        n = np.cross(B - A, C - A)
        n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
        c = (A + B + C) / 3
        best = (n @ E.T - (n * c).sum(1)[:, None]).max(1)
        t = tot.setdefault(name, [0, 0])
        t[0] += len(I); t[1] += int((best < .01).sum())
    print(id_, "never faced:", sum(v[1] for v in tot.values()), "of", sum(v[0] for v in tot.values()))
    print("  " + ", ".join(f"{k} {v[1]}/{v[0]}" for k, v in sorted(tot.items(), key=lambda q: -q[1][1]) if v[1]))
def facet(name, w, sp, top, lobes, sag, n, near):
    b = S.ogee(w, sp, top, .30)
    L = np.hypot(*np.diff(b, axis=0).T).sum() / lobes
    e = L * sag / n ** 2
    print(f"  {name}: lobe {L * 100:.0f} cm, {n} pieces, off by {e * 1000:.1f} mm = {e / near / PX:.1f} px at {near} m; for half a pixel {math.ceil(math.sqrt(L * sag / (.5 * PX * near)))} pieces")
print("curves:")
facet("post niche", .54, 1.03, 1.40, 4, .5, 3, 3.0)
facet("jamb niche", .50, .909, 1.38, 4, .5, 3, 1.0)
facet("bay arch", S.W - .16 - .33, 4.2, 5.4, 5, .34, 6, 3.0)
facet("gate arch", 2 * S.HALF - .16, 2.65, 3.32, 5, .36, 6, 1.6)
print("memory", peak())
