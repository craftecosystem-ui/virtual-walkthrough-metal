"""Which lamps does a work really see? python shade.py <room.glb> <beams.json> <x> <y> <z> [numbers of lamps]
The program reckons a work's lamps without what stands between; here rays run from five places on the work to nine places on each lamp."""
import json
import sys
from pathlib import Path

import numpy as np

sys.path.append(str(Path(__file__).resolve().parents[1] / "rooms" / "tools"))
from count import read

unit = lambda v: v / np.linalg.norm(v)


def blocks(T, a, b):
    """The name numbers of the triangles between a and b, two centimetres of either end left out."""
    d, L = b - a, np.linalg.norm(b - a)
    A, E, F = T[:, 0], T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]
    h = np.cross(d, F)
    k = (E * h).sum(1)
    with np.errstate(divide="ignore", invalid="ignore"):
        f, s = 1 / k, a - A
        u, q = f * (s * h).sum(1), np.cross(s, E)
        v, t = f * (q @ d), f * (F * q).sum(1)
        return np.flatnonzero((u >= 0) & (v >= 0) & (u + v <= 1) & (t * L > .02) & (t * L < L - .02))


def main(room, beams, x, y, z, *which):
    M = [(n, P[I]) for n, P, I in read(room)]
    who, T = np.concatenate([[i] * len(t) for i, (_, t) in enumerate(M)]), np.concatenate([t for _, t in M])
    at, B = np.array([float(x), float(y), float(z)]), json.load(open(beams, encoding="utf-8"))
    for i in map(int, which):
        b = B[i]
        p, d = np.array(b["at"]), unit(np.array(b["to"]) - b["at"])
        s = unit(np.cross([1, 0, 0] if abs(d[1]) > .99 else [0, 1, 0], d))
        o, (l, w) = np.cross(d, s), b.get("size", (0, 0))
        f = unit((p - at) * [1, 0, 1]) if np.hypot(*(p - at)[[0, 2]]) > .1 else np.array([1., 0, 0])
        e, n, seen, by = np.cross([0, 1, 0], f), 0, 0, []
        for q in (at + f * .42, at + f * .30 + e * .30, at + f * .30 - e * .30, at + f * .40 - [0, .25, 0], at + f * .34 + [0, .25, 0]):
            for k in (-.4, 0, .4):
                for m in (-.4, 0, .4):
                    hit = blocks(T, q, p + s * k * l + o * m * w + d * .01)
                    n, seen = n + 1, seen + (len(hit) == 0)
                    by += [M[j][0] for j in who[hit]]
        print(i, f"seen by {100 * seen / n:.0f} %", "between:", ", ".join(sorted(set(by))[:5]) or "nothing")


if __name__ == "__main__":
    main(*sys.argv[1:])
