"""Has a change lost a wall? Compares the surface of every metal in two files of a room: python surfaces.py <the good room.glb> <the new room.glb>
Tells what differs by more than a square metre and one part in fifty, and ends with 1 if something big is gone. To be run before every bake."""
import collections
import sys
from pathlib import Path

import numpy as np

sys.path.append(str(Path(__file__).resolve().parents[1] / "rooms" / "tools"))
from count import read


def surfaces(path):
    out = collections.Counter()
    for name, P, I in read(path):
        a = P[I]
        skin, part = name.replace(".", "@").split("@")[:2]
        out[skin, part.split("-")[0]] += np.linalg.norm(np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]), axis=1).sum() / 2
    return out


if __name__ == "__main__":
    a, b = (surfaces(p) for p in sys.argv[1:3])
    gone = 0
    for k in sorted(set(a) | set(b)):
        d = b[k] - a[k]
        if abs(d) > 1 and abs(d) > .02 * max(a[k], b[k]):
            print(f"{k[0]} {k[1]}: {a[k]:.1f} m2 before, {b[k]:.1f} now")
            gone += d < -3
    print("surface", round(sum(a.values())), "before,", round(sum(b.values())), "now")
    raise SystemExit(bool(gone))
