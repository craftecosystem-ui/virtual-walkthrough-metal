import json
import math
import sys
from pathlib import Path

import numpy as np

from proof import HERE, read

ROOM = HERE.parents[2] / "web/rooms/outside"
L = json.loads((ROOM / "room.json").read_text(encoding="utf-8"))["lists"]

def kind(cell):
    return next((k for k in L["metres"] if any(cell == p or p.endswith("-") and cell.startswith(p) for p in L[k])), "wall")

if __name__ == "__main__":
    sets = [read(ROOM / f) for f in L["files"]]
    cells = {}
    for i, parts in enumerate(sets):
        for name, P, F in parts:
            c = name.split("@")[-1]
            q = cells.setdefault(c, [[], [], []])
            q[i].append((P.min(0), P.max(0), len(F), P[::3]))
    views = json.loads((HERE / "jobs/glance.json").read_text(encoding="utf-8"))
    heavy = []
    for name, v in views.items():
        e, t = np.array(v["eye"]), np.array(v["at"])
        f = (t - e) / np.linalg.norm(t - e)
        r = np.cross(f, [0, 1, 0]); r /= np.linalg.norm(r)
        u = np.cross(r, f)
        w = math.tan(math.radians(v["fov"]) / 2)
        planes = [f + 0, *(f * w + s * r for s in (-1, 1)), *(f * w * 9 / 16 + s * u for s in (-1, 1))]
        tri = draws = whole = 0
        used, by = [0, 0, 0], {}
        for c, q in cells.items():

            d = min(float(np.linalg.norm(p - e, axis=1).min()) for _, _, _, p in q[1])
            a, b = L["metres"][kind(c)]
            i = 0 if d < a else 1 if d < b else 2
            was = tri
            for lo, hi, n, _ in q[i]:
                if all(max(0, 0) <= (np.where(p > 0, hi, lo) - e) @ p for p in planes):
                    tri += n; draws += 1; used[i] += n
            by[c] = (tri - was, 'nmf'[i])
        for parts in sets[1:2]:
            whole = sum(len(F) for _, _, F in parts)
        print(f"{name:8s} triangles {tri:7d} (near {used[0]}, middle {used[1]}, far {used[2]})  draws {draws}")
        if tri > 250000:
            heavy.append(name)
        if '-v' in sys.argv:
            print('   ', ', '.join(f'{c} {n}{k}' for c, (n, k) in sorted(by.items(), key=lambda x: -x[1][0])[:14]))
    if '--judge' in sys.argv and heavy:
        sys.exit('more than 250,000 triangles: ' + ', '.join(heavy))
